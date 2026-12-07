import { expect, test, type Page } from '@playwright/test';
import { expectNoHorizontalOverflow } from './helpers';
import { mockAi } from './aiMocks';

// The Writer: the Lab's prompt writer on its own page. Check it works, test it, steer it with your words
// (highlighted in every prompt), scan and rewrite the line, and pick words from the ones you use most.

const labState = () => ({
  kind: 'multiply',
  enabled: true,
  mix: 'videos',
  writerReady: true,
  writing: false,
  writer: { state: 'ready', model: 'heretic' },
  yours: { pictures: 1, videos: 3 },
  makers: { picture: null, clip: { id: 'ltx', name: 'LTX 10Eros' } },
  making: null,
  keywords: ['neon', 'rain'],
  never: ['blood'],
  steer: true,
  queue: [
    { id: 'q1', prompt: 'A lone astronaut walks through neon rain, anamorphic', kind: 'clip', maker: 'ltx', by: 'own', keywords: ['neon', 'rain'] },
    { id: 'q2', prompt: 'Fog rolls through pines as the camera glides low', kind: 'clip', maker: 'ltx', by: 'site' },
    { id: 'q3', prompt: 'My own: a red door opens onto a neon sea', kind: 'clip', maker: 'ltx', by: 'you' },
  ],
  madeLastHour: 2,
  maxPerHour: 60,
  lastError: null,
  records: [],
});

const writerInfo = () => ({
  writer: { state: 'ready', model: 'heretic', gpu: 'RTX 3090', pricePerHour: 0.2 },
  siteWriter: true,
  writing: false,
  keywords: ['neon', 'rain'],
  never: ['blood'],
  steer: true,
  rounds: [
    { at: new Date(Date.now() - 3 * 60_000).toISOString(), by: 'own', kind: 'clip', what: 'round', count: 10, ms: 41_000, keywords: ['neon', 'rain'], hits: 9 },
    { at: new Date(Date.now() - 60 * 60_000).toISOString(), by: 'site', kind: 'clip', what: 'round', count: 0, ms: 2000, error: 'The writer gave nothing new this time. Try again.' },
  ],
  queued: 3,
  queueMax: 60,
  refill: 30,
  learnsFrom: { own: 40, site: 12 },
  yours: [
    { id: 'y1', prompt: 'Slow dolly through a foggy forest at dawn, anamorphic, teal and orange', kind: 'clip', maker: 'ltx' },
    { id: 'y2', prompt: 'A lone astronaut eats noodles under neon signs, anamorphic', kind: 'clip', maker: 'ltx' },
    { id: 'y3', prompt: 'A lone astronaut on a rooftop at night, anamorphic, teal and orange', kind: 'clip', maker: 'ltx' },
    { id: 'y4', prompt: 'Portrait of a woman in neon rain, film grain', kind: 'picture', maker: 'krea-real' },
  ],
});

async function mockWriter(page: Page) {
  const posts: { url: string; body: Record<string, unknown> | null }[] = [];
  let lab = labState();
  let info = writerInfo();
  await page.route('**/fake-ai/_orbit/studio/lab**', async (route) => {
    const req = route.request();
    const url = new URL(req.url()).pathname.replace('/fake-ai', '');
    const body = req.postData() ? (JSON.parse(req.postData()!) as Record<string, unknown>) : null;
    if (req.method() !== 'GET') posts.push({ url, body });
    if (url === '/_orbit/studio/lab/writer/try') {
      return route.fulfill({ json: { prompts: ['A neon tram hums through rain at midnight', 'Rain-slick rooftops under a chrome moon'], kind: 'clip', by: 'own', ms: 4200, keywords: ['neon', 'rain'] } });
    }
    if (url.startsWith('/_orbit/studio/lab/writer')) {
      if (req.method() === 'POST' && body) {
        info = { ...info, ...(body as object) };
        lab = { ...lab, ...(body as object) };
      }
      return route.fulfill({ json: info });
    }
    if (url === '/_orbit/studio/lab/queue/q2/rewrite') lab = { ...lab, queue: lab.queue.map((q) => (q.id === 'q2' ? { ...q, prompt: 'Fog and neon rain roll through pines as the camera glides low', by: 'own', keywords: ['neon', 'rain'] } : q)) };
    if (url === '/_orbit/studio/lab/queue' && Array.isArray(body?.prompts)) lab = { ...lab, queue: [...(body!.prompts as string[]).map((p, i) => ({ id: `n${i}`, prompt: p, kind: 'clip', maker: 'ltx', by: 'own' })), ...lab.queue] };
    return route.fulfill({ json: lab });
  });
  return posts;
}

