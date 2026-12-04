import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createStudio } from '../src/studio.js';
import { memoryR2 } from './fakes/memoryR2.js';

// An AI machine told to load only some makers (ONLY_MAKERS on GPU.ai: Qwen Image and H3 Max) keeps
// just those, in that order, even when another machine added more to the shared list in R2.

const FILES = {
  image: [
    { dir: 'diffusion_models', name: 'img.safetensors', repo: 'o/r', path: 'img.safetensors', size: 4 },
    { dir: 'text_encoders', name: 'te.safetensors', repo: 'o/r', path: 'te.safetensors', size: 4 },
    { dir: 'vae', name: 'vae.safetensors', repo: 'o/r', path: 'vae.safetensors', size: 4 },
  ],
  video: [{ dir: 'checkpoints', name: 'vid.safetensors', repo: 'o/r', path: 'vid.safetensors', size: 4 }],
};
const quiet = { warn() {}, info() {}, log() {} };
const bigDisk = async () => ({ bavail: 1e6, bsize: 1024 ** 2 });
const noNet = async (url) => (new URL(url).pathname === '/api/ps' ? Response.json({ models: [] }) : Response.json({}));

test('a strict short list ignores what was added elsewhere; a plain short list still adds it', async () => {
  const { r2 } = memoryR2();
  // Another machine added Anime and the H3 maker to the shared list.
  await r2.putJson('state/makers.json', { wanted: ['anime', 'h3-max'] });

  const wantedOf = async (studio) => (await studio.makers()).filter((m) => m.wanted).map((m) => m.id);
  const settle = (ms = 1500) => new Promise((r) => setTimeout(r, ms));

  const strictDir = await fs.mkdtemp(path.join(os.tmpdir(), 'only-'));
  const strict = createStudio({ dir: strictDir, files: FILES, role: 'helper', r2, makers: ['qwen', 'h3-max', 'edit'], strictMakers: true, fetchImpl: noNet, WebSocketImpl: null, log: quiet, statfs: bigDisk, nsfwDelayMs: 1e9 });
  strict.start();
  await settle();
  // The shared list was read (start) and ignored: only the short list, in its order.
  assert.deepEqual(await wantedOf(strict), ['qwen', 'h3-max', 'edit']);

  const looseDir = await fs.mkdtemp(path.join(os.tmpdir(), 'loose-'));
  const loose = createStudio({ dir: looseDir, files: FILES, role: 'helper', r2, makers: ['qwen'], fetchImpl: noNet, WebSocketImpl: null, log: quiet, statfs: bigDisk, nsfwDelayMs: 1e9 });
  loose.start();
  await settle();
  assert.deepEqual((await wantedOf(loose)).sort(), ['anime', 'h3-max', 'qwen']);
});

test('the AI machine on GPU.ai starts from its short list, and makers added in the store are added and kept in its own list', async () => {
  const { r2, objects } = memoryR2();
  // The old main machine's list: not this machine's.
  await r2.putJson('state/makers.json', { wanted: ['anime', 'qwen-real'] });
  const opts = { files: FILES, role: 'helper', r2, makers: ['qwen', 'h3-max', 'edit'], ownMakers: true, makersKey: 'state/makers-gpuai.json', fetchImpl: noNet, WebSocketImpl: null, log: quiet, statfs: bigDisk, nsfwDelayMs: 1e9 };
  const wantedOf = async (studio) => (await studio.makers()).filter((m) => m.wanted).map((m) => m.id).sort();
  const settle = (ms = 1500) => new Promise((r) => setTimeout(r, ms));

  const first = createStudio({ dir: await fs.mkdtemp(path.join(os.tmpdir(), 'gpuai-')), ...opts });
  first.start();
  await settle();
  assert.deepEqual(await wantedOf(first), ['edit', 'h3-max', 'qwen'], 'the old list is not brought along');
  // Added from the store: allowed here although it is the helper role.
  await first.installMaker('anime');
  assert.deepEqual(await wantedOf(first), ['anime', 'edit', 'h3-max', 'qwen']);
  assert.deepEqual(JSON.parse(objects.get('state/makers-gpuai.json').toString()).wanted, ['anime']);
  assert.deepEqual(JSON.parse(objects.get('state/makers.json').toString()).wanted, ['anime', 'qwen-real'], 'the old list is left alone');

  // The next start (a fresh disk) brings back what was added.
  const next = createStudio({ dir: await fs.mkdtemp(path.join(os.tmpdir(), 'gpuai-')), ...opts });
  next.start();
  await settle();
  assert.deepEqual(await wantedOf(next), ['anime', 'edit', 'h3-max', 'qwen']);
  await next.removeMaker('anime');
  assert.deepEqual(await wantedOf(next), ['edit', 'h3-max', 'qwen']);

  // A helper that does not own its makers still refuses (the old helper next to a main machine).
  const plain = createStudio({ dir: await fs.mkdtemp(path.join(os.tmpdir(), 'helper-')), files: FILES, role: 'helper', r2, fetchImpl: noNet, WebSocketImpl: null, log: quiet, statfs: bigDisk, nsfwDelayMs: 1e9 });
  await assert.rejects(plain.installMaker('anime'), /main AI machine/);
});

