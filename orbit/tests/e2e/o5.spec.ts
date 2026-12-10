import { expect, test, type Page } from '@playwright/test';
import { expectNoHorizontalOverflow, openApp, openOrbit, openRoom } from './helpers';
import { mockAi } from './aiMocks';

/** Orbit 0.5 (MagStyle), the only look. The ring home, the index, the line at the bottom, tucked headers. */

/** Orbit 0.5 is on from the start; open Settings (some tests carry on from it). */
async function openSettings(page: Page) {
  await expect(page.locator('html')).toHaveAttribute('data-skin', 'o5');
  await openApp(page, 'settings');
}

async function expectTappable(page: Page, scope: string) {
  const boxes = await page.locator(`${scope} :is(button, a):visible`).evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { name: el.getAttribute('aria-label') || el.textContent?.trim() || '?', w: r.width, h: r.height, x: r.x, right: r.right };
    }),
  );
  const vw = page.viewportSize()!.width;
  for (const b of boxes) {
    if (b.right < 0 || b.x > vw) continue; // off-screen pages of the path
    expect(Math.min(b.w, b.h), `${b.name} is big enough to tap`).toBeGreaterThanOrEqual(44);
  }
}

test.describe('Orbit 0.5', () => {
  test('MagStyle is the only look: a saved classic look moves over, and there is no switch back', async ({ browser }) => {
    // Someone who had picked the classic look before it was removed.
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    await ctx.addInitScript(() =>
      localStorage.setItem('orbit:shell:v1', JSON.stringify({ state: { settings: { orb: false, skin: 'classic', introSeen: true } }, version: 0 })),
    );
    const page = await ctx.newPage();
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-skin', 'o5');
    await expect(page.getByRole('main', { name: 'Home' }).getByRole('button', { name: /Classic look/ })).toHaveCount(0);
    await page.getByRole('button', { name: /^Index/ }).click();
    const index = page.getByRole('dialog', { name: 'Index' });
    await expect(index.getByRole('button', { name: 'Classic look' })).toHaveCount(0);
    await index.locator('.o5-index-list').getByRole('button', { name: /Settings/ }).click();
    await expect(page.locator('.app-window[data-app="settings"]')).toBeVisible();
    await expect(page.getByRole('group', { name: 'Look' })).toHaveCount(0);
    // The old choice is not kept.
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('orbit:shell:v1') ?? '{}').state.settings.skin)).toBeUndefined();
    await ctx.close();
  });

  test('the ring is home: seven rooms around the AI machine, and no dock', async ({ page }) => {
    await mockAi(page, 'off');
    const errors = await openOrbit(page);
    await openSettings(page);
    // Back home through the index.
    await page.getByRole('button', { name: /^Index/ }).click();
    const index = page.getByRole('dialog', { name: 'Index' });
    await index.getByRole('button', { name: /Home/ }).click();
    await expect(index).toHaveCount(0);
    const home = page.getByRole('main', { name: 'Home' });
    await expect(home.getByRole('heading', { level: 1 })).toHaveText('Orbit 0.6');
    await expect(home).toContainText(/Good (morning|afternoon|evening|night)\. You are in the demo workspace\./);
    await expect(home.getByRole('button', { name: /^AI machine · Off/ })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Dock' })).toHaveCount(0);
    await expect(home.getByRole('navigation', { name: 'Rooms' }).getByRole('button')).toHaveCount(7);
    // The front room's name, and what is still open to go back to.
    await expect(home.locator('.o6-name')).toHaveText('Make');
    await expect(home.getByRole('button', { name: 'Back to Settings' })).toBeVisible();
    await expect(home.locator('canvas')).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await expectTappable(page, '.o6-top');
    await expectTappable(page, '.o6-foot');
    // The name and buttons sit clear of the Index line at the bottom.
    const ctrl = (await home.getByRole('button', { name: 'Open Make' }).boundingBox())!;
    const line = (await page.getByRole('button', { name: /^Index/ }).boundingBox())!;
    expect(ctrl.y + ctrl.height).toBeLessThanOrEqual(line.y + 12);
    expect(errors).toEqual([]);
  });

  test('turn the ring: a room with several apps opens a panel, a room with one opens straight away', async ({ page }) => {
    await mockAi(page, 'on');
    const errors = await openOrbit(page);
    const home = page.getByRole('main', { name: 'Home' });
    await home.getByRole('button', { name: 'Turn right' }).click();
    await expect(home.locator('.o6-name')).toHaveText('Movies');
    await home.getByRole('button', { name: 'Turn left' }).click();
    await expect(home.locator('.o6-name')).toHaveText('Make');
    // Arrow keys turn it too.
    await page.keyboard.press('ArrowLeft');
    await expect(home.locator('.o6-name')).toHaveText('Settings');
    await page.keyboard.press('ArrowRight');

    // Draw is one app now (Live Draw and Flipbook are its tabs): it opens straight away.
    await home.getByRole('button', { name: 'Turn right' }).click();
    await home.getByRole('button', { name: 'Turn right' }).click();
    await expect(home.locator('.o6-name')).toHaveText('Draw');
    await home.getByRole('button', { name: 'Open Draw' }).click();
    const draw = page.locator('.app-window[data-app="draw"]');
    await expect(draw.getByRole('tab', { name: 'Live Draw' })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('button', { name: /^Index/ }).click();
    await page.getByRole('dialog', { name: 'Index' }).getByRole('button', { name: /Home/ }).click();

    // Movies is one app too (soReal, the Lab and the Writer are its tabs).
    await openRoom(page, 'Movies');
    const movies = page.locator('.app-window[data-app="movies"]');
    await expect(movies.getByRole('tab', { name: 'soReal' })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('button', { name: /^Index/ }).click();
    await page.getByRole('dialog', { name: 'Index' }).getByRole('button', { name: /Home/ }).click();

    // Computers holds several apps: a panel to pick from; Escape closes it.
    await openRoom(page, 'Computers');
    const panel = page.getByRole('dialog', { name: 'Computers' });
    await expectTappable(page, '.o6-slab');
    await expectNoHorizontalOverflow(page);
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);

    // Computers: its panel picks the Computers app (Talk and the machines), which opens on Talk.
    await openRoom(page, 'Computers');
    await page.getByRole('dialog', { name: 'Computers' }).getByRole('button', { name: /^Computers/ }).click();
    await expect(page.locator('.app-window[data-app="computers"]').getByRole('tab', { name: 'Talk' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('.app-window[data-app="computers"] #cp-pane-ai .ai-composer')).toBeVisible();

    // The Gallery is one app: it opens straight away.
    await page.getByRole('button', { name: /^Index/ }).click();
    await page.getByRole('dialog', { name: 'Index' }).getByRole('button', { name: /Home/ }).click();
    await expect(home.getByRole('button', { name: 'Back to Computers' })).toBeVisible();
    await openRoom(page, 'Gallery');
    await expect(page.locator('.app-window[data-app="gallery"]')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('the AI machine panel: on, with its price; turning off asks first', async ({ page }) => {
    const calls: Record<string, unknown>[] = [];
    await mockAi(page, 'on', calls);
    const errors = await openOrbit(page);
    const home = page.getByRole('main', { name: 'Home' });
    await home.getByRole('button', { name: /^AI machine · On · \$\d+\.\d\d\/h/ }).click();
    const panel = page.getByRole('dialog', { name: 'AI machine' });
    await expect(panel).toContainText(/On · \$\d+\.\d\d\/h/);
    await panel.getByRole('button', { name: 'Turn off' }).click();
    await expect(panel).toContainText('Anything it is making now will stop.');
    expect(calls).toHaveLength(0);
    await panel.getByRole('button', { name: 'Close' }).click();
    await expect(panel).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('panels keep keyboard focus inside, and a machine that fails to start says why', async ({ page }) => {
    await mockAi(page, 'off');
    await page.route('**/api/ai/gpus?machine=ai', (r) =>
      r.fulfill({
        json: {
          providers: [
            { id: 'gpuai', label: 'GPU.ai', blurb: 'Pick any GPU.', fromPrice: 0.45 },
            {
              id: 'runpod',
              label: 'Runpod',
              blurb: 'Standard or Turbo.',
              fromPrice: 0.59,
              tiers: [{ id: 'standard', label: 'Standard', gpuName: 'A40 48 GB', pricePerHour: 0.59, speed: 'normal speed' }],
            },
          ],
        },
      }),
    );
    const errors = await openOrbit(page);
    const home = page.getByRole('main', { name: 'Home' });
    await openRoom(page, 'Computers');
    const panel = page.getByRole('dialog', { name: 'Computers' });
    // Tab and Shift+Tab go round the panel and never reach the home behind it.
    for (let i = 0; i < 14; i++) await page.keyboard.press(i % 3 ? 'Tab' : 'Shift+Tab');
    expect(await panel.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);

    // Starting fails at the server: the machine panel comes back with the reason.
    await page.route('**/api/ai', (r) =>
      r.request().method() === 'POST' ? r.fulfill({ status: 500, json: { error: 'No GPUs are free right now.' } }) : r.fallback(),
    );
    await home.getByRole('button', { name: /^AI machine · Off/ }).click();
    await page.getByRole('dialog', { name: 'AI machine' }).getByRole('button', { name: 'Turn on…' }).click();
    const where = page.getByRole('dialog', { name: /Where should/ });
    await where.getByRole('radio', { name: /Runpod/ }).click();
    await where.getByRole('button', { name: /^Continue · Runpod/ }).click();
    await page.getByRole('button', { name: /^Turn on at Runpod/ }).click();
    const machine = page.getByRole('dialog', { name: 'AI machine' });
    await expect(machine.getByRole('alert')).toBeVisible();
    // (Only the refused start itself, which this test asked for.)
    expect(errors.filter((e) => !e.includes('status of 500'))).toEqual([]);
  });

  test('full motion: the ring turns and comes to rest on the next room', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await mockAi(page, 'off');
    await page.addInitScript(() =>
      localStorage.setItem('orbit:shell:v1', JSON.stringify({ state: { settings: { orb: false, motion: 'full', motionPicked: true, introSeen: true } }, version: 0 })),
    );
    await page.goto('/');
    const home = page.getByRole('main', { name: 'Home' });
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'full');
    // A swipe from right to left across the ring brings the next room round.
    const box = (await home.locator('.o6-stage').boundingBox())!;
    const y = box.y + box.height * 0.5;
    await page.mouse.move(box.x + box.width * 0.7, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.25, y, { steps: 20 });
    await page.mouse.up();
    await expect(home.locator('.o6-name')).not.toHaveText('Make');
    await expect(home.locator('canvas')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('headers tuck away while scrolling down and come back scrolling up', async ({ page }) => {
    await mockAi(page, 'on');
    await openOrbit(page);
    await openSettings(page);
    const win = page.locator('.app-window[data-app="settings"]');
    const scroller = win.locator('.st-scroll');
    // Something scrolling by itself leaves the header alone…
    await scroller.evaluate((el) => el.scrollBy(0, 400));
    await expect(win).not.toHaveAttribute('data-chrome', 'hidden');
    await scroller.evaluate((el) => el.scrollTo(0, 0));
    // …your own scrolling tucks it away, and scrolling back brings it back.
    const box = (await scroller.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, 400);
    await expect(win).toHaveAttribute('data-chrome', 'hidden');
    await page.mouse.wheel(0, -300);
    await expect(win).toHaveAttribute('data-chrome', 'shown');
  });

  test('the index asks before closing an app with unsaved work, and keeps keyboard focus inside', async ({ page }) => {
    await mockAi(page, 'off');
    await openOrbit(page);
    await openSettings(page);
    await page.getByRole('button', { name: /^Index/ }).click();
    await page.getByRole('dialog', { name: 'Index' }).getByRole('button', { name: /^\d+ Code / }).click();
    const editor = page.locator('.app-window[data-app="editor"] .cm-content');
    await editor.click();
    await page.keyboard.type('x');
    await page.getByRole('button', { name: /^Index/ }).click();
    const index = page.getByRole('dialog', { name: 'Index' });
    await expect(index.getByRole('region', { name: 'Open now' })).toContainText('unsaved');
    // Tab never leaves the index.
    for (let i = 0; i < 30; i++) await page.keyboard.press('Tab');
    expect(await index.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    await index.getByRole('button', { name: 'Close Code' }).click();
    const ask = page.getByRole('dialog', { name: 'Close Code?' });
    await expect(ask).toBeVisible();
    await ask.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.locator('.app-window[data-app="editor"]')).toHaveCount(1);
    await index.getByRole('button', { name: 'Close Code' }).click();
    await page.getByRole('dialog', { name: 'Close Code?' }).getByRole('button', { name: 'Discard and close' }).click();
    await expect(page.locator('.app-window[data-app="editor"]')).toHaveCount(0);
  });
});
