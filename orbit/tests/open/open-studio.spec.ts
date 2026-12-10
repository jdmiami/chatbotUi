import { expect, test, type Page, type Route } from '@playwright/test';

// Open Studio on your AI machine: the site and the machine are faked here, the page is the real build.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

type Fake = { state: 'off' | 'starting' | 'on'; started?: Record<string, unknown>; stopped?: boolean; job?: Record<string, unknown> };

async function fakeSite(page: Page, fake: Fake) {
  const json = (route: Route, body: unknown, status = 200) =>
    route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  const status = () => ({ state: fake.state, costPerHour: fake.state === 'off' ? null : 0.39 });
  await page.route('**/api/ai', async (route) => {
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON();
      if (body.action === 'start') {
        fake.started = body;
        fake.state = 'on';
      } else {
        fake.stopped = true;
        fake.state = 'off';
      }
    }
    return json(route, status());
  });
  await page.route('**/api/ai/gpus**', (route) =>
    json(route, {
      options: [
        { gpu: 'rtx-4090', name: 'RTX 4090', memoryGb: 24, pricePerHour: 0.39, note: 'Fast pictures', fits: 'yes', free: 4 },
        { gpu: 'h100', name: 'H100', memoryGb: 80, pricePerHour: 2.1, note: 'Fastest video', fits: 'yes', free: 2 },
        { gpu: 'a10', name: 'A10', memoryGb: 24, pricePerHour: 0.29, note: 'Cheap', fits: 'yes', free: 0 },
      ],
      recommended: 'rtx-4090',
    }),
  );
  await page.route('**/api/ai/token', (route) =>
    json(route, { url: new URL(page.url()).origin + '/machine', token: 'test-key', expiresIn: 600 }),
  );
  await page.route('**/machine/_orbit/studio/makers', (route) => {
    expect(route.request().headers().authorization).toBe('Bearer test-key');
    return json(route, {
      makers: ['qwen', 'qwen-real', 'anime', 'krea-real', 'ltx', 'h3-max'].map((id) => ({ id, ready: true })),
    });
  });
  await page.route('**/machine/_orbit/studio/jobs', (route) => {
    const job = route.request().postDataJSON();
    fake.job = job;
    return json(route, { id: 'j1', kind: job.kind, status: 'queued', position: 0, progress: 0 });
  });
  await page.route('**/machine/_orbit/studio/jobs/j1', (route) =>
    json(route, { id: 'j1', kind: fake.job?.kind, status: 'done', progress: 1, item: { url: '/machine/files/made.png' } }),
  );
  await page.route('**/machine/files/made.png', (route) => route.fulfill({ contentType: 'image/png', body: PNG }));
}

async function noSideScroll(page: Page) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(wide).toBeLessThanOrEqual(1);
}

