/**
 * The AI machine on GPU.ai, the parts with no secrets in them (tested in tests/site): which GPUs to
 * try and what they cost, what an instance's answer means to the site, and when the address the
 * machine published in R2 (ai/gate/src/announce.js) belongs to the instance that is running now.
 */

/** GPUs for the AI machine, cheapest first; all 48 GB or more, enough for Qwen Image and H3 Max. */
export interface GpuChoice {
  gpu: string;
  gpuName: string;
  pricePerHour: number;
}
export const STANDARD_GPUS: GpuChoice[] = [
  { gpu: 'rtx_a6000', gpuName: 'RTX A6000 48 GB', pricePerHour: 0.45 },
  { gpu: 'rtx_6000_ada', gpuName: 'RTX 6000 Ada 48 GB', pricePerHour: 0.65 },
  { gpu: 'l40', gpuName: 'L40 48 GB', pricePerHour: 0.78 },
  { gpu: 'l40s', gpuName: 'L40S 48 GB', pricePerHour: 0.8 },
];
export const TURBO_GPUS: GpuChoice[] = [
  { gpu: 'a100_80gb', gpuName: 'A100 80 GB', pricePerHour: 1.25 },
  { gpu: 'rtx_pro_6000', gpuName: 'RTX PRO 6000 96 GB', pricePerHour: 1.99 },
  { gpu: 'h100_pcie', gpuName: 'H100 80 GB', pricePerHour: 2.48 },
];
/** The makers this machine starts with (yours to pick from): Qwen Image, its edit, H3 Max, H3 Max beta6. */
export const ONLY_MAKERS = 'qwen,edit,h3-max,h3-beta6';
/** Loaded on every start without being picked (the Lab makes videos with it as soon as it is in): H3 Max beta6. */
export const START_MAKERS = ['h3-beta6'];
/** Your makers on this machine (the gate's own list in R2): what you added in the store. */
export const LIBRARY_KEY = 'state/makers-gpuai.json';
/** What you picked to load first while the machine was starting (the gate reads it when it comes up). */
export const FIRST_KEY = 'state/makers-gpuai-first.json';

/** Picks from Orbit, cleaned: maker ids only, no repeats, at most 20, in the order given. */
export function cleanPicks(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  const out: string[] = [];
  for (const id of ids) if (typeof id === 'string' && /^[a-z0-9][a-z0-9-]{0,39}$/.test(id) && !out.includes(id)) out.push(id);
  return out.slice(0, 20);
}

/** What loads first while the machine starts: your picks in your order, then START_MAKERS if you left them out. */
export function firstWithStart(ids: unknown): string[] {
  const picks = cleanPicks(ids);
  return cleanPicks([...picks.slice(0, 20 - START_MAKERS.filter((id) => !picks.includes(id)).length), ...START_MAKERS]);
}

/** Your makers: the starting list, then what you added in the store (no repeats). */
export function libraryOf(only: string, saved: unknown): string[] {
  const added = saved && typeof saved === 'object' && Array.isArray((saved as { wanted?: unknown }).wanted) ? (saved as { wanted: unknown[] }).wanted : [];
  return cleanPicks([...only.split(',').map((s) => s.trim()), ...added]);
}

/** GPU.ai terminates the instance after this many hours whatever happens: the money fail-safe. */
export const AUTO_TERMINATE_HOURS = 8;
/** The instance's filesystem: Qwen Image (about 25 GB), H3 Max (about 52 GB), the maker's own files, room to work. */
export const DISK_GB = 150;

/** What GPU.ai says about an instance (GET /v1/instances/{id}), the fields the site reads. */
export interface GpuaiInstance {
  id: string;
  name?: string | null;
  status: 'allocating' | 'starting' | 'running' | 'stopping' | 'stopped' | 'terminated' | 'unreachable' | 'error' | string;
  gpu_type?: string;
  region?: string;
  price_per_hour?: number;
  created_at?: string;
  ready_at?: string | null;
  terminated_at?: string | null;
  status_reason?: string;
  auto_terminate_at?: string;
}

/** The note the machine publishes in R2 (state/ai-machine.json). */
export interface MachineNote {
  name: string;
  url: string;
  startedAt: string;
  at: string;
}

