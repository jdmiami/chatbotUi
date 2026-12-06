/**
 * Your own models on the AI machine (Open WebUI + Ollama on a Runpod GPU pod), for Orbit's AI app.
 *
 * The site (same origin as Orbit) says whether the AI machine is on and hands out a 1-hour token for
 * its OpenAI-compatible API (POST /api/ai/token). Chats stream straight from the AI machine.
 * The token lives only in memory.
 */
import type { HeldItem } from './HeldReview';
import { chooseMachine, type ProviderId } from '../../ui/GpuChooser';

export type AiMachineState = 'unconfigured' | 'off' | 'starting' | 'downloading' | 'on' | 'error';

export interface AiMachineStatus {
  state: AiMachineState;
  costPerHour: number | null;
  detail?: string;
  pulling?: { model: string; percent: number; status?: string } | null;
  models?: string[];
  idle?: AiIdle | null;
  /** The one auto-off rule's minutes (the same for every machine and speed). */
  autoOffMinutes?: number;
  tier?: string | null;
  tiers?: AiTier[];
  /** Every Turn on asks first (every GPU on GPU.ai, and where to run it when Runpod is set up too), so the two speeds are not shown. */
  pickGpu?: boolean;
  /** Where the machine is on (or would be turned on by default). */
  provider?: ProviderId;
  /** The AI machine on GPU.ai, while it starts: your makers, and what you picked to load first (in order). */
  picks?: { library: string[]; first: string[] };
}

/** The machine's own auto-off timer. */
export interface AiIdle {
  limitMinutes: number;
  idleMinutes: number;
  offAt?: string | null;
  heldUntil?: string | null;
}

export interface AiTier {
  id: string;
  label: string;
  gpuName: string;
  pricePerHour: number;
  idleMinutes: number;
  speed: string;
}

/** What the AI machine makes: a picture, a video, or a 3D object (.glb, from one picture). */
export type StudioKind = 'image' | 'video' | 'model3d';

export interface StudioItem {
  id: string;
  kind: StudioKind;
  /** A 3D object the rigger rigged (bones and skin weights). */
  rigged?: boolean;
  prompt: string;
  width?: number;
  height?: number;
  seconds?: number;
  fromImage?: boolean;
  /** Which maker made it (soreal: a joined movie). */
  maker?: string;
  /** soReal: the movie it was joined from. */
  movie?: string;
  /** The AI machine's NSFW check, from the picture itself (unset: not checked yet). */
  nsfw?: boolean;
  /** Your own say: true blurs it, false never blurs it (unset: the check and the words decide). */
  nsfwUser?: boolean;
  createdAt: string;
  /** Absolute link to the file (works in <img>/<video> tags for 12 hours). */
  url: string;
  /** Its small picture for a gallery grid (a WebP, a video's from half a second in), once the machine made one. */
  thumbUrl?: string;
}

export interface StudioJob {
  id: string;
  kind: StudioKind;
  prompt: string;
  status: 'queued' | 'running' | 'done' | 'error' | 'stopped';
  progress: number;
  error: string | null;
  createdAt: string;
  item: StudioItem | null;
  /** The machine's queue: 0 while it is being made, else its place in line (1 = next). */
  position?: number;
  /** How long this kind of job usually takes, and how long until it is done (including the wait). */
  expectedSeconds?: number;
  etaSeconds?: number | null;
  /** Running past 1.5x its usual time. */
  slow?: boolean;
  /** 1, or 2 when the machine stopped it and started it again. */
  attempt?: number;
  /** What the machine did on its own (plain words), e.g. "The maker was frozen, so it was restarted." */
  notes?: string[];
}

export interface StudioMaker {
  ready: boolean;
  downloaded: boolean;
  percent: number;
}

export interface StudioState {
  setup: string;
  running: boolean;
  image: StudioMaker;
  video: StudioMaker;
  downloading: { name: string; percent: number } | null;
  downloadError: string | null;
  jobs: StudioJob[];
}

/**
 * Something the Lab made: a picture or a short video from a prompt its writer wrote in your style.
 * It stays in the Lab until you keep it (then it is in your gallery) or delete it.
 */
