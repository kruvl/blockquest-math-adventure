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

/** Calcula, en el navegador, la respuesta correcta del reto abierto y la escribe. */
export async function solveCurrent(page: Page): Promise<void> {
  const plan = await page.evaluate(() => {
    const ch = (window as unknown as { __bqChallenge: Record<string, any> }).__bqChallenge;
    const ev = (e: { op: string; a: number; b: number }) =>
      e.op === 'add' ? e.a + e.b : e.op === 'sub' ? e.a - e.b : e.a * e.b;
    switch (ch.kind) {
      case 'result':
      case 'problem':
        return { values: [String(ev(ch.expr))] };
      case 'missing':
        return { values: [String(ch.hidden === 0 ? ch.expr.a : ch.expr.b)] };
      case 'visual':
        return { values: [String(ch.groups * ch.perGroup)] };
      case 'choose':
        return { option: ch.options.findIndex((o: { op: string; a: number; b: number }) => ev(o) === ch.target) };
      case 'decompose': {
        const parts = String(ch.a)
          .split('')
          .map((d, i, arr) => Number(d) * 10 ** (arr.length - i - 1))
          .filter((p) => p > 0);
        return { values: [...parts.map((p) => String(p * ch.b)), String(ch.a * ch.b)] };
      }
      case 'target': {
        const t = ch.target as number;
        let f = 2;
        while (t % f !== 0) f++;
        return { values: [String(t - 1), '1', String(t + 1), '1', String(f), String(t / f)] };
      }
    }
    return { values: [] };
  });
  if ('option' in plan && plan.option !== undefined) {
    await page.locator('.challenge .option').nth(plan.option).click();
  } else {
    const inputs = page.locator('.challenge .num-input');
    const values = plan.values ?? [];
    for (let i = 0; i < values.length; i++) {
      if (await inputs.nth(i).isDisabled()) continue; // casilla ya correcta y bloqueada
      await inputs.nth(i).fill(values[i] as string);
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