/** A note older than this is stale: the machine is gone or stuck (the gate refreshes it every minute). */
export const NOTE_STALE_MS = 3 * 60_000;
const TUNNEL = /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/;

/** Still counted as the live machine (not gone). */
export const isLive = (i: Pick<GpuaiInstance, 'status'>) => !['stopping', 'stopped', 'terminated', 'error'].includes(i.status);

/** The newest live instance with this name, or null. */
export function pickMachine(list: GpuaiInstance[], name: string): GpuaiInstance | null {
  const live = list.filter((i) => i.name === name && isLive(i));
  live.sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')));
  return live[0] ?? null;
}

/**
 * The address to use for this instance, or null: the note must carry the machine's name, a tunnel
 * address, a start after the instance was created (never an older machine's note), and a fresh heartbeat.
 */
export function liveAddress(note: Partial<MachineNote> | null | undefined, instance: GpuaiInstance, now = Date.now()): string | null {
  if (!note || typeof note.url !== 'string' || !TUNNEL.test(note.url)) return null;
  if (note.name !== instance.name) return null;
  const at = Date.parse(String(note.at));
  if (!Number.isFinite(at) || now - at > NOTE_STALE_MS) return null;
  const started = Date.parse(String(note.startedAt));
  const created = Date.parse(String(instance.created_at ?? ''));
  // A minute of slack: the instance's clock and ours need not agree to the second.
  if (Number.isFinite(created) && (!Number.isFinite(started) || started < created - 60_000)) return null;
  return note.url;
}

/** GPU.ai's status as the site's machine state (before asking the gate itself). */
export function machineState(i: GpuaiInstance | null): 'off' | 'starting' | 'running' | 'error' {
  if (!i || !isLive(i)) return 'off';
  if (i.status === 'running') return 'running';
  if (i.status === 'allocating' || i.status === 'starting') return 'starting';
  // 'unreachable': the machine is up but its tunnel to GPU.ai is down; our own tunnel may still work.
  if (i.status === 'unreachable') return 'running';
  return 'error';
}

/** One row of GPU.ai's price list (GET /v1/pricing), the fields the site reads. */
export interface Offering {
  gpu_type: string;
  gpu_count: number;
  tier: string;
  price_per_hour: number;
  available: number;
  instance_disk_gb: number;
  disk_configurable: boolean;
  /** What each GB of disk costs per hour; a bigger disk than the included one is added to the price. */
  disk_price_per_gb_hour?: number;
  offering_id: string;
  region?: string;
}

/** One page of GPU.ai's price list: up to 200 rows, and the cursor for the next page (null on the last). */
export interface PricePage {
  data?: Offering[];
  next_cursor?: string | null;
}
/** The most pages read (200 rows each): GPU.ai lists about 400 machines, so 2 today. */
export const MAX_PRICE_PAGES = 20;

/**
 * GPU.ai's whole price list. It comes in pages, and the first one alone misses most GPU types (the
 * H100s and H200s among them), so every page is read, up to MAX_PRICE_PAGES. A repeated cursor stops.
 */
export async function allPrices(page: (cursor: string | null) => Promise<PricePage>): Promise<Offering[]> {
  const rows: Offering[] = [];
  const seen = new Set<string>();
  let cursor: string | null = null;
  for (let i = 0; i < MAX_PRICE_PAGES; i++) {
    const body = await page(cursor);
    if (Array.isArray(body?.data)) rows.push(...body.data);
    const next = typeof body?.next_cursor === 'string' && body.next_cursor ? body.next_cursor : null;
    if (!next || seen.has(next)) break;
    seen.add(next);
    cursor = next;
  }
  return rows;
}

/**
 * The machine to start for one GPU type: the cheapest free single-GPU offering that has room for the
 * makers. A fixed disk must already be big enough (most machines: GPU.ai refuses a size there); a
 * configurable one is asked for DISK_GB. Null when no offering of that type fits.
 */