export interface MemeRecord {
  id: string;
  /** The AI machine's NSFW check flagged it. */
  nsfw?: boolean;
  /** Your own say on it: true blurs it, false never blurs it. */
  nsfwUser?: boolean;
  url?: string;
  /** Its small picture for the grid, once the machine made one. */
  thumbUrl?: string;
  prompt: string;
  kind?: 'image' | 'video';
  maker?: string;
  seconds?: number;
  createdAt: string;
  /** Multiply: the prompt of yours it was built on. */
  from?: string;
  /** Older Lab work (movies, remixes) still carries these. */
  title?: string;
  caption?: string;
  hashtags?: string[];
  score?: number | null;
  movieId?: string;
  remixOf?: string;
  style?: string;
  status?: string;
}
/** A prompt the Lab's writer wrote, waiting to be made. */
export interface LabIdea {
  id: string;
  prompt: string;
  kind: 'picture' | 'clip';
  /** The maker it will be made with (picked when it starts); null: none loaded for that kind. */
  maker?: string | null;
  size?: string;
  /** Multiply: the prompt of yours it was built on. */
  from?: string;
  /** Who wrote it: 'own' your own prompt writer, 'site' the site's writer, 'you' you. */
  by?: 'own' | 'site' | 'you';
  /** Your words it was written around. */
  keywords?: string[];
  writtenAt?: string;
}
/** Your own prompt writer machine: off, starting (asked at askedAt) or ready. */
export interface LabWriterStatus {
  state: 'off' | 'starting' | 'ready';
  model?: string | null;
  error?: string;
  askedAt?: string;
  /** The GPU it runs on and its price an hour (known once the site started it). */
  gpu?: string | null;
  pricePerHour?: number | null;
}
/** One writing round, for the Writer's history. */
export interface WriterRound {
  at: string;
  by: 'own' | 'site';
  kind: 'picture' | 'clip';
  /** round: the Lab's own; multiply, try, rewrite: one you asked for. */
  what: 'round' | 'multiply' | 'try' | 'rewrite';
  count: number;
  ms: number;
  keywords?: string[];
  /** How many of the new prompts have one of your words. */
  hits?: number;
  error?: string;
}
/** The Writer: your own writer, your words, its rounds and your Make prompts. */
export interface WriterInfo {
  writer: LabWriterStatus | null;
  /** The site's writer can be reached (it fills in while yours is off). */
  siteWriter: boolean;
  writing: boolean;
  keywords: string[];
  never: string[];
  /** Every round builds its scenes around your words. */
  steer: boolean;
  rounds: WriterRound[];
  queued: number;
  queueMax: number;
  refill: number;
  /** How many of your prompts each writer is shown a round. */
  learnsFrom?: { own: number; site: number };
  /** Your own Make prompts, newest first. */
  yours: { id: string; prompt: string; kind: 'picture' | 'clip'; maker: string | null }[];
}
/** What a try wrote (not in the line). */
export interface WriterTry {
  prompts: string[];
  kind: 'picture' | 'clip';
  by: 'own' | 'site';
  ms: number;
  keywords: string[];
}
/** What the Lab makes: both (as you make them), only pictures, or only videos. */
export type LabMix = 'both' | 'pictures' | 'videos';
export interface MemeLabState {
  /** 'multiply': the Lab writes new prompts in your style. Older machines don't say. */
  kind?: 'multiply';
  enabled: boolean;
  mix?: LabMix;
  /** A writer can be reached (your own, or NVIDIA through the site). */
  writerReady?: boolean;
  /** Your own prompt writer (an uncensored model on its own small GPU): off, starting or ready. Older machines don't say. */
  writer?: LabWriterStatus;
  /** Your words for the writer (set in the Writer). */
  keywords?: string[];
  never?: string[];
  steer?: boolean;
  /** A round of new prompts is being written now. */
  writing?: boolean;
  /** How many of your own Make prompts it writes from. */
  yours?: { pictures: number; videos: number };
  /** The loaded makers it uses now (the ones you used last in Make); null: none loaded for that kind. */
  makers?: { picture?: { id: string; name: string } | null; clip?: { id: string; name: string } | null };
  making: { prompt: string; kind?: 'picture' | 'clip'; maker?: string; makerName?: string; job: StudioJob | null } | null;
  /** Written prompts, in the order they will be made. */
  queue: LabIdea[];
  madeLastHour: number;
  maxPerHour?: number;
  lastError: string | null;
  records: MemeRecord[];
}

/**
 * What a maker works from, besides words: a video, a voice or song, a photo, an end photo, words naming
 * a thing (or a person), and a face close-up (Swap a person).
 */
export type StudioInput = 'video' | 'audio' | 'photo' | 'endPhoto' | 'target' | 'facePhoto';
/** Wan VACE: what to do with the video. */
export type VideoTask = 'replace' | 'restyle' | 'extend' | 'motion';

export interface StudioMakerInfo {
  id: string;
  /** live: answers while you draw (Live draw); sketch: finishes a drawing (Sketch finish). */
  kind: 'image' | 'video' | 'edit' | 'upscale' | 'style' | 'videoedit' | 'live' | 'sketch' | 'model3d' | 'rig';
  name: string;
  blurb: string;
  /** For a style: the maker it belongs to. */
  for: string | null;
  /** Needs two pictures (outfit swap: the person, then the outfit). */
  twoImages: boolean;
  /** What it must have, and what it can also take (older machines don't say). */
  needs?: StudioInput[];
  accepts?: StudioInput[];
  /** Wan VACE's tasks. */
  tasks?: VideoTask[];
  /** Its files are gated on Hugging Face (LTX-2.5); needsToken: the machine has no token for them. */
  gated?: boolean;
  needsToken?: boolean;
  /** Why its download is stuck, in plain words (a refused token). */
  problem?: string | null;
  builtIn: boolean;
  wanted: boolean;
  installed: boolean;
  size: number;
  percent: number;
  /** In Orbit's catalog but not on the AI machine's list: its code is older. Arrives when it restarts. */
  pending?: boolean;
  /** Only runs on the Turbo machine (80 GB): Krea Realtime. */
  turboOnly?: boolean;
  /** A live video maker (Helios, Krea, LongLive, Waypoint, StreamDiffusionV2): used in Simple's Live tab. */
  liveVideo?: boolean;
  /** Graphics memory it needs (GB), what it starts from, and whether this machine's card is too small. */
  minGpuGb?: number;
  sources?: ('text' | 'image' | 'world')[];
  tooBig?: boolean;
  /** Its files are here and its own Python is being set up: what it is doing. */
  setup?: string;
  /**
   * Not installed yet: what is happening to it. 'downloading' · 'saving' (downloaded, being copied to
   * cloud storage) · 'waiting' (another file comes down first: waitingFor) · 'setup' · 'paused'
   * (nothing is downloading) · 'disk' (no room: problem) · 'blocked' (can't download: problem).
   */
  status?: 'downloading' | 'saving' | 'waiting' | 'setup' | 'paused' | 'disk' | 'blocked';
  waitingFor?: string;
  /** The AI machine on GPU.ai loads only what you pick: one of yours that isn't picked yet. */
  loadable?: boolean;
  /** Its place in the download line there (1 = coming down now or next). */
  line?: number;
}

