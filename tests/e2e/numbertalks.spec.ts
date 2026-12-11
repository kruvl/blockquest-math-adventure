import { expect, test } from '@playwright/test';
import { coins, freshStart, solveCurrent, trackErrors } from './helpers';

test.describe('Number Talks', () => {
  test('misión diaria completa con ayuda en español, recompensa y panel de competencias', async ({ page }) => {
    const errors = trackErrors(page);
    await freshStart(page);
    await page.getByTestId('menu-quest').click();
    await expect(page.locator('.quest__step')).toHaveCount(7);
    await page.getByTestId('quest-start').click();

    // Los retos están en inglés británico; el botón ES muestra la ayuda en español.
    await expect(page.locator('.challenge')).toBeVisible();
    await page.getByTestId('es-help').click();
    await expect(page.getByTestId('es-box')).toBeVisible();
    await expect(page.getByTestId('es-box')).toContainText('En español');
    await page.getByTestId('es-help').click();
    await expect(page.getByTestId('es-box')).toHaveCount(0);

    for (let i = 0; i < 7; i++) {
      await expect(page.getByTestId('quest-progress')).toContainText(`${i + 1} de 7`);
      await solveCurrent(page);
    }
    await expect(page.getByTestId('quest-done')).toBeVisible();
    // 6 retos × 10 + portal 30 + misión diaria 60.
    expect(await coins(page)).toBe(60 + 30 + 60);

    // Volver a jugarla el mismo día no da otra recompensa.
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByTestId('menu-quest')).toContainText('✅');

    await page.getByTestId('menu-parents').click();
    const q = await page.getByTestId('gate-question').textContent();
    const [a, b] = (q ?? '').match(/\d+/g)!.map(Number);
    await page.getByTestId('gate-input').fill(String(a! * b!));
    await page.getByTestId('gate-submit').click();
    await page.getByTestId('tab-competencies').click();
    await expect(page.getByTestId('competencies')).toBeVisible();
    await expect(page.locator('.facts-grid')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('actividades interactivas: recta numérica, ábaco, cuadrícula y pistas visuales', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = trackErrors(page);
    await freshStart(page);
    await page.getByTestId('menu-training').click();
    await page.getByTestId('skill-numberLine').click();
    await page.getByTestId('count-5').click();
    await page.getByTestId('training-start').click();
    // Etapa concreta: la rana salta y la casilla sigue a la rana.
    await expect(page.locator('.nline')).toBeVisible();
    await page.getByTestId('jump-10').click();
    await expect(page.locator('.nline__arc')).toHaveCount(1);
    await expect(page.locator('.challenge .num-input').first()).not.toHaveValue('');
    // Las pistas muestran la recta con saltos amables.
    await page.getByRole('button', { name: /Pista/ }).click();
    await page.getByRole('button', { name: /Pista/ }).click();
    await expect(page.locator('.challenge__hint .nline')).toBeVisible();
    await solveCurrent(page);
    await page.getByTestId('training-finish').click();
    await expect(page.getByTestId('training-summary')).toBeVisible();

    for (const skill of ['placeValue', 'arrays', 'parity', 'estimation', 'bigAddSub']) {
      await page.getByTestId('back').click();
      await page.getByTestId('menu-training').click();
      await page.getByTestId(`skill-${skill}`).click();
      await page.getByTestId('count-5').click();
      await page.getByTestId('training-start').click();
      for (let i = 0; i < 3; i++) await solveCurrent(page);
      await page.getByTestId('training-finish').click();
      await expect(page.getByTestId('training-summary')).toBeVisible();
    }
    expect(await coins(page)).toBeGreaterThanOrEqual(10 + 5 * 3 * 10);
    expect(errors).toEqual([]);
  });
});
