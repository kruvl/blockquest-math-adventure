import { expect, test } from '@playwright/test';
import { freshStart, solveCurrent } from './helpers';

test('pantalla móvil: menú, controles táctiles y teclado numérico', async ({ page }) => {
  await freshStart(page);
  const box = await page.getByTestId('play').boundingBox();
  expect(box && box.width).toBeGreaterThan(200);
  await page.getByTestId('play').click();
  await expect(page.locator('.joystick')).toBeVisible();
  await expect(page.locator('.touch-btn--jump')).toBeVisible();
  await page.getByRole('button', { name: 'Omitir tutorial' }).click();
  await page.evaluate(() => (window as any).__bq.teleport(-28, 0.5));
  await page.waitForTimeout(400);
  await page.locator('.touch-btn--interact').tap();
  await expect(page.locator('.challenge')).toBeVisible();
  // Escribir con el teclado numérico virtual.
  await page.locator('.challenge .num-input').first().tap();
  await page.locator('.keypad .key', { hasText: '9' }).tap();
  await expect(page.locator('.challenge .num-input').first()).toHaveValue('9');
  await page.locator('.keypad .key--del').tap();
  await solveCurrent(page);
  await expect(page.getByTestId('coins')).toHaveText('10');
});
