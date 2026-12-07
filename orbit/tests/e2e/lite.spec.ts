import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';

// The page comes from the site's own files (lib/liteMake.ts and its other tabs, lib/simpleCenter.ts,
// outside Orbit's package): compiled here.
function load<T>(file: string): T {
  const source = readFileSync(fileURLToPath(new URL(`../../../lib/${file}`, import.meta.url)), 'utf8');
  const mod = { exports: {} as T };
  new Function('module', 'exports', transformSync(source, { loader: 'ts', format: 'cjs' }).code)(mod, mod.exports);
  return mod.exports;
}
const { liteMakePage: makePage } = load<{ liteMakePage: (c: { css: string; js: string }) => string }>('liteMake.ts');
const center = load<{ CENTER_CSS: string; CENTER_JS: string }>('simpleCenter.ts');
const style = load<{ STYLE_CSS: string; STYLE_JS: string }>('simpleStyle.ts');
const liteMakePage = () => makePage({ css: center.CENTER_CSS + style.STYLE_CSS, js: center.CENTER_JS + style.STYLE_JS });

/**
 * The fast Make page (/lite): plain HTML, no Orbit. Served here from a stand-in site and AI machine
 * (every answer below is made up), on iPhone and iPad.
 */
const SITE = 'https://site.test';
const MACHINE = 'https://machine.test';
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

async function standIns(page: Page, opts: { on?: boolean; both?: boolean } = {}) {
  const calls: { path: string; body?: unknown }[] = [];
  let state = opts.on ? 'on' : 'off';
  let loaded = ['h3-max', 'qwen', 'edit', 'trellis2', 'style-ink', 's2v', 'vace', 'person-swap', 'rig', 'live-longlive', 'live-waypoint'];
  let cloud = { id: 'c1', status: 'queued', kind: 'image', provider: 'cloudflare', position: 1 } as Record<string, unknown>;
  const line: string[] = [];
  // What the site keeps for the next start (POST /api/ai action 'first').
  let first = ['h3-beta6'];
  const makers = () =>
    [
      { id: 'qwen', kind: 'image', name: 'Qwen Uncensored' },
      { id: 'anime', kind: 'image', name: 'Anime' },
      { id: 'h3-max', kind: 'video', name: 'H3 Max' },
      { id: 'ltx', kind: 'video', name: 'LTX 10Eros' },
      { id: 'edit', kind: 'edit', name: 'Edit with words' },
      { id: 'trellis2', kind: 'model3d', name: '3D object' },
      { id: 'style-ink', kind: 'style', name: 'Ink', for: 'qwen' },
      { id: 's2v', kind: 'video', name: 'Talking photo', needs: ['photo', 'audio'] },
      { id: 'vace', kind: 'videoedit', name: 'Edit a video', needs: ['video'], tasks: ['replace', 'restyle', 'extend', 'motion'] },
      { id: 'person-swap', kind: 'videoedit', name: 'Swap a person', needs: ['video', 'target', 'photo'] },
      { id: 'rig', kind: 'rig', name: 'Rig it', needs: ['model3d'] },
      { id: 'live-helios', kind: 'live', liveVideo: true, name: 'Helios 14B (live)', minGpuGb: 70, tooBig: true },
      { id: 'live-krea', kind: 'live', liveVideo: true, name: 'Krea Realtime' },
      { id: 'live-longlive', kind: 'live', liveVideo: true, name: 'LongLive 1.3B (live)' },
      { id: 'live-waypoint', kind: 'live', liveVideo: true, name: 'Waypoint 1.5 (walk in)' },
    ].map((m) =>
      loaded.includes(m.id)
        ? { ...m, installed: true, wanted: true, percent: 100 }
        : line.includes(m.id)
          ? { ...m, installed: false, wanted: true, percent: 0, line: line.indexOf(m.id) + 1 }
          : { ...m, installed: false, wanted: false, percent: 0, loadable: true },
    );
  let job = { id: 'j1', status: 'queued', progress: 0, position: 1, etaSeconds: 120, item: null as null | Record<string, string> };
  let saved: { id: string; name: string; prompt: string; colors: string[] }[] = [];
  let jobs = 0;
  await page.route(`${SITE}/**`, async (route) => {
    const url = new URL(route.request().url());
    const body = route.request().method() === 'POST' ? route.request().postDataJSON() : undefined;
    calls.push({ path: url.pathname, body });
    if (url.pathname === '/lite') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: liteMakePage() });
    if (url.pathname === '/api/ai' && route.request().method() === 'POST') {
      if ((body as { action: string }).action === 'start') state = 'on';
      if ((body as { action: string }).action === 'stop') state = 'off';
      if ((body as { action: string }).action === 'first') first = (body as { makers: string[] }).makers;
    }
    if (url.pathname === '/api/ai') return route.fulfill({ json: { state, costPerHour: state === 'on' ? 0.45 : 0, pickGpu: true, picks: { library: [], first } } });
    if (url.pathname === '/api/ai/gpus')
      return route.fulfill({
        json: {
          recommended: 'a40',
          ...(opts.both
            ? {
                default: 'gpuai',
                providers: [
                  { id: 'gpuai', label: 'GPU.ai', blurb: 'Pick any GPU. Pictures, videos and 3D with your makers (no chat).', fromPrice: 0.45 },
                  {
                    id: 'runpod',
                    label: 'Runpod',
                    blurb: 'Standard or Turbo. Your chat models and your makers.',
                    fromPrice: 0.59,
                    tiers: [
                      { id: 'standard', label: 'Standard', gpuName: 'A40 / A6000 48 GB', pricePerHour: 0.59, speed: 'normal speed' },
                      { id: 'turbo', label: 'Turbo', gpuName: 'H100 80 GB', pricePerHour: 2.89, speed: 'about 3–4× faster' },
                    ],
                  },
                ],
              }
            : {}),
          options: [
            { gpu: 'rtx_a6000', name: 'RTX A6000', memoryGb: 48, pricePerHour: 0.45, note: 'Everything: pictures and H3 Max videos', fits: 'yes' },
            { gpu: 'a40', name: 'A40', memoryGb: 48, pricePerHour: 0.61, note: 'Everything: pictures and H3 Max videos', fits: 'yes' },
          ],
        },
      });
    if (url.pathname === '/api/ai/token') return route.fulfill({ json: state === 'on' ? { url: MACHINE, token: 'tok', expiresIn: 3600 } : { url: null, token: null, expiresIn: 3600 } });
    if (url.pathname === '/api/orb/ai' && route.request().method() === 'GET')
      return route.fulfill({
        json: {
          configured: true,
          byProvider: [
            { id: 'nvidia', name: 'NVIDIA', models: { free: ['nv-mistralai/mistral-nemo-12b-instruct', 'mistralai/mistral-large-2-instruct', 'mistralai/mistral-7b-instruct-v0.3'] } },
            { id: 'groq', name: 'Groq', models: { free: ['llama-3.3-70b-versatile'] } },
          ],
        },
      });
    if (url.pathname === '/api/orb/ai') {
      const b = body as { task: string; messages: { role: string; content: string }[] };
      const sys = b.messages[0].content;
      const many = /You write (\d+) different prompts/.exec(sys);
      if (many) return route.fulfill({ json: { choices: [{ message: { content: JSON.stringify({ prompts: Array.from({ length: Number(many[1]) }, (_, i) => `take ${i + 1}: a dancer in neon rain`) }) } }] } });
      const content = sys.includes('You are Eros')
        ? 'Here you go: ' +
          JSON.stringify({
            title: 'Blackout',
            characters: 'Mara, 34, tall, black bob; Theo, 38, broad, grey stubble',
            scenes: [1, 2, 3].map((n) => ({ story: `Scene ${n} of the lift.`, prompt: `scene ${n} prompt: Mara and Theo in a dark lift` })),
          })
        : 'A tall woman in her thirties in a red slip dress, neon rain behind her, slow push-in.';
      return route.fulfill({ json: { choices: [{ message: { content } }] } });
    }
    if (url.pathname === '/api/styles' && body && (body as { action: string }).action === 'look') return route.fulfill({ json: { look: 'warm dusk light, soft haze, film grain' } });
    if (url.pathname === '/api/styles' && body) {
      saved = (body as { saved: typeof saved }).saved;
      return route.fulfill({ json: { saved } });
    }
    if (url.pathname === '/api/styles') return route.fulfill({ json: { presets: STYLE_PRESETS, saved, configured: true } });
    if (url.pathname === '/api/make' && route.request().method() === 'POST') return route.fulfill({ json: cloud });
    if (url.pathname === '/api/make' && url.searchParams.get('id')) {
      cloud = { ...cloud, status: 'done', url: 'https://cdn.test/cloud.png', position: null };
      return route.fulfill({ json: cloud });
    }
    if (url.pathname === '/api/make') return route.fulfill({ json: { configured: true, image: [{ id: 'cloudflare', name: 'Cloudflare', price: 'about 1¢ a picture' }], video: [{ id: 'gpuai', name: 'H3 in the cloud', price: '5¢ a second' }] } });
    if (url.pathname === '/api/gallery' && route.request().method() === 'POST') return route.fulfill({ json: { ok: true, id: 'g9' } });
    if (url.pathname === '/api/gallery') return route.fulfill({ json: { configured: true, items: [{ id: 'st1', kind: 'image', prompt: 'a kept sunset', url: 'https://cdn.test/sunset.png' }] } });
    if (url.pathname.startsWith('/cdn')) return route.fulfill({ contentType: 'image/png', body: PNG });
    return route.fulfill({ status: 404, json: { error: 'not here' } });
  });
  await page.route('https://cdn.test/**', (route) => route.fulfill({ contentType: 'image/png', body: PNG }));
  await page.route(`${MACHINE}/**`, async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const url = new URL(req.url());
    if (url.pathname === '/_orbit/studio/uploads') {
      calls.push({ path: 'machine:/_orbit/studio/uploads', body: req.headers()['content-type'] });
      const kind = (req.headers()['content-type'] || '').startsWith('audio') ? 'audio' : 'video';
      return route.fulfill({ headers: cors, json: { id: kind === 'audio' ? 'aud1' : 'vid1', kind, size: 4 } });
    }
    const body = req.method() === 'POST' ? req.postDataJSON() : undefined;
    calls.push({ path: `machine:${url.pathname}`, body });
    if (url.pathname === '/_orbit/studio/characters') return route.fulfill({ headers: cors, json: { characters: [{ id: 'ch1', name: 'Mara', status: 'ready' }, { id: 'ch2', name: 'Draft', status: 'draft' }] } });
    if (url.pathname === '/_orbit/studio/makers') return route.fulfill({ headers: cors, json: { makers: makers() } });
    if (url.pathname === '/_orbit/studio/makers/load') {
      line.push((body as { id: string }).id);
      return route.fulfill({ headers: cors, json: { makers: makers() } });
    }
    if (url.pathname === '/_orbit/studio/jobs') {
      jobs += 1;
      return route.fulfill({ headers: cors, json: { ...job, id: `j${jobs}` } });
    }
    if (url.pathname === '/_orbit/studio/items')
      return route.fulfill({
        headers: cors,
        json: {
          items: [
            { id: 'pic9', kind: 'image', prompt: 'a red fox', url: '/_orbit/studio/file/pic9?t=x' },
            { id: 'vid9', kind: 'video', prompt: 'a dancer on a roof', url: '/_orbit/studio/file/vid9?t=x', thumbUrl: '/_orbit/studio/file/pic9?t=x' },
            { id: 'obj9', kind: 'model3d', prompt: 'a tiger figurine', url: '/_orbit/studio/file/obj9?t=x', thumbUrl: '/_orbit/studio/file/pic9?t=x' },
          ],
        },
      });
    if (url.pathname.endsWith('/cancel')) return route.fulfill({ headers: cors, json: { ok: true } });
    if (url.pathname.startsWith('/_orbit/studio/jobs/')) {
      job = { ...job, status: 'done', progress: 100, position: 0, item: { id: 'v1', kind: 'video', url: '/_orbit/studio/file/v1?t=x' } };
      return route.fulfill({ headers: cors, json: job });
    }
    if (url.pathname.startsWith('/_orbit/studio/file/')) return route.fulfill({ headers: cors, contentType: 'image/png', body: PNG });
    return route.fulfill({ status: 404, headers: cors, json: { error: 'not here' } });
  });
  return { calls, loaded: (ids: string[]) => (loaded = ids) };
}