export function pickOffering(list: Offering[], gpu: string, diskGb = DISK_GB): { offering: Offering; diskGb: number | null; pricePerHour: number } | null {
  const fits = list
    .filter((o) => o.gpu_type === gpu && o.gpu_count === 1 && o.tier === 'on_demand' && o.available > 0)
    .filter((o) => o.disk_configurable || o.instance_disk_gb >= diskGb)
    .sort((a, b) => a.price_per_hour - b.price_per_hour);
  const o = fits[0];
  if (!o) return null;
  const size = o.disk_configurable && o.instance_disk_gb < diskGb ? diskGb : null;
  return { offering: o, diskGb: size, pricePerHour: withDisk(o, size) };
}

/**
 * The hourly price GPU.ai checks at launch: the machine's price plus the disk beyond the included one,
 * rounded up to the cent (the price list shows the machine alone; an A40 at $0.59 with 200 GB is $0.61).
 */
export function withDisk(o: Offering, diskGb: number | null): number {
  const extra = diskGb ? Math.max(0, diskGb - o.instance_disk_gb) * (o.disk_price_per_gb_hour ?? 0) : 0;
  return Math.ceil(Math.round((o.price_per_hour + extra) * 10000) / 100) / 100;
}

/** The new price when GPU.ai refused a launch because the price moved ("moved to $0.61/hr"), else null. */
export function movedPrice(detail: string): number | null {
  const m = /moved to \$(\d+(?:\.\d+)?)/i.exec(detail);
  return m ? Number(m[1]) : null;
}

/** A moved price a launch accepts without asking again: a few cents (disk rounding, a small change), no more. */
export const PRICE_SLACK = 0.1;

/** GPU.ai's refusal of one GPU type (no capacity, image can't run there): try the next one. */
export const nextGpu = (status: number, body: string) =>
  status === 422 && /image_unavailable|no_capacity|capacity|unavailable|offering|disk_unavailable|disk_exceeds|environment_unavailable|price_changed/i.test(body);

/** An operation GPU.ai failed at once for a reason another machine may not have: try the next GPU. */
export const nextGpuAfterFailedOperation = (detail: string) => /disk|capacity|unavailable|offering|cannot be configured|no longer|sold out|price/i.test(detail);

/**
 * The machines on GPU.ai: the AI machine (Make, Gallery, the store), the drawing machine (Live Draw) and
 * the Lab's prompt writer (an uncensored chat model on its own small GPU, started when the Lab needs prompts).
 */
export type MachineKind = 'ai' | 'canvas' | 'writer';
/** Where each machine publishes its tunnel address in R2 (ai/gate/src/announce.js). */
export const NOTE_KEYS: Record<MachineKind, string> = { ai: 'state/ai-machine.json', canvas: 'state/canvas-machine.json', writer: 'state/writer-machine.json' };
/** Room each machine needs on its disk: the drawing machine also unpacks three Python environments; the writer holds one 17 GB model. */
export const DISK_FOR: Record<MachineKind, number> = { ai: DISK_GB, canvas: 200, writer: 60 };

/** The Lab's prompt writer: an uncensored ("heretic") Gemma 4 26B, 4 billion active at a time (fast), 17 GB. */
export const WRITER_MODEL = 'llmfan46/gemma-4-26B-A4B-it-ultra-uncensored-heretic-GGUF:Q4_K_M';
/** GPU.ai ends the writer after this many hours whatever happens (it turns itself off after 10 idle minutes). */
export const WRITER_AUTO_TERMINATE_HOURS = 4;
/** GPUs the writer fits on whole (24 GB and up), NVIDIA on x86 only. */
export const WRITER_GPUS = ['rtx_3090', 'rtx_4090', 'rtx_a5000', 'l4', 'rtx_pro_4000', 'rtx_5090', 'rtx_5000_ada', 'rtx_pro_4500', 'a40', 'rtx_a6000', 'rtx_pro_5000', 'rtx_6000_ada', 'l40', 'l40s'];

/** The GPUs to try for the writer: the ones free now, cheapest machine first (GPU.ai's live prices). */
export function writerChoices(list: Offering[]): GpuChoice[] {
  return WRITER_GPUS.map((gpu) => ({ gpu, pick: pickOffering(list, gpu, DISK_FOR.writer) }))
    .filter((c): c is { gpu: string; pick: NonNullable<ReturnType<typeof pickOffering>> } => Boolean(c.pick))
    .sort((a, b) => a.pick.pricePerHour - b.pick.pricePerHour)
    .map(({ gpu, pick }) => ({ gpu, gpuName: GPU_INFO[gpu]?.name ?? gpu, pricePerHour: pick.pricePerHour }));
}

