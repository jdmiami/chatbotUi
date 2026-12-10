import { expect, test, type Page } from '@playwright/test';
import { expectNoHorizontalOverflow, openApp, openIndex } from './helpers';
import { mockAi } from './aiMocks';

// The Style Changer: a product video (sent, filmed or from the gallery), a look (tiles, your words, a
// photo's look, your saved ones), then Wan VACE restyles it at its best on the AI machine.

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const PRESETS = [
  { id: 'studio', name: 'Clean studio', blurb: 'White sweep, soft light', prompt: 'a clean commercial studio shot', colors: ['#f4f2ee', '#c9c4bb'] },
  { id: 'luxury', name: 'Luxury', blurb: 'Black, gold, glossy', prompt: 'a luxury advert, deep black background', colors: ['#1a1510', '#b8913a'] },
  { id: 'anime', name: 'Anime', blurb: 'Hand-drawn, bright', prompt: 'a bright anime style', colors: ['#ff8a5c', '#5c7cff'] },
];

async function mockStyle(page: Page, opts: { vace?: 'ready' | 'missing'; omni?: 'ready' | 'missing' | 'needsToken' } = {}) {
  const posts: { url: string; body: Record<string, unknown> | null }[] = [];
  let saved: Record<string, unknown>[] = [{ id: 'my-old', name: 'Our brand', prompt: 'teal and coral, soft daylight', colors: ['#0f4c5c', '#ff7f6b'] }];
  let installed = opts.vace !== 'missing';
  let wanted = false;
  let polls = 0;
  await page.route('**/api/styles', async (route) => {
    const req = route.request();
    if (req.method() === 'GET') return route.fulfill({ json: { presets: PRESETS, saved, configured: true } });
    const body = req.postDataJSON() as Record<string, unknown>;
    posts.push({ url: '/api/styles', body });
    if (body.action === 'look') return route.fulfill({ json: { look: 'warm dusk light, soft haze, film grain' } });
    saved = body.saved as Record<string, unknown>[];
    return route.fulfill({ json: { saved } });
  });
  await page.route('**/fake-ai/_orbit/studio/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url()).pathname.replace('/fake-ai', '');
    if (url === '/_orbit/studio/uploads') {
      posts.push({ url, body: { type: req.headers()['content-type'] } });
      return route.fulfill({ json: { id: 'up1', kind: 'video', size: 10 } });
    }
    const body = req.postData() ? (JSON.parse(req.postData()!) as Record<string, unknown>) : null;
    if (req.method() !== 'GET') posts.push({ url, body });
    const vace = () => ({ id: 'vace', kind: 'videoedit', name: 'Wan VACE', blurb: '', for: null, twoImages: false, needs: ['video'], tasks: ['replace', 'restyle', 'extend', 'motion'], builtIn: false, wanted: wanted || installed, installed, size: 1, percent: installed ? 100 : 40 });
    const omniMaker = () => ({ ...vace(), id: 'omniweaving', name: 'OmniWeaving', tasks: ['restyle'], installed: opts.omni === 'ready', wanted: false, percent: 0, gated: true, needsToken: opts.omni === 'needsToken', size: 74508222935 });
    if (url === '/_orbit/studio/makers') return route.fulfill({ json: { makers: opts.omni ? [vace(), omniMaker()] : [vace()] } });
    if (url === '/_orbit/studio/makers/load') {
      wanted = true;
      return route.fulfill({ json: { makers: [vace()] } });
    }
    if (url === '/_orbit/studio/items')
      return route.fulfill({ json: { items: [{ id: 'vid7', kind: 'video', prompt: 'the sneaker on a turntable', url: '/fake-ai/_orbit/studio/file/vid7', thumbUrl: '/fake-ai/_orbit/studio/file/pic7', seconds: 5, createdAt: new Date().toISOString() }] } });
    if (url === '/_orbit/studio/jobs') return route.fulfill({ json: { id: 'j1', kind: 'video', prompt: String(body?.prompt ?? ''), status: 'queued', progress: 0, position: 2, etaSeconds: 400, error: null, createdAt: new Date().toISOString(), item: null } });
    if (url === '/_orbit/studio/jobs/j1') {
      polls += 1;
      const done = polls > 1;
      return route.fulfill({
        json: {
          id: 'j1',
          kind: 'video',
          prompt: 'x',
          status: done ? 'done' : 'running',
          progress: done ? 100 : 45,
          position: 0,
          error: null,
          createdAt: new Date().toISOString(),
          item: done ? { id: 'out1', kind: 'video', prompt: 'restyled', url: '/fake-ai/_orbit/studio/file/out1', createdAt: new Date().toISOString() } : null,
        },
      });
    }
    if (url.startsWith('/_orbit/studio/file/')) return route.fulfill({ contentType: 'image/png', body: PNG });
    return route.fulfill({ status: 404, json: { error: 'not here' } });
  });
  return posts;
}

