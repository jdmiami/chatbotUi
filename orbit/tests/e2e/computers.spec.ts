import { expect, test } from '@playwright/test';
import { computersTab, expectNoHorizontalOverflow, openApp, openIndex, openOrbit } from './helpers';
import { mockAi } from './aiMocks';

/** Computers: Talk, Playground, VS Code and the two desktops as tabs of one app. */

test('Computers: five tabs that keep their place, the Index lists it once, and old links open the right tab', async ({ page }) => {
  await mockAi(page, 'off');
  const errors = await openOrbit(page);

  // The Index has Computers, and no Talk or machine pages of their own; Code, Terminal and Antigravity stay.
  const index = await openIndex(page);
  const list = index.locator('.o5-index-list');
  await expect(list.getByRole('button', { name: /^\d+\s+Computers\b/ })).toContainText('Talk, Playground, VS Code and your desktops');
  for (const gone of ['Talk', 'Playground', 'VS Code', 'Linux desktop', 'Windows PC'])
    await expect(list.getByRole('button', { name: new RegExp(`^\\d+\\s+${gone}\\b`) })).toHaveCount(0);
  for (const kept of ['Code', 'Terminal', 'Antigravity'])
    await expect(list.getByRole('button', { name: new RegExp(`^\\d+\\s+${kept}\\b`) })).toHaveCount(1);
  await index.getByRole('button', { name: 'Close the index' }).click();

  // Computers opens on Talk.
  const computers = await openApp(page, 'computers');
  const tabs = computers.getByRole('tablist', { name: 'Computers' });
  for (const name of ['Talk', 'Playground', 'VS Code', 'Linux', 'Windows']) await expect(tabs.getByRole('tab', { name, exact: true })).toBeVisible();
  await expect(tabs.getByRole('tab', { name: 'Talk' })).toHaveAttribute('aria-selected', 'true');
  const box = computersTab(page, 'ai').getByRole('textbox', { name: 'Message' });
  await expect(box).toBeVisible();
  // Something typed in Talk is still there after a look at another tab.
  await box.fill('half a thought');

  await tabs.getByRole('tab', { name: 'Playground' }).click();
  await expect(computersTab(page, 'playground').getByRole('heading', { name: 'Playground' })).toBeVisible();
  await expect(computersTab(page, 'ai')).toBeHidden();

  // Arrow keys on the tabs move along them.
  await tabs.getByRole('tab', { name: 'Playground' }).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(tabs.getByRole('tab', { name: 'Talk' })).toHaveAttribute('aria-selected', 'true');
  await expect(tabs.getByRole('tab', { name: 'Talk' })).toBeFocused();
  await expect(box).toHaveValue('half a thought');
  await page.keyboard.press('End');
  await expect(tabs.getByRole('tab', { name: 'Windows' })).toHaveAttribute('aria-selected', 'true');
  await expect(computersTab(page, 'windows')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await expect(page.locator('.app-window:is([data-app="ai"], [data-app="playground"], [data-app="vscode"], [data-app="desktop"], [data-app="windows"])')).toHaveCount(0);

  // Old links open Computers on the tab they named.
  for (const [link, name] of [
    ['vscode', 'VS Code'],
    ['desktop', 'Linux'],
    ['ai', 'Talk'],
  ] as const) {
    await page.goto(`/?open=${link}`);
    await expect(page.locator('.app-window[data-app="computers"]').getByRole('tab', { name, exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(computersTab(page, link)).toBeVisible();
  }
  expect(errors).toEqual([]);
});
