// Genera capturas reales del juego en docs/screenshots (requiere `npm run build` y
// el servidor de pruebas: `node tests/e2e/server.mjs`). Uso: node scripts/capture-screenshots.mjs
import { chromium } from '@playwright/test';

const BASE = 'http://localhost:4180/blockquest-math-adventure/';
const OUT = 'docs/screenshots';
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);

await page.goto(`${BASE}?e2e`);
await wait(2500);
await page.screenshot({ path: `${OUT}/01-menu.png` });

await page.getByTestId('play').click();
await wait(3000);
await page.screenshot({ path: `${OUT}/02-mundo1-tutorial.png` });
await page.getByRole('button', { name: 'Omitir tutorial' }).click();
await page.evaluate(() => window.__bq.teleport(-28, 0.5));
await wait(1200);
await page.keyboard.press('KeyE');
await wait(800);
await page.screenshot({ path: `${OUT}/03-reto-cofre.png` });
await page.getByRole('button', { name: /Pista/ }).click();
await page.getByRole('button', { name: /Pista/ }).click();
await wait(300);
await page.screenshot({ path: `${OUT}/04-reto-con-pistas.png` });
await page.keyboard.press('Escape');

// Desbloquear todos los mundos (solo para las capturas) y visitarlos.
await page.evaluate(() => {
  const s = window.__bqApp.store;
  for (const w of ['w1', 'w2', 'w3', 'w4', 'w5']) s.data.worlds[w].unlocked = true;
  s.data.settings.tutorialDone = true;
  s.saveNow();
});
for (const [i, w] of ['w1', 'w2', 'w3', 'w4', 'w5'].entries()) {
  await page.evaluate((id) => window.__bqApp.app.play(id), w);
  await wait(3500);
  await page.evaluate(() => window.__bq.teleport(0, 2));
  await wait(1500);
  await page.screenshot({ path: `${OUT}/1${i}-mundo-${w}.png` });
}
// Portal: se marcan como hechas las misiones 1 y 2 (solo para la captura) para llegar al portal.
await page.evaluate(() => {
  const s = window.__bqApp.store;
  s.data.worlds.w1.stationsDone = ['w1.c1', 'w1.c2', 'w1.c3', 'w1.repair'];
  s.saveNow();
});
await page.evaluate(() => window.__bqApp.app.play('w1'));
await wait(3000);
await page.evaluate(() => window.__bq.teleport(0, 27.5));
await wait(1500);
await page.keyboard.press('KeyE');
await wait(800);
await page.screenshot({ path: `${OUT}/05-portal-tres-codigos.png` });
await page
  .getByRole('button', { name: /Cerrar|Volver/ })
  .first()
  .click();
await wait(600);
await page.screenshot({ path: `${OUT}/06-portal-3d.png` });

await page.evaluate(() => window.__bqApp.app.show('worlds'));
await wait(1500);
await page.screenshot({ path: `${OUT}/07-seleccion-mundos.png` });
await page.evaluate(() => {
  const s = window.__bqApp.store;
  s.data.wallet.coins = 260;
  s.saveNow();
  window.__bqApp.app.show('rewards');
});
await wait(1200);
await page.screenshot({ path: `${OUT}/08-recompensas-tienda.png` });

// Panel de adultos con datos de un entrenamiento real.
await page.evaluate(() => window.__bqApp.app.show('training'));
await page.getByTestId('skill-mixed').click();
await page.getByTestId('training-start').click();
for (let i = 0; i < 5; i++) {
  const ch = await page.evaluate(() => window.__bqChallenge);
  await page.screenshot({ path: `${OUT}/tmp.png` });
  const ev = (e) => (e.op === 'add' ? e.a + e.b : e.op === 'sub' ? e.a - e.b : e.a * e.b);
  if (ch.kind === 'choose') {
    await page
      .locator('.challenge .option')
      .nth(ch.options.findIndex((o) => ev(o) === ch.target))
      .click();
  } else {
    let vals;
    if (ch.kind === 'target') {
      let f = 2;
      while (ch.target % f) f++;
      vals = [ch.target - 1, 1, ch.target + 1, 1, f, ch.target / f];
    } else if (ch.kind === 'decompose') {
      const parts = String(ch.a)
        .split('')
        .map((d, k, arr) => Number(d) * 10 ** (arr.length - k - 1))
        .filter(Boolean);
      vals = [...parts.map((p) => p * ch.b), ch.a * ch.b];
    } else if (ch.kind === 'missing') vals = [ch.hidden === 0 ? ch.expr.a : ch.expr.b];
    else if (ch.kind === 'visual') vals = [ch.groups * ch.perGroup];
    else vals = [ev(ch.expr)];
    if (i === 1) {
      await page.locator('.challenge .num-input').first().fill('1');
      await page.getByTestId('check').click();
    }
    const inputs = page.locator('.challenge .num-input');
    for (let k = 0; k < vals.length; k++)
      if (!(await inputs.nth(k).isDisabled())) await inputs.nth(k).fill(String(vals[k]));
    await page.getByTestId('check').click();
  }
  if (i === 0) await page.screenshot({ path: `${OUT}/09-entrenamiento.png` });
  await page.getByTestId('continue').click();
}
await wait(500);
await page.evaluate(() => window.__bqApp.app.show('parents'));
const q = await page.getByTestId('gate-question').textContent();
const [, a, b] = /(\d+) × (\d+)/.exec(q);
await page.getByTestId('gate-input').fill(String(a * b));
await page.getByTestId('gate-submit').click();
await wait(500);
await page.screenshot({ path: `${OUT}/20-panel-adultos.png`, fullPage: true });
await page.getByTestId('tab-skills').click();
await wait(300);
await page.screenshot({ path: `${OUT}/21-panel-habilidades.png`, fullPage: true });

const mobile = await browser.newPage({
  viewport: { width: 412, height: 860 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 1,
});
await mobile.goto(`${BASE}?e2e`);
await mobile.waitForTimeout(2500);
await mobile.screenshot({ path: `${OUT}/30-movil-menu.png` });
await mobile.getByTestId('play').tap();
await mobile.waitForTimeout(3500);
await mobile.screenshot({ path: `${OUT}/31-movil-juego.png` });

const fallback = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await fallback.goto(`${BASE}?e2e&nowebgl`);
await fallback.getByTestId('play').click();
await fallback.waitForTimeout(800);
await fallback.screenshot({ path: `${OUT}/40-modo-sin-webgl.png` });

await browser.close();
console.log(errors.length ? `ERRORES: ${errors.join(' | ')}` : 'Capturas generadas sin errores.');