/** The download manager (the AI machine's /_orbit/studio/downloads). */
export interface StudioDownloads {
  state: 'downloading' | 'saving' | 'paused' | 'retrying' | 'starting' | 'blocked' | 'idle';
  paused: boolean;
  current: {
    name: string;
    makers: string[];
    /** Where it comes from: 'cloud storage', 'Hugging Face', … */
    source: string;
    saving: boolean;
    completed: number;
    total: number;
    percent: number;
    bytesPerSec: number | null;
    etaSeconds: number | null;
    startedAt: string;
  } | null;
  /** Every file coming down right now (the first is `current`; older machines leave this out). */
  active?: { name: string; makers: string[]; source: string; saving: boolean; percent: number; bytesPerSec: number | null }[];
  /** How many may come down at once right now (it changes with how much the line can take). */
  lanes?: number;
  /** All of them together. */
  bytesPerSec?: number | null;
  /** Waiting behind it (problem: it gave up, and why). */
  queue: { id: string; name: string; size: number; have: number; makers: string[]; problem: string | null }[];
  done: number;
  bytesLeft: number;
  etaSeconds: number | null;
  lastError: string | null;
  diskFree: number | null;
  /** In words: what is holding things up. */
  bottleneck: string;
  log: { at: string; kind: string; text: string }[];
  network: { rxPerSec: number | null; txPerSec: number | null } | null;
}

/** A video or sound sent to the AI machine for a maker to work on. */
export interface StudioUpload {
  id: string;
  kind: 'video' | 'audio';
  size: number;
}

export interface StudioRequest {
  kind: StudioKind;
  /** Which maker to use (default: the built-in one for the kind). */
  maker?: string;
  /** A style for the maker (Krea Real). */
  style?: string;
  /** Pictures to edit, as data URLs (after `fromItem`, if any). */
  images?: string[];
  prompt: string;
  size?: string;
  seconds?: number;
  /** Starting picture for a video, as a data URL. */
  image?: string;
  /** Or a picture from the gallery, by id. */
  fromItem?: string;
  /** More gallery pictures by id (an outfit, a face close-up): each keeps its own photo rule instead of counting as an upload. */
  imageItems?: string[];
  /** The picture a video ends on, as a data URL. */
  endImage?: string;
  /** Or the gallery picture a video ends on, by id. */
  toItem?: string;
  /** A gallery video to work on, or an uploaded one (StudioUpload id). */
  videoItem?: string;
  videoUpload?: string;
  /** An uploaded voice or song (StudioUpload id). */
  audioUpload?: string;
  /** Wan VACE: what to do; target: the words naming what to replace or erase. */
  task?: VideoTask;
  target?: string;
  /** LTX-2.5 video to video: change it a little or a lot. */
  change?: 'little' | 'lot';
  /** Sketch finish: how closely to follow the drawing's lines, 0..1. */
  follow?: number;
  /** A saved character's id (Characters): its description goes first, its sheet pictures stand in for a photo. */
  character?: string;
  /** Wan VACE: 'best' takes more steps for a cleaner look (the Style Changer). */
  quality?: 'best';
}

/** soReal: one shot of a movie (a video made from the last frame of the shot before). */
export interface MovieShot {
  id: string;
  prompt: string;
  itemId: string | null;
  status: 'todo' | 'making' | 'done' | 'error';
  error: string | null;
  /** New movies: what the picture looks like where the shot ends (its storyboard picture). */
  end?: string;
  /** What is said or sung in the shot, one line each: `Mara, softly: "Stay."` The maker speaks it. */
  says?: string;
  /** Seconds cut from the start and the end in the final cut. */
  trimStart?: number;
  trimEnd?: number;
  /** The storyboard pictures it starts and ends on (frame ids). */
  frames?: [string, string] | null;
  /** Ask for this shot to be made again. */
  redo?: boolean;
}

/** soReal: one storyboard picture (where a shot starts or ends). */
export interface MovieFrame {
  id: string;
  prompt: string;
  itemId: string | null;
  status: 'todo' | 'making' | 'done' | 'error';
  error: string | null;
  redo?: boolean;
}

export type MovieSound = 'auto' | 'shots' | 'music' | 'quiet';
export type MoviePhase = 'draft' | 'story' | 'lead' | 'storyboard' | 'review' | 'shots' | 'final' | 'done' | 'stopped' | 'error';

/** soReal: the lead character, designed by the AI or from a photo. */
export interface MovieLead {
  mode: 'auto' | 'ai' | 'photo' | 'none';
  description: string;
  itemId: string | null;
  jobId?: string | null;
  status: 'todo' | 'making' | 'done' | 'error';
  error: string | null;
}

/** soReal: a movie plan, kept on the AI machine. */
export interface Movie {
  id: string;
  title: string;
  /** Who is in it and the style; added to every shot so it stays consistent. */
  look: string;
  maker: 'ltx' | 'h3-max';
  size: 'landscape' | 'portrait' | 'square';
  seconds: number;
  /** Gallery picture or video the first shot continues from. */
  start: string | null;
  shots: MovieShot[];
  /** `stale`: shots changed since (redo, reorder, trim): join them again. */
  render: { itemId: string; at: string; stale?: boolean } | null;
  running: boolean;
  /** Which machine is making it (while running). */
  runningOn: AiMachine | null;
  createdAt: string;
  updatedAt: string;
  // ---- new movies (one idea in, a whole movie out); absent on movies made shot by shot
  flow?: 'auto';
  /** Named from the idea (then by the AI's story) until you name it. */
  autoTitle?: boolean;
  idea?: string;
  template?: string | null;
  /** Whole movie, seconds (30 at most). */
  length?: number;
  opening?: string;
  lead?: MovieLead;
  sound?: MovieSound;
  /** What the AI picked when sound is "auto". */
  soundPicked?: Exclude<MovieSound, 'auto'> | null;
  reviewStoryboard?: boolean;
  approved?: boolean;
  /** keyframes: each shot made between two storyboard pictures; chain: from the last frame. */
  continuity?: 'keyframes' | 'chain';
  /** Who wrote the story: the AI, a plain story from the idea (no chat model), or you. */
  story?: 'ai' | 'plain' | 'you' | null;
  frames?: MovieFrame[];
  phase?: MoviePhase;
  error?: string | null;
  /** Seconds left (or the whole time, before it starts), from the machine's own timings. */
  etaSeconds?: number;
  shotSeconds?: number;
}

