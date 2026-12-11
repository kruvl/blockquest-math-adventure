import { evaluate } from '../mathematics/arithmetic';
import {
  digitsOf,
  estimateSolution,
  hiddenSolution,
  jumpSolution,
  paritySolution,
  partialSteps,
  placeValues,
  type NTFocus,
} from '../mathematics/numberTalks';
import type { Challenge, ChallengeKind, Expression, Skill } from '../mathematics/types';
import { parseWholeNumber, type ChallengeInput } from '../mathematics/validation';

/**
 * Detección de errores frecuentes (concepciones erróneas típicas de 3.º). Cada respuesta
 * equivocada se compara con patrones conocidos; si encaja, se anota una etiqueta. Cuando una
 * etiqueta se repite, el juego propone actividades de refuerzo específicas.
 *
 * Etiquetas:
 * - regroup: olvidar la llevada o el préstamo (la respuesta difiere en 10, 100 o 1 000).
 * - subSwap: en la resta, restar "el pequeño del grande" en cada columna (52 − 17 = 45).
 * - placeValue: confundir posiciones u olvidar un cero intercalado (78 en vez de 708).
 * - parity / parityRule: pares e impares; propiedad de la suma de pares e impares.
 * - jump: saltos en la recta numérica de tamaño equivocado.
 * - estimate / hidden: estimación y dígitos ocultos.
 * - arrays: confundir filas y columnas.
 * - table3 … table10: un hecho de una tabla concreta.
 */
export type ErrorTag = string;

export const KNOWN_TAGS: readonly string[] = [
  'regroup',
  'subSwap',
  'placeValue',
  'parity',
  'parityRule',
  'jump',
  'estimate',
  'hidden',
  'arrays',
  ...[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `table${n}`),
];

/** Resta columna a columna "del grande el pequeño" (error clásico). */
export function swapSubtraction(a: number, b: number): number {
  const width = String(a).length;
  const da = digitsOf(a, width);
  const db = digitsOf(b, width);
  return Number(da.map((d, i) => Math.abs(d - (db[i] ?? 0))).join(''));
}

function samePlaceConfusion(given: number, correct: number): boolean {
  if (given === correct) return false;
  const g = String(given);
  const c = String(correct);
  // Mismas cifras en otro orden, o el número sin sus ceros (708 → 78).
  if (g.length === c.length && g.split('').sort().join('') === c.split('').sort().join('')) return true;
  return c.includes('0') && c.replace(/0/g, '') === g.replace(/0/g, '') && g.length < c.length;
}

function addSubTags(expr: Expression, given: number, jump = false): ErrorTag[] {
  const correct = evaluate(expr);
  const tags: ErrorTag[] = [];
  const diff = Math.abs(given - correct);
  if (expr.op === 'sub' && given === swapSubtraction(expr.a, expr.b) && given !== correct) tags.push('subSwap');
  else if ([10, 100, 1000].includes(diff)) tags.push(jump ? 'jump' : 'regroup');
  if (samePlaceConfusion(given, correct)) tags.push('placeValue');
  return tags;
}

/** Tabla a la que se atribuye un error de multiplicación (prioridad: 3 y 6). */
export function tableOf(a: number, b: number): number | null {
  if (a < 2 || b < 2 || a > 10 || b > 10) return null;
  if (a === 6 || b === 6) return 6;
  if (a === 3 || b === 3) return 3;
  return Math.max(a, b);
}

function num(raw: unknown): number | null {
  const p = parseWholeNumber(raw);
  return p.ok ? p.value : null;
}

