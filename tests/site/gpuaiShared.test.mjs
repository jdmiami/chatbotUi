// The AI machine on GPU.ai (lib/gpuaiShared.ts): which instance is ours, what its status means, and
// when the address it published is the one to use. Run with: npm run test:site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AUTO_TERMINATE_HOURS, DISK_FOR, DISK_GB, NOTE_KEYS, WRITER_GPUS, writerChoices, allPrices, gpuOptions, MAX_PRICE_PAGES, ONLY_MAKERS, START_MAKERS, cleanPicks, firstWithStart, libraryOf, STANDARD_GPUS, TURBO_GPUS, isLive, liveAddress, machineState, nextGpu, movedPrice, nextGpuAfterFailedOperation, pickMachine, pickOffering, withDisk } from '../../lib/gpuaiShared.ts';

const inst = (o) => ({ id: 'gpu-1', name: 'orbit-ai', status: 'running', created_at: '2026-11-04T10:00:00Z', ...o });

test('the newest live instance with the AI machine’s name is the machine; gone ones never are', () => {
  const list = [
    inst({ id: 'old', created_at: '2026-11-04T09:00:00Z' }),
    inst({ id: 'new', created_at: '2026-11-04T10:00:00Z' }),
    inst({ id: 'dead', status: 'terminated', created_at: '2026-11-04T11:00:00Z' }),
    inst({ id: 'other', name: 'something-else', created_at: '2026-11-04T12:00:00Z' }),
  ];
  assert.equal(pickMachine(list, 'orbit-ai').id, 'new');
  assert.equal(pickMachine([], 'orbit-ai'), null);
  assert.ok(isLive({ status: 'allocating' }));
  assert.ok(!isLive({ status: 'stopped' }));
});

test('GPU.ai’s status as the site’s state', () => {
  assert.equal(machineState(null), 'off');
  assert.equal(machineState(inst({ status: 'allocating' })), 'starting');
  assert.equal(machineState(inst({ status: 'starting' })), 'starting');
  assert.equal(machineState(inst({ status: 'running' })), 'running');
  assert.equal(machineState(inst({ status: 'unreachable' })), 'running');
  assert.equal(machineState(inst({ status: 'terminated' })), 'off');
  assert.equal(machineState(inst({ status: 'error' })), 'off');
});

test('the published address counts only when it is this instance’s own, a tunnel, and fresh', () => {
  const now = Date.parse('2026-11-04T10:10:00Z');
  const i = inst({});
  const good = { name: 'orbit-ai', url: 'https://wise-fox-tunnel.trycloudflare.com', startedAt: '2026-11-04T10:02:00Z', at: '2026-11-04T10:09:30Z' };
  assert.equal(liveAddress(good, i, now), 'https://wise-fox-tunnel.trycloudflare.com');
  // Stale heartbeat: the machine is gone or stuck.
  assert.equal(liveAddress({ ...good, at: '2026-11-04T10:05:00Z' }, i, now), null);
  // An older machine's note (started before this instance existed).
  assert.equal(liveAddress({ ...good, startedAt: '2026-11-04T09:30:00Z' }, i, now), null);
  // A minute of clock slack is fine.
  assert.equal(liveAddress({ ...good, startedAt: '2026-11-04T09:59:30Z' }, i, now), good.url);
  // Another machine's note, or something that is not a tunnel address.
  assert.equal(liveAddress({ ...good, name: 'orbit-ai-canvas' }, i, now), null);
  assert.equal(liveAddress({ ...good, url: 'https://evil.example' }, i, now), null);
  assert.equal(liveAddress({ ...good, url: 'http://wise-fox-tunnel.trycloudflare.com' }, i, now), null);
  assert.equal(liveAddress(null, i, now), null);
});

