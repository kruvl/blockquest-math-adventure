import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/core/rng';
import { evaluate, needsRegrouping, placeValueParts } from '../../src/mathematics/arithmetic';
import { generateChallenge, generateTarget, KINDS_BY_SKILL, targetFitsLevel } from '../../src/mathematics/generator';
import { LEVEL_IDS, resolveLevel, targetRulesFor } from '../../src/mathematics/levels';
import { ALL_SKILLS, type Challenge, type LevelConfig } from '../../src/mathematics/types';
import { solutionValue, targetIsSolvable, validateChallenge } from '../../src/mathematics/validation';
import { WORLDS } from '../../src/worlds/definitions';

/** Construye la respuesta correcta de un reto para comprobar que es resoluble. */
function correctInput(ch: Challenge): Array<string | number> {
  switch (ch.kind) {
    case 'target': {
      const t = ch.target;
      let f = 2;
      while (t % f !== 0 || t / f < 2) f++;
      return [String(t - 1), '1', String(t + 1), '1', String(f), String(t / f)];
    }
    case 'decompose': {
      const parts = placeValueParts(ch.a);
      return [...parts.map((p) => String(p * ch.b)), String(ch.a * ch.b)];
    }
    default:
      return [String(solutionValue(ch))];
  }
}

function checkConstraints(ch: Challenge, level: LevelConfig): void {
  const nums: number[] = [];
  if (ch.kind === 'result' || ch.kind === 'missing' || ch.kind === 'problem') {
    const { a, b, op } = ch.expr;
    nums.push(a, b, evaluate(ch.expr));
    expect(Number.isInteger(a) && Number.isInteger(b)).toBe(true);
    expect(evaluate(ch.expr)).toBeGreaterThan(0); // nunca negativos ni cero
    if (op === 'add') expect(a + b).toBeLessThanOrEqual(level.addMax);
    if (op === 'sub') {
      expect(a).toBeLessThanOrEqual(level.subMax);
      expect(a - b).toBeGreaterThan(0);
    }
    if (op === 'mul') {
      const small = Math.min(a, b);
      const big = Math.max(a, b);
      expect(small).toBeGreaterThanOrEqual(2);
      expect(small).toBeLessThanOrEqual(10);
      if (big > 10) {
        // dos cifras por una cifra (o tres si está habilitado); nunca dos por dos cifras
        expect(small).toBeLessThanOrEqual(9);
        if (big >= 100) expect(level.threeDigit).toBe(true);
        if (level.twoDigit !== 'regroup' && !level.threeDigit) expect(needsRegrouping(big, small)).toBe(false);
      }
    }
  }
  if (ch.kind === 'choose') {
    const correct = ch.options.filter((o) => evaluate(o) === ch.target);
    expect(correct).toHaveLength(1); // sin ambigüedad
    expect(ch.options).toHaveLength(3);
    for (const o of ch.options) expect(evaluate(o)).toBeGreaterThan(0);
  }
  if (ch.kind === 'target') {
    expect(targetIsSolvable(ch.target, ch.rules)).toBe(true);
    expect(targetFitsLevel(ch.target, level)).toBe(true);
  }
  if (ch.kind === 'decompose') {
    expect(ch.b).toBeGreaterThanOrEqual(2);
    expect(ch.b).toBeLessThanOrEqual(9);
    expect(ch.a).toBeGreaterThanOrEqual(11);
    if (!level.threeDigit) expect(ch.a).toBeLessThanOrEqual(99);
  }
  if (ch.kind === 'visual') {
    expect(ch.groups).toBeGreaterThanOrEqual(2);
    expect(ch.perGroup).toBeGreaterThanOrEqual(2);
  }
  for (const n of nums) expect(Number.isInteger(n)).toBe(true);
}

