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
  writer: { state: 'ready', model: 'heretic' },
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