async function settle(page: Page) {
  await page.addInitScript(() => {
    if (!localStorage.getItem('orbit:shell:v1'))
      localStorage.setItem('orbit:shell:v1', JSON.stringify({ state: { settings: { orb: false, motion: 'reduce', motionPicked: true, introSeen: true } }, version: 0 }));
  });
}

async function openWriter(page: Page) {
  await settle(page);
  await page.goto('/');
  await page.getByRole('button', { name: /^Index/ }).click();
  await page.getByRole('dialog', { name: 'Index' }).locator('.o5-index-list').getByRole('button', { name: /Writer/ }).click();
  const w = page.locator('.app-window[data-app="writer"]').getByTestId('writer');
  await expect(w).toBeVisible();
  return w;
}

test('the Writer: is it working, your words lit up in every prompt, the words you use most', async ({ page }) => {
  await mockAi(page, 'on');
  await mockWriter(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const w = await openWriter(page);

  await expect(w.getByTestId('writer-status')).toContainText('On and writing');
  // Two machines: the writer's GPU is its own, with its price.
  await expect(w.getByTestId('writer-machine')).toContainText('On · RTX 3090 · $0.20/h · separate from your AI machine');
  await expect(w.getByTestId('writer-last')).toContainText('10 video prompts by your own writer, 9 with your words');
  // Your words light up, each in its own colour.
  const line = w.getByRole('list', { name: 'Up next' });
  await expect(line.getByRole('listitem')).toHaveCount(3);
  await expect(line.locator('mark.wr-mark', { hasText: 'neon' }).first()).toHaveAttribute('data-k', '0');
  await expect(line.locator('mark.wr-mark', { hasText: 'rain' }).first()).toHaveAttribute('data-k', '1');
  await expect(line.getByRole('listitem').nth(0)).toContainText('Your writer');
  await expect(line.getByRole('listitem').nth(2)).toContainText('You');
  // The words you use most, counted from your Make prompts.
  const cloud = w.getByTestId('writer-cloud');
  await expect(cloud.getByRole('button', { name: /^anamorphic 3$/ })).toBeVisible();
  await expect(cloud.getByRole('button', { name: /^neon 2$/ })).toBeDisabled();
  await expect(w.getByRole('list', { name: 'Phrases you repeat' })).toContainText('lone astronaut');
  // Every round, the failed one too.
  await expect(w.getByTestId('writer-rounds').getByRole('listitem')).toHaveCount(2);
  await expect(w.getByTestId('writer-rounds')).toContainText('Failed: The writer gave nothing new this time.');
  await expectNoHorizontalOverflow(page);
  expect(errors).toEqual([]);
});

test('the Writer: add a word, scan the line by your words, rewrite one, test it and add what it wrote', async ({ page }) => {
  await mockAi(page, 'on');
  const posts = await mockWriter(page);
  const w = await openWriter(page);

  // A word from your most-used ones, and one typed.
  await w.getByTestId('writer-cloud').getByRole('button', { name: /^astronaut 2$/ }).click();
  await expect.poll(() => posts.at(-1)).toEqual({ url: '/_orbit/studio/lab/writer', body: { keywords: ['neon', 'rain', 'astronaut'] } });
  await w.getByLabel('Build scenes around', { exact: true }).fill('chrome, slow motion');
  await w.locator('.wr-wordlist').first().getByRole('button', { name: 'Add' }).click();
  await expect.poll(() => posts.at(-1)?.body).toEqual({ keywords: ['neon', 'rain', 'astronaut', 'chrome', 'slow motion'] });
  await w.getByRole('list', { name: 'Ruled-out words' }).getByRole('button', { name: 'Remove blood' }).click();
  await expect.poll(() => posts.at(-1)?.body).toEqual({ never: [] });

  // Scan: only the ones with your words, or with one word picked, or by search.
  const line = w.getByRole('list', { name: 'Up next' });
  await w.getByRole('group', { name: 'Show', exact: true }).getByRole('button', { name: 'With my words' }).click();
  await expect(line.getByRole('listitem')).toHaveCount(2);
  await w.getByRole('group', { name: 'Show', exact: true }).getByRole('button', { name: 'Without' }).click();
  await expect(line.getByRole('listitem')).toHaveCount(1);
  await expect(line).toContainText('Fog rolls through pines');

  // Rewrite it around your words.
  await line.getByRole('button', { name: 'Rewrite' }).click();
  await line.getByRole('button', { name: 'Rewrite in my style' }).click();
  await expect.poll(() => posts.find((p) => p.url === '/_orbit/studio/lab/queue/q2/rewrite')?.body).toMatchObject({ keywords: ['neon', 'rain', 'astronaut', 'chrome', 'slow motion'] });
  await w.getByRole('group', { name: 'Show', exact: true }).getByRole('button', { name: 'All' }).click();
  await expect(line).toContainText('Fog and neon rain roll through pines');

  // The search narrows everything.
  await w.getByLabel('Search every prompt').fill('red door');
  await expect(line.getByRole('listitem')).toHaveCount(1);
  await w.getByLabel('Search every prompt').fill('');

  // Test it: nothing goes in the line until you add it.
  await w.getByRole('button', { name: 'Test the writer' }).click();
  const tried = w.getByTestId('writer-tried');
  await expect(tried).toContainText('2 written in 4 s by your own writer.');
  await expect(tried.locator('mark.wr-mark', { hasText: 'neon' })).toBeVisible();
  await tried.getByRole('button', { name: 'Add to the line' }).first().click();
  await expect.poll(() => posts.at(-1)).toEqual({ url: '/_orbit/studio/lab/queue', body: { prompts: ['A neon tram hums through rain at midnight'], kind: 'clip', by: 'own' } });
  await expect(line).toContainText('A neon tram hums through rain at midnight');
  await expectNoHorizontalOverflow(page);
});

test('the Writer opens from the Lab, and from a link', async ({ page }) => {
  await mockAi(page, 'on');
  await mockWriter(page);
  await settle(page);
  await page.goto('/');
  await page.getByRole('button', { name: /^Index/ }).click();
  await page.getByRole('dialog', { name: 'Index' }).locator('.o5-index-list').getByRole('button', { name: /Lab/ }).click();
  await page.locator('.app-window[data-app="lab"]').getByRole('button', { name: 'Open the Writer' }).click();
  await expect(page.locator('.app-window[data-app="writer"]').getByTestId('writer-status')).toContainText('On and writing');

  await page.goto('/?open=writer');
  await expect(page.locator('.app-window[data-app="writer"]').getByTestId('writer-status')).toContainText('On and writing');
  expect(new URL(page.url()).search).toBe('');
});

// A long GPU.ai list, as the site gives it: notes long enough to wrap on a phone.
const names = ['RTX 3080', 'RTX A4000', 'RTX 4000 Ada', 'RTX 4090', 'L4', 'A40', 'RTX A6000', 'L40S', 'RTX 6000 Ada', 'A100 80 GB', 'H100 PCIe', 'H100 SXM', 'H200', 'B200'];
const GPUS = {
  recommended: 'l40s',
  default: 'gpuai',
  options: names.map((name, i) => ({
    gpu: name.toLowerCase().replace(/\W+/g, '_'),
    name,
    memoryGb: [10, 16, 20, 24, 24, 48, 48, 48, 48, 80, 80, 80, 141, 180][i],
    pricePerHour: 0.12 + i * 0.31,
    region: 'us-central',
    free: [3, 12, 4, 22, 1, 9, 6, 58, 2, 15, 7, 8, 3, 1][i],
    fits: i < 3 ? 'no' : i < 9 ? 'some' : 'yes',
    note: i < 3 ? 'Too small for your makers' : i < 9 ? 'Pictures fast; H3 Max videos run slow (it does not fit whole) · Live: pictures and short clips' : 'Everything, fast: H3 Max fits whole · Live: everything',
    videoMinutes: Math.max(1, 15 - i),
  })),
  providers: [
    { id: 'gpuai', label: 'GPU.ai', blurb: 'Pick any GPU. Pictures, videos and 3D with your makers (no chat).', fromPrice: 0.12 },
    { id: 'runpod', label: 'Runpod', blurb: 'Standard or Turbo.', fromPrice: 0.59, tiers: [{ id: 'standard', label: 'Standard', gpuName: 'A40 48 GB', pricePerHour: 0.59, speed: 'normal speed' }] },
  ],
};

test('the Writer with the AI machine off: it says the writer has its own GPU; the GPU.ai list never overlaps; the message has a background', async ({ page }) => {
  const calls: Record<string, unknown>[] = [];
  await mockAi(page, 'off', calls);
  await mockWriter(page);
  await page.route('**/api/ai/gpus?machine=ai', (r) => r.fulfill({ json: GPUS }));
  await settle(page);
  await page.goto('/?open=writer');
  const w = page.locator('.app-window[data-app="writer"]');
  await expect(w).toContainText('own separate GPU');
  // The GPU you pick is for the makers; the writer chooses its own.
  await expect(w.getByTestId('wr-gpu-which')).toContainText('for your makers');
  await w.getByRole('button', { name: 'Turn on the AI machine' }).click();
  const where = page.getByRole('dialog', { name: 'Where should your makers run?' });
  await expect(where.getByTestId('gpu-for')).toContainText('Not the writer');
  await where.getByRole('button', { name: 'Continue · GPU.ai' }).click();
  const sheet = page.getByRole('dialog', { name: 'Pick a GPU for your makers' });
  await expect(sheet.getByTestId('gpu-for')).toContainText('For your makers');
  await expect(sheet.getByTestId('gpu-for')).toContainText('Not the writer');
  await expect(sheet.getByRole('radio')).toHaveCount(names.length);
  // Every row is as tall as its words, and no row runs into the next.
  const rows = await sheet.getByRole('radio').evaluateAll((els) => els.map((el) => ({ top: el.getBoundingClientRect().top, bottom: el.getBoundingClientRect().bottom, fits: el.scrollHeight <= el.clientHeight + 1 })));
  for (const [i, r] of rows.entries()) {
    expect(r.fits, `row ${i} squeezed`).toBe(true);
    if (i) expect(r.top, `row ${i} overlaps the one above`).toBeGreaterThanOrEqual(rows[i - 1].bottom);
  }
  await expectNoHorizontalOverflow(page);
  await sheet.getByRole('radio', { name: /L40S/ }).click();
  await sheet.getByRole('button', { name: /^Turn on · L40S/ }).click();
  await expect.poll(() => calls.find((c) => c.action === 'start')).toMatchObject({ action: 'start', gpu: 'l40s' });
  // The message floats on a solid pane, not straight on the page's words.
  const toast = page.locator('.toast').first();
  await expect(toast).toContainText('Turning the AI machine on');
  const bg = await toast.evaluate((el) => getComputedStyle(el).backgroundColor);
  const alpha = Number(bg.match(/rgba?\(([^)]+)\)/)?.[1].split(/[ ,/]+/).filter(Boolean)[3] ?? 1);
  expect(alpha).toBeGreaterThan(0.8);
});
