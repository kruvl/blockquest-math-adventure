import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/core/rng';
import { generateChallenge, KINDS_BY_SKILL } from '../../src/mathematics/generator';
import { getHints, getSolution } from '../../src/mathematics/hints';
import { resolveLevel } from '../../src/mathematics/levels';
import { ALL_SKILLS, type Challenge } from '../../src/mathematics/types';
import { validateCode } from '../../src/mathematics/validation';
import { effectiveLevel, newSkillProgress, recordResult } from '../../src/progression/adaptive';
import { esCO } from '../../src/i18n/es-CO';
import { enGB } from '../../src/i18n/en-GB';
import { ChallengeSession } from '../../src/game/session';

describe('pistas', () => {
  it('cada reto tiene tres pistas con texto en ambos idiomas', () => {
    const rng = createRng(1);
    for (const lvl of [1, 2, 3, 4, 5] as const) {
      const level = resolveLevel(lvl, { threeDigit: true });
      for (const skill of ALL_SKILLS) {
        for (const kind of KINDS_BY_SKILL[skill]) {
          for (let i = 0; i < 30; i++) {
            const ch = generateChallenge(skill, { level, rng }, kind);
            for (const op of ['add', 'sub', 'mul'] as const) {
              const hints = getHints(ch, op);
              expect(hints).toHaveLength(3);
              for (const h of [...hints, getSolution(ch, op)]) {
                expect(esCO, h.key).toHaveProperty(h.key);
                expect(enGB, h.key).toHaveProperty(h.key);
              }
            }
          }
        }
      }
    }
  });

  it('la solución del reto de tres códigos es válida', () => {
    for (const target of [12, 15, 24, 48, 72, 100, 144]) {
      const ch: Challenge = {
        kind: 'target',
        id: 't',
        skill: 'target',
        level: 4,
        target,
        rules: { minOperand: 1, maxOperand: 300, minFactor: 2 },
      };
      for (const op of ['add', 'sub', 'mul'] as const) {
        const sol = getSolution(ch, op);
        const parts = String(sol.params.expr).split(/ [+−×] /);
        expect(validateCode(op, parts[0], parts[1], target, ch.rules).correct).toBe(true);
      }
    }
  });

  it('la pista guiada de multiplicación usa un factor que divide al objetivo', () => {
    const ch: Challenge = {
      kind: 'target',
      id: 't',
      skill: 'target',
      level: 2,
      target: 48,
      rules: { minOperand: 1, maxOperand: 100, minFactor: 2 },
    };
    const guided = getHints(ch, 'mul')[2];
    expect(48 % Number(guided?.params.f)).toBe(0);
  });
});

describe('sesión de reto', () => {
  it('cuenta intentos y pistas, y mantiene bloqueadas las respuestas correctas', () => {
    const ch: Challenge = {
      kind: 'target',
      id: 't',
      skill: 'target',
      level: 2,
      target: 48,
      rules: { minOperand: 1, maxOperand: 100, minFactor: 2 },
    };
    const s = new ChallengeSession(ch, 0);
    const r1 = s.submit(['24', '24', '50', '3', '', ''], 1000);
    expect(r1.correct).toBe(false);
    expect(s.locked[0]).toBe(true);
    expect(s.pendingOp()).toBe('sub');
    expect(s.nextHint(2000)?.key).toContain('target.sub');
    // Aunque luego se envíe algo distinto en la suma, sigue contando como resuelta.
    const r2 = s.submit(['', '', '50', '2', '6', '8'], 3000);
    expect(r2.correct).toBe(true);
    const out = s.outcome();
    expect(out.firstTry).toBe(false);
    expect(out.attempts).toBe(2);
    expect(out.hints).toBe(1);
    expect(out.activeMs).toBe(3000);
  });

  it('primer intento sin pistas = acierto en primer intento', () => {
    const ch: Challenge = { kind: 'result', id: 'r', skill: 'addition', level: 1, expr: { op: 'add', a: 5, b: 7 } };
    const s = new ChallengeSession(ch, 0);
    expect(s.submit(['12'], 10).correct).toBe(true);
    expect(s.outcome().firstTry).toBe(true);
  });

  it('las pausas largas no cuentan como tiempo activo', () => {
    const ch: Challenge = { kind: 'result', id: 'r', skill: 'addition', level: 1, expr: { op: 'add', a: 5, b: 7 } };
    const s = new ChallengeSession(ch, 0);
    s.touch(5000);
    s.touch(5000 + 10 * 60_000);
    expect(s.outcome().activeMs).toBe(5000);
  });

  it('solo permite ver la solución después de las tres pistas', () => {
    const ch: Challenge = { kind: 'result', id: 'r', skill: 'addition', level: 1, expr: { op: 'add', a: 5, b: 7 } };
    const s = new ChallengeSession(ch);
    expect(s.canShowSolution).toBe(false);
    s.nextHint();
    s.nextHint();
    s.nextHint();
    expect(s.nextHint()).toBeNull();
    expect(s.canShowSolution).toBe(true);
    expect(s.showSolution().params.value).toBe(12);
  });
});