describe('generador matemático (miles de ejercicios)', () => {
  for (const id of LEVEL_IDS) {
    for (const threeDigit of [false, true]) {
      const level = resolveLevel(id, { threeDigit });
      it(`nivel ${id}${threeDigit ? ' con tres cifras' : ''}: cumple las restricciones y siempre es resoluble`, () => {
        const rng = createRng(1000 + id + (threeDigit ? 50 : 0));
        let count = 0;
        for (const skill of ALL_SKILLS) {
          for (const kind of KINDS_BY_SKILL[skill]) {
            for (let i = 0; i < 150; i++) {
              const ch = generateChallenge(skill, { level, rng }, kind, WORLDS.w3.targets);
              checkConstraints(ch, level);
              expect(validateChallenge(ch, correctInput(ch)).correct).toBe(true);
              count++;
            }
          }
        }
        expect(count).toBeGreaterThanOrEqual(2000);
      });
    }
  }

  it('las sumas y restas del nivel 1 no superan 30', () => {
    const level = resolveLevel(1);
    const rng = createRng(7);
    for (let i = 0; i < 3000; i++) {
      const ch = generateChallenge('addition', { level, rng }, 'result');
      if (ch.kind === 'result') expect(evaluate(ch.expr)).toBeLessThanOrEqual(30);
      const s = generateChallenge('subtraction', { level, rng }, 'result');
      if (s.kind === 'result') expect(s.expr.a).toBeLessThanOrEqual(30);
    }
  });

  it('el nivel 1 usa solo las tablas del 2 al 5', () => {
    const level = resolveLevel(1);
    const rng = createRng(9);
    for (let i = 0; i < 3000; i++) {
      const ch = generateChallenge('tables', { level, rng }, 'result');
      if (ch.kind === 'result') {
        const { a, b } = ch.expr;
        expect([2, 3, 4, 5].includes(a) || [2, 3, 4, 5].includes(b)).toBe(true);
      }
    }
  });

  it('respeta el límite de tablas configurado por el adulto', () => {
    const level = resolveLevel(2, { maxTable: 5 });
    expect(level.tables).toEqual([2, 3, 4, 5]);
    const capped = resolveLevel(4, { addSubMax: 50 });
    expect(capped.addMax).toBe(50);
    const rng = createRng(3);
    for (let i = 0; i < 2000; i++) {
      const ch = generateChallenge('addition', { level: capped, rng }, 'result');
      if (ch.kind === 'result') expect(evaluate(ch.expr)).toBeLessThanOrEqual(50);
    }
  });

  it('los números objetivo admiten suma, resta y multiplicación en todos los mundos y niveles', () => {
    const rng = createRng(11);
    for (const world of Object.values(WORLDS)) {
      for (const id of LEVEL_IDS) {
        const level = resolveLevel(id);
        for (let i = 0; i < 200; i++) {
          const t = generateTarget(level, rng, world.targets);
          expect(targetIsSolvable(t, targetRulesFor(level))).toBe(true);
          expect(targetFitsLevel(t, level)).toBe(true);
        }
      }
    }
  });

  it('usa los números sugeridos del mundo cuando son compatibles con el nivel', () => {
    const rng = createRng(5);
    const seen = new Set<number>();
    for (let i = 0; i < 300; i++) seen.add(generateTarget(resolveLevel(1), rng, WORLDS.w1.targets));
    for (const t of seen) expect(WORLDS.w1.targets).toContain(t);
  });

  it('evita repeticiones recientes', () => {
    const level = resolveLevel(2);
    const rng = createRng(21);
    const recent: string[] = [];
    let repeats = 0;
    for (let i = 0; i < 200; i++) {
      const ch = generateChallenge('tables', { level, rng, recent }, 'result');
      const sig =
        ch.kind === 'result' ? `result:mul:${Math.min(ch.expr.a, ch.expr.b)}:${Math.max(ch.expr.a, ch.expr.b)}` : '';
      if (recent.includes(sig)) repeats++;
      recent.push(sig);
      if (recent.length > 10) recent.shift();
    }
    expect(repeats).toBe(0);
  });

  it('el generador es determinista con la misma semilla', () => {
    const a = generateChallenge('addition', { level: resolveLevel(2), rng: createRng(42) }, 'result');
    const b = generateChallenge('addition', { level: resolveLevel(2), rng: createRng(42) }, 'result');
    expect(a.kind === 'result' && b.kind === 'result' && a.expr).toEqual(b.kind === 'result' && b.expr);
  });
});