const STYLE_PRESETS = [
  { id: 'studio', name: 'Clean studio', blurb: 'White sweep, soft light', prompt: 'a clean commercial studio shot', colors: ['#f4f2ee', '#c9c4bb'] },
  { id: 'neon', name: 'Neon night', blurb: 'Cyberpunk, wet streets', prompt: 'a neon cyberpunk night', colors: ['#2b0f4a', '#14c8e6'] },
  { id: 'anime', name: 'Anime', blurb: 'Hand-drawn, bright', prompt: 'a bright anime style', colors: ['#ff8a5c', '#5c7cff'] },
];

async function noSideScroll(page: Page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over).toBeLessThanOrEqual(1);
}

test('fast Make: turn on with a GPU picked, a video maker put in line, words written, an Eros story, made', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const { calls } = await standIns(page);
  await page.goto(`${SITE}/lite`);
  // One plain page: no Orbit, no orb, nothing else to load.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What will it be?');
  await expect(page.locator('script[src]')).toHaveCount(0);
  await expect(page.getByLabel('AI machine')).toContainText('off');

  // Turn on: every GPU first, the suggested one picked; another can be.
  await page.getByRole('button', { name: 'Turn on' }).click();
  const sheet = page.getByRole('dialog', { name: 'Pick a GPU for your makers' });
  // It says which machine the GPU is for: the makers, never the writer.
  await expect(sheet.locator('.for')).toContainText('For your makers');
  await expect(sheet.locator('.for')).toContainText('Not the writer');
  await expect(sheet.getByRole('button', { name: /A40/ })).toHaveAttribute('aria-pressed', 'true');
  await sheet.getByRole('button', { name: /RTX A6000/ }).click();
  await sheet.getByRole('button', { name: 'Turn on' }).click();
  await expect.poll(() => calls.find((c) => c.path === '/api/ai' && c.body)?.body).toEqual({ action: 'start', gpu: 'rtx_a6000' });
  await expect(page.getByLabel('AI machine')).toContainText('on');

  // 1: a video. 2: every video maker; one not loaded joins the line.
  await page.getByRole('radio', { name: /A video/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Who makes it');
  const menu = page.getByRole('radiogroup', { name: 'Maker' });
  await expect(menu.getByRole('radio')).toHaveCount(3);
  await expect(menu.getByRole('radio', { name: /LTX 10Eros/ })).toContainText('tap to load');
  await menu.getByRole('radio', { name: /LTX 10Eros/ }).click();
  await expect.poll(() => calls.find((c) => c.path === 'machine:/_orbit/studio/makers/load')?.body).toEqual({ id: 'ltx', first: false });
  await menu.getByRole('radio', { name: /H3 Max/ }).click();

  // 3: Do it for me writes the words with the unfiltered NVIDIA writer you pick (Automatic until then).
  await page.getByRole('button', { name: 'Describe it →' }).click();
  const writer = page.getByLabel('Writer (NVIDIA, unfiltered)');
  await expect(writer).toHaveValue('');
  // NVIDIA's own writers only, and Automatic.
  await expect(writer.locator('option')).toHaveText(['Automatic · the best one answering', 'Mistral NeMo 12B · quick, loose', 'Mistral Large 2 · best writing, slower', 'Mistral 7B · quickest, simplest']);
  await writer.selectOption('mistralai/mistral-large-2-instruct');
  await page.screenshot({ path: info.outputPath('lite-writer.png') });
  await page.getByRole('button', { name: 'Do it for me' }).click();
  await expect(page.getByRole('textbox', { name: 'Describe it' })).toHaveValue(/red slip dress/);
  const asked = calls.find((c) => c.path === '/api/orb/ai' && c.body)!.body as { task: string; messages: { content: string }[] };
  expect(asked.task).toBe('free');
  expect(asked).toMatchObject({ model: 'mistralai/mistral-large-2-instruct', prefer: 'nvidia' });
  expect(asked.messages[0].content).toMatch(/fictional adult, clearly over 18\. Never a real, famous/);

  // Eros: an idea, how hot, how many scenes; each scene's prompt can be used.
  await page.getByRole('link', { name: 'Eros story writer' }).click();
  await page.getByLabel('The idea').fill('Two strangers stuck in a lift during a blackout');
  await page.getByRole('group', { name: 'How hot' }).getByRole('button', { name: 'Explicit' }).click();
  await page.getByRole('group', { name: 'Scenes' }).getByRole('button', { name: '3' }).click();
  await page.getByRole('button', { name: 'Write the story' }).click();
  await expect(page.getByRole('heading', { level: 3, name: 'Blackout' })).toBeVisible();
  await expect(page.locator('.scene')).toHaveCount(3);
  const eros = calls.filter((c) => c.path === '/api/orb/ai').at(-1)!.body as { messages: { content: string }[] };
  expect(eros.messages[0].content).toMatch(/You are Eros.*fully explicit.*exactly 3 scenes/);
  expect(eros).toMatchObject({ model: 'mistralai/mistral-large-2-instruct' });
  await page.screenshot({ path: info.outputPath('lite-eros.png') });
  await page.locator('.scene').nth(1).getByRole('button', { name: 'Use this prompt' }).click();
  await expect(page.getByRole('textbox', { name: 'Describe it' })).toHaveValue('scene 2 prompt: Mara and Theo in a dark lift');

  // 4: 10 seconds. 5: made, and shown.
  await page.getByRole('button', { name: 'Extras →' }).click();
  await page.getByRole('group', { name: 'Length' }).getByRole('button', { name: '10 seconds' }).click();
  await page.getByRole('button', { name: 'Make it →' }).click();
  await page.locator('.pane').getByRole('button', { name: 'Make it', exact: true }).click();
  await expect
    .poll(() => calls.find((c) => c.path === 'machine:/_orbit/studio/jobs')?.body)
    .toEqual({ kind: 'video', maker: 'h3-max', prompt: 'scene 2 prompt: Mara and Theo in a dark lift', size: 'portrait', seconds: 10 });
  await expect(page.locator('.out video')).toHaveAttribute('src', `${MACHINE}/_orbit/studio/file/v1?t=x`, { timeout: 10_000 });
  await noSideScroll(page);
  await page.screenshot({ path: info.outputPath('lite-made.png') });
  expect(errors).toEqual([]);
});

test('fast Make: every Eros scene goes in the queue at once', async ({ page }) => {
  const { calls } = await standIns(page, { on: true });
  await page.goto(`${SITE}/lite`);
  await page.getByRole('radio', { name: /A picture/ }).click();
  await page.getByRole('button', { name: 'Describe it →' }).click();
  await page.getByRole('link', { name: 'Eros story writer' }).click();
  await page.getByRole('button', { name: 'Write the story' }).click();
  await expect(page.locator('.scene')).toHaveCount(3);
  await page.getByRole('button', { name: 'Make all 3 scenes' }).click();
  await expect(page.getByText('3 of 3 scenes are in the queue')).toBeVisible();
  const sent = calls.filter((c) => c.path === 'machine:/_orbit/studio/jobs').map((c) => (c.body as { prompt: string; kind: string }).prompt);
  expect(sent).toEqual(['scene 1 prompt: Mara and Theo in a dark lift', 'scene 2 prompt: Mara and Theo in a dark lift', 'scene 3 prompt: Mara and Theo in a dark lift']);
  await noSideScroll(page);
});

test('fast Make: an edit from your own photo, a 3D object from a gallery picture, a style, and a job stopped', async ({ page }) => {
  const { calls } = await standIns(page, { on: true });
  await page.goto(`${SITE}/lite`);
  await expect(page.getByRole('radiogroup', { name: 'What to make' }).getByRole('radio')).toHaveCount(5);

  // An edit: your own photo (shrunk on the phone), then words.
  await page.getByRole('radio', { name: /An edit/ }).click();
  await expect(page.getByRole('radiogroup', { name: 'Maker' }).getByRole('radio', { name: /Edit with words/ })).toBeVisible();
  await page.getByRole('button', { name: 'Describe it →' }).click();
  await page.locator('#photo').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.getByRole('img', { name: 'Your photo 1' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Describe it' }).fill('make it night');
  await page.getByRole('button', { name: 'Extras →' }).click();
  await expect(page.getByText('Nothing to set for an edit')).toBeVisible();
  await page.getByRole('button', { name: 'Make it →' }).click();
  await page.locator('.pane').getByRole('button', { name: 'Make it', exact: true }).click();
  await expect.poll(() => calls.find((c) => c.path === 'machine:/_orbit/studio/jobs')?.body).toMatchObject({ kind: 'image', maker: 'edit', prompt: 'make it night' });
  const sent = calls.find((c) => c.path === 'machine:/_orbit/studio/jobs')!.body as { images: string[] };
  expect(sent.images[0]).toMatch(/^data:image\/jpeg;base64,/);
  // It can be stopped while it waits.
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.getByText('Stopped.')).toBeVisible();

  // A 3D object: a picture from the gallery, no words.
  await page.getByRole('button', { name: 'Step 1 of 5: What' }).click();
  await page.getByRole('radio', { name: /A 3D object/ }).click();
  await page.getByRole('button', { name: 'Describe it →' }).click();
  await expect(page.getByRole('textbox', { name: 'Describe it' })).toHaveCount(0);
  await page.getByRole('button', { name: 'From your gallery' }).click();
  await page.getByRole('button', { name: 'a red fox' }).click();
  await page.getByRole('button', { name: 'Use as my photo' }).click();
  await expect(page.getByRole('img', { name: 'Your photo 1' })).toBeVisible();
  await page.getByRole('button', { name: 'Extras →' }).click();
  await page.getByRole('button', { name: 'Make it →' }).click();
  await page.locator('.pane').getByRole('button', { name: 'Make it', exact: true }).click();
  await expect
    .poll(() => calls.filter((c) => c.path === 'machine:/_orbit/studio/jobs').at(-1)?.body)
    .toMatchObject({ kind: 'model3d', maker: 'trellis2', prompt: '', fromItem: 'pic9' });
  await noSideScroll(page);
});

test('fast Make: a style for a picture is sent with it', async ({ page }) => {
  const { calls } = await standIns(page, { on: true });
  await page.goto(`${SITE}/lite`);
  await page.getByRole('radio', { name: /A picture/ }).click();
  await page.getByRole('button', { name: 'Describe it →' }).click();
  await page.getByRole('textbox', { name: 'Describe it' }).fill('a fox');
  await page.getByRole('button', { name: 'Extras →' }).click();
  await page.getByRole('group', { name: 'Style' }).getByRole('button', { name: 'Ink' }).click();
  await page.getByRole('button', { name: 'Make it →' }).click();
  await page.locator('.pane').getByRole('button', { name: 'Make it', exact: true }).click();
  await expect.poll(() => calls.find((c) => c.path === 'machine:/_orbit/studio/jobs')?.body).toMatchObject({ kind: 'image', maker: 'qwen', style: 'style-ink' });
});

const PNG_FILE = { name: 'me.png', mimeType: 'image/png', buffer: PNG };
const jobsSent = (calls: { path: string; body?: unknown }[]) => calls.filter((c) => c.path === 'machine:/_orbit/studio/jobs').map((c) => c.body as Record<string, unknown>);
async function toMake(page: Page) {
  await page.getByRole('button', { name: 'Extras →' }).click();
  await page.getByRole('button', { name: 'Make it →' }).click();
  await page.locator('.pane').getByRole('button', { name: 'Make it', exact: true }).click();
}

test('fast Make: work on a video (your own, restyled), then swap a person in a gallery video for a saved character', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const { calls } = await standIns(page, { on: true });
  await page.goto(`${SITE}/lite`);
  await page.getByRole('radio', { name: /Work on a video/ }).click();
  const menu = page.getByRole('radiogroup', { name: 'Maker' });
  await expect(menu.getByRole('radio')).toHaveCount(2);
  await menu.getByRole('radio', { name: /Edit a video/ }).click();
  await page.getByRole('button', { name: 'Describe it →' }).click();
  // Your own video goes to the machine first.
  await page.locator('#vid').setInputFiles({ name: 'clip.mp4', mimeType: 'video/mp4', buffer: Buffer.from('fake') });
  await expect(page.getByText('clip.mp4')).toBeVisible();
  expect(calls.find((c) => c.path === 'machine:/_orbit/studio/uploads')?.body).toBe('video/mp4');
  await page.getByRole('group', { name: 'What to do' }).getByRole('button', { name: 'Restyle it' }).click();
  await page.getByRole('textbox', { name: 'Describe it' }).fill('make it a watercolour');
  await page.screenshot({ path: info.outputPath('lite-vedit.png') });
  await toMake(page);
  await expect.poll(() => jobsSent(calls)[0]).toEqual({ kind: 'video', maker: 'vace', prompt: 'make it a watercolour', videoUpload: 'vid1', task: 'restyle' });

  // Swap a person: a gallery video, who to replace, and a saved character instead of a photo.
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Gallery' }).click();
  await page.getByRole('button', { name: 'a dancer on a roof' }).click();
  await page.getByRole('button', { name: 'Work on this video' }).click();
  await page.getByRole('radiogroup', { name: 'Maker' }).getByRole('radio', { name: /Swap a person/ }).click();
  await page.getByRole('button', { name: 'Describe it →' }).click();
  await expect(page.getByText('a dancer on a roof')).toBeVisible();
  await page.getByLabel('Who to replace').fill('the woman in the red coat');
  await page.getByRole('button', { name: 'Extras →' }).click();
  const chars = page.getByRole('group', { name: 'Character' });
  await expect(chars.getByRole('button')).toHaveText(['No character', 'Mara']);
  await chars.getByRole('button', { name: 'Mara' }).click();
  await page.getByRole('button', { name: 'Make it →' }).click();
  await page.locator('.pane').getByRole('button', { name: 'Make it', exact: true }).click();
  await expect.poll(() => jobsSent(calls)[1]).toEqual({ kind: 'video', maker: 'person-swap', prompt: '', character: 'ch1', videoItem: 'vid9', target: 'the woman in the red coat' });
  await noSideScroll(page);
  expect(errors).toEqual([]);
});

test('fast Make: a talking photo, and a video from a start and an end picture', async ({ page }) => {
  const { calls } = await standIns(page, { on: true });
  await page.goto(`${SITE}/lite`);
  await page.getByRole('radio', { name: /A video/ }).click();
  await page.getByRole('radiogroup', { name: 'Maker' }).getByRole('radio', { name: /Talking photo/ }).click();
  await page.getByRole('button', { name: 'Describe it →' }).click();
  await page.locator('#photo').setInputFiles(PNG_FILE);
  // As a person would: the photo is in before the recording is picked.
  await expect(page.getByRole('img', { name: 'Your photo 1' })).toBeVisible();
  await page.locator('#aud').setInputFiles({ name: 'song.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('fake') });
  await expect(page.getByText('song.mp3')).toBeVisible();
  // No end picture for a talking photo.
  await expect(page.getByText('End on a picture')).toHaveCount(0);
  await toMake(page);
  await expect.poll(() => jobsSent(calls)[0]).toMatchObject({ kind: 'video', maker: 's2v', audioUpload: 'aud1' });
  expect(String(jobsSent(calls)[0].image)).toMatch(/^data:image\/jpeg;base64,/);

  // H3 Max: start from your photo, end on a gallery picture.
  await page.getByRole('button', { name: 'Step 2 of 5: Maker' }).click();
  await page.getByRole('radiogroup', { name: 'Maker' }).getByRole('radio', { name: /H3 Max/ }).click();
  await page.getByRole('button', { name: 'Describe it →' }).click();
  await page.locator('.pane').getByRole('button', { name: 'From your gallery' }).last().click();
  await page.getByRole('button', { name: 'a red fox' }).click();
  await page.getByRole('button', { name: 'End on this picture' }).click();
  await expect(page.getByRole('img', { name: 'End picture' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Describe it' }).fill('she turns and walks into the sea');
  await toMake(page);
  await expect.poll(() => jobsSent(calls)[1]).toMatchObject({ kind: 'video', maker: 'h3-max', prompt: 'she turns and walks into the sea', toItem: 'pic9' });
  expect(String(jobsSent(calls)[1].image)).toMatch(/^data:image\/jpeg/);
  await noSideScroll(page);
});

test('fast Make: Batch writes many takes and puts them all in line', async ({ page }) => {
  const { calls } = await standIns(page, { on: true });
  await page.goto(`${SITE}/lite`);
  await page.getByRole('radio', { name: /A picture/ }).click();
  await page.getByRole('button', { name: 'Describe it →' }).click();
  await page.getByRole('textbox', { name: 'Describe it' }).fill('a dancer in neon rain');
  await page.getByRole('button', { name: 'Batch' }).click();
  await page.getByRole('group', { name: 'How many' }).getByRole('button', { name: '4' }).click();
  await page.getByRole('button', { name: 'Write 4 prompts' }).click();
  await expect(page.locator('.scene')).toHaveCount(4);
  await page.getByRole('button', { name: 'Make all 4' }).click();
  await expect.poll(() => jobsSent(calls).length).toBe(4);
  expect(jobsSent(calls).map((b) => b.prompt)).toEqual([1, 2, 3, 4].map((n) => `take ${n}: a dancer in neon rain`));
  const asked = calls.find((c) => c.path === '/api/orb/ai' && c.body)!.body as { task: string; messages: { content: string }[] };
  expect(asked.task).toBe('free');
  expect(asked.messages[0].content).toMatch(/fictional adult/);
});

test('fast Make: only your own makers: with the machine off nothing goes to a cloud maker, and the gallery still opens', async ({ page }) => {
  const { calls } = await standIns(page);
  await page.goto(`${SITE}/lite`);
  await page.getByRole('radio', { name: /A picture/ }).click();
  await page.getByRole('button', { name: 'Describe it →' }).click();
  await page.getByRole('textbox', { name: 'Describe it' }).fill('a fox at dawn');
  await page.getByRole('button', { name: 'Extras →' }).click();
  await page.getByRole('button', { name: 'Make it →' }).click();
  await expect(page.getByRole('button', { name: /cloud/i })).toHaveCount(0);
  await page.locator('.pane').getByRole('button', { name: 'Make it', exact: true }).click();
  await expect(page.getByText('Turn the AI machine on first')).toBeVisible();
  expect(calls.some((c) => c.path === '/api/make')).toBe(false);
  // The gallery from cloud storage, with the machine off.
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Gallery' }).click();
  await page.getByRole('button', { name: 'a kept sunset' }).click();
  const viewer = page.getByRole('dialog', { name: 'Your gallery' });
  await expect(viewer.getByRole('button', { name: 'Use prompt' })).toBeVisible();
  // Using it as a photo needs the machine on.
  await expect(viewer.getByRole('button', { name: 'Use as my photo' })).toHaveCount(0);
  await noSideScroll(page);
});

test('fast Make: Rig it from a 3D object in the gallery', async ({ page }) => {
  const { calls } = await standIns(page, { on: true });
  await page.goto(`${SITE}/lite`);
  await expect(page.getByLabel('AI machine')).toContainText('on');
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Gallery' }).click();
  await page.getByRole('button', { name: 'a tiger figurine' }).click();
  await page.getByRole('button', { name: 'Rig it' }).click();
  await expect.poll(() => jobsSent(calls)[0]).toEqual({ kind: 'model3d', maker: 'rig', prompt: '', fromItem: 'obj9' });
  await expect(page.getByText('Rigging it')).toBeVisible();
});

test('fast Make with Runpod and GPU.ai both set up: Turn on asks where first, then the speed; the choice is sent', async ({ page }, info) => {
  const { calls } = await standIns(page, { both: true });
  await page.goto(`${SITE}/lite`);
  await page.getByRole('button', { name: 'Turn on' }).click();
  const where = page.getByRole('dialog', { name: 'Where should your makers run?' });
  await expect(where.getByRole('button', { name: /GPU\.ai/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(where.getByRole('button', { name: /Runpod/ })).toContainText('from $0.59/h');
  await expect(where).toContainText('One machine at a time');
  await noSideScroll(page);
  await page.screenshot({ path: info.outputPath('lite-where.png') });
  await where.getByRole('button', { name: /Runpod/ }).click();
  await where.getByRole('button', { name: 'Continue' }).click();
  const speed = page.getByRole('dialog', { name: 'Pick a speed for your makers' });
  await expect(speed.getByRole('button', { name: /Standard/ })).toHaveAttribute('aria-pressed', 'true');
  await speed.getByRole('button', { name: /Turbo/ }).click();
  await noSideScroll(page);
  await page.screenshot({ path: info.outputPath('lite-speed.png') });
  await speed.getByRole('button', { name: 'Turn on at Runpod' }).click();
  await expect.poll(() => calls.find((c) => c.path === '/api/ai' && c.body)?.body).toEqual({ action: 'start', provider: 'runpod', tier: 'turbo' });
  await expect(page.getByLabel('AI machine')).toContainText('on');
});

test('fast Make with both set up: GPU.ai goes on to its GPU list (Back returns) and is sent with its provider', async ({ page }) => {
  const { calls } = await standIns(page, { both: true });
  await page.goto(`${SITE}/lite`);
  await page.getByRole('button', { name: 'Turn on' }).click();
  const where = page.getByRole('dialog', { name: 'Where should your makers run?' });
  await where.getByRole('button', { name: 'Continue' }).click();
  const gpus = page.getByRole('dialog', { name: 'Pick a GPU for your makers' });
  await expect(gpus.getByRole('button', { name: /A40/ })).toHaveAttribute('aria-pressed', 'true');
  await gpus.getByRole('button', { name: 'Back' }).click();
  await expect(where).toBeVisible();
  await where.getByRole('button', { name: 'Continue' }).click();
  await gpus.getByRole('button', { name: /RTX A6000/ }).click();
  await gpus.getByRole('button', { name: 'Turn on' }).click();
  await expect.poll(() => calls.find((c) => c.path === '/api/ai' && c.body)?.body).toEqual({ action: 'start', gpu: 'rtx_a6000', provider: 'gpuai' });
});

// ---- Simple's other tabs: Lab, AI Center, Gallery

test('Simple: six tabs; the Lab multiplies your prompts on your machine; keep what it made', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const { calls } = await standIns(page, { on: true });
  let lab = {
    kind: 'multiply', enabled: true, mix: 'videos', writerReady: true, writing: false, yours: { pictures: 9, videos: 2 }, makers: { picture: null, clip: { id: 'ltx', name: 'LTX 10Eros' } },
    making: { prompt: 'A lone astronaut naps in a flooded neon subway car', kind: 'picture', job: { id: 'l1', status: 'running', progress: 30 } },
    queue: [{ id: 'q1', prompt: 'A lone astronaut buys noodles from a robot stall', kind: 'picture', maker: 'qwen' }, { id: 'q2', prompt: 'Fog through pines, camera low', kind: 'clip', maker: 'ltx', from: 'foggy forest' }],
    madeLastHour: 3, lastError: null as string | null,
    records: [{ id: 'r1', prompt: 'A lone astronaut on a rooftop', kind: 'image', createdAt: '2026-11-24T10:00:00Z', url: '/_orbit/studio/file/r1?t=x', nsfw: true }],
  };
  await page.route(`${MACHINE}/_orbit/studio/lab**`, async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const p = new URL(req.url()).pathname.replace('/_orbit/studio', '');
    const body = req.method() === 'POST' ? req.postDataJSON() : undefined;
    calls.push({ path: `machine:${p}:${req.method()}`, body });
    if (p === '/lab' && body) lab = { ...lab, ...(typeof body.enabled === 'boolean' ? { enabled: body.enabled } : {}), ...(body.mix ? { mix: body.mix } : {}) };
    if (p === '/lab/queue') lab = { ...lab, queue: [{ id: 'q9', prompt: `New take on: ${body.prompt}`, kind: 'picture', maker: 'qwen', from: body.prompt }, ...lab.queue] };
    if (p === '/lab/queue/q2' && req.method() === 'DELETE') lab = { ...lab, queue: lab.queue.filter((q) => q.id !== 'q2') };
    if (p === '/lab/r1/keep') lab = { ...lab, records: [] };
    return route.fulfill({ headers: cors, json: lab });
  });
  await page.goto(`${SITE}/lite`);
  const tabs = page.getByRole('navigation', { name: 'Sections' });
  await expect(tabs.getByRole('link')).toHaveText(['Make', 'Style', 'Lab', 'Live', 'AI Center', 'Gallery']);
  await tabs.getByRole('link', { name: 'Lab' }).click();
  await expect(page).toHaveURL(/#lab$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your prompts, multiplied');
  await expect(page.getByRole('status', { name: 'Making now' })).toContainText('flooded neon subway car');
  await expect(page.getByTestId('lab-yours')).toHaveText('Learning from 9 picture and 2 video prompts of yours.');
  await expect(page.getByTestId('lab-makers')).toHaveText('Making videos with LTX 10Eros: the makers you used last in Make, already loaded.');
  await expect(page.locator('.nav')).toBeHidden();
  await noSideScroll(page);
  await page.screenshot({ path: info.outputPath('simple-lab.png') });

  await page.getByRole('group', { name: 'What the Lab makes' }).getByRole('button', { name: 'Pictures' }).click();
  await expect.poll(() => calls.find((c) => c.path === 'machine:/lab:POST')?.body).toEqual({ mix: 'pictures' });
  await page.getByLabel('Multiply one prompt').fill('A red fox in snow, film grain');
  await page.getByRole('button', { name: 'Multiply' }).click();
  await expect.poll(() => calls.find((c) => c.path === 'machine:/lab/queue:POST')?.body).toEqual({ prompt: 'A red fox in snow, film grain', count: 6 });
  await expect(page.locator('.lab-q').first()).toContainText('New take on: A red fox in snow');
  await page.locator('.lab-q').filter({ hasText: 'Fog through pines' }).getByRole('button', { name: 'Drop' }).click();
  await expect(page.locator('.lab-q')).toHaveCount(2);

  // What it made: blurred (NSFW) until Show NSFW; kept into the gallery.
  const tile = page.locator('.tile[data-labview="r1"]');
  await expect(tile).toHaveClass(/nsfw/);
  await page.getByRole('button', { name: 'Show NSFW' }).click();
  await expect(tile).not.toHaveClass(/nsfw/);
  await tile.click();
  await page.getByRole('dialog', { name: 'Made in the Lab' }).getByRole('button', { name: 'Keep in my gallery' }).click();
  await expect.poll(() => calls.some((c) => c.path === 'machine:/lab/r1/keep:POST')).toBe(true);
  await expect(page.locator('.tile[data-labview]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Simple: AI Center chats with NVIDIA (streamed), and Eros writes a story whose scenes go to Make or the Lab', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const { calls } = await standIns(page, { on: true });
  const chats: { task: string; stream?: boolean; messages: { role: string; content: string }[] }[] = [];
  await page.route(`${SITE}/api/orb/ai`, async (route) => {
    const body = route.request().method() === 'POST' ? route.request().postDataJSON() : null;
    if (!body || body.task !== 'chat') return route.fallback();
    chats.push(body);
    const sse = ['Hello', ' from', ' NVIDIA.'].map((t) => `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\n`).join('') + 'data: [DONE]\n\n';
    return route.fulfill({ headers: { 'content-type': 'text/event-stream' }, body: sse });
  });
  await page.route(`${MACHINE}/_orbit/studio/lab**`, (route) =>
    route.request().method() === 'OPTIONS' ? route.fulfill({ status: 204, headers: cors }) : (calls.push({ path: 'machine:lab', body: route.request().postDataJSON() }), route.fulfill({ headers: cors, json: { kind: 'multiply', enabled: true, mix: 'both', yours: { pictures: 1, videos: 0 }, making: null, queue: [], records: [], madeLastHour: 0, lastError: null } })),
  );
  await page.goto(`${SITE}/lite#ai`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Talk and create');
  await page.getByRole('textbox', { name: 'Message' }).fill('hi there');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.locator('.msg.a')).toHaveText('Hello from NVIDIA.');
  expect(chats[0]).toMatchObject({ task: 'chat', stream: true });
  expect(chats[0].messages.at(-1)).toEqual({ role: 'user', content: 'hi there' });
  // The chat is kept on this device.
  await page.reload();
  await expect(page.locator('.msg.a')).toHaveText('Hello from NVIDIA.');

  await page.getByLabel('The idea').fill('Two strangers stuck in a lift during a blackout');
  await page.getByRole('button', { name: 'Write the story' }).click();
  await expect(page.getByRole('heading', { level: 3, name: 'Blackout' })).toBeVisible();
  await noSideScroll(page);
  await page.screenshot({ path: info.outputPath('simple-ai.png') });
  await page.locator('.scene').nth(0).getByRole('button', { name: 'More like it (Lab)' }).click();
  await expect.poll(() => calls.find((c) => c.path === 'machine:lab')?.body).toEqual({ prompt: 'scene 1 prompt: Mara and Theo in a dark lift', count: 4 });
  await expect(page).toHaveURL(/#lab$/);
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'AI Center' }).click();
  await page.locator('.scene').nth(1).getByRole('button', { name: 'Use this prompt' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Describe it');
  await expect(page.getByRole('textbox', { name: 'Describe it' })).toHaveValue('scene 2 prompt: Mara and Theo in a dark lift');
  expect(errors).toEqual([]);
});

test('Simple: the Gallery tab shows what you made (kept in cloud storage while the machine is off)', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await standIns(page);
  await page.goto(`${SITE}/lite`);
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Gallery' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your gallery');
  await expect(page.locator('.tile[data-gview]')).toHaveCount(1);
  await page.locator('.tile[data-gview="st1"]').click();
  const viewer = page.getByRole('dialog', { name: 'Your gallery' });
  await expect(viewer.locator('img')).toHaveAttribute('src', 'https://cdn.test/sunset.png');
  await viewer.getByRole('button', { name: 'Close' }).click();
  await expect(viewer).toHaveCount(0);
  // Back to Make: the steps come back.
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Make' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What will it be?');
  await expect(page.locator('.nav')).toBeVisible();
  await noSideScroll(page);
  expect(errors).toEqual([]);
});

test('Simple Gallery: filters, search, sort, a viewer you can swipe, play all videos, select many to delete', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await standIns(page);
  const at = (d: number) => new Date(Date.UTC(2026, 10, d)).toISOString();
  let items = [
    { id: 'p1', kind: 'image', prompt: 'A red fox in snow', url: 'https://cdn.test/fox.png', createdAt: at(5), maker: 'qwen' },
    { id: 'v1', kind: 'video', prompt: 'A dancer on a roof at dusk', url: 'https://cdn.test/dance.mp4', thumbUrl: 'https://cdn.test/d.png', createdAt: at(4), maker: 'ltx' },
    { id: 'l1', kind: 'video', prompt: 'Neon koi in the rain', url: 'https://cdn.test/koi.mp4', thumbUrl: 'https://cdn.test/k.png', createdAt: at(3), lab: true, source: 'lab' },
    { id: 'p2', kind: 'image', prompt: 'A quiet lake at dawn', url: 'https://cdn.test/lake.png', createdAt: at(2), nsfw: true },
    ...Array.from({ length: 120 }, (_, i) => ({ id: `b${i}`, kind: 'image', prompt: `Old take ${i}`, url: 'https://cdn.test/old.png', createdAt: at(1) })),
  ];
  const posts: unknown[] = [];
  await page.route(`${SITE}/api/gallery`, async (route) => {
    if (route.request().method() === 'POST') {
      const b = route.request().postDataJSON();
      posts.push(b);
      if (b.action === 'delete') items = items.filter((x) => x.id !== b.id);
      return route.fulfill({ json: { ok: true } });
    }
    return route.fulfill({ json: { configured: true, items } });
  });
  // A real short video, so the player plays it (and nothing errors).
  const clip = readFileSync(fileURLToPath(new URL('./fixtures/gallery/clip.webm', import.meta.url)));
  await page.route('https://cdn.test/*.mp4', (route) => route.fulfill({ contentType: 'video/webm', body: clip }));
  page.on('dialog', (d) => void d.accept());
  await page.goto(`${SITE}/lite#gallery`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your gallery');
  const tiles = page.locator('.tile[data-gview]');
  // A screenful first (90 of 124), more as you scroll.
  await expect(tiles).toHaveCount(90);
  await page.locator('#gmore').scrollIntoViewIfNeeded();
  await expect(tiles).toHaveCount(124);
  // The NSFW one is blurred until Show NSFW.
  await expect(page.locator('.tile[data-gview="p2"]')).toHaveClass(/nsfw/);

  // Filters, search and sort.
  const show = page.getByRole('group', { name: 'Show' });
  await show.getByRole('button', { name: 'Videos' }).click();
  await expect(tiles).toHaveCount(2);
  await show.getByRole('button', { name: 'Lab' }).click();
  await expect(tiles).toHaveCount(1);
  await show.getByRole('button', { name: 'All' }).click();
  await page.getByRole('searchbox', { name: 'Search your prompts' }).fill('FOX snow');
  await expect(tiles).toHaveCount(1);
  await expect(page.getByRole('searchbox', { name: 'Search your prompts' })).toBeFocused();
  await page.getByRole('searchbox', { name: 'Search your prompts' }).fill('');
  await page.getByRole('group', { name: 'Sort' }).getByRole('button', { name: 'Oldest' }).click();
  await expect(tiles.first()).toHaveAttribute('data-gview', /^b/);
  await page.getByRole('group', { name: 'Sort' }).getByRole('button', { name: 'Newest' }).click();
  await expect(tiles.first()).toHaveAttribute('data-gview', 'p1');
  await noSideScroll(page);
  await page.screenshot({ path: info.outputPath('simple-gallery.png') });

  // The viewer: next and previous (a swipe does the same), use the prompt in Make.
  await tiles.first().click();
  const viewer = page.getByRole('dialog', { name: 'Your gallery' });
  await expect(viewer).toContainText('A red fox in snow');
  await expect(viewer).toContainText('1 of 124');
  await viewer.getByRole('button', { name: 'Next →' }).click();
  await expect(viewer).toContainText('A dancer on a roof at dusk');
  await viewer.getByRole('button', { name: '← Previous' }).click();
  await expect(viewer).toContainText('A red fox in snow');
  await viewer.getByRole('button', { name: 'Close' }).click();

  // Play all videos: one after another, with only Pause and Exit.
  await page.getByRole('button', { name: 'Play all videos' }).click();
  await expect(page.locator('#pa video')).toHaveAttribute('src', 'https://cdn.test/dance.mp4');
  await expect(page.locator('#pa button')).toHaveText(['Pause', 'Exit']);
  await page.locator('#pa video').evaluate((v) => v.dispatchEvent(new Event('ended')));
  await expect(page.locator('#pa video')).toHaveAttribute('src', 'https://cdn.test/koi.mp4');
  await page.getByRole('button', { name: 'Exit' }).click();
  await expect(page.locator('#pa')).toHaveCount(0);

  // Select many, delete them (after asking).
  await page.getByRole('button', { name: 'Select' }).click();
  await page.locator('.tile[data-gview="b0"]').click();
  await page.locator('.tile[data-gview="b1"]').click();
  await expect(page.locator('.tile.sel')).toHaveCount(2);
  await page.getByRole('button', { name: 'Delete 2' }).click();
  await expect.poll(() => posts).toEqual([{ action: 'delete', id: 'b0' }, { action: 'delete', id: 'b1' }]);
  await expect(page.locator('.tile[data-gview="b0"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Simple Live: pick a maker that fits the card, load one, watch the video as it is made, change the words, save the last 10 s, stop', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const { calls, loaded } = await standIns(page, { on: true });
  const sent: Record<string, unknown>[] = [];
  const FRAME = `data:image/png;base64,${PNG.toString('base64')}`;
  await page.routeWebSocket(`${MACHINE.replace('https', 'wss')}/_orbit/live/video`, (ws) => {
    ws.onMessage((raw) => {
      const m = JSON.parse(String(raw));
      sent.push(m);
      if (m.type === 'start') {
        ws.send(JSON.stringify({ type: 'state', state: 'loading', maker: m.maker, source: m.source }));
        ws.send(JSON.stringify({ type: 'state', state: 'live', maker: m.maker, source: m.source }));
        for (let i = 0; i < 3; i++) ws.send(JSON.stringify({ type: 'frame', image: FRAME, ms: 90 }));
      }
      if (m.type === 'save') ws.send(JSON.stringify({ type: 'saved', item: { id: 'live1', kind: 'video' } }));
      if (m.type === 'stop') ws.send(JSON.stringify({ type: 'state', state: 'stopped' }));
    });
  });
  await page.goto(`${SITE}/lite#live`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Watch it as it is made');
  // Every live maker, with what each needs: Helios is too big for this card; the first ready one is picked.
  const pick = page.getByRole('radiogroup', { name: 'Live maker' });
  await expect(pick.getByRole('radio')).toHaveText([/Helios 14B.*needs 80 GB/, /Krea Realtime.*tap to load/, /LongLive.*ready/, /Waypoint.*ready/]);
  await expect(pick.getByRole('radio', { name: /Helios/ })).toBeDisabled();
  await expect(pick.getByRole('radio', { name: /LongLive/ })).toHaveAttribute('aria-checked', 'true');

  // Not loaded yet: one tap loads it first.
  await pick.getByRole('radio', { name: /Krea Realtime/ }).click();
  await expect(page.getByTestId('live-maker')).toContainText('not loaded on this machine yet');
  await page.getByRole('button', { name: 'Load Krea Realtime' }).click();
  await expect.poll(() => calls.find((c) => c.path === 'machine:/_orbit/studio/makers/load')?.body).toEqual({ id: 'live-krea', first: true });
  loaded(['qwen', 'h3-max', 'live-krea', 'live-longlive', 'live-waypoint']);
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Gallery' }).click();
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Live' }).click();
  await expect(pick.getByRole('radio', { name: /Krea Realtime/ })).toContainText('ready');

  // LongLive: words; it plays as it is made.
  await pick.getByRole('radio', { name: /LongLive/ }).click();
  await page.getByLabel('What to see').fill('A slow drone shot over a neon city in the rain');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('img', { name: 'Live video' })).toHaveAttribute('src', FRAME);
  await expect(page.getByRole('status')).toContainText('Live');
  expect(sent[0]).toEqual({ type: 'start', maker: 'live-longlive', source: 'text', prompt: 'A slow drone shot over a neon city in the rain' });
  await noSideScroll(page);
  await page.screenshot({ path: info.outputPath('simple-live.png') });

  await page.getByLabel('What to see').fill('The same city at dawn, fog rolling in');
  await page.getByRole('button', { name: 'Change the words' }).click();
  await expect.poll(() => sent.at(-1)).toEqual({ type: 'prompt', prompt: 'The same city at dawn, fog rolling in' });
  await page.getByRole('button', { name: 'Save the last 10 s' }).click();
  await expect(page.getByText('Saved to your gallery.')).toBeVisible();
  // Leaving Live stops it (it holds the whole graphics card).
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Make' }).click();
  await expect.poll(() => sent.at(-1)).toEqual({ type: 'stop' });
  expect(errors).toEqual([]);
});

test('Simple Live: walk into a picture with Waypoint: pick the picture, hold the arrows, run, look around', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await standIns(page, { on: true });
  const sent: Record<string, unknown>[] = [];
  const FRAME = `data:image/png;base64,${PNG.toString('base64')}`;
  await page.routeWebSocket(`${MACHINE.replace('https', 'wss')}/_orbit/live/video`, (ws) => {
    ws.onMessage((raw) => {
      const m = JSON.parse(String(raw));
      sent.push(m);
      if (m.type === 'start') {
        ws.send(JSON.stringify({ type: 'state', state: 'live', maker: m.maker, source: m.source }));
        for (let i = 0; i < 3; i++) ws.send(JSON.stringify({ type: 'frame', image: FRAME }));
      }
    });
  });
  await page.goto(`${SITE}/lite#live`);
  await page.getByRole('radiogroup', { name: 'Live maker' }).getByRole('radio', { name: /Waypoint/ }).click();
  await expect(page.getByLabel('What to see')).toHaveCount(0);
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Pick the picture to walk into first.');
  // From the gallery: its pictures to tap.
  await page.getByRole('button', { name: 'From your gallery' }).click();
  await page.getByRole('button', { name: 'a red fox' }).click();
  await expect(page.getByRole('img', { name: 'Start picture' })).toBeVisible();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect.poll(() => sent[0]?.type).toBe('start');
  expect(sent[0]).toMatchObject({ type: 'start', maker: 'live-waypoint', source: 'world', prompt: '' });
  expect(String(sent[0].image)).toMatch(/^data:image\/jpeg;base64,/);
  await expect(page.getByRole('img', { name: 'Live video' })).toHaveAttribute('src', FRAME);
  const walk = page.getByLabel('Walk');
  await expect(walk.getByRole('button')).toHaveText(['↑', '←', '↓', '→', 'Run', 'Jump']);
  await noSideScroll(page);
  await page.screenshot({ path: info.outputPath('simple-walk.png') });
  // Hold forward: the key goes up while it is held; Run adds shift; letting go stops.
  await walk.getByRole('button', { name: 'Run' }).click();
  await walk.getByRole('button', { name: 'Forward' }).dispatchEvent('pointerdown');
  await expect.poll(() => sent.filter((m) => m.type === 'control').at(-1)).toMatchObject({ type: 'control', keys: ['w', 'shift'] });
  await page.dispatchEvent('body', 'pointerup');
  await walk.getByRole('button', { name: 'Run' }).click();
  await expect.poll(() => sent.filter((m) => m.type === 'control').at(-1)?.keys).toEqual([]);
  // Drag the picture to look around.
  await page.getByRole('img', { name: 'Live video' }).scrollIntoViewIfNeeded();
  const box = (await page.getByRole('img', { name: 'Live video' }).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => (sent.filter((m) => m.type === 'control').at(-1)?.look as number[] | undefined)?.[0] ?? 0).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

// ---- the iPhone keyboard, from the Home Screen (iOS 26: no Safari version in the user agent)

const HOME_SCREEN_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
/** A stand-in for the visual viewport, so a test can raise and lower "the keyboard". */
async function fakeKeyboard(page: Page) {
  await page.addInitScript((ua) => {
    Object.defineProperty(navigator, 'userAgent', { get: () => ua });
    const vv = new EventTarget() as EventTarget & { height: number; width: number; offsetTop: number; offsetLeft: number; scale: number };
    vv.height = window.innerHeight;
    vv.width = window.innerWidth;
    vv.offsetTop = 0;
    vv.offsetLeft = 0;
    vv.scale = 1;
    Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => vv });
    (window as unknown as { keyboardUp: (h: number) => void }).keyboardUp = (h: number) => {
      vv.height = window.innerHeight - h;
      vv.dispatchEvent(new Event('resize'));
    };
  }, HOME_SCREEN_UA);
}

test('Simple on the iPhone keyboard (Home Screen): what you type and its buttons stay above the keyboard and the bar iOS floats over it', async ({ page }, info) => {
  test.skip(!/iphone/.test(info.project.name), 'the iPhone keyboard');
  await fakeKeyboard(page);
  await standIns(page, { on: true });
  await page.goto(`${SITE}/lite`);
  await page.getByRole('radio', { name: /A picture/ }).click();
  await page.getByRole('button', { name: 'Describe it →' }).click();
  const box = page.getByRole('textbox', { name: 'Describe it' });
  await box.focus();
  // The iPhone 14 Pro Max's keyboard with its suggestions: about 336 points tall upright, 200 sideways.
  const keyboard = info.project.name.includes('landscape') ? 200 : 336;
  await page.evaluate((h) => (window as unknown as { keyboardUp: (h: number) => void }).keyboardUp(h), keyboard);
  // The step buttons step aside; the page knows how much is covered (keyboard + the floating bar).
  await expect(page.locator('html')).toHaveClass(/kb/);
  await expect(page.locator('.nav')).toBeHidden();
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--kb').trim())).toBe(`${keyboard + 76}px`);
  // What you type is above both, its buttons under it too.
  const seen = await page.evaluate((h) => window.innerHeight - h - 76, keyboard);
  await expect.poll(async () => (await box.boundingBox())!.y + (await box.boundingBox())!.height).toBeLessThanOrEqual(seen);
  await expect.poll(async () => (await box.boundingBox())!.y).toBeGreaterThanOrEqual(0);
  await page.screenshot({ path: info.outputPath('simple-keyboard.png') });

  // The keyboard goes: the step buttons come back.
  await page.evaluate(() => (window as unknown as { keyboardUp: (h: number) => void }).keyboardUp(0));
  await box.blur();
  await expect(page.locator('html')).not.toHaveClass(/kb/);
  await expect(page.locator('.nav')).toBeVisible();

  // A chat message at the AI Center: the box and Send stay above the keyboard.
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'AI Center' }).click();
  const chat = page.getByRole('textbox', { name: 'Message' });
  await chat.focus();
  await page.evaluate((h) => (window as unknown as { keyboardUp: (h: number) => void }).keyboardUp(h), keyboard);
  await expect.poll(async () => { const b = (await chat.boundingBox())!; return b.y + b.height; }).toBeLessThanOrEqual(seen);
  await expect.poll(async () => (await chat.boundingBox())!.y).toBeGreaterThanOrEqual(0);
  // Upright there is room for Send too (sideways Enter sends: there is barely room for the box).
  if (seen > 200) await expect.poll(async () => { const b = (await page.getByRole('button', { name: 'Send' }).boundingBox())!; return b.y + b.height; }).toBeLessThanOrEqual(seen);
});

test('Simple inside Orbit (in a frame): no button back to Orbit, it is already there', async ({ page }) => {
  await standIns(page);
  await page.goto(`${SITE}/lite`);
  await expect(page.getByLabel('AI machine').getByRole('link', { name: 'Orbit' })).toBeVisible();
  await page.route(`${SITE}/frame`, (route) => route.fulfill({ contentType: 'text/html', body: `<!doctype html><iframe src="${SITE}/lite" title="Simple" style="width:100%;height:90vh;border:0"></iframe>` }));
  await page.goto(`${SITE}/frame`);
  const inside = page.frameLocator('iframe[title="Simple"]');
  await expect(inside.getByLabel('AI machine')).toContainText('off');
  await expect(inside.getByRole('link', { name: 'Orbit' })).toHaveCount(0);
});

test('Style: a product video sent or from the gallery, a look from tiles, words and a photo, saved, then restyled at its best', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const { calls } = await standIns(page, { on: true });
  await page.goto(`${SITE}/lite#style`);
  const pane = page.getByTestId('style');
  await expect(pane.getByRole('heading', { level: 1 })).toHaveText('Style Changer');
  await expect(page.locator('#tabs a[data-tab="style"]')).toHaveAttribute('aria-current', 'page');
  // The steps at the bottom are Make's only.
  await expect(page.locator('.nav')).toBeHidden();

  // A video from the gallery, then one sent from the phone instead.
  await pane.getByRole('button', { name: 'From your gallery' }).click();
  await pane.getByRole('button', { name: 'a dancer on a roof' }).click();
  await expect(pane.locator('.chip[aria-pressed="true"]')).toHaveText('a dancer on a roof');
  await pane.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(pane.getByText('Film it now')).toBeVisible();
  await page.locator('#styfile').setInputFiles({ name: 'sneaker.mp4', mimeType: 'video/mp4', buffer: Buffer.from('fake video') });
  await expect(pane.locator('.chip[aria-pressed="true"]')).toHaveText('sneaker.mp4');
  expect(calls.some((c) => c.path === 'machine:/_orbit/studio/uploads')).toBe(true);
  await pane.getByLabel('What’s the product?').fill('a white sneaker');

  // The look: a tile, your words, and a photo's look read in words.
  await pane.getByRole('radio', { name: /Neon night/ }).click();
  await expect(pane.getByRole('radio', { name: /Neon night/ })).toHaveAttribute('aria-checked', 'true');
  await pane.getByLabel('In your words').fill('rain on glass');
  await page.locator('#styphoto').setInputFiles({ name: 'mood.png', mimeType: 'image/png', buffer: PNG });
  await expect(pane.getByLabel('The photo’s look in words')).toHaveValue('warm dusk light, soft haze, film grain');
  await expect(pane.locator('.sum')).toContainText('Neon night + your words + a photo’s look');

  // Saved as one of your styles: it becomes the look picked.
  await pane.getByLabel('Save this look').fill('Neon rain');
  await pane.getByRole('button', { name: 'Save to my styles' }).click();
  const mine = pane.getByRole('radiogroup', { name: 'Your styles' });
  await expect(mine.getByRole('radio', { name: /Neon rain/ })).toHaveAttribute('aria-checked', 'true');
  const save = calls.filter((c) => c.path === '/api/styles' && (c.body as { action?: string })?.action === 'save').at(-1)!.body as { saved: { name: string; prompt: string }[] };
  expect(save.saved[0]).toMatchObject({ name: 'Neon rain', prompt: 'a neon cyberpunk night; rain on glass; warm dusk light, soft haze, film grain' });

  // Made: Wan VACE's restyle at its best, the product first.
  await pane.getByRole('button', { name: 'Restyle my video' }).click();
  await expect.poll(() => calls.find((c) => c.path === 'machine:/_orbit/studio/jobs')?.body).toMatchObject({ kind: 'video', maker: 'vace', task: 'restyle', quality: 'best', videoUpload: 'vid1' });
  const sent = calls.find((c) => c.path === 'machine:/_orbit/studio/jobs')!.body as { prompt: string };
  expect(sent.prompt).toBe(
    'A product video of a white sneaker. Keep the product recognisable: the same shape, proportions, logo and colours, sharp and in focus. Restyle the whole video as a neon cyberpunk night; rain on glass; warm dusk light, soft haze, film grain. Smooth, steady motion, polished advert quality.',
  );
  await expect(pane.getByText('Done. It’s in your gallery too.')).toBeVisible({ timeout: 10_000 });
  await expect(pane.locator('.out video')).toHaveCount(1);
  await noSideScroll(page);
  expect(errors).toEqual([]);
});

test('Style: OmniWeaving can be put on the download list while the machine is off; best look stays the default', async ({ page }) => {
  const { calls } = await standIns(page);
  await page.goto(`${SITE}/lite#style`);
  const pane = page.getByTestId('style');
  await expect(pane.getByRole('radio', { name: /Best look/ })).toHaveAttribute('aria-checked', 'true');
  await pane.getByRole('radio', { name: /OmniWeaving/ }).click();
  await expect(pane.getByText(/Not licensed in the EU, UK or South Korea/)).toBeVisible();
  await expect(pane.getByText(/nothing is started or billed by this/)).toBeVisible();
  await pane.getByRole('button', { name: 'Download it at next start' }).click();
  await expect.poll(() => calls.find((c) => c.path === '/api/ai' && (c.body as { action?: string })?.action === 'first')?.body).toEqual({ action: 'first', makers: ['h3-beta6', 'omniweaving'] });
  await expect(pane.getByText('OmniWeaving will download the next time your AI machine starts. Nothing is running or billed now.')).toBeVisible();
  expect(calls.some((c) => (c.body as { action?: string })?.action === 'start')).toBe(false);
  await pane.getByRole('button', { name: 'Take it off the list' }).click();
  await expect(pane.getByRole('button', { name: 'Download it at next start' })).toBeVisible();
  await noSideScroll(page);
});

test('Style: with the machine on and OmniWeaving not on it yet, Restyle waits for it', async ({ page }) => {
  await standIns(page, { on: true });
  await page.goto(`${SITE}/lite#style`);
  const pane = page.getByTestId('style');
  await pane.getByRole('radio', { name: /OmniWeaving/ }).click();
  await expect(pane.getByText('OmniWeaving arrives on your AI machine the next time it restarts.')).toBeVisible();
  await expect(pane.getByRole('button', { name: 'Restyle my video' })).toBeDisabled();
  await noSideScroll(page);
});