export type MovieDraft = Partial<
  Pick<Movie, 'title' | 'look' | 'maker' | 'size' | 'seconds' | 'start' | 'idea' | 'template' | 'length' | 'opening' | 'sound' | 'reviewStoryboard'>
> & {
  shots?: Partial<MovieShot>[];
  frames?: Partial<MovieFrame>[];
  lead?: Partial<Pick<MovieLead, 'mode' | 'description'>>;
};

export interface MovieEstimate {
  seconds: number;
  shots: number;
  shotSeconds: number;
}

export type ContentPart = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };

export interface StorageReport {
  at: string;
  disks: { label: string; path?: string; total: number; free: number }[];
  /** Cloudflare R2; null when the AI machine keeps nothing there. */
  cloud: {
    bytes: number;
    files: number;
    freeBytes: number;
    perGbMonth: number;
    costPerMonth: number;
    folders: { id: string; label: string; bytes: number; files: number }[];
  } | null;
  /** Gallery items by size, biggest first. */
  items: { id: string; bytes: number }[];
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  /** Text, or text plus photos for models that can see. */
  content: string | ContentPart[];
}

export interface StreamHandlers {
  onText(delta: string): void;
  /** The model's visible reasoning ("thinking"), when it sends it. */
  onReasoning?(delta: string): void;
  /** Token counts, sent once at the end. */
  onUsage?(usage: { promptTokens: number; completionTokens: number }): void;
}

export interface WebResult {
  title: string;
  url: string;
  snippet: string;
  /** Readable text of the page, for the top results. */
  text?: string;
}

// ---- model store

export interface InstalledModel {
  name: string;
  size: number;
  loaded: boolean;
  vision: boolean;
  tools: boolean;
  thinking: boolean;
  family: string;
  params: string;
  quant: string;
}

export interface ModelPull {
  name: string;
  status: string;
  percent: number;
  error: string | null;
  done: boolean;
}

export interface ModelList {
  installed: InstalledModel[];
  pulls: ModelPull[];
  disk: { total: number; free: number } | null;
}

export interface FeaturedModel {
  spec: string;
  name: string;
  title: string;
  blurb: string;
  tags: string[];
  size: number;
  installed: boolean;
}

export interface HubModel {
  repo: string;
  downloads: number;
  likes: number;
  updatedAt: string | null;
}

export interface HubFile {
  quant: string;
  file: string;
  size: number;
}

export type InstallRequest = { spec: string } | { repo: string; quant: string; name?: string };

export class AiError extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
  }
}

interface Grant {
  /** The main machine; null while only the helper is on. */
  url: string | null;
  /** The helper machine (images and videos only), when it is on. */
  helper: string | null;
  token: string;
  expires: number;
}

export type AiMachine = 'main' | 'helper';

/** The optional second AI machine that only makes images and videos (soReal: two movies at once). */
export interface HelperStatus {
  state: 'unconfigured' | 'off' | 'starting' | 'on' | 'error';
  costPerHour: number | null;
  pricePerHour: number;
  detail?: string;
  idle?: AiIdle | null;
  autoOffMinutes?: number;
}

async function siteJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
    cache: 'no-store',
    credentials: 'same-origin',
  });
  const body = await res.json().catch(() => ({}));
  if (res.status === 401) throw new AiError('Your sign-in expired. Reload to sign in again.', 401);
  if (!res.ok) throw new AiError(body.error ?? `Request failed (${res.status})`, res.status);
  return body as T;
}

/** Parse an OpenAI-style SSE stream ("data: {...}" lines, "data: [DONE]"). Exported for tests. */
export async function readChatStream(body: ReadableStream<Uint8Array>, h: StreamHandlers, signal?: AbortSignal) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  try {
    for (;;) {
      if (signal?.aborted) break;
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data === '[DONE]') return;
        let msg: {
          choices?: { delta?: { content?: string; reasoning?: string; reasoning_content?: string } }[];
          error?: { message?: string };
          usage?: { prompt_tokens?: number; completion_tokens?: number };
        };
        try {
          msg = JSON.parse(data);
        } catch {
          continue;
        }
        if (msg.error) throw new AiError(msg.error.message ?? 'The model reported an error.');
        if (msg.usage) h.onUsage?.({ promptTokens: msg.usage.prompt_tokens ?? 0, completionTokens: msg.usage.completion_tokens ?? 0 });
        const delta = msg.choices?.[0]?.delta;
        const reasoning = delta?.reasoning ?? delta?.reasoning_content;
        if (reasoning) h.onReasoning?.(reasoning);
        if (delta?.content) h.onText(delta.content);
      }
    }
  } finally {
    reader.releaseLock();
  }
}

const MACHINE_STATES: AiMachineState[] = ['unconfigured', 'off', 'starting', 'downloading', 'on', 'error'];
/** A reply that isn't a machine status (a page instead of JSON, an older site) is an error, not a crash later. */
function machineStatus(s: AiMachineStatus): AiMachineStatus {
  if (!s || !MACHINE_STATES.includes(s.state)) throw new AiError('The site didn’t say how the AI machine is. Reload to try again.');
  return s;
}

export class LocalAi {
  private grant: Grant | null = null;

  async status(): Promise<AiMachineStatus> {
    return machineStatus(await siteJson<AiMachineStatus>('/api/ai'));
  }