test('the machine picked: cheapest free one with room for the makers; a size is asked only where the disk can change', () => {
  const row = (o) => ({ gpu_type: 'rtx_a6000', gpu_count: 1, tier: 'on_demand', available: 5, disk_configurable: false, region: 'x', ...o });
  // As GPU.ai listed them on 2026-11-04: the cheapest A6000 has a fixed 100 GB disk (too small), the next 256 GB.
  const list = [
    row({ offering_id: 'ca', price_per_hour: 0.4, instance_disk_gb: 100 }),
    row({ offering_id: 'us', price_per_hour: 0.45, instance_disk_gb: 256 }),
    row({ offering_id: 'gone', price_per_hour: 0.3, instance_disk_gb: 500, available: 0 }),
    row({ offering_id: 'two', price_per_hour: 0.2, instance_disk_gb: 500, gpu_count: 2 }),
    row({ gpu_type: 'rtx_pro_6000', offering_id: 'flex', price_per_hour: 2.49, instance_disk_gb: 100, disk_configurable: true }),
  ];
  assert.deepEqual(pickOffering(list, 'rtx_a6000'), { offering: list[1], diskGb: null, pricePerHour: 0.45 });
  assert.deepEqual(pickOffering(list, 'rtx_pro_6000'), { offering: list[4], diskGb: DISK_GB, pricePerHour: 2.49 });
  assert.equal(pickOffering(list, 'l40'), null);
  assert.equal(pickOffering([row({ offering_id: 'small', price_per_hour: 0.4, instance_disk_gb: 100 })], 'rtx_a6000'), null);
  // GPU.ai's own words for the refusal seen that day: try the next GPU.
  assert.ok(nextGpuAfterFailedOperation('The selected machine cannot be configured with a custom disk size — pick another machine or launch with the default disk.'));
  assert.ok(!nextGpuAfterFailedOperation('env key GPUAI_X is reserved'));
});

test('the price GPU.ai checks at launch includes the bigger disk; a refusal names the new price', () => {
  // As GPU.ai listed the A40 on 2026-11-05: $0.59 with 100 GB, each extra GB $0.00014 an hour. With 200 GB
  // it refused a launch at $0.59: "moved to $0.61/hr".
  const a40 = { gpu_type: 'a40', gpu_count: 1, tier: 'on_demand', available: 48, region: 'ca-central', offering_id: '3a5', price_per_hour: 0.59, instance_disk_gb: 100, disk_configurable: true, disk_price_per_gb_hour: 0.00014 };
  assert.equal(withDisk(a40, 200), 0.61);
  assert.equal(withDisk(a40, 150), 0.6);
  assert.equal(withDisk(a40, null), 0.59);
  assert.equal(withDisk({ ...a40, disk_price_per_gb_hour: undefined }, 200), 0.59);
  assert.deepEqual(pickOffering([a40], 'a40', 200), { offering: a40, diskGb: 200, pricePerHour: 0.61 });
  assert.equal(movedPrice('The price for this offering moved to $0.61/hr, above the $0.59/hr this launch was approved at, so nothing was launched.'), 0.61);
  assert.equal(movedPrice('no capacity'), null);
});

test('a GPU type GPU.ai cannot place our image on is skipped; anything else is a real error', () => {
  assert.ok(nextGpu(422, '{"code":"image_unavailable"}'));
  assert.ok(nextGpu(422, 'no capacity for rtx_a6000'));
  assert.ok(!nextGpu(422, '{"code":"validation_failed","detail":"env key reserved"}'));
  assert.ok(!nextGpu(401, 'unauthorized'));
});

test('the machine loads only Qwen Image (with its edit), H3 Max and H3 Max beta6, on a 48 GB GPU or better, and never runs past its limit', () => {
  assert.equal(ONLY_MAKERS, 'qwen,edit,h3-max,h3-beta6');
  assert.equal(STANDARD_GPUS[0].gpu, 'rtx_a6000');
  assert.ok(STANDARD_GPUS.every((g, i, a) => i === 0 || g.pricePerHour >= a[i - 1].pricePerHour), 'cheapest first');
  assert.ok(TURBO_GPUS[0].pricePerHour > STANDARD_GPUS[STANDARD_GPUS.length - 1].pricePerHour);
  assert.ok(AUTO_TERMINATE_HOURS >= 2 && AUTO_TERMINATE_HOURS <= 24);
  assert.ok(DISK_GB >= 120);
});

test('what to load first: maker ids only, in the order picked, no repeats; your makers are the starting list and what you added', () => {
  assert.deepEqual(cleanPicks(['h3-max', 'qwen', 'h3-max', 'Bad Id', 7, '../x', 'anime']), ['h3-max', 'qwen', 'anime']);
  assert.deepEqual(cleanPicks('qwen'), []);
  assert.equal(cleanPicks(Array.from({ length: 30 }, (_, i) => `m${i}`)).length, 20);
  assert.deepEqual(libraryOf(ONLY_MAKERS, { wanted: ['anime', 'qwen'] }), ['qwen', 'edit', 'h3-max', 'h3-beta6', 'anime']);
  assert.deepEqual(libraryOf(ONLY_MAKERS, null), ['qwen', 'edit', 'h3-max', 'h3-beta6']);
});

