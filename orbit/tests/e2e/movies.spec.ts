import { expect, test } from '@playwright/test';
import { expectNoHorizontalOverflow, expectValue, moviesTab, openApp, openIndex, openOrbit } from './helpers';
import { mockAi } from './aiMocks';
import { mockMovies } from './soRealMocks';

/** Movies: soReal, the Lab and the Writer as tabs of one app. */

test('Movies: three tabs that keep their place, the Index lists it once, and old links open the right tab', async ({ page }) => {
  await mockAi(page, 'off');
  await mockMovies(page);
  const errors = await openOrbit(page);

  // The Index has Movies, and no soReal, Lab or Writer of their own.
  const index = await openIndex(page);
  const list = index.locator('.o5-index-list');
  await expect(list.getByRole('button', { name: /^\d+\s+Movies\b/ })).toContainText('soReal, the Lab and the Writer');
  for (const gone of ['soReal', 'Lab', 'Writer']) await expect(list.getByRole('button', { name: new RegExp(`^\\d+\\s+${gone}\\b`) })).toHaveCount(0);
  await page.keyboard.press('Escape');

  // Movies opens on soReal. Words typed there are still there after a look at the other tabs.
  const movies = await openApp(page, 'movies');
  const tabs = movies.getByRole('tablist', { name: 'Movies' });
  await expect(tabs.getByRole('tab', { name: 'soReal' })).toHaveAttribute('aria-selected', 'true');
  const idea = moviesTab(page, 'soreal').getByRole('textbox').first();
  await idea.fill('A lighthouse keeper finds a door');
  await tabs.getByRole('tab', { name: 'Lab' }).click();
  await expect(moviesTab(page, 'lab')).toBeVisible();
  await expect(moviesTab(page, 'soreal')).toBeHidden();
  // Arrow keys move along the tabs.
  await page.keyboard.press('ArrowRight');
  await expect(tabs.getByRole('tab', { name: 'Writer' })).toHaveAttribute('aria-selected', 'true');
  await expect(tabs.getByRole('tab', { name: 'Writer' })).toBeFocused();
  await expect(moviesTab(page, 'writer').getByTestId('writer')).toBeVisible();
  // The Writer's "Open the Lab" goes to the Lab tab, in the same window.
  await moviesTab(page, 'writer').getByRole('button', { name: 'Open the Lab' }).click();
  await expect(tabs.getByRole('tab', { name: 'Lab' })).toHaveAttribute('aria-selected', 'true');
  await tabs.getByRole('tab', { name: 'soReal' }).click();
  await expectValue(idea, 'A lighthouse keeper finds a door');
  await expectNoHorizontalOverflow(page);
  await expect(page.locator('.app-window[data-app="soreal"], .app-window[data-app="lab"], .app-window[data-app="writer"]')).toHaveCount(0);

  // Old links open Movies on the tab they named.
  for (const [link, name] of [
    ['lab', 'Lab'],
    ['writer', 'Writer'],
    ['soreal', 'soReal'],
  ] as const) {
    await page.goto(`/?open=${link}`);
    await expect(page.locator('.app-window[data-app="movies"]').getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
    await expect(moviesTab(page, link)).toBeVisible();
  }
  expect(errors).toEqual([]);
});
