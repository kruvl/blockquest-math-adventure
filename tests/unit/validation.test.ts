import { describe, expect, it } from 'vitest';
import { parseWholeNumber, validateChallenge, validateCode, targetIsSolvable } from '../../src/mathematics/validation';
import type { Challenge, TargetRules } from '../../src/mathematics/types';

const rules: TargetRules = { minOperand: 1, maxOperand: 100, minFactor: 2 };

describe('parseWholeNumber', () => {
  it('acepta enteros no negativos', () => {
    expect(parseWholeNumber('48')).toEqual({ ok: true, value: 48 });
    expect(parseWholeNumber(' 7 ')).toEqual({ ok: true, value: 7 });
    expect(parseWholeNumber('0')).toEqual({ ok: true, value: 0 });
    expect(parseWholeNumber(12)).toEqual({ ok: true, value: 12 });
  });
  it.each(['', '   '])('rechaza vacío %j', (v) => {
    expect(parseWholeNumber(v)).toEqual({ ok: false, reason: 'empty' });
  });
  it.each(['-3', '+5', '4.5', '1e2', '4 8', 'abc', '2*24', '24+24', '0x10', 'NaN', 'Infinity', '٣'])(
    'rechaza entradas no enteras %j',
    (v) => {
      expect(parseWholeNumber(v).ok).toBe(false);
    },
  );
  it('rechaza números demasiado grandes y tipos extraños', () => {
    expect(parseWholeNumber('123456')).toEqual({ ok: false, reason: 'tooLarge' });
    expect(parseWholeNumber(-1).ok).toBe(false);
    expect(parseWholeNumber(2.5).ok).toBe(false);
    expect(parseWholeNumber(null).ok).toBe(false);
    expect(parseWholeNumber({}).ok).toBe(false);
  });
});

describe('validateCode (tres códigos)', () => {
  it('acepta todas las sumas correctas para 48', () => {
    for (let a = 1; a <= 47; a++) expect(validateCode('add', String(a), String(48 - a), 48, rules).correct).toBe(true);
  });
  it('acepta restas alternativas', () => {
    expect(validateCode('sub', '50', '2', 48, rules).correct).toBe(true);
    expect(validateCode('sub', '60', '12', 48, rules).correct).toBe(true);
    expect(validateCode('sub', '100', '52', 48, rules).correct).toBe(true);
  });
  it('acepta todas las multiplicaciones válidas de 48 en cualquier orden', () => {
    for (const [a, b] of [
      [24, 2],
      [2, 24],
      [12, 4],
      [4, 12],
      [6, 8],
      [8, 6],
      [16, 3],
      [3, 16],
    ]) {
      expect(validateCode('mul', String(a), String(b), 48, rules).correct).toBe(true);
    }
  });
  it('rechaza operaciones incorrectas e informa el resultado real', () => {
    const r = validateCode('mul', '6', '7', 48, rules);
    expect(r.correct).toBe(false);
    expect(r.reason).toBe('mathWrong');
    expect(r.computed).toBe(42);
    expect(validateCode('add', '20', '20', 48, rules).correct).toBe(false);
    expect(validateCode('sub', '50', '3', 48, rules).correct).toBe(false);
  });
  it('aplica las reglas mostradas al jugador', () => {
    expect(validateCode('mul', '1', '48', 48, rules).reason).toBe('factorTooSmall');
    expect(validateCode('add', '0', '48', 48, rules).reason).toBe('belowMin');
    expect(validateCode('sub', '148', '100', 48, rules).reason).toBe('aboveMax');
    expect(validateCode('sub', '2', '50', 48, rules).correct).toBe(false);
  });
  it('rechaza casillas vacías o inválidas', () => {
    expect(validateCode('add', '', '24', 48, rules).reason).toBe('empty');
    expect(validateCode('add', '24', '2x', 48, rules).reason).toBe('notWholeNumber');
  });
});

describe('validateChallenge', () => {
  it('modalidad A: completar el resultado', () => {
    const ch: Challenge = { kind: 'result', id: 'a', skill: 'mul2x1', level: 3, expr: { op: 'mul', a: 23, b: 3 } };
    expect(validateChallenge(ch, ['69']).correct).toBe(true);
    expect(validateChallenge(ch, ['68']).correct).toBe(false);
  });
  it('modalidad B: número faltante', () => {
    const ch: Challenge = {
      kind: 'missing',
      id: 'b',
      skill: 'tables',
      level: 2,
      expr: { op: 'mul', a: 6, b: 7 },
      hidden: 1,
    };
    expect(validateChallenge(ch, ['7']).correct).toBe(true);
    expect(validateChallenge(ch, ['6']).correct).toBe(false);
    const sub: Challenge = {
      kind: 'missing',
      id: 'c',
      skill: 'subtraction',
      level: 2,
      expr: { op: 'sub', a: 60, b: 12 },
      hidden: 1,
    };
    expect(validateChallenge(sub, ['12']).correct).toBe(true);
  });
  it('modalidad C: elegir la operación correcta', () => {
    const ch: Challenge = {
      kind: 'choose',
      id: 'c',
      skill: 'tables',
      level: 2,
      target: 48,
      options: [
        { op: 'mul', a: 6, b: 7 },
        { op: 'mul', a: 6, b: 8 },
        { op: 'mul', a: 7, b: 8 },
      ],
    };
    expect(validateChallenge(ch, [1]).correct).toBe(true);
    expect(validateChallenge(ch, [0]).correct).toBe(false);
    expect(validateChallenge(ch, [9]).correct).toBe(false);
  });
  it('modalidad E: multiplicación visual', () => {
    const ch: Challenge = { kind: 'visual', id: 'e', skill: 'tables', level: 1, groups: 4, perGroup: 6, item: 'coin' };
    expect(validateChallenge(ch, ['24']).correct).toBe(true);
  });
  it('modalidad F: descomposición, casilla por casilla', () => {
    const ch: Challenge = { kind: 'decompose', id: 'f', skill: 'decomposition', level: 3, a: 24, b: 2 };
    expect(validateChallenge(ch, ['40', '8', '48']).correct).toBe(true);
    const partial = validateChallenge(ch, ['40', '9', '48']);
    expect(partial.correct).toBe(false);
    expect(partial.fields.map((f) => f.correct)).toEqual([true, false, true]);
  });
  it('modalidad D: tres códigos, permite corregir solo la operación equivocada', () => {
    const ch: Challenge = { kind: 'target', id: 'd', skill: 'target', level: 2, target: 48, rules };
    const r = validateChallenge(ch, ['30', '18', '60', '11', '6', '8']);
    expect(r.correct).toBe(false);
    expect(r.fields.map((f) => f.correct)).toEqual([true, true, false, false, true, true]);
    expect(validateChallenge(ch, ['24', '24', '50', '2', '24', '2']).correct).toBe(true);
  });
  it('modalidad G: problemas', () => {
    const ch: Challenge = {
      kind: 'problem',
      id: 'g',
      skill: 'problems',
      level: 1,
      theme: 'pirate',
      template: 'pirate_chests',
      expr: { op: 'mul', a: 4, b: 8 },
    };
    expect(validateChallenge(ch, ['32']).correct).toBe(true);
  });
});

describe('targetIsSolvable', () => {
  it('detecta números sin multiplicación no trivial', () => {
    expect(targetIsSolvable(13, rules)).toBe(false);
    expect(targetIsSolvable(48, rules)).toBe(true);
    expect(targetIsSolvable(1, rules)).toBe(false);
  });
});