test('H3 Max beta6 loads at every start: your picks first in your order, then it, never twice and never past 20', () => {
  assert.deepEqual(START_MAKERS, ['h3-beta6']);
  assert.deepEqual(firstWithStart([]), ['h3-beta6']);
  assert.deepEqual(firstWithStart(null), ['h3-beta6']);
  assert.deepEqual(firstWithStart(['qwen', 'h3-max']), ['qwen', 'h3-max', 'h3-beta6']);
  assert.deepEqual(firstWithStart(['h3-beta6', 'qwen']), ['h3-beta6', 'qwen'], 'where you put it');
  const many = firstWithStart(Array.from({ length: 30 }, (_, i) => `m${i}`));
  assert.equal(many.length, 20);
  assert.equal(many.at(-1), 'h3-beta6');
});

test('every GPU to choose from: the cheapest machine of each type with room, what it can do, cheapest first', async () => {
  const { gpuOptions, cleanGpu } = await import('../../lib/gpuaiShared.ts');
  const o = (gpu_type, price_per_hour, extra = {}) => ({ gpu_type, gpu_count: 1, tier: 'on_demand', price_per_hour, available: 3, instance_disk_gb: 625, disk_configurable: false, offering_id: `${gpu_type}-${price_per_hour}`, region: 'us-central', ...extra });
  const list = [
    o('l40s', 0.8),
    o('a100_80gb', 1.07, { instance_disk_gb: 100 }), // fixed 100 GB: too small, the next one is picked
    o('a100_80gb', 1.23, { instance_disk_gb: 768 }),
    o('h200_nvl', 3.29, { instance_disk_gb: 750, region: 'us-east' }),
    o('h100_sxm', 3.99, { instance_disk_gb: 100, disk_configurable: true }),
    o('rtx_4000_ada', 0.28, { instance_disk_gb: 100, disk_configurable: true }),
    o('mi300x', 1.5),
    o('h100_pcie', 2.48, { available: 0 }),
    { ...o('l40', 1.56), gpu_count: 2 },
  ];
  const ai = gpuOptions(list, 'ai');
  assert.deepEqual(ai.options.map((x) => [x.gpu, x.pricePerHour, x.fits]), [
    ['rtx_4000_ada', 0.28, 'no'],
    ['l40s', 0.8, 'some'],
    ['a100_80gb', 1.23, 'yes'],
    ['h200_nvl', 3.29, 'yes'],
    ['h100_sxm', 3.99, 'yes'],
  ]);
  assert.equal(ai.recommended, 'l40s', 'the cheapest that runs everything');
  assert.match(ai.options[1].note, /H3 Max videos run slow/, '48 GB: H3 Max does not fit whole');
  assert.match(ai.options[2].note, /H3 Max fits whole/);
  // Which live video makers each card runs: 80 GB all four, 48 GB LongLive and Waypoint.
  assert.match(ai.options[2].note, /Live: Helios, Krea, LongLive, Waypoint$/);
  assert.deepEqual(ai.options[1].live, ['LongLive', 'Waypoint']);
  assert.deepEqual(ai.options[0].live, ['Waypoint'], 'a 20 GB card still walks into pictures');
  assert.equal(ai.options[1].name, 'L40S');
  assert.equal(ai.options[1].memoryGb, 48);
  assert.ok(ai.options[3].videoMinutes < ai.options[1].videoMinutes, 'faster GPUs make a video sooner');
  // The drawing machine needs H100-class for Bring to life: the cheapest such one is suggested.
  const draw = gpuOptions(list, 'canvas');
  assert.equal(draw.recommended, 'h200_nvl');
  assert.equal(draw.options.find((x) => x.gpu === 'l40s').fits, 'some');
  assert.equal(cleanGpu('h200_nvl'), 'h200_nvl');
  assert.equal(cleanGpu('H200; rm'), null);
});

