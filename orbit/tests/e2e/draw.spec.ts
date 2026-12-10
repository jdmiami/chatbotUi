import { expect, test } from '@playwright/test';
import { drawTab, expectNoHorizontalOverflow, openApp, openIndex, openOrbit } from './helpers';
import { mockAi } from './aiMocks';

/** Draw: Live Draw and Flipbook as tabs of one app. */

test('Draw: two tabs that keep their place, the Index lists it once, and old links open the right tab', async ({ page }) => {
  await mockAi(page, 'off');
  const errors = await openOrbit(page);

  // The Index has Draw, and no Live Draw or Flipbook of their own.
  const index = await openIndex(page);
  const list = index.locator('.o5-index-list');
  await expect(list.getByRole('button', { name: /^\d+\s+Draw\b/ })).toContainText('Live Draw and Flipbook');
  for (const gone of ['Live Draw', 'Flipbook']) await expect(list.getByRole('button', { name: new RegExp(`^\\d+\\s+${gone}\\b`) })).toHaveCount(0);
  await page.keyboard.press('Escape');

  // Draw opens on Live Draw.
  const draw = await openApp(page, 'draw');
  const tabs = draw.getByRole('tablist', { name: 'Draw' });
  await expect(tabs.getByRole('tab', { name: 'Live Draw' })).toHaveAttribute('aria-selected', 'true');
  await expect(drawTab(page, 'livedraw').locator('.ldx-root')).toBeVisible();
  // Where Live Draw has a tool rail (held sideways), every tool on it is in full view, none cut off.
  const rail = drawTab(page, 'livedraw').locator('.ldx-rail');
  if (await rail.count()) {
    const cut = await rail.evaluate((r) => {
      const box = r.getBoundingClientRect();
      return [...r.querySelectorAll('button')].filter((b) => {
        const e = b.getBoundingClientRect();
        return e.left < box.left - 0.5 || e.right > box.right + 0.5;
      }).length;
    });
    expect(cut).toBe(0);
  }
  // Mark what is on screen: after a look at Flipbook it is the same Live Draw, not a fresh one.
  await drawTab(page, 'livedraw').locator('.ldx-root').evaluate((el) => (el.dataset.seen = 'yes'));

  await tabs.getByRole('tab', { name: 'Flipbook' }).click();
  await expect(drawTab(page, 'flipbook')).toBeVisible();
  await expect(drawTab(page, 'livedraw')).toBeHidden();
  await expect(drawTab(page, 'flipbook').locator('.fb-studio, .fb-viewer').first()).toBeVisible();

  // Arrow keys on the tabs move along them, and only the tabs act on them.
  await tabs.getByRole('tab', { name: 'Flipbook' }).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(tabs.getByRole('tab', { name: 'Live Draw' })).toHaveAttribute('aria-selected', 'true');
  await expect(tabs.getByRole('tab', { name: 'Live Draw' })).toBeFocused();
  await expect(drawTab(page, 'livedraw').locator('.ldx-root')).toHaveAttribute('data-seen', 'yes');
  await expectNoHorizontalOverflow(page);
  await expect(page.locator('.app-window[data-app="livedraw"], .app-window[data-app="flipbook"]')).toHaveCount(0);

  // Old links open Draw on the tab they named.
  for (const [link, name] of [
    ['flipbook', 'Flipbook'],
    ['livedraw', 'Live Draw'],
  ] as const) {
    await page.goto(`/?open=${link}`);
    await expect(page.locator('.app-window[data-app="draw"]').getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
    await expect(drawTab(page, link)).toBeVisible();
  }
  expect(errors).toEqual([]);
});