/** Etiquetas de error que sugiere una respuesta equivocada. */
export function diagnose(ch: Challenge, input: ChallengeInput): ErrorTag[] {
  const g = num(input[0]);
  switch (ch.kind) {
    case 'result':
    case 'problem':
      if (g === null) return [];
      if (ch.expr.op === 'mul') {
        const t = tableOf(ch.expr.a, ch.expr.b);
        return g !== evaluate(ch.expr) && t ? [`table${t}`] : [];
      }
      return g !== evaluate(ch.expr) ? addSubTags(ch.expr, g) : [];
    case 'missing': {
      if (ch.expr.op !== 'mul') return [];
      const t = tableOf(ch.expr.a, ch.expr.b);
      const answer = ch.hidden === 0 ? ch.expr.a : ch.expr.b;
      return g !== null && g !== answer && t ? [`table${t}`] : [];
    }
    case 'visual': {
      const t = tableOf(ch.groups, ch.perGroup);
      return g !== null && g !== ch.groups * ch.perGroup && t ? [`table${t}`] : [];
    }
    case 'parity':
      if (g === null || g === paritySolution(ch)) return [];
      return [ch.mode === 'sum' ? 'parityRule' : 'parity'];
    case 'abacus':
      if (ch.mode === 'beads' || g === null || g === ch.n) return [];
      return ['placeValue'];
    case 'expand': {
      const parts = placeValues(ch.n);
      const wrong = parts.some((v, i) => {
        const x = num(input[i]);
        return x !== null && x !== v;
      });
      return wrong ? ['placeValue'] : [];
    }
    case 'partial': {
      const steps = partialSteps(ch.expr);
      const last = num(input[steps.length - 1]);
      const finalValue = steps[steps.length - 1]?.value ?? 0;
      if (last !== null && last !== finalValue) return addSubTags(ch.expr, last);
      return [];
    }
    case 'jump': {
      if (g === null || g === jumpSolution(ch)) return [];
      const expr: Expression =
        ch.mode === 'backward'
          ? { op: 'sub', a: ch.start, b: ch.delta }
          : ch.mode === 'forward'
            ? { op: 'add', a: ch.start, b: ch.delta }
            : { op: 'sub', a: ch.start + ch.delta, b: ch.start };
      const tags = addSubTags(expr, g, true);
      return tags.length ? tags : ['jump'];
    }
    case 'estimate':
      return g !== null && g !== estimateSolution(ch) ? ['estimate'] : [];
    case 'hidden': {
      const sol = hiddenSolution(ch);
      const mx = num(input[1]);
      return (g !== null && g !== sol.min) || (mx !== null && mx !== sol.max) ? ['hidden'] : [];
    }
    case 'array': {
      const r = num(input[0]);
      const c = num(input[1]);
      const p = num(input[2]);
      const tags: ErrorTag[] = [];
      if (ch.mode === 'shade' && r === ch.cols && c === ch.rows && ch.rows !== ch.cols) tags.push('arrays');
      const t = tableOf(ch.rows, ch.cols);
      if (p !== null && p !== ch.rows * ch.cols && t) tags.push(`table${t}`);
      return tags;
    }
    default:
      return [];
  }
}

// --------------------------------------------------------------- refuerzo

export interface ReinforceStep {
  skill: Skill;
  kind?: ChallengeKind;
  focus?: NTFocus;
}

/** Actividad de refuerzo para cada error frecuente. */
export function reinforcementFor(tag: ErrorTag): ReinforceStep {
  switch (tag) {
    case 'regroup':
      return { skill: 'bigAddSub', kind: 'partial', focus: { regroup: true } };
    case 'subSwap':
      return { skill: 'bigAddSub', kind: 'partial', focus: { regroup: true, op: 'sub' } };
    case 'placeValue':
      return { skill: 'placeValue', kind: 'abacus', focus: { zero: true } };
    case 'parity':
    case 'parityRule':
      return { skill: 'parity', kind: 'parity' };
    case 'jump':
      return { skill: 'numberLine', kind: 'jump' };
    case 'estimate':
      return { skill: 'estimation', kind: 'estimate' };
    case 'hidden':
      return { skill: 'estimation', kind: 'hidden' };
    case 'arrays':
      return { skill: 'arrays', kind: 'array' };
    default: {
      const m = /^table(\d+)$/.exec(tag);
      const table = m ? Number(m[1]) : 3;
      return { skill: 'arrays', kind: 'array', focus: { table } };
    }
  }
}

export interface TagState {
  /** Veces que se ha observado el error (disminuye al practicar con éxito). */
  n: number;
  last: number;
}

/** Número de repeticiones a partir del cual un error se considera "recurrente". */
export const RECURRENT_AT = 2;

/** Errores recurrentes, del más frecuente al menos frecuente. */
export function recurrentTags(tags: Record<string, TagState>): ErrorTag[] {
  return Object.entries(tags)
    .filter(([, v]) => v.n >= RECURRENT_AT)
    .sort((a, b) => b[1].n - a[1].n || b[1].last - a[1].last)
    .map(([k]) => k);
}

/** ¿Este reto, resuelto bien a la primera, trabaja el error indicado? */
export function practisesTag(ch: Challenge, tag: ErrorTag): boolean {
  const r = reinforcementFor(tag);
  if (r.skill !== ch.skill) {
    // Las tablas también se refuerzan con la habilidad "tablas".
    const m = /^table(\d+)$/.exec(tag);
    if (m && ch.skill === 'tables') return true;
    if ((tag === 'regroup' || tag === 'subSwap') && ch.skill === 'numberLine') return true;
    return false;
  }
  if (r.focus?.table && ch.kind === 'array') return ch.rows === r.focus.table || ch.cols === r.focus.table;
  return !r.kind || r.kind === ch.kind;
}