test('the whole price list is read, every page: the H100s were on the second page', async () => {
  const row = (gpu_type, price_per_hour, offering_id) => ({ gpu_type, gpu_count: 1, tier: 'on_demand', price_per_hour, available: 2, instance_disk_gb: 100, disk_configurable: true, disk_price_per_gb_hour: 0, offering_id });
  const pages = {
    '': { data: [row('rtx_a6000', 0.48, 'a')], next_cursor: 'p2' },
    p2: { data: [row('h100_pcie', 2.57, 'b'), row('h200_sxm', 4.31, 'c')], next_cursor: 'p3' },
    p3: { data: [row('rtx_4090', 0.41, 'd')], next_cursor: null },
  };
  const asked = [];
  const all = await allPrices(async (cursor) => {
    asked.push(cursor);
    return pages[cursor ?? ''];
  });
  assert.deepEqual(asked, [null, 'p2', 'p3']);
  assert.deepEqual(all.map((o) => o.offering_id), ['a', 'b', 'c', 'd']);
  const { options } = gpuOptions(all, 'ai');
  assert.deepEqual(options.map((o) => o.gpu), ['rtx_4090', 'rtx_a6000', 'h100_pcie', 'h200_sxm']);
  assert.equal(options.find((o) => o.gpu === 'h100_pcie').name, 'H100 PCIe');
});

test('a price list that repeats its cursor, or never ends, stops', async () => {
  let n = 0;
  await allPrices(async () => (n++, { data: [], next_cursor: 'same' }));
  assert.equal(n, 2);
  n = 0;
  await allPrices(async () => (n++, { data: [], next_cursor: `c${n}` }));
  assert.equal(n, MAX_PRICE_PAGES);
});

test('every GPU type GPU.ai lists today has a name and memory size; the V100 is left out', () => {
  const types = ['a100_40gb', 'a100_80gb', 'a16', 'a40', 'b200', 'b300', 'h100_nvl', 'h100_pcie', 'h100_sxm', 'h200_nvl', 'h200_sxm', 'l4', 'l40', 'l40s', 'rtx_2000_ada', 'rtx_3080', 'rtx_3090', 'rtx_4000_ada', 'rtx_4080', 'rtx_4090', 'rtx_5000_ada', 'rtx_5080', 'rtx_5090', 'rtx_6000_ada', 'rtx_a4000', 'rtx_a4500', 'rtx_a5000', 'rtx_a6000', 'rtx_pro_4000', 'rtx_pro_4500', 'rtx_pro_5000', 'rtx_pro_6000', 'v100'];
  const list = types.map((gpu_type, i) => ({ gpu_type, gpu_count: 1, tier: 'on_demand', price_per_hour: 0.1 + i / 10, available: 1, instance_disk_gb: 100, disk_configurable: true, offering_id: `o${i}` }));
  const { options, recommended } = gpuOptions(list, 'ai');
  assert.equal(options.length, types.length - 1);
  assert.ok(!options.some((o) => o.gpu === 'v100'));
  for (const o of options) assert.ok(o.memoryGb > 0 && !/_/.test(o.name), `${o.gpu} has a name and memory`);
  assert.equal(recommended, 'a100_80gb'); // the cheapest with 48 GB or more in this made-up list
});

test("the Lab's prompt writer: its own machine, on the cheapest free GPU of 24 GB or more", () => {
  const row = (o) => ({ gpu_count: 1, tier: 'on_demand', available: 3, disk_configurable: true, instance_disk_gb: 100, disk_price_per_gb_hour: 0.000336, region: 'x', ...o });
  const list = [
    row({ gpu_type: 'rtx_3080', offering_id: 'small', price_per_hour: 0.13 }),
    row({ gpu_type: 'a40', offering_id: 'a40', price_per_hour: 0.58 }),
    row({ gpu_type: 'rtx_3090', offering_id: '3090', price_per_hour: 0.2 }),
    row({ gpu_type: 'rtx_3090', offering_id: '3090-gone', price_per_hour: 0.15, available: 0 }),
    row({ gpu_type: 'l4', offering_id: 'l4-tiny-disk', price_per_hour: 0.1, disk_configurable: false, instance_disk_gb: 36 }),
    row({ gpu_type: 'mi300x', offering_id: 'amd', price_per_hour: 0.05 }),
  ];
  assert.deepEqual(writerChoices(list), [
    { gpu: 'rtx_3090', gpuName: 'RTX 3090', pricePerHour: 0.2 },
    { gpu: 'a40', gpuName: 'A40', pricePerHour: 0.58 },
  ], 'cheapest first; too small (10 GB), sold out, a fixed disk too small for the model, and AMD are left out');
  assert.ok(WRITER_GPUS.every((g) => !/^(mi|gh|gb)/.test(g)));
  assert.equal(NOTE_KEYS.writer, 'state/writer-machine.json');
  assert.ok(DISK_FOR.writer >= 40 && DISK_FOR.writer < DISK_GB, 'room for one 17 GB model, not the makers');
});