  /**
   * Turn the AI machine on or off. Every Turn on first asks where and how (ui/GpuChooser): every GPU
   * on GPU.ai, and with Runpod set up too, which of the two first; cancelling leaves it off and returns
   * the status as it is. Turn off ends it wherever it is on.
   */
  async power(action: 'start' | 'stop', tier?: string): Promise<AiMachineStatus> {
    let gpu: string | undefined;
    let provider: ProviderId | undefined;
    if (action === 'start') {
      const pick = await chooseMachine();
      if (pick === null) return this.status();
      if (pick) {
        gpu = pick.gpu;
        provider = pick.provider;
        tier = pick.tier ?? tier;
      }
    }
    return machineStatus(await siteJson<AiMachineStatus>('/api/ai', { method: 'POST', body: JSON.stringify({ action, tier, gpu, provider }) }));
  }

  /** While the machine on GPU.ai starts: what to load first, in order (it reads this when it comes up). */
  async setFirstMakers(ids: string[]): Promise<AiMachineStatus> {
    return machineStatus(await siteJson<AiMachineStatus>('/api/ai', { method: 'POST', body: JSON.stringify({ action: 'first', makers: ids }) }));
  }

  /** Address + token of the AI machine; null while it isn't ready. */
  private async access(force = false): Promise<Grant | null> {
    if (!force && this.grant && this.grant.expires - Date.now() > 120_000) return this.grant;
    const r = await siteJson<{ url: string | null; helperUrl?: string | null; token: string | null; expiresIn: number }>('/api/ai/token', {
      method: 'POST',
      body: '{}',
    });
    // Keep the grant when only the helper is on, so a movie it is making can still be stopped.
    this.grant = (r.url || r.helperUrl) && r.token ? { url: r.url, helper: r.helperUrl ?? null, token: r.token, expires: Date.now() + r.expiresIn * 1000 } : null;
    return this.grant;
  }

  private async call(path: string, init: RequestInit, retry = true, machine: AiMachine = 'main'): Promise<Response> {
    let g = await this.access();
    // The helper may have come on since the last token: ask again once.
    if (g && machine === 'helper' && !g.helper) g = await this.access(true);
    if (machine === 'helper' && !g?.helper) throw new AiError('Your helper machine is not on yet.', 503);
    if (!g || (machine === 'main' && !g.url)) throw new AiError('Your AI machine is not on yet.', 503);
    const res = await fetch(`${machine === 'helper' ? g.helper : g.url}${path}`, {
      ...init,
      headers: { ...(init.headers ?? {}), authorization: `Bearer ${g.token}` },
    }).catch((err: Error) => {
      if (init.signal?.aborted) throw err;
      throw new AiError('Could not reach your AI machine. It may be starting or just turned itself off.');
    });
    if (res.status === 401 && retry) {
      await this.access(true);
      return this.call(path, init, false, machine);
    }
    return res;
  }

  async listModels(): Promise<string[]> {
    const res = await this.call('/v1/models', { method: 'GET' });
    if (!res.ok) throw new AiError(`Models: ${res.status}`, res.status);
    const body = (await res.json()) as { data?: { id: string }[] };
    return (body.data ?? []).map((m) => m.id).sort();
  }

  // ---- model store

  modelList(): Promise<ModelList> {
    return this.studioCall<ModelList>('/_orbit/models');
  }

  featuredModels(): Promise<FeaturedModel[]> {
    return this.studioCall<{ models: FeaturedModel[] }>('/_orbit/models/featured').then((r) => r.models);
  }

  async searchModels(q: string): Promise<HubModel[]> {
    return (await this.studioCall<{ results: HubModel[] }>(`/_orbit/models/search?q=${encodeURIComponent(q)}`)).results;
  }

  async modelFiles(repo: string): Promise<HubFile[]> {
    return (await this.studioCall<{ files: HubFile[] }>(`/_orbit/models/files?repo=${encodeURIComponent(repo)}`)).files;
  }

  async installModel(req: InstallRequest): Promise<string> {
    return (await this.studioCall<{ name: string }>('/_orbit/models/install', { method: 'POST', body: JSON.stringify(req) })).name;
  }

  async removeModel(name: string): Promise<void> {
    await this.studioCall(`/_orbit/models/${encodeURIComponent(name)}`, { method: 'DELETE' });
  }

  async loadModel(name: string): Promise<void> {
    await this.studioCall('/_orbit/models/load', { method: 'POST', body: JSON.stringify({ name }) });
  }

  async dismissPull(name: string): Promise<void> {
    await this.studioCall('/_orbit/models/dismiss', { method: 'POST', body: JSON.stringify({ name }) });
  }

  // ---- web search and speech to text (both run on the AI machine)

  async webSearch(q: string, signal?: AbortSignal): Promise<{ query: string; results: WebResult[] }> {
    return this.studioCall(`/_orbit/search?q=${encodeURIComponent(q.slice(0, 300))}&pages=3`, { signal });
  }

  async transcribe(audio: Blob, signal?: AbortSignal): Promise<string> {
    const res = await this.call('/_orbit/voice/transcribe', { method: 'POST', body: audio, signal, headers: { 'content-type': audio.type || 'audio/webm' } });
    const body = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
    if (!res.ok) throw new AiError(body.error || `The AI machine answered ${res.status}.`, res.status);
    return body.text ?? '';
  }

  // ---- image and video maker