test('the top bar has the way back, Image and Video, and the AI machine, without scrolling sideways', async ({ page }) => {
  await fakeSite(page, { state: 'off' });
  await page.goto('/open/');
  await expect(page.getByRole('link', { name: /Back to the start/ })).toHaveAttribute('href', '/choose?ui=ask');
  await expect(page.getByRole('button', { name: 'Image', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('button', { name: /AI machine · Off/ })).toBeVisible();
  for (const name of ['Image', 'Video']) {
    const box = await page.getByRole('button', { name, exact: true }).boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(38);
  }
  await noSideScroll(page);
  await page.getByRole('button', { name: 'Video', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Video', exact: true })).toHaveAttribute('aria-current', 'page');
  await noSideScroll(page);
});

test('turning on asks for a GPU with its price, then the studio makes a picture on the machine', async ({ page }) => {
  const fake: Fake = { state: 'off' };
  await fakeSite(page, fake);
  await page.goto('/open/');
  await page.getByRole('button', { name: /AI machine · Off/ }).click();

  const sheet = page.getByRole('dialog', { name: 'Choose a GPU' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('radio', { name: /RTX 4090 · \$0\.39\/h/ })).toHaveAttribute('aria-checked', 'true');
  await expect(sheet.getByRole('radio', { name: /A10/ })).toBeDisabled();
  await noSideScroll(page);
  await sheet.getByRole('radio', { name: /H100/ }).click();
  await sheet.getByRole('button', { name: 'Turn on · $2.10/h' }).click();
  await expect(sheet).toBeHidden();
  expect(fake.started).toMatchObject({ action: 'start', gpu: 'h100' });
  await expect(page.getByRole('button', { name: /AI machine · On · \$0\.39\/h/ })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('orbit.gpu.ai'))).toBe('h100');

  await page.getByPlaceholder(/Describe/).first().fill('a lighthouse at night');
  await page.getByRole('button', { name: /^Generate/ }).first().click();
  await expect(page.locator('img[src$="/machine/files/made.png"]').first()).toBeAttached({ timeout: 10_000 });
  expect(fake.job).toMatchObject({ kind: 'image', maker: 'qwen', prompt: 'a lighthouse at night', size: 'square' });
});

test('turning off asks first, and Keep it on leaves it on', async ({ page }) => {
  const fake: Fake = { state: 'on' };
  await fakeSite(page, fake);
  await page.goto('/open/');
  await page.getByRole('button', { name: /AI machine · On/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Turn off your AI machine?' });
  await expect(sheet).toContainText('$0.39/h');
  await sheet.getByRole('button', { name: 'Keep it on' }).click();
  expect(fake.stopped).toBeUndefined();
  await page.getByRole('button', { name: /AI machine · On/ }).click();
  await page.getByRole('dialog', { name: 'Turn off your AI machine?' }).getByRole('button', { name: 'Turn off' }).click();
  await expect(page.getByRole('button', { name: /AI machine · Off/ })).toBeVisible();
  expect(fake.stopped).toBe(true);
});

test('with the machine off, making a picture says how to turn it on', async ({ page }) => {
  await fakeSite(page, { state: 'off' });
  await page.goto('/open/');
  await page.getByPlaceholder(/Describe/).first().fill('a cat');
  await page.getByRole('button', { name: /^Generate/ }).first().click();
  await expect(page.getByText(/Tap “AI machine” at the top/).first()).toBeVisible();
});

test('nothing in the top bar covers anything else, off or on, down to a 320 px phone', async ({ page }) => {
  const fake: Fake = { state: 'on' };
  await fakeSite(page, fake);
  for (const width of [320, 375, page.viewportSize()!.width]) {
    await page.setViewportSize({ width, height: page.viewportSize()!.height });
    await page.goto('/open/');
    await expect(page.getByRole('button', { name: /AI machine · On · \$0\.39\/h/ })).toBeVisible();
    const boxes = await Promise.all(
      [page.getByRole('link', { name: /Back to the start/ }), page.getByRole('button', { name: 'Image', exact: true }), page.getByRole('button', { name: 'Video', exact: true }), page.getByRole('button', { name: /AI machine/ })].map((l) => l.boundingBox()),
    );
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!;
        const b = boxes[j]!;
        const apart = a.x + a.width <= b.x + 0.5 || b.x + b.width <= a.x + 0.5 || a.y + a.height <= b.y + 0.5 || b.y + b.height <= a.y + 0.5;
        expect(apart, `top bar items ${i} and ${j} overlap at ${width}px`).toBe(true);
      }
    await noSideScroll(page);
  }
});

test('Video opened while the machine is off makes a video once it is turned on, without reloading', async ({ page }) => {
  const fake: Fake = { state: 'off' };
  await fakeSite(page, fake);
  await page.goto('/open/');
  await page.getByRole('button', { name: 'Video', exact: true }).click();
  await expect(page.getByPlaceholder(/Describe the video/)).toBeVisible();
  await page.getByRole('button', { name: /AI machine · Off/ }).click();
  await page.getByRole('dialog', { name: 'Choose a GPU' }).getByRole('button', { name: /Turn on/ }).click();
  await expect(page.getByRole('button', { name: /AI machine · On/ })).toBeVisible();
  await page.getByPlaceholder(/Describe the video/).fill('waves on a beach');
  await page.getByRole('button', { name: /^Generate/ }).last().click();
  await expect.poll(() => fake.job, { timeout: 10_000 }).toMatchObject({ kind: 'video', maker: 'ltx', prompt: 'waves on a beach' });
});
