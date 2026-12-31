import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

test.describe('Shell primitives & accessibility', () => {
  test('skip link focuses main content on Tab + Enter', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skipLink = page.getByRole('link', { name: 'Skip to main content' });
    await expect(skipLink).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main-content')).toBeFocused();
  });

  test('command palette opens, filters via combobox, and syncs Settings section URL', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Open command palette/i }).click();
    const search = page.getByRole('combobox', { name: 'Search commands' });
    await expect(search).toBeVisible();

    await search.fill('Theme Colors');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/settings\?section=colors$/);
    await expect(page.getByRole('heading', { name: 'Theme Colors' })).toBeVisible();
  });

  test('keyboard shortcuts modal opens with ? and closes on Escape', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('?');
    await expect(page.getByRole('heading', { name: 'Keyboard Shortcuts' })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { name: 'Keyboard Shortcuts' })).toBeHidden();
  });

  test('scroll memory restores position after switching routes', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    await page.goto('/settings');
    await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
    );

    await page.evaluate(() => window.scrollTo(0, 320));
    await expect.poll(async () => page.evaluate(() => window.scrollY)).toBeGreaterThan(250);

    const sidebar = page.getByRole('complementary', { name: 'Main navigation' });
    await sidebar.getByRole('link', { name: 'Home', exact: true }).click();
    await expect(page).toHaveURL(/\/$/);

    await sidebar.getByRole('link', { name: 'Open Settings', exact: true }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await expect.poll(async () => page.evaluate(() => window.scrollY)).toBeGreaterThan(250);
  });

  test('mobile drawer traps focus and restores it to menu button on Escape', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const menuBtn = page.getByRole('button', { name: /Menu, open navigation/i });
    await menuBtn.click();
    await expect(page.getByRole('button', { name: 'Collapse sidebar' })).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(menuBtn).toBeFocused();
  });

  test('ColorCustomizer Amber preset keeps light contrast valid and warns + auto-fixes low contrast', async ({
    page,
  }) => {
    await page.goto('/settings?section=all');
    await page.getByRole('button', { name: 'Light', exact: true }).last().click();

    const amberBtn = page.getByRole('button', { name: 'Amber', exact: true });
    await amberBtn.click();
    await expect(amberBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText(/Low contrast detected/i)).toBeHidden();

    // Expand advanced colors and intentionally create a low-contrast accent/text pair.
    await page.getByRole('button', { name: /More Colors/i }).click();
    const accentTextHex = page.getByRole('textbox', { name: 'Accent Text hex value' });
    await accentTextHex.fill('#fa7814');
    await accentTextHex.press('Enter');

    await expect(page.getByText(/Low contrast detected/i)).toBeVisible();
    await page.getByRole('button', { name: 'Auto-fix accent text' }).click();
    await expect(page.getByText(/Low contrast detected/i)).toBeHidden();
  });

  test('Workspace Clear Notes uses ConfirmDialog and shows toast', async ({ page }) => {
    await page.goto('/workspace');
    await page.getByRole('textbox', { name: 'Workspace notes' }).fill('Draft note for testing');
    await page.getByRole('button', { name: 'Clear Notes' }).click();
    await expect(page.getByRole('heading', { name: 'Clear workspace notes?' })).toBeVisible();

    await page.getByRole('dialog').getByRole('button', { name: 'Clear Notes' }).click();
    await expect(page.getByText('Workspace notes cleared')).toBeVisible();
  });

  test('Settings Clear Local Data opens ConfirmDialog and shows toast', async ({ page }) => {
    await page.goto('/settings');
    await page.getByRole('button', { name: 'Clear Local Data' }).click();
    await expect(page.getByRole('heading', { name: 'Clear all local data?' })).toBeVisible();

    await page.getByRole('button', { name: 'Clear Data' }).click();
    await expect(page.getByText('Local data cleared')).toBeVisible();
  });

  test('JSON backup export, clear, and file import restores theme and workspace notes', async ({
    page,
  }, testInfo) => {
    const sampleNote = 'Round-trip backup verification note';

    await page.goto('/workspace');
    await page.getByRole('textbox', { name: 'Workspace notes' }).fill(sampleNote);
    await expect(page.getByText('Saved locally')).toBeVisible();

    await page.goto('/settings?section=all');
    await page.locator('main').getByRole('button', { name: 'Dark', exact: true }).click();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export JSON Backup' }).click();
    const download = await downloadPromise;

    const backupPath = testInfo.outputPath('round-trip-backup.json');
    await download.saveAs(backupPath);

    const exported = JSON.parse(readFileSync(backupPath, 'utf8')) as {
      schemaVersion: number;
      data: Record<string, string>;
    };
    expect(exported.schemaVersion).toBe(1);
    expect(exported.data['theme-mode']).toBe('dark');
    expect(exported.data['app-workspace-notes']).toBe(sampleNote);

    await page.getByRole('button', { name: 'Clear Local Data' }).click();
    await page.getByRole('button', { name: 'Clear Data' }).click();
    await expect(page.getByText('Local data cleared')).toBeVisible();

    await page.locator('main').getByRole('button', { name: 'Light', exact: true }).click();
    await expect(page.locator('html')).toHaveClass(/\blight\b/);

    await page.locator('input[type="file"]').setInputFiles(backupPath);
    await expect(page.getByText(/Restored \d+ setting group/)).toBeVisible();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);

    await page.goto('/workspace');
    await expect(page.getByRole('textbox', { name: 'Workspace notes' })).toHaveValue(sampleNote);
  });
});