/**
 * What Orbit shows about each GPU: its name, memory and a rough speed (the RTX A6000 = 1). GPU.ai's
 * price list names the type only. AMD and Arm machines are left out: the image is built for NVIDIA on x86.
 */
export const GPU_INFO: Record<string, { name: string; memoryGb: number; speed: number }> = {
  a16: { name: 'A16', memoryGb: 16, speed: 0.2 },
  rtx_3080: { name: 'RTX 3080', memoryGb: 10, speed: 0.7 },
  rtx_a4000: { name: 'RTX A4000', memoryGb: 16, speed: 0.5 },
  rtx_2000_ada: { name: 'RTX 2000 Ada', memoryGb: 16, speed: 0.3 },
  rtx_4080: { name: 'RTX 4080', memoryGb: 16, speed: 1.2 },
  rtx_5080: { name: 'RTX 5080', memoryGb: 16, speed: 1.4 },
  rtx_pro_4000: { name: 'RTX PRO 4000', memoryGb: 24, speed: 0.9 },
  rtx_4000_ada: { name: 'RTX 4000 Ada', memoryGb: 20, speed: 0.5 },
  rtx_a4500: { name: 'RTX A4500', memoryGb: 20, speed: 0.6 },
  rtx_a5000: { name: 'RTX A5000', memoryGb: 24, speed: 0.7 },
  l4: { name: 'L4', memoryGb: 24, speed: 0.5 },
  rtx_3090: { name: 'RTX 3090', memoryGb: 24, speed: 0.9 },
  rtx_4090: { name: 'RTX 4090', memoryGb: 24, speed: 1.6 },
  rtx_5090: { name: 'RTX 5090', memoryGb: 32, speed: 2 },
  rtx_5000_ada: { name: 'RTX 5000 Ada', memoryGb: 32, speed: 1.3 },
  rtx_pro_4500: { name: 'RTX PRO 4500', memoryGb: 32, speed: 1.2 },
  rtx_pro_5000: { name: 'RTX PRO 5000', memoryGb: 48, speed: 1.8 },
  a40: { name: 'A40', memoryGb: 48, speed: 0.9 },
  rtx_a6000: { name: 'RTX A6000', memoryGb: 48, speed: 1 },
  rtx_6000_ada: { name: 'RTX 6000 Ada', memoryGb: 48, speed: 1.8 },
  l40: { name: 'L40', memoryGb: 48, speed: 1.8 },
  l40s: { name: 'L40S', memoryGb: 48, speed: 1.9 },
  a100_40gb: { name: 'A100', memoryGb: 40, speed: 2 },
  a100_80gb: { name: 'A100', memoryGb: 80, speed: 2.2 },
  rtx_pro_6000: { name: 'RTX PRO 6000', memoryGb: 96, speed: 2.8 },
  h100_pcie: { name: 'H100 PCIe', memoryGb: 80, speed: 3.5 },
  h100_nvl: { name: 'H100 NVL', memoryGb: 94, speed: 4.2 },
  h100_sxm: { name: 'H100 SXM', memoryGb: 80, speed: 4.5 },
  h200_nvl: { name: 'H200 NVL', memoryGb: 141, speed: 4.5 },
  h200_sxm: { name: 'H200 SXM', memoryGb: 141, speed: 5 },
  b200: { name: 'B200', memoryGb: 180, speed: 8 },
  b300: { name: 'B300', memoryGb: 288, speed: 9 },
};
/** Left out: AMD and Arm machines, and the V100 (too old for the image's CUDA build). */
const NOT_NVIDIA_X86 = /^(mi\d|gh\d|gb\d|v100)/i;

/** One GPU to choose before turning a machine on: the cheapest machine of that type with room for it. */
export interface GpuOption {
  gpu: string;
  name: string;
  memoryGb: number | null;
  pricePerHour: number;
  region: string | null;
  /** How many of these are free right now. */
  free: number;
  /** yes: does everything this machine does · some: part of it · no: too small (still allowed). */
  fits: 'yes' | 'some' | 'no';
  /** The live video makers this card can run (Simple's Live tab). */
  live?: string[];
  /** What it can do, in plain words. */
  note: string;
  /** A rough guide: minutes for a 5-second H3 Max video at 720p (the AI machine), from the speed above. */
  videoMinutes: number | null;
}

