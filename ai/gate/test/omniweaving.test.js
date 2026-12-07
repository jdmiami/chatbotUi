import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { OMNI_BEST_STEPS, OMNI_STEPS, TOKEN_MESSAGE, createStudio, omniFrames } from '../src/studio.js';
import { FILES as REAL, MAKERS } from '../src/workflows.js';

// OmniWeaving: the optional video restyler. It is in the store (about 75 GB, one of its files gated), and a job
// runs as its own program in its own Python (not in ComfyUI) on a clip prepared for it.

const FILES = {
  image: [
    { dir: 'diffusion_models', name: 'img.safetensors', repo: 'o/r', path: 'img.safetensors', size: 4 },
    { dir: 'text_encoders', name: 'te.safetensors', repo: 'o/r', path: 'te.safetensors', size: 4 },
    { dir: 'vae', name: 'vae.safetensors', repo: 'o/r', path: 'vae.safetensors', size: 4 },
  ],
  video: [{ dir: 'checkpoints', name: 'vid.safetensors', repo: 'o/r', path: 'vid.safetensors', size: 4 }],
};
const quiet = { warn() {}, info() {} };
const OMNI = MAKERS.find((m) => m.id === 'omniweaving');

async function place(dir, file) {
  const p = path.join(dir, 'models', file.dir, file.name);
  await fs.mkdir(path.dirname(p), { recursive: true });
  const h = await fs.open(p, 'w');
  await h.truncate(file.size);
  await h.close();
}
const until = async (fn, ms = 5000) => {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 20));
  }
};
const VIDEO = { video: true, audio: true, width: 1920, height: 1080, fps: 30, seconds: 8 };
const upload = (studio, info) => studio.saveMedia(Readable.from([Buffer.from(JSON.stringify(info))]), 'video/mp4');
const arg = (args, flag) => args[args.indexOf(flag) + 1];

async function setup({ hfToken = 'hf_test', install = true, envReady = true } = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'omni-'));
  for (const f of [...FILES.image, ...FILES.video]) await place(dir, f);
  if (install) for (const k of OMNI.files) await place(dir, REAL[k]);
  const state = { prompts: [], ffmpeg: [], runs: [], ensured: 0, failNext: null, envReady, unloaded: [], madeWay: 0 };
  const fetchImpl = async (url, init = {}) => {
    const u = new URL(url);
    if (u.hostname === 'huggingface.co') return new Response('nope', { status: 404 });
    if (u.pathname === '/system_stats') return Response.json({});
    if (u.pathname === '/api/ps') return Response.json({ models: [{ name: 'chat-model' }] });
    if (u.pathname === '/api/generate') {
      state.unloaded.push(JSON.parse(init.body));
      return Response.json({});
    }
    if (u.pathname === '/prompt') {
      state.prompts.push(JSON.parse(init.body).prompt);
      return Response.json({ prompt_id: `p${state.prompts.length}` });
    }
    return Response.json({});
  };
  const probe = async (file) => {
    try {
      return JSON.parse(await fs.readFile(file, 'utf8'));
    } catch {
      return null;
    }
  };
  const ffmpeg = async (args) => {
    state.ffmpeg.push(args);
    await fs.writeFile(args.at(-1), 'out');
  };
  // The Python of OmniWeaving, faked: writes the restyled video where it is told.
  const runOmni = (args, opts) => {
    state.runs.push({ args, cwd: opts.cwd, env: opts.env });
    const out = args.find((a) => a.startsWith('--output_path') && a.includes('=')) ? null : arg(args, '--output_path');
    const listeners = {};
    const err = new EventEmitter();
    const child = { stdout: null, stderr: err, kill() {}, on: (ev, fn) => (listeners[ev] = fn) };
    const fail = state.failNext;
    state.failNext = null;
    setTimeout(async () => {
      if (fail === 'memory') {
        err.emit('data', Buffer.from('torch.OutOfMemoryError: CUDA out of memory. Tried to allocate 2.00 GiB\n'));
        return listeners.close?.(1, null);
      }
      err.emit('data', Buffer.from(' 40%|####      | 12/30 [01:02<01:30,  5.1s/it]\n'));
      await fs.writeFile(out, 'mp4-restyled');
      listeners.close?.(0, null);
    }, 30);
    return child;
  };
  const liveEnvs = {
    root: path.join(dir, 'live-env'),
    ready: () => state.envReady,
    state: () => ({ ready: state.envReady, step: 'installing its packages' }),
    ensure: () => (state.ensured += 1),
    busy: () => false,
    remove: async () => {},
  };
  const studio = createStudio({ dir, files: FILES, fetchImpl, WebSocketImpl: null, log: quiet, pollMs: 50, retryMs: 20, probe, ffmpeg, hfToken, liveEnvs, runOmni, makeWayForVideo: async () => { state.madeWay += 1; }, nsfwDelayMs: 1e9, statfs: async () => ({ bavail: 1e8, bsize: 1024 ** 2 }) });
  studio.start();
  return { dir, state, studio };
}