test('on demand, the AI machine loads nothing until you pick, then downloads in the order picked', async () => {
  const { r2 } = memoryR2();
  await r2.putJson('state/makers-gpuai.json', { wanted: ['anime'] });
  // Picked in Orbit while the machine was still starting.
  await r2.putJson('state/makers-gpuai-first.json', { ids: ['h3-max', 'not-a-maker'], at: new Date().toISOString() });
  const studio = createStudio({
    dir: await fs.mkdtemp(path.join(os.tmpdir(), 'pick-')),
    files: FILES,
    role: 'helper',
    r2,
    makers: ['qwen', 'edit', 'h3-max'],
    ownMakers: true,
    makersKey: 'state/makers-gpuai.json',
    onDemand: true,
    firstKey: 'state/makers-gpuai-first.json',
    fetchImpl: noNet,
    WebSocketImpl: null,
    log: quiet,
    statfs: bigDisk,
    nsfwDelayMs: 1e9,
    firstPollMs: 1e9,
  });
  // Nothing actually downloads in this test: the line is what is checked.
  studio.pauseDownloads();
  studio.start();
  await new Promise((r) => setTimeout(r, 1500));
  const rows = async () => Object.fromEntries((await studio.makers()).map((m) => [m.id, m]));
  let m = await rows();
  assert.equal(m['h3-max'].wanted, true, 'what you picked while starting is loading');
  assert.equal(m['h3-max'].line, 1);
  for (const id of ['qwen', 'edit', 'anime']) assert.equal(m[id].loadable, true, `${id} waits to be picked`);
  // Every maker this machine can run is offered, not only yours; the drawing machine's are not.
  for (const id of ['ltx', 'krea-real', 'trellis2']) assert.equal(m[id].loadable, true, `${id} can be picked too`);
  assert.equal(Object.values(m).some((x) => (x.kind === 'live' && !x.liveVideo) || x.kind === 'sketch'), false, 'Live Draw makers stay on the drawing machine');
  // Live video makers can be picked here too (the graphics card decides which fit).
  for (const id of ['live-helios', 'live-longlive', 'live-waypoint', 'live-krea']) assert.equal(m[id].loadable, true, `${id} can be picked`);

  // Picked next, then moved first.
  await studio.loadMaker('qwen');
  m = await rows();
  assert.deepEqual([m['h3-max'].line, m.qwen.line], [1, 2]);
  await studio.loadMaker('qwen', { first: true });
  m = await rows();
  assert.deepEqual([m.qwen.line, m['h3-max'].line], [1, 2]);
  assert.equal(m.qwen.loadable, undefined);

  // One never added in the store loads all the same, at the end of the line.
  await studio.loadMaker('krea-real');
  m = await rows();
  assert.equal(m['krea-real'].line, 3);
  await assert.rejects(studio.loadMaker('not-a-maker'), /No such maker/);
  // Asking for one that isn't loaded puts it first and says so.
  await assert.rejects(studio.createJob({ maker: 'anime', prompt: 'a castle' }), (err) => err.status === 503 && /loading first now/.test(err.message));
  m = await rows();
  assert.deepEqual([m.anime.line, m.qwen.line, m['h3-max'].line], [1, 2, 3]);
});

test('on demand, H3 Max beta6 loads at every start; picks made while it starts are added, one you took out stays out', async () => {
  const { r2 } = memoryR2();
  const opts = {
    files: FILES,
    role: 'helper',
    r2,
    makers: ['qwen', 'edit', 'h3-max', 'h3-beta6'],
    ownMakers: true,
    makersKey: 'state/makers-gpuai.json',
    onDemand: true,
    firstKey: 'state/makers-gpuai-first.json',
    startMakers: ['h3-beta6'],
    fetchImpl: noNet,
    WebSocketImpl: null,
    log: quiet,
    statfs: bigDisk,
    nsfwDelayMs: 1e9,
    firstPollMs: 200,
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const rows = async (studio) => Object.fromEntries((await studio.makers()).map((m) => [m.id, m]));

  // No note from the site at all: the machine loads H3 Max beta6 by itself.
  const bare = createStudio({ dir: await fs.mkdtemp(path.join(os.tmpdir(), 'start-')), ...opts, firstPollMs: 1e9 });
  bare.pauseDownloads();
  bare.start();
  await wait(1500);
  assert.equal((await rows(bare))['h3-beta6'].line, 1, 'H3 Max beta6 is in line with nothing picked');

  // The site's note (written when the machine was turned on) names it; a pick comes in after the first read.
  await r2.putJson('state/makers-gpuai-first.json', { ids: ['h3-beta6'], at: new Date().toISOString() });
  const studio = createStudio({ dir: await fs.mkdtemp(path.join(os.tmpdir(), 'start-')), ...opts });
  studio.pauseDownloads();
  studio.start();
  await wait(1200);
  let m = await rows(studio);
  assert.equal(m['h3-beta6'].line, 1);
  await r2.putJson('state/makers-gpuai-first.json', { ids: ['anime', 'h3-beta6'], at: new Date().toISOString() });
  await wait(800);
  m = await rows(studio);
  assert.deepEqual([m['h3-beta6'].line, m.anime.line], [1, 2], 'a pick made while it starts is still added');

  // Taken out of the line: the note naming it again does not put it back.
  await studio.removeMaker('anime');
  await wait(800);
  m = await rows(studio);
  assert.equal(m.anime.line, undefined, 'what you took out stays out');
});