async function openStyle(page: Page) {
  await page.addInitScript(() => {
    if (!localStorage.getItem('orbit:shell:v1'))
      localStorage.setItem('orbit:shell:v1', JSON.stringify({ state: { settings: { orb: false, motion: 'reduce', motionPicked: true, introSeen: true } }, version: 0 }));
  });
  await page.goto('/');
  // The Style Changer is part of Make: "A restyle" on its first step.
  await page.getByRole('main', { name: 'Home' }).getByRole('button', { name: 'Open Make' }).click();
  const make = page.locator('.app-window[data-app="make"]');
  await make.getByRole('button', { name: /^A restyle/ }).click();
  const app = make.getByTestId('style');
  await expect(app).toBeVisible();
  return app;
}

test('Restyle a video is part of Make: Back returns to the steps, and asking for the Style Changer elsewhere opens it there', async ({ page }) => {
  await page.route(/\/api\/styles(\?.*)?$/, (r) => r.fulfill({ json: { configured: true, presets: [], saved: [] } }));
  const app = await openStyle(page);
  const make = page.locator('.app-window[data-app="make"]');
  await make.getByRole('button', { name: 'Back to making' }).click();
  await expect(app).toBeHidden();
  await expect(make.getByRole('radiogroup', { name: 'What to make' })).toBeVisible();
  // No separate app any more: the Index lists Make only, and the home's Make opens Make straight away.
  await page.getByRole('button', { name: /^Index/ }).click();
  const index = page.getByRole('dialog', { name: 'Index' });
  await expect(index.locator('.o5-index-list').getByRole('button', { name: /Style Changer/ })).toHaveCount(0);
  await expect(index.locator('.o5-index-list').getByRole('button', { name: /Make/ }).first()).toContainText('restyles');
  await page.keyboard.press('Escape');
  // An old link (?open=style) still lands on it, inside Make.
  await page.goto('/?open=style');
  await expect(page.locator('.app-window[data-app="make"]').getByTestId('style')).toBeVisible();
  await expect(page.locator('.app-window[data-app="style"]')).toHaveCount(0);
  // Handled once: Make closed and opened again later lands on the steps, not on the restyle.
  const index2 = await openIndex(page);
  await index2.getByRole('button', { name: 'Close Make' }).click();
  await expect(page.locator('.app-window[data-app="make"]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  const again = await openApp(page, 'make');
  await expect(again.getByRole('radiogroup', { name: 'What to make' })).toBeVisible();
  await expect(again.getByTestId('style')).toHaveCount(0);
});

test('Style Changer: a video, a look from a tile, your words and a photo, saved, then restyled at its best', async ({ page }) => {
  await mockAi(page, 'on');
  const posts = await mockStyle(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const app = await openStyle(page);

  await expect(app.getByRole('heading', { name: 'Style Changer' })).toBeVisible();
  // Your saved look and the ready-made ones, as tiles.
  await expect(app.getByRole('radiogroup', { name: 'Your styles' }).getByRole('radio')).toHaveCount(1);
  await expect(app.getByRole('radiogroup', { name: 'Ready-made looks' }).getByRole('radio')).toHaveCount(3);

  // The video: from your gallery; filming is offered too.
  await expect(app.getByRole('button', { name: 'Film it now' })).toBeVisible();
  await app.getByRole('button', { name: 'From your gallery' }).click();
  await app.getByRole('button', { name: 'Use: the sneaker on a turntable' }).click();
  await expect(app.getByText('From your gallery.')).toBeVisible();
  await app.getByLabel('What’s the product?').fill('a white sneaker');

  // The look: a tile, your words, a photo's look.
  await app.getByRole('radio', { name: /Luxury/ }).click();
  await expect(app.getByRole('radio', { name: /Luxury/ })).toHaveAttribute('aria-checked', 'true');
  await app.getByLabel('The look in your words').fill('gold dust in the air');
  await app.getByLabel('Photo to copy the look of').setInputFiles({ name: 'mood.png', mimeType: 'image/png', buffer: PNG });
  // Orbit's text boxes may be plain boxes rather than textareas: read whichever it is.
  const look = app.getByLabel('The photo’s look in words');
  await expect.poll(() => look.evaluate((el) => ('value' in el ? (el as HTMLTextAreaElement).value : el.textContent))).toBe('warm dusk light, soft haze, film grain');
  await expect(app.getByRole('list', { name: 'What will be made' })).toContainText('Luxury + your words + a photo’s look');

  // Saved: it joins your styles, picked.
  await app.getByLabel('Name this look').fill('Gold hour');
  await app.getByRole('button', { name: 'Save to my styles' }).click();
  const mine = app.getByRole('radiogroup', { name: 'Your styles' });
  await expect(mine.getByRole('radio')).toHaveCount(2);
  await expect(mine.getByRole('radio', { name: /Gold hour/ })).toHaveAttribute('aria-checked', 'true');
  const save = posts.filter((p) => p.url === '/api/styles' && p.body?.action === 'save').at(-1)!.body as { saved: Record<string, unknown>[] };
  expect(save.saved[0]).toMatchObject({ name: 'Gold hour', prompt: 'a luxury advert, deep black background; gold dust in the air; warm dusk light, soft haze, film grain', colors: ['#1a1510', '#b8913a'] });
  expect(save.saved[1]).toMatchObject({ id: 'my-old' });

  // Made at its best: Wan VACE's restyle, the product first, then the look.
  await app.getByRole('button', { name: 'Restyle my video' }).click();
  await expect
    .poll(() => posts.find((p) => p.url === '/_orbit/studio/jobs')?.body)
    .toEqual({
      kind: 'video',
      maker: 'vace',
      task: 'restyle',
      quality: 'best',
      videoItem: 'vid7',
      prompt:
        'A product video of a white sneaker. Keep the product recognisable: the same shape, proportions, logo and colours, sharp and in focus. Restyle the whole video as a luxury advert, deep black background; gold dust in the air; warm dusk light, soft haze, film grain. Smooth, steady motion, polished advert quality.',
    });
  await expect(app.getByText('2nd in line · about 7 min')).toBeVisible();
  await expect(app.getByText('Done. It’s in your gallery too.')).toBeVisible({ timeout: 15_000 });
  await expect(app.getByLabel('Your restyled video')).toBeVisible();

  // A saved look can go.
  await mine.locator('..').getByRole('button', { name: 'Remove Our brand' }).click();
  await expect(app.getByRole('radiogroup', { name: 'Your styles' }).getByRole('radio')).toHaveCount(1);
  await expectNoHorizontalOverflow(page);
  expect(errors).toEqual([]);
});

test('Style Changer: nothing is sent without a video and a look; the restyler is fetched first when missing', async ({ page }) => {
  await mockAi(page, 'on');
  const posts = await mockStyle(page, { vace: 'missing' });
  const app = await openStyle(page);
  await expect(app.getByText('The video restyler isn’t on your AI machine yet')).toBeVisible();
  await expect(app.getByRole('button', { name: 'Restyle my video' })).toBeDisabled();
  await app.getByRole('button', { name: 'Get it ready' }).click();
  await expect.poll(() => posts.find((p) => p.url === '/_orbit/studio/makers/load')?.body).toEqual({ id: 'vace', first: true });
  await expect(app.getByText('Getting the video restyler ready on your AI machine: 40%.')).toBeVisible();
  expect(posts.some((p) => p.url === '/_orbit/studio/jobs')).toBe(false);
  await expectNoHorizontalOverflow(page);
});

test('Style Changer: with the AI machine off, the looks are there and it offers to turn on', async ({ page }) => {
  await mockAi(page, 'off');
  await mockStyle(page);
  const app = await openStyle(page);
  await expect(app.getByRole('button', { name: 'Turn on the AI machine' })).toBeVisible();
  await expect(app.getByRole('radiogroup', { name: 'Ready-made looks' }).getByRole('radio')).toHaveCount(3);
  await expect(app.getByText('Adding a video sends it to your AI machine, so it needs to be on.')).toBeVisible();
  await app.getByRole('radio', { name: /Anime/ }).click();
  await app.getByRole('button', { name: 'Restyle my video' }).click();
  await expect(app.getByRole('alert')).toHaveText('Turn the AI machine on first (at the top).');
  await expectNoHorizontalOverflow(page);
});

test('Style Changer: OmniWeaving goes on the download list while the AI machine is off, and nothing is turned on', async ({ page }) => {
  await mockAi(page, 'off');
  let first: string[] = ['h3-beta6'];
  const asked: Record<string, unknown>[] = [];
  // Later routes win: the site's "first" picks (what the machine loads when it next starts).
  await page.route('**/api/ai', async (route) => {
    const req = route.request();
    if (req.method() === 'POST') {
      const body = req.postDataJSON() as { action?: string; makers?: string[] };
      asked.push(body);
      if (body.action === 'first') first = body.makers ?? [];
    }
    await route.fulfill({ json: { state: 'off', costPerHour: null, models: [], idle: null, autoOffMinutes: 60, tier: 'standard', tiers: [], picks: { library: [], first } } });
  });
  await mockStyle(page);
  const app = await openStyle(page);

  // Best look is the default; nothing about OmniWeaving is shown until it is picked.
  await expect(app.getByRole('radio', { name: /Best look/ })).toBeChecked();
  await expect(app.getByTestId('style-omni-list')).toHaveCount(0);
  await app.getByRole('radio', { name: /OmniWeaving/ }).check();
  const list = app.getByTestId('style-omni-list');
  await expect(list.getByText(/nothing is started or billed by this/)).toBeVisible();
  await expect(app.getByText(/Not licensed in the EU, UK or South Korea/)).toBeVisible();
  await list.getByRole('button', { name: 'Download it at next start' }).click();
  await expect.poll(() => asked.find((b) => b.action === 'first')).toEqual({ action: 'first', makers: ['h3-beta6', 'omniweaving'] });
  await expect(list.getByText('OmniWeaving will download the next time your AI machine starts. Nothing is running or billed now.')).toBeVisible();
  expect(asked.some((b) => b.action === 'start')).toBe(false);
  // Changed its mind: off the list again.
  await list.getByRole('button', { name: 'Take it off the list' }).click();
  await expect.poll(() => first).toEqual(['h3-beta6']);
  await expectNoHorizontalOverflow(page);
});

test('Style Changer: with the machine on, OmniWeaving is fetched first, then restyles with its own maker', async ({ page }) => {
  await mockAi(page, 'on');
  const posts = await mockStyle(page, { omni: 'missing' });
  const app = await openStyle(page);
  await app.getByRole('radio', { name: /OmniWeaving/ }).check();
  await expect(app.getByText('OmniWeaving isn’t on your AI machine yet')).toBeVisible();
  await expect(app.getByRole('button', { name: 'Restyle my video' })).toBeDisabled();
  await app.getByRole('button', { name: 'Get it ready' }).click();
  await expect.poll(() => posts.find((p) => p.url === '/_orbit/studio/makers/load')?.body).toEqual({ id: 'omniweaving', first: true });
  expect(posts.some((p) => p.url === '/_orbit/studio/jobs')).toBe(false);
  await expectNoHorizontalOverflow(page);
});

test('Style Changer: with OmniWeaving installed it is sent as the maker', async ({ page }) => {
  await mockAi(page, 'on');
  const posts = await mockStyle(page, { omni: 'ready' });
  const app = await openStyle(page);
  await app.getByRole('radio', { name: /OmniWeaving/ }).check();
  await app.getByRole('button', { name: 'From your gallery' }).click();
  await app.getByRole('button', { name: 'Use: the sneaker on a turntable' }).click();
  await app.getByRole('radio', { name: /Anime/ }).click();
  await app.getByRole('button', { name: 'Restyle my video' }).click();
  await expect.poll(() => posts.find((p) => p.url === '/_orbit/studio/jobs')?.body).toMatchObject({ kind: 'video', maker: 'omniweaving', task: 'restyle', quality: 'best', videoItem: 'vid7' });
});
