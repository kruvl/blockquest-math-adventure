import { apply, evaluate, placeValueParts } from './arithmetic';
import {
  beadsOk,
  estimateSolution,
  hiddenSolution,
  jumpSolution,
  ntFieldCount,
  paritySolution,
  partialSteps,
  placeValues,
} from './numberTalks';
import type { Challenge, Operation, TargetRules } from './types';

export type ParseResult = { ok: true; value: number } | { ok: false; reason: 'empty' | 'notWholeNumber' | 'tooLarge' };

/** Valor máximo admitido en cualquier casilla (evita números absurdos). */
export const MAX_INPUT = 99999;

/**
 * Convierte el texto de una casilla en un número entero no negativo.
 * Solo se aceptan dígitos: se rechazan signos, decimales, exponentes y espacios internos.
 */
export function parseWholeNumber(raw: unknown): ParseResult {
  if (typeof raw === 'number') {
    if (!Number.isInteger(raw) || raw < 0) return { ok: false, reason: 'notWholeNumber' };
    if (raw > MAX_INPUT) return { ok: false, reason: 'tooLarge' };
    return { ok: true, value: raw };
  }
  if (typeof raw !== 'string') return { ok: false, reason: 'notWholeNumber' };
  const s = raw.trim();
  if (s === '') return { ok: false, reason: 'empty' };
  if (!/^\d+$/.test(s)) return { ok: false, reason: 'notWholeNumber' };
  if (s.length > 5) return { ok: false, reason: 'tooLarge' };
  const value = Number.parseInt(s, 10);
  if (value > MAX_INPUT) return { ok: false, reason: 'tooLarge' };
  return { ok: true, value };
}

export type FieldReason =
  | 'ok'
  | 'empty'
  | 'notWholeNumber'
  | 'tooLarge'
  | 'mathWrong'
  | 'belowMin'
  | 'aboveMax'
  | 'factorTooSmall'
  | 'negative';

export interface CodeResult {
  correct: boolean;
  reason: FieldReason;
  /** Resultado que produce realmente la operación escrita (para dar pistas). */
  computed?: number;
}

/**
 * Valida un código del portal: [a] op [b] = objetivo.
 * Acepta cualquier combinación matemáticamente correcta que cumpla las reglas mostradas.
 */
export function validateCode(
  op: Operation,
  rawA: unknown,
  rawB: unknown,
  target: number,
  rules: TargetRules,
): CodeResult {
  const pa = parseWholeNumber(rawA);
  const pb = parseWholeNumber(rawB);
  if (!pa.ok) return { correct: false, reason: pa.reason };
  if (!pb.ok) return { correct: false, reason: pb.reason };
  const a = pa.value;
  const b = pb.value;
  const computed = apply(op, a, b);
  if (a < rules.minOperand || b < rules.minOperand) return { correct: false, reason: 'belowMin', computed };
  if (a > rules.maxOperand || b > rules.maxOperand) return { correct: false, reason: 'aboveMax', computed };
  if (op === 'mul' && (a < rules.minFactor || b < rules.minFactor)) {
    return { correct: false, reason: 'factorTooSmall', computed };
  }
  if (computed < 0) return { correct: false, reason: 'negative', computed };
  if (computed !== target) return { correct: false, reason: 'mathWrong', computed };
  return { correct: true, reason: 'ok', computed };
}

/** Respuesta de un reto: una lista de valores (texto, número o índice de opción). */
export type ChallengeInput = Array<string | number>;

export interface ValidationResult {
  /** Verdadero si todas las casillas son correctas. */
  correct: boolean;
  /** Resultado por casilla, para permitir corregir solo la casilla equivocada. */
  fields: CodeResult[];
}

function checkNumber(raw: unknown, expected: number): CodeResult {
  const p = parseWholeNumber(raw);
  if (!p.ok) return { correct: false, reason: p.reason };
  return p.value === expected
    ? { correct: true, reason: 'ok', computed: p.value }
    : { correct: false, reason: 'mathWrong', computed: p.value };
}

/** Número de casillas que espera cada reto. */
export function expectedFieldCount(ch: Challenge): number {
  switch (ch.kind) {
    case 'target':
      return 6;
    case 'decompose':
      return placeValueParts(ch.a).length + 1;
    default:
      return ntFieldCount(ch) ?? 1;
  }
}

/** Resultado correcto de un reto de casilla única (útil para pistas y soluciones). */
export function solutionValue(ch: Challenge): number | null {
  switch (ch.kind) {
    case 'result':
    case 'problem':
      return evaluate(ch.expr);
    case 'missing':
      return ch.hidden === 0 ? ch.expr.a : ch.expr.b;
    case 'visual':
      return ch.groups * ch.perGroup;
    case 'choose':
      return ch.options.findIndex((o) => evaluate(o) === ch.target);
    case 'decompose':
      return ch.a * ch.b;
    case 'target':
      return null;
    case 'parity':
      return paritySolution(ch);
    case 'abacus':
      return ch.n;
    case 'jump':
      return jumpSolution(ch);
    case 'estimate':
      return estimateSolution(ch);
    case 'partial': {
      const steps = partialSteps(ch.expr);
      return steps[steps.length - 1]?.value ?? null;
    }
    case 'array':
      return ch.rows * ch.cols;
    case 'expand':
    case 'hidden':
      return null;
  }
}