test('store: OmniWeaving is optional, about 75 GB, and lists every file its program loads, on the layout its code expects', async () => {
  const { studio } = await setup({ hfToken: null, install: false });
  const m = (await studio.makers()).find((x) => x.id === 'omniweaving');
  assert.ok(m, 'it is in the store');
  assert.equal(m.kind, 'videoedit');
  assert.deepEqual(m.needs, ['video']);
  assert.ok(!m.builtIn, 'optional: never downloaded unless picked');
  assert.ok(m.size > 74e9 && m.size < 76e9, `about 75 GB, was ${m.size}`);
  // Its picture reader comes from a gated repo: a token that accepted the licence is needed, said plainly.
  assert.equal(m.gated, true);
  assert.equal(m.needsToken, true);
  await assert.rejects(studio.installMaker('omniweaving'), (e) => e.status === 400 && e.message === TOKEN_MESSAGE);
  // The folder its code reads (generate.py --model_path), relative to models/omni/ckpts.
  const rel = new Set(OMNI.files.map((k) => path.posix.join(REAL[k].dir, REAL[k].name).replace(/^omni\/ckpts\//, '')));
  for (const need of [
    'config.json',
    'scheduler/scheduler_config.json',
    'transformer/config.json',
    'transformer/diffusion_pytorch_model.safetensors',
    'vae/config.json',
    'vae/diffusion_pytorch_model.safetensors',
    'text_encoder/ckpt/text_encoder_model.safetensors',
    'text_encoder/llm/config.json',
    'text_encoder/llm/model-00005-of-00005.safetensors',
    'text_encoder/llm/tokenizer.json',
    'text_encoder/byt5-small/pytorch_model.bin',
    'text_encoder/Glyph-SDXL-v2/assets/color_idx.json',
    'text_encoder/Glyph-SDXL-v2/assets/multilingual_10-lang_idx.json',
    'text_encoder/Glyph-SDXL-v2/checkpoints/byt5_model.pt',
    'vision_encoder/siglip/feature_extractor/preprocessor_config.json',
    'vision_encoder/siglip/image_encoder/config.json',
    'vision_encoder/siglip/image_encoder/model.safetensors',
  ]) assert.ok(rel.has(need), `lists ${need}`);
  assert.deepEqual(
    OMNI.files.filter((k) => REAL[k].gated).map((k) => REAL[k].repo),
    ['black-forest-labs/FLUX.1-Redux-dev', 'black-forest-labs/FLUX.1-Redux-dev', 'black-forest-labs/FLUX.1-Redux-dev'],
    'only the picture reader is gated',
  );
});

test('OmniWeaving frames: 8k + 1, from 33 to 81 at 16 a second', () => {
  assert.equal(omniFrames(8), 81);
  assert.equal(omniFrames(5.06), 73, '80 frames fit 73 (8k + 1)');
  assert.equal(omniFrames(3), 41);
  assert.equal(omniFrames(2.5), 33);
  assert.ok(omniFrames(1) < 33, 'too short to use');
  assert.equal(omniFrames(0), 0);
});

test('a restyle runs as its own program on the prepared clip, never in ComfyUI, and lands in the gallery', async () => {
  const { dir, state, studio } = await setup({ envReady: false });
  const vid = await upload(studio, VIDEO);
  // Its Python isn't set up yet: said plainly, and the set-up is started.
  await assert.rejects(studio.createJob({ maker: 'omniweaving', videoUpload: vid.id, prompt: 'a watercolour painting' }), /being set up/);
  assert.equal(state.ensured, 1);
  state.envReady = true;
  await assert.rejects(studio.createJob({ maker: 'omniweaving', prompt: 'x' }), /Add the video to work on/);
  await assert.rejects(studio.createJob({ maker: 'omniweaving', videoUpload: vid.id }), /Describe the change/);
  const short = await upload(studio, { ...VIDEO, seconds: 1 });
  await assert.rejects(studio.createJob({ maker: 'omniweaving', videoUpload: short.id, prompt: 'x' }), /too short/);

  process.env.GATEWAY_SECRET = 'not-for-omniweaving';
  const job = await studio.createJob({ maker: 'omniweaving', videoUpload: vid.id, prompt: 'a watercolour painting', quality: 'best' });
  assert.equal(job.kind, 'video');
  assert.equal(job.maker, 'omniweaving');
  const done = await until(async () => {
    const j = studio.job(job.id);
    return j?.status === 'done' || j?.status === 'error' ? j : null;
  });
  assert.equal(done.status, 'done', done.error);
  const run = state.runs[0];
  assert.equal(run.cwd, path.join(dir, 'live-env', 'omni', 'src'));
  assert.deepEqual(run.args.slice(0, 4), ['-m', 'torch.distributed.run', '--nproc_per_node=1', 'generate.py']);
  assert.equal(arg(run.args, '--task'), 'editing');
  assert.ok(run.args.includes('--prompt=a watercolour painting'));
  assert.equal(arg(run.args, '--video_length'), '81');
  assert.equal(arg(run.args, '--num_inference_steps'), String(OMNI_BEST_STEPS));
  assert.equal(arg(run.args, '--model_path'), path.join(dir, 'models', 'omni', 'ckpts'));
  assert.equal(arg(run.args, '--aspect_ratio'), '16:9');
  const clip = arg(run.args, '--condition_video_paths');
  assert.equal(path.dirname(clip), path.join(dir, 'input'));
  // The clip: 16 fps, 81 frames, fitted in 848 × 480.
  const ff = state.ffmpeg.find((a) => a.at(-1) === clip);
  assert.ok(ff, 'ffmpeg prepared the clip');
  assert.match(arg(ff, '-vf'), /scale=848:480/);
  assert.equal(run.env.GATEWAY_SECRET, undefined, 'the gate’s secrets never reach it');
  assert.equal(run.env.HF_HUB_OFFLINE, '1', 'nothing is fetched while it runs');
  delete process.env.GATEWAY_SECRET;
  assert.equal(state.prompts.length, 0, 'nothing went to ComfyUI');
  // The chat models and Live draw let go of the graphics card before it starts.
  assert.deepEqual(state.unloaded[0], { model: 'chat-model', keep_alive: 0 });
  assert.equal(state.madeWay, 1);
  assert.equal(await fs.readFile(path.join(dir, 'output', done.item.file), 'utf8'), 'mp4-restyled');
  assert.equal(done.item.kind, 'video');
  assert.equal(done.item.prompt, 'a watercolour painting');
  assert.equal(done.item.photo, true, 'an uploaded video keeps the photo rule');

  // The normal look uses fewer steps.
  const quick = await studio.createJob({ maker: 'omniweaving', videoUpload: vid.id, prompt: 'a clay stop-motion film' });
  await until(async () => (studio.job(quick.id)?.status === 'done' ? true : null));
  assert.equal(arg(state.runs[1].args, '--num_inference_steps'), String(OMNI_STEPS));
});

test('when it runs out of graphics memory it says so in plain words, with its own last lines kept as the detail', async () => {
  const { state, studio } = await setup();
  const vid = await upload(studio, VIDEO);
  state.failNext = 'memory';
  const job = await studio.createJob({ maker: 'omniweaving', videoUpload: vid.id, prompt: 'a watercolour painting' });
  const failed = await until(async () => (studio.job(job.id)?.status === 'error' ? studio.job(job.id) : null));
  assert.match(failed.error, /ran out of graphics memory.*shorter clip/);
  assert.match(failed.detail, /CUDA out of memory/);
});

test('the photo rule applies to OmniWeaving like the other video editors', async () => {
  const { studio } = await setup();
  const vid = await upload(studio, VIDEO);
  await assert.rejects(studio.createJob({ maker: 'omniweaving', videoUpload: vid.id, prompt: 'make her naked' }), (e) => e.status === 422);
});
