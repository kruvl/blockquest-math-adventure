import { expect, type Page } from '@playwright/test';

/** Recoge errores de consola y de página para comprobar que no hay fallos. */
export function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  return errors;
}

export async function freshStart(page: Page, query = '?e2e'): Promise<void> {
  // Cada prueba usa un contexto de navegador nuevo, con almacenamiento vacío.
  await page.goto(`./${query}`);
  await expect(page.locator('[data-screen=menu]')).toBeVisible();
}

/** Calcula, en el navegador, la respuesta correcta del reto abierto y la introduce como lo haría el niño. */
export async function solveCurrent(page: Page): Promise<void> {
  const info = await page.evaluate(() => {
    const w = window as unknown as { __bqChallenge: Record<string, any>; __bqCorrect: () => Array<string | number> };
    return { ch: w.__bqChallenge, values: w.__bqCorrect().map(String) };
  });
  const { ch, values } = info;
  const ev = (e: { op: string; a: number; b: number }) =>
    e.op === 'add' ? e.a + e.b : e.op === 'sub' ? e.a - e.b : e.a * e.b;
  if (ch.kind === 'choose') {
    const idx = ch.options.findIndex((o: { op: string; a: number; b: number }) => ev(o) === ch.target);
    await page.locator('.challenge .option').nth(idx).click();
  } else if (ch.kind === 'estimate' || (ch.kind === 'parity' && ch.mode !== 'neighbours')) {
    await page.getByTestId(`option-${values[0]}`).click();
  } else {
    if (ch.kind === 'abacus' && ch.mode !== 'read') {
      // Mover las cuentas del ábaco con los botones ＋.
      const digits = String(values[0]).padStart(ch.columns, '0').split('').map(Number);
      for (let i = 0; i < digits.length; i++) {
        for (let k = 0; k < (digits[i] ?? 0); k++) await page.getByTestId(`bead-add-${i}`).click();
      }
    }
    if (ch.kind === 'array' && ch.mode === 'shade') {
      // Colorear el rectángulo tocando la casilla de la esquina.
      await page.locator(`.sgrid__cell[data-r="${ch.rows}"][data-c="${ch.cols}"]`).click();
    }
    const inputs = page.locator('.challenge .num-input');
    for (let i = 0; i < values.length; i++) {
      const input = inputs.nth(i);
      if (await input.isDisabled()) continue; // casilla ya correcta y bloqueada
      if ((await input.getAttribute('readonly')) !== null) continue; // la rellena el ábaco o la cuadrícula
      await input.fill(values[i] as string);
    }
    await page.getByTestId('check').click();
  }
  await page.getByTestId('continue').click();
}

export async function teleport(page: Page, x: number, z: number): Promise<void> {
  await page.evaluate(
    ([px, pz]) =>
      (window as unknown as { __bq: { teleport: (x: number, z: number) => void } }).__bq.teleport(
        px as number,
        pz as number,
      ),
    [x, z],
  );
  await page.waitForTimeout(400);
}

export async function coins(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      (window as unknown as { __bqApp: { store: { data: { wallet: { coins: number } } } } }).__bqApp.store.data.wallet
        .coins,
  );
}