/** Valida la respuesta de cualquier tipo de reto. */
export function validateChallenge(ch: Challenge, input: ChallengeInput): ValidationResult {
  const fields: CodeResult[] = [];
  switch (ch.kind) {
    case 'result':
    case 'problem':
      fields.push(checkNumber(input[0], evaluate(ch.expr)));
      break;
    case 'missing': {
      const target = evaluate(ch.expr);
      const p = parseWholeNumber(input[0]);
      if (!p.ok) {
        fields.push({ correct: false, reason: p.reason });
        break;
      }
      const a = ch.hidden === 0 ? p.value : ch.expr.a;
      const b = ch.hidden === 1 ? p.value : ch.expr.b;
      const computed = apply(ch.expr.op, a, b);
      fields.push(
        computed === target
          ? { correct: true, reason: 'ok', computed }
          : { correct: false, reason: 'mathWrong', computed },
      );
      break;
    }
    case 'choose': {
      const p = parseWholeNumber(input[0]);
      const option = p.ok ? ch.options[p.value] : undefined;
      if (!option) {
        fields.push({ correct: false, reason: 'notWholeNumber' });
        break;
      }
      const computed = evaluate(option);
      fields.push(
        computed === ch.target
          ? { correct: true, reason: 'ok', computed }
          : { correct: false, reason: 'mathWrong', computed },
      );
      break;
    }
    case 'visual':
      fields.push(checkNumber(input[0], ch.groups * ch.perGroup));
      break;
    case 'decompose': {
      const parts = placeValueParts(ch.a);
      parts.forEach((part, i) => fields.push(checkNumber(input[i], part * ch.b)));
      fields.push(checkNumber(input[parts.length], ch.a * ch.b));
      break;
    }
    case 'target': {
      const ops: Operation[] = ['add', 'sub', 'mul'];
      ops.forEach((op, i) => {
        const r = validateCode(op, input[i * 2], input[i * 2 + 1], ch.target, ch.rules);
        // Se registra el mismo resultado para las dos casillas de la operación.
        fields.push(r, r);
      });
      break;
    }
    case 'parity':
      fields.push(checkNumber(input[0], paritySolution(ch)));
      break;
    case 'abacus': {
      if (ch.mode === 'beads' && ch.beads) {
        const p = parseWholeNumber(input[0]);
        if (!p.ok) fields.push({ correct: false, reason: p.reason });
        else
          fields.push(
            beadsOk(p.value, ch.beads)
              ? { correct: true, reason: 'ok', computed: p.value }
              : { correct: false, reason: 'mathWrong', computed: p.value },
          );
      } else fields.push(checkNumber(input[0], ch.n));
      break;
    }
    case 'expand':
      placeValues(ch.n).forEach((v, i) => fields.push(checkNumber(input[i], v)));
      break;
    case 'partial':
      partialSteps(ch.expr).forEach((step, i) => fields.push(checkNumber(input[i], step.value)));
      break;
    case 'jump':
      fields.push(checkNumber(input[0], jumpSolution(ch)));
      break;
    case 'estimate':
      fields.push(checkNumber(input[0], estimateSolution(ch)));
      break;
    case 'hidden': {
      const sol = hiddenSolution(ch);
      fields.push(checkNumber(input[0], sol.min), checkNumber(input[1], sol.max));
      break;
    }
    case 'array': {
      const product = ch.rows * ch.cols;
      if (ch.mode === 'shade') {
        fields.push(checkNumber(input[0], ch.rows), checkNumber(input[1], ch.cols));
      } else {
        // Al contar, vale escribir filas × columnas o columnas × filas.
        const p0 = parseWholeNumber(input[0]);
        const p1 = parseWholeNumber(input[1]);
        const swapped = p0.ok && p1.ok && p0.value === ch.cols && p1.value === ch.rows;
        fields.push(
          checkNumber(input[0], swapped ? ch.cols : ch.rows),
          checkNumber(input[1], swapped ? ch.rows : ch.cols),
        );
      }
      fields.push(checkNumber(input[2], product));
      break;
    }
  }
  return { correct: fields.length > 0 && fields.every((f) => f.correct), fields };
}

/** Comprueba si un número objetivo admite suma, resta y multiplicación válidas. */
export function targetIsSolvable(target: number, rules: TargetRules, tables?: number[]): boolean {
  if (!Number.isInteger(target) || target < 2) return false;
  // Suma: a + b con a, b ≥ minOperand.
  const sumOk = target >= rules.minOperand * 2 && target - rules.minOperand <= rules.maxOperand;
  // Resta: (target + b) − b con b ≥ minOperand y minuendo ≤ maxOperand.
  const subOk = target + rules.minOperand <= rules.maxOperand;
  let mulOk = false;
  for (let a = rules.minFactor; a * a <= target; a++) {
    if (target % a !== 0) continue;
    const b = target / a;
    if (b < rules.minFactor || b > rules.maxOperand) continue;
    if (!tables || tables.includes(a) || tables.includes(b)) {
      mulOk = true;
      break;
    }
  }
  return sumOk && subOk && mulOk;
}
