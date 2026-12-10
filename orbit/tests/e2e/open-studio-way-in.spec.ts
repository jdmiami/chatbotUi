import { expect, test } from '@playwright/test';
import { expectNoHorizontalOverflow, openApp, openIndex, openOrbit } from './helpers';
import { mockAi } from './aiMocks';

/** Ways into Open Studio (/open) and back to the start screen from Orbit. */

test('Open Studio is in the Index and opens its page; Settings can switch to it or show the start screen', async ({ page }) => {
  await mockAi(page, 'off');
  const errors = await openOrbit(page);
  const went: string[] = [];
  await page.route(/\/(open\/|choose\?ui=)/, (route) => {
    went.push(new URL(route.request().url()).pathname + new URL(route.request().url()).search);
    return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>left Orbit</title>' });
  });

  const index = await openIndex(page);
  await expect(index.locator('.o5-index-list').getByRole('button', { name: /^\d+\s+Open Studio\b/ })).toContainText('The open-source picture and video studio');
  await index.getByRole('button', { name: 'Close the index' }).click();

  const win = await openApp(page, 'openstudio');
  await expect(win.getByRole('heading', { name: 'Open Studio' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await win.getByRole('button', { name: 'Open Studio', exact: true }).click();
  await expect(page).toHaveTitle('left Orbit');
  expect(went).toContain('/open/');

  await page.goto('/');
  const settings = await openApp(page, 'settings');
  await expect(settings.getByRole('button', { name: /Switch to Open Studio/ })).toBeVisible();
  await settings.getByRole('button', { name: /Show the start screen/ }).click();
  await expect(page).toHaveTitle('left Orbit');
  expect(went).toContain('/choose?ui=ask');
  expect(errors).toEqual([]);
});