  private async studioCall<T>(path: string, init: RequestInit = {}, machine: AiMachine = 'main'): Promise<T> {
    const res = await this.call(path, { ...init, headers: { 'content-type': 'application/json', ...(init.headers ?? {}) } }, true, machine);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = typeof body.error === 'string' ? body.error : body.error?.message;
      throw new AiError(msg || `The AI machine answered ${res.status}.`, res.status);
    }
    return body as T;
  }

  /**
   * A file's link, kept the same for a few hours. The machine signs a fresh link (good for 12 hours)
   * every time it lists a file, and a new link makes the browser download the picture or video again:
   * the Lab and the gallery refresh every few seconds, so without this everything would keep reloading.
   */
  private fileLinks = new Map<string, { url: string; at: number }>();
  private link(rel: string): string {
    if (!this.grant || /^https?:/.test(rel)) return rel;
    const url = (this.grant.url ?? this.grant.helper ?? '') + rel;
    const key = url.replace(/[?#].*$/, '');
    const kept = this.fileLinks.get(key);
    if (kept && Date.now() - kept.at < 6 * 3600_000) return kept.url;
    this.fileLinks.set(key, { url, at: Date.now() });
    return url;
  }
  /** The file's link and its thumbnail's, absolute and kept the same (see fileLinks). */
  private absolute<T extends { url?: string; thumbUrl?: string } | null>(item: T): T {
    if (!item || !this.grant || !item.url) return item;
    return { ...item, url: this.link(item.url), ...(item.thumbUrl ? { thumbUrl: this.link(item.thumbUrl) } : {}) };
  }
  private absoluteJob(job: StudioJob): StudioJob {
    return { ...job, item: this.absolute(job.item) };
  }

  studioState(): Promise<StudioState> {
    return this.studioCall<StudioState>('/_orbit/studio').then((s) => ({ ...s, jobs: s.jobs.map((j) => this.absoluteJob(j)) }));
  }

  /** The character library on the AI machine (Characters in Make). */
  characterCall<T>(path: string, init: RequestInit = {}): Promise<T> {
    return this.studioCall<T>(`/_orbit/studio/characters${path}`, init);
  }

  /** A character's picture link, made absolute (the same link all day, so nothing reloads). */
  characterLink(url: string): string {
    return this.absolute({ url }).url;
  }

  async studioItems(): Promise<StudioItem[]> {
    const r = await this.studioCall<{ items: StudioItem[] }>('/_orbit/studio/items');
    return r.items.map((i) => this.absolute(i));
  }

  // ---- results held for the owner to look at (never in the gallery)

  async heldItems(): Promise<HeldItem[]> {
    const r = await this.studioCall<{ items: HeldItem[] }>('/_orbit/studio/held');
    return r.items.map((i) => this.absolute(i));
  }

  async approveHeld(id: string): Promise<void> {
    await this.studioCall(`/_orbit/studio/held/${encodeURIComponent(id)}/approve`, { method: 'POST', body: '{}' });
  }

  async noteHeld(id: string, text: string): Promise<void> {
    await this.studioCall(`/_orbit/studio/held/${encodeURIComponent(id)}/note`, { method: 'POST', body: JSON.stringify({ text }) });
  }

  /** Blur an item (true), never blur it (false), or let the NSFW check decide again (null). */
  async markNsfw(id: string, nsfw: boolean | null): Promise<void> {
    await this.studioCall(`/_orbit/studio/items/${encodeURIComponent(id)}/nsfw`, { method: 'POST', body: JSON.stringify({ nsfw }) });
  }

  async studioDownloads(): Promise<StudioDownloads> {
    return this.studioCall<StudioDownloads>('/_orbit/studio/downloads');
  }

  async setStudioDownloads(action: 'pause' | 'resume'): Promise<StudioDownloads> {
    return this.studioCall<StudioDownloads>('/_orbit/studio/downloads', { method: 'POST', body: JSON.stringify({ action }) });
  }

  async studioMakers(): Promise<StudioMakerInfo[]> {
    const { makers } = await this.studioCall<{ makers?: StudioMakerInfo[] }>('/_orbit/studio/makers');
    if (!Array.isArray(makers)) throw new AiError('The AI machine sent an unexpected answer. Try again in a moment.');
    return makers;
  }

  async installStudioMaker(id: string): Promise<StudioMakerInfo[]> {
    return (await this.studioCall<{ makers: StudioMakerInfo[] }>('/_orbit/studio/makers/install', { method: 'POST', body: JSON.stringify({ id }) })).makers;
  }

  /** The machine on GPU.ai: load one of your makers, at the end of the line or first. */
  async loadStudioMaker(id: string, first = false): Promise<StudioMakerInfo[]> {
    return (await this.studioCall<{ makers: StudioMakerInfo[] }>('/_orbit/studio/makers/load', { method: 'POST', body: JSON.stringify({ id, first }) })).makers;
  }

  async removeStudioMaker(id: string): Promise<StudioMakerInfo[]> {
    return (await this.studioCall<{ makers: StudioMakerInfo[] }>('/_orbit/studio/makers/remove', { method: 'POST', body: JSON.stringify({ id }) })).makers;
  }

  /** Send a video or sound file (at most 200 MB / 30 MB) for a maker to work on. */
  async uploadStudioMedia(file: Blob): Promise<StudioUpload> {
    return this.studioCall<StudioUpload>('/_orbit/studio/uploads', { method: 'POST', body: file, headers: { 'content-type': file.type || 'application/octet-stream' } });
  }

  async createStudioJob(req: StudioRequest): Promise<StudioJob> {
    return this.absoluteJob(await this.studioCall<StudioJob>('/_orbit/studio/jobs', { method: 'POST', body: JSON.stringify(req) }));
  }

  async studioJob(id: string): Promise<StudioJob> {
    return this.absoluteJob(await this.studioCall<StudioJob>(`/_orbit/studio/jobs/${encodeURIComponent(id)}`));
  }

  async cancelStudioJob(id: string): Promise<void> {
    await this.studioCall(`/_orbit/studio/jobs/${encodeURIComponent(id)}/cancel`, { method: 'POST', body: '{}' });
  }

  /** Your waiting jobs in a new order (first = next). Returns your jobs in line order. */
  async reorderStudioJobs(ids: string[]): Promise<StudioJob[]> {
    const r = await this.studioCall<{ jobs: StudioJob[] }>('/_orbit/studio/jobs/order', { method: 'POST', body: JSON.stringify({ ids }) });
    return r.jobs.map((j) => this.absoluteJob(j));
  }

  // ---- the Lab (made while the machine is unused; never keeps it on)

  private labAbsolute(st: MemeLabState): MemeLabState {
    // A machine still starting (or on an older version) can answer with less: never let a missing list break a page.
    return {
      ...st,
      queue: Array.isArray(st.queue) ? st.queue : [],
      making: st.making ? { ...st.making, job: st.making.job ? this.absoluteJob(st.making.job) : null } : null,
      records: (Array.isArray(st.records) ? st.records : []).map((r) => this.absolute(r)),
    };
  }

  /** The Writer's answer with every list there, even from a machine that sent less. */
  private writerShape(w: WriterInfo): WriterInfo {
    const list = <T,>(v: T[] | undefined): T[] => (Array.isArray(v) ? v : []);
    return { ...w, writer: w.writer ?? null, keywords: list(w.keywords), never: list(w.never), rounds: list(w.rounds), yours: list(w.yours), steer: w.steer !== false, queued: w.queued ?? 0, queueMax: w.queueMax ?? 0, refill: w.refill ?? 0 };
  }

  async memeLab(): Promise<MemeLabState> {
    return this.labAbsolute(await this.studioCall<MemeLabState>('/_orbit/studio/lab'));
  }

  async setMemeLab(enabled: boolean): Promise<MemeLabState> {
    return this.labAbsolute(await this.studioCall<MemeLabState>('/_orbit/studio/lab', { method: 'POST', body: JSON.stringify({ enabled }) }));
  }

  /** Make pictures, videos or both. */
  async setLabMix(mix: LabMix): Promise<MemeLabState> {
    return this.labAbsolute(await this.studioCall<MemeLabState>('/_orbit/studio/lab', { method: 'POST', body: JSON.stringify({ mix }) }));
  }

  /** Write a fresh round of prompts in your style now (replaces the ones waiting). */
  async writeLab(opts: { keep?: boolean; keywords?: string[]; note?: string; count?: number; kind?: 'picture' | 'clip' } = {}): Promise<MemeLabState> {
    return this.labAbsolute(await this.studioCall<MemeLabState>('/_orbit/studio/lab/write', { method: 'POST', body: JSON.stringify(opts) }));
  }

  /** Stop the one being made now. */
  async cancelLabVideo(): Promise<MemeLabState> {
    return this.labAbsolute(await this.studioCall<MemeLabState>('/_orbit/studio/lab/cancel', { method: 'POST', body: '{}' }));
  }

  /** Multiply one prompt: the writer builds `count` new ones on it in your style, made next. */
  async addLabIdea(idea: { prompt: string; count?: number; kind?: 'picture' | 'clip' }): Promise<MemeLabState> {
    return this.labAbsolute(await this.studioCall<MemeLabState>('/_orbit/studio/lab/queue', { method: 'POST', body: JSON.stringify(idea) }));
  }

  async editLabIdea(id: string, idea: { prompt: string }): Promise<MemeLabState> {
    return this.labAbsolute(await this.studioCall<MemeLabState>(`/_orbit/studio/lab/queue/${encodeURIComponent(id)}`, { method: 'POST', body: JSON.stringify(idea) }));
  }

  async makeLabIdeaNext(id: string): Promise<MemeLabState> {
    return this.labAbsolute(await this.studioCall<MemeLabState>(`/_orbit/studio/lab/queue/${encodeURIComponent(id)}/next`, { method: 'POST', body: '{}' }));
  }

  /** Write one prompt in the line again, in your style, around your words. */
  async rewriteLabIdea(id: string, opts: { keywords?: string[]; note?: string } = {}): Promise<MemeLabState> {
    return this.labAbsolute(await this.studioCall<MemeLabState>(`/_orbit/studio/lab/queue/${encodeURIComponent(id)}/rewrite`, { method: 'POST', body: JSON.stringify(opts) }));
  }

  /** Put prompts in the line exactly as written (made next). */
  async addLabPrompts(opts: { prompts: string[]; kind?: 'picture' | 'clip'; by?: 'own' | 'site' }): Promise<MemeLabState> {
    return this.labAbsolute(await this.studioCall<MemeLabState>('/_orbit/studio/lab/queue', { method: 'POST', body: JSON.stringify(opts) }));
  }

  // ---- the Writer (the Lab's prompt writer)

  async writerInfo(): Promise<WriterInfo> {
    return this.writerShape(await this.studioCall<WriterInfo>('/_orbit/studio/lab/writer'));
  }

  /** Your words: built around, never used, and whether every round uses them. */
  async setWriterWords(words: { keywords?: string[]; never?: string[]; steer?: boolean }): Promise<WriterInfo> {
    return this.writerShape(await this.studioCall<WriterInfo>('/_orbit/studio/lab/writer', { method: 'POST', body: JSON.stringify(words) }));
  }

  /** Turn your own writer on now. */
  async wakeWriter(): Promise<WriterInfo> {
    return this.writerShape(await this.studioCall<WriterInfo>('/_orbit/studio/lab/writer/wake', { method: 'POST', body: '{}' }));
  }

  /** Have the writer write a few to look at, without touching the line. */
  async tryWriter(opts: { kind?: 'picture' | 'clip'; keywords?: string[]; note?: string; count?: number } = {}): Promise<WriterTry> {
    const t = await this.studioCall<WriterTry>('/_orbit/studio/lab/writer/try', { method: 'POST', body: JSON.stringify(opts) });
    return { ...t, prompts: Array.isArray(t.prompts) ? t.prompts : [], keywords: Array.isArray(t.keywords) ? t.keywords : [] };
  }

  async removeLabIdea(id: string): Promise<MemeLabState> {
    return this.labAbsolute(await this.studioCall<MemeLabState>(`/_orbit/studio/lab/queue/${encodeURIComponent(id)}`, { method: 'DELETE' }));
  }

  /** Move something the Lab made into your gallery. */
  async keepMeme(id: string): Promise<MemeLabState> {
    return this.labAbsolute(await this.studioCall<MemeLabState>(`/_orbit/studio/lab/${encodeURIComponent(id)}/keep`, { method: 'POST', body: '{}' }));
  }

  async deleteMeme(id: string): Promise<MemeLabState> {
    return this.labAbsolute(await this.studioCall<MemeLabState>(`/_orbit/studio/lab/${encodeURIComponent(id)}`, { method: 'DELETE' }));
  }

  /** Add something made in the cloud (a data: URL or a cloud maker's https link) to the gallery. */
  async importCloudItem(body: { url: string; kind: 'image' | 'video'; prompt: string; maker: string }): Promise<StudioItem> {
    const r = await this.studioCall<{ item: StudioItem }>('/_orbit/studio/import', { method: 'POST', body: JSON.stringify(body) });
    return this.absolute(r.item);
  }

  /** What is kept in cloud storage (by folder, each gallery item's size) and its monthly cost. */
  storage(fresh = false): Promise<StorageReport> {
    return this.studioCall<StorageReport>(`/_orbit/storage${fresh ? '?fresh=1' : ''}`);
  }

  async deleteStudioItem(id: string): Promise<void> {
    await this.studioCall(`/_orbit/studio/items/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  // ---- soReal movies

  async movies(): Promise<Movie[]> {
    return (await this.studioCall<{ movies: Movie[] }>('/_orbit/studio/movies')).movies;
  }

  createMovie(draft: MovieDraft): Promise<Movie> {
    return this.studioCall<Movie>('/_orbit/studio/movies', { method: 'POST', body: JSON.stringify(draft) });
  }

  movie(id: string): Promise<Movie> {
    return this.studioCall<Movie>(`/_orbit/studio/movies/${encodeURIComponent(id)}`);
  }

  updateMovie(id: string, draft: MovieDraft): Promise<Movie> {
    return this.studioCall<Movie>(`/_orbit/studio/movies/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(draft) });
  }

  async deleteMovie(id: string): Promise<void> {
    await this.studioCall(`/_orbit/studio/movies/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  /**
   * Make what isn't done yet on the main or the helper machine (keeps going there while the phone
   * sleeps). `approve`: the storyboard looks right, go on to the shots.
   */
  runMovie(id: string, on: AiMachine = 'main', opts: { approve?: boolean } = {}): Promise<Movie> {
    return this.studioCall<Movie>(`/_orbit/studio/movies/${encodeURIComponent(id)}/run`, { method: 'POST', body: JSON.stringify(opts) }, on);
  }

  /** How long a movie like this takes on the AI machine, before it exists. */
  estimateMovie(draft: MovieDraft): Promise<MovieEstimate> {
    return this.studioCall<MovieEstimate>('/_orbit/studio/movies/estimate', { method: 'POST', body: JSON.stringify(draft) });
  }

  /** The AI writes (or rewrites) the story: shots, storyboard words, lead, look and sound. */
  planMovie(id: string): Promise<Movie> {
    return this.studioCall<Movie>(`/_orbit/studio/movies/${encodeURIComponent(id)}/plan`, { method: 'POST', body: '{}' });
  }

  /** A photo of the lead (data URL): the machine makes it the lead's reference picture. */
  movieLeadPhoto(id: string, photo: string): Promise<Movie> {
    return this.studioCall<Movie>(`/_orbit/studio/movies/${encodeURIComponent(id)}/lead`, { method: 'POST', body: JSON.stringify({ photo }) });
  }

  /** Stop it on the machine that is making it. */
  stopMovie(id: string, on: AiMachine = 'main'): Promise<Movie> {
    return this.studioCall<Movie>(`/_orbit/studio/movies/${encodeURIComponent(id)}/stop`, { method: 'POST', body: '{}' }, on);
  }

  // ---- the helper machine

  helperStatus(): Promise<HelperStatus> {
    return siteJson<HelperStatus>('/api/ai/helper');
  }

  async helperPower(action: 'start' | 'stop'): Promise<HelperStatus> {
    const s = await siteJson<HelperStatus>('/api/ai/helper', { method: 'POST', body: JSON.stringify({ action }) });
    this.grant = null; // its address changes the token answer
    return s;
  }

  /** Join the finished shots into one video in the gallery. */
  async renderMovie(id: string): Promise<{ movie: Movie; item: StudioItem }> {
    const r = await this.studioCall<{ movie: Movie; item: StudioItem }>(`/_orbit/studio/movies/${encodeURIComponent(id)}/render`, { method: 'POST', body: '{}' });
    return { movie: r.movie, item: this.absolute(r.item) };
  }

  /** Stream one reply. Resolves when the model is done (or the signal aborts). */
  async chat(model: string, messages: ChatMessage[], h: StreamHandlers, signal?: AbortSignal): Promise<void> {
    const res = await this.call('/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model, messages, stream: true, stream_options: { include_usage: true } }),
      signal,
    });
    if (!res.ok || !res.body) {
      const text = await res.text().catch(() => '');
      let message = text;
      try {
        message = JSON.parse(text).error?.message ?? text;
      } catch {
        /* plain text */
      }
      throw new AiError(message || `The AI machine answered ${res.status}.`, res.status);
    }
    await readChatStream(res.body, h, signal);
  }
}

let shared: LocalAi | null = null;
export function getLocalAi(): LocalAi {
  shared ??= new LocalAi();
  return shared;
}