/**
 * The live video makers a card can run, by its memory (the machine checks the same: catalog.json
 * minGpuGb, livevideo.js). Helios and Krea need an 80 GB card; LongLive 24 GB; Waypoint 16 GB.
 */
export function liveMakersFor(memoryGb: number | null | undefined): string[] {
  const m = memoryGb ?? 0;
  return [m >= 70 && 'Helios', m >= 70 && 'Krea', m >= 24 && 'LongLive', m >= 16 && 'Waypoint'].filter((x): x is string => Boolean(x));
}
const liveNote = (memoryGb: number | null) => {
  const live = liveMakersFor(memoryGb);
  return live.length ? ` · Live: ${live.join(', ')}` : '';
};

/** Every GPU GPU.ai offers right now for this machine, cheapest first, and the one to suggest. */
export function gpuOptions(list: Offering[], kind: MachineKind): { options: GpuOption[]; recommended: string | null } {
  const types = [...new Set(list.map((o) => o.gpu_type))].filter((g) => !NOT_NVIDIA_X86.test(g));
  const options: GpuOption[] = [];
  for (const gpu of types) {
    const pick = pickOffering(list, gpu, DISK_FOR[kind]);
    if (!pick) continue;
    const info = GPU_INFO[gpu];
    const mem = info?.memoryGb ?? null;
    const speed = info?.speed ?? null;
    let fits: GpuOption['fits'];
    let note: string;
    if (kind === 'ai') {
      // H3 Max is ~51.5 GB: it fits whole only on 80 GB and up. On 48 GB it runs, swapping parts in and out (slow).
      fits = mem == null ? 'some' : mem >= 80 ? 'yes' : mem >= 24 ? 'some' : 'no';
      note =
        fits === 'yes'
          ? 'Everything, fast: H3 Max fits whole'
          : mem != null && mem >= 48
            ? 'Pictures fast; H3 Max videos run slow (it does not fit whole)'
            : fits === 'some'
              ? 'Pictures; big video makers may not fit'
              : 'Too small for your makers';
    } else if (kind === 'writer') {
      fits = mem == null ? 'some' : mem >= 24 ? 'yes' : 'no';
      note = fits === 'no' ? 'Too small for the prompt writer' : 'The prompt writer, fast';
    } else {
      fits = mem == null ? 'some' : mem >= 80 && (speed ?? 0) >= 3 ? 'yes' : mem >= 48 ? 'some' : 'no';
      note = fits === 'yes' ? 'Live drawing and Bring to life' : fits === 'some' ? 'Live drawing; Bring to life runs slow' : 'Too small for Live Draw';
    }
    options.push({
      gpu,
      name: info?.name ?? gpu.replace(/_/g, ' ').toUpperCase(),
      memoryGb: mem,
      pricePerHour: pick.pricePerHour,
      region: pick.offering.region ?? null,
      free: pick.offering.available,
      fits,
      note: kind === 'ai' ? note + liveNote(mem) : note,
      ...(kind === 'ai' ? { live: liveMakersFor(mem) } : {}),
      videoMinutes: speed ? Math.max(1, Math.round(7.5 / speed)) : null,
    });
  }
  options.sort((a, b) => a.pricePerHour - b.pricePerHour || a.gpu.localeCompare(b.gpu));
  // The AI machine: the cheapest card that runs everything (48 GB and up), fast or not. The drawing machine: the cheapest that fits.
  const runsAll = (o: GpuOption) => (kind === 'ai' ? (o.memoryGb ?? 0) >= 48 : o.fits === 'yes');
  return { options, recommended: options.find(runsAll)?.gpu ?? options.find((o) => o.fits === 'yes')?.gpu ?? options[0]?.gpu ?? null };
}

/** A GPU id from Orbit: GPU.ai's form only (lowercase, digits, underscores). */
export const cleanGpu = (v: unknown): string | null => (typeof v === 'string' && /^[a-z0-9_]{2,40}$/.test(v) ? v : null);
