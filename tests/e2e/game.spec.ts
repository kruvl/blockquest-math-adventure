import { expect, test } from '@playwright/test';
import { coins, freshStart, solveCurrent, teleport, trackErrors } from './helpers';

test.describe('BlockQuest en el navegador (servido bajo /blockquest-math-adventure/)', () => {
  test('inicia correctamente, carga recursos bajo la subruta y cambia de idioma', async ({ page }) => {
    const errors = trackErrors(page);
    const failed: string[] = [];
    page.on('response', (r) => {
      if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
    });
    await freshStart(page);
    await expect(page.getByText('Cada operación abre un nuevo mundo.')).toBeVisible();
    await expect(page.getByTestId('play')).toHaveText(/Jugar/);
    await expect(page.getByTestId('continue')).toHaveCount(0);
    await page.getByTestId('language').selectOption('en-GB');
    await expect(page.getByText('Every calculation unlocks a new world.')).toBeVisible();
    await expect(page.getByTestId('play')).toHaveText(/Play/);
    await page.getByTestId('language').selectOption('es-CO');
    await expect(page.getByTestId('play')).toHaveText(/Jugar/);
    expect(failed).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('selección de personaje y apodo', async ({ page }) => {
    await freshStart(page);
    await page.getByTestId('menu-character').click();
    await page.getByTestId('nickname').fill('Capi<b>');
    await page.getByTestId('nickname').press('Tab');
    await expect(page.getByTestId('nickname')).toHaveValue('Capib');
    await expect(page.getByTestId('char-pirate')).toBeDisabled();
    await expect(page.getByTestId('char-explorer')).toHaveText(/Elegido/);
  });

  test('movimiento, salto, tutorial y recuperación tras una caída', async ({ page }) => {
    const errors = trackErrors(page);
    await freshStart(page);
    await page.getByTestId('play').click();
    await expect(page.getByTestId('tutorial-text')).toContainText('W A S D');
    await page.waitForTimeout(800);
    const before = await page.evaluate(() => (window as any).__bq.player());
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(1500);
    await page.keyboard.up('KeyW');
    const after = await page.evaluate(() => (window as any).__bq.player());
    expect(after.z).toBeLessThan(before.z - 1);
    await expect(page.getByTestId('tutorial-text')).toContainText('Espacio');
    await page.keyboard.press('Space');
    await page.waitForTimeout(150);
    const jumping = await page.evaluate(() => (window as any).__bq.player());
    expect(jumping.y).toBeGreaterThan(0.3);
    // Caer fuera del mapa: reaparece sobre una isla.
    await page.evaluate(() => (window as any).__bq.teleport(0, 16));
    await page.waitForTimeout(3000);
    const rescued = await page.evaluate(() => (window as any).__bq.player());
    expect(rescued.y).toBeGreaterThan(-1);
    expect(errors).toEqual([]);
  });

  test('ciclo completo del mundo 1: cofres, reparación, portal, recompensas y guardado', async ({ page }) => {
    const errors = trackErrors(page);
    await freshStart(page);
    await page.getByTestId('play').click();
    await page.getByRole('button', { name: 'Omitir tutorial' }).click();

    // Cofre 1: un error no penaliza, la pista funciona, luego se resuelve.
    await teleport(page, -28, 0.5);
    await expect(page.getByTestId('prompt')).toContainText('abrir el cofre');
    await page.keyboard.press('KeyE');
    await expect(page.locator('.challenge')).toBeVisible();
    await page.locator('.challenge .num-input').first().fill('999');
    await page.getByTestId('check').click();
    // Los retos están en inglés (con ayuda en español); el mensaje es siempre positivo y orientador.
    await expect(page.locator('.challenge__feedback')).toContainText(/try|close|hint|counting|fact|intento|pista/i);
    expect(await coins(page)).toBe(0);
    await page.getByRole('button', { name: /Pista/ }).click();
    await expect(page.locator('.challenge__hint')).toContainText('Pistas usadas: 1 de 3');
    await solveCurrent(page);
    // 10 por el reto + 3 por perseverar (se equivocó y siguió intentándolo).
    await expect(page.getByTestId('coins')).toHaveText('13');
    await expect(page.locator('.hud-mission__count')).toHaveText('1 de 3');

    // Una estación bloqueada avisa sin abrir el reto.
    await teleport(page, 3.5, 6);
    await page.keyboard.press('KeyE');
    await expect(page.locator('.toast').last()).toContainText('Primero termina');

    for (const [x, z] of [
      [28, 0.5],
      [-3, -25.5],
    ] as const) {
      await teleport(page, x, z);
      await page.keyboard.press('KeyE');
      await solveCurrent(page);
    }
    await expect(page.getByTestId('mission-title')).toHaveText('Repara el puente');

    await teleport(page, 3.5, 6);
    await page.keyboard.press('KeyE');
    for (let i = 0; i < 3; i++) {
      await expect(page.locator('.challenge__step')).toHaveText(`Paso ${i + 1} de 3`);
      await solveCurrent(page);
    }
    await expect(page.getByTestId('mission-title')).toHaveText('Abre el portal de salida');

    // Caminar por el puente reparado hacia el portal.
    await teleport(page, 0, 9);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(200);
    await page.keyboard.up('KeyW');
    await teleport(page, 0, 27.5);
    await page.keyboard.press('KeyE');
    await expect(page.locator('.challenge__title--portal')).toContainText('PORTAL');
    // Código incorrecto en la resta: solo esa operación se corrige.
    const target = await page.evaluate(() => (window as any).__bqChallenge.target as number);
    const inputs = page.locator('.challenge .num-input');
    await inputs.nth(0).fill(String(target - 2));
    await inputs.nth(1).fill('2');
    await inputs.nth(2).fill(String(target + 5));
    await inputs.nth(3).fill('4');
    await page.getByTestId('check').click();
    await expect(inputs.nth(0)).toBeDisabled();
    await expect(inputs.nth(2)).toBeEnabled();
    await expect(page.locator('.challenge__feedback')).toContainText(new RegExp(`(We need|Buscamos) ${target}`));
    await solveCurrent(page);
    await expect(page.locator('.toast').last()).toBeVisible();

    await page.keyboard.press('KeyE');
    await expect(page.getByText('¡Mundo completado!')).toBeVisible();
    await expect(page.getByTestId('next-world')).toContainText('Isla del Tesoro Pirata');
    const total = await coins(page);
    // 6 ejercicios × 10 + portal (3 códigos × 10) + 30 portal + 3 misiones × 50 + 100 mundo
    // + 2 × 3 por perseverar (cofre 1 y portal, resueltos después de un error).
    expect(total).toBe(60 + 30 + 30 + 150 + 100 + 2 * 3);

    // Recargar: el progreso se recupera.
    await page.reload();
    await expect(page.getByTestId('continue')).toBeVisible();
    expect(await coins(page)).toBe(total);
    await page.getByTestId('menu-worlds').click();
    await expect(page.getByTestId('world-w2')).toBeVisible();
    await expect(page.getByTestId('world-w1')).toHaveText('Jugar de nuevo');
    expect(errors).toEqual([]);
  });

  test('tienda: comprar y equipar accesorios virtuales', async ({ page }) => {
    await freshStart(page);
    await page.evaluate(() => {
      const s = (window as any).__bqApp.store;
      s.data.wallet.coins = 100;
      s.saveNow();
    });
    await page.getByTestId('menu-rewards').click();
    await expect(page.getByTestId('buy-hat_crown')).toBeDisabled();
    await page.getByTestId('buy-hat_pirate').click();
    await expect(page.getByTestId('wallet-coins')).toHaveText('40');
    await expect(page.getByTestId('equip-hat_pirate')).toHaveText('Quitar');
    await page.reload();
    expect(await coins(page)).toBe(40);
  });

  test('modo entrenamiento: sesión de 5 ejercicios y terminar en cualquier momento', async ({ page }) => {
    await freshStart(page);
    await page.getByTestId('menu-training').click();
    await page.getByTestId('skill-tables').click();
    await page.getByTestId('count-5').click();
    await page.getByTestId('training-start').click();
    for (let i = 0; i < 2; i++) {
      await expect(page.getByTestId('training-progress')).toHaveText(`Ejercicio ${i + 1} de 5`);
      await solveCurrent(page);
    }
    await page.getByTestId('training-finish').click();
    await expect(page.getByTestId('training-summary')).toBeVisible();
    await expect(page.getByText('Completaste 2 ejercicios')).toBeVisible();
  });

  test('panel de adultos: datos reales, exportar e importar progreso', async ({ page }) => {
    await freshStart(page);
    await page.getByTestId('menu-training').click();
    await page.getByTestId('training-start').click();
    await solveCurrent(page);
    await page.getByTestId('training-finish').click();
    await page.getByTestId('back').click();
    await page.getByTestId('menu-parents').click();
    const q = await page.getByTestId('gate-question').textContent();
    const [, a, b] = /(\d+) × (\d+)/.exec(q ?? '') ?? [];
    await page.getByTestId('gate-input').fill(String(Number(a) * Number(b)));
    await page.getByTestId('gate-submit').click();
    await expect(page.getByTestId('m-total')).toHaveText('1');
    await page.getByTestId('tab-skills').click();
    await expect(page.locator('table')).toContainText('Sumas');
    await page.getByTestId('tab-data').click();
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-json').click()]);
    const path = await download.path();
    const [csv] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-csv').click()]);
    expect(csv.suggestedFilename()).toMatch(/\.csv$/);

    // Reiniciar exige confirmación escrita.
    await page.getByTestId('reset-btn').click();
    expect(await page.evaluate(() => (window as any).__bqApp.store.data.history.length)).toBe(1);
    await page.getByTestId('reset-input').fill('BORRAR');
    await page.getByTestId('reset-btn').click();
    expect(await page.evaluate(() => (window as any).__bqApp.store.data.history.length)).toBe(0);

    // Importar el archivo exportado recupera el progreso.
    await page.getByTestId('import-file').setInputFiles(path);
    await page.getByTestId('confirm-import').click();
    await expect(page.getByTestId('data-msg')).toContainText('importado');
    expect(await page.evaluate(() => (window as any).__bqApp.store.data.history.length)).toBe(1);

    // Un archivo inválido se rechaza.
    await page
      .getByTestId('import-file')
      .setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"hola":1}') });
    await expect(page.getByTestId('data-msg')).toContainText('no es un progreso');
  });

  test('sin WebGL: modo de retos HTML completamente funcional', async ({ page }) => {
    const errors = trackErrors(page);
    await freshStart(page, '?e2e&nowebgl');
    await expect(page.getByText('no puede mostrar el mundo 3D')).toBeVisible();
    await page.getByTestId('play').click();
    await expect(page.locator('[data-screen=seated]')).toBeVisible();
    await page.getByTestId('station-w1.c1').click();
    await solveCurrent(page);
    await expect(page.getByTestId('station-w1.c1')).toHaveCount(0);
    expect(await coins(page)).toBe(10);
    expect(errors).toEqual([]);
  });
});