describe('sistema adaptativo', () => {
  const opts = { enabled: true, maxLevel: 4 as const, now: 0 };

  it('sube de nivel tras dos bloques consecutivos con 80 % o más', () => {
    const p = newSkillProgress(1);
    for (let i = 0; i < 5; i++) recordResult(p, 'addition', i !== 0, opts); // 4/5 = 80 %
    expect(p.level).toBe(1);
    let ev = null;
    for (let i = 0; i < 5; i++) ev = recordResult(p, 'addition', true, opts);
    expect(ev?.decision).toBe('promote');
    expect(p.level).toBe(2);
  });

  it('mantiene el nivel entre 60 % y 79 %', () => {
    const p = newSkillProgress(2);
    let ev = null;
    for (let i = 0; i < 5; i++) ev = recordResult(p, 'tables', i < 3, opts); // 60 %
    expect(ev?.decision).toBe('keep');
    expect(p.level).toBe(2);
  });

  it('ofrece ejercicios más sencillos por debajo de 60 %', () => {
    const p = newSkillProgress(3);
    let ev = null;
    for (let i = 0; i < 5; i++) ev = recordResult(p, 'tables', i < 2, opts);
    expect(ev?.decision).toBe('support');
    expect(p.level).toBe(2);
    const low = newSkillProgress(1);
    for (let i = 0; i < 5; i++) recordResult(low, 'tables', false, opts);
    expect(low.level).toBe(1);
  });

  it('un bloque intermedio reinicia la racha', () => {
    const p = newSkillProgress(1);
    for (let i = 0; i < 5; i++) recordResult(p, 'addition', true, opts);
    for (let i = 0; i < 5; i++) recordResult(p, 'addition', i < 3, opts);
    for (let i = 0; i < 5; i++) recordResult(p, 'addition', true, opts);
    expect(p.level).toBe(1);
  });

  it('no sube por encima del máximo del adulto ni cambia si la adaptación está desactivada', () => {
    const p = newSkillProgress(4);
    for (let i = 0; i < 10; i++) recordResult(p, 'addition', true, opts);
    expect(p.level).toBe(4);
    const off = newSkillProgress(1);
    for (let i = 0; i < 10; i++) recordResult(off, 'addition', true, { ...opts, enabled: false });
    expect(off.level).toBe(1);
  });

  it('nivel efectivo: el menor entre mundo y habilidad; modo fácil resta uno', () => {
    expect(effectiveLevel(3, 1, { adaptive: true, maxLevel: 4, easyMode: false })).toBe(1);
    expect(effectiveLevel(2, 4, { adaptive: true, maxLevel: 4, easyMode: false })).toBe(2);
    expect(effectiveLevel(4, 4, { adaptive: true, maxLevel: 3, easyMode: false })).toBe(3);
    expect(effectiveLevel(3, 3, { adaptive: true, maxLevel: 4, easyMode: true })).toBe(2);
    expect(effectiveLevel(1, 1, { adaptive: true, maxLevel: 4, easyMode: true })).toBe(1);
    expect(effectiveLevel(3, 1, { adaptive: false, maxLevel: 4, easyMode: false })).toBe(3);
  });
});
