import type { Rng } from '../core/rng';
import { uid } from '../core/rng';
import { evaluate, needsRegrouping } from './arithmetic';
import { targetRulesFor } from './levels';
import { templatesFor } from './problems';
import type { Challenge, ChallengeKind, Expression, LevelConfig, ProblemTheme, Skill, VisualItem } from './types';
import { FOCUS_TABLES, genBig, genNTChallenge, type NTFocus } from './numberTalks';
import type { Rep } from './types';
import { targetIsSolvable } from './validation';

/**
 * Motor de generación constructiva: primero se eligen los números que cumplen
 * las restricciones del nivel y después se construye el enunciado. Así nunca se
 * generan preguntas imposibles, resultados negativos, divisiones ni decimales.
 */
export interface GenContext {
  level: LevelConfig;
  rng: Rng;
  /** Firmas de ejercicios recientes, para evitar repeticiones. */
  recent?: readonly string[];
  theme?: ProblemTheme;
  /** Representación (concreta, visual o simbólica) para las actividades Number Talks. */
  rep?: Rep;
  /** Refuerzo dirigido (errores frecuentes). */
  focus?: NTFocus;
}

const MAX_RETRIES = 25;

// ---------------------------------------------------------------- operaciones

export function genAddition(level: LevelConfig, rng: Rng): Expression {
  if (level.addMax <= 30) {
    const sum = rng.int(6, level.addMax);
    const a = rng.int(1, sum - 1);
    return { op: 'add', a, b: sum - a };
  }
  // Sumas de dos cifras: ambos sumandos entre 10 y el límite.
  const max = level.addMax;
  const sum = rng.int(25, max);
  const a = rng.int(10, sum - 10);
  return { op: 'add', a, b: sum - a };
}

export function genSubtraction(level: LevelConfig, rng: Rng): Expression {
  if (level.subMax <= 30) {
    const m = rng.int(6, level.subMax);
    const s = rng.int(1, m - 1);
    return { op: 'sub', a: m, b: s };
  }
  const m = rng.int(25, level.subMax);
  const s = rng.int(10, m - 5);
  return { op: 'sub', a: m, b: s };
}

export function genTable(level: LevelConfig, rng: Rng, focusTable?: number): Expression {
  // Las tablas del 3 y del 6 (Stretch 2) aparecen con más frecuencia, si están permitidas.
  const focus = level.tables.filter((x) => FOCUS_TABLES.includes(x));
  const t =
    focusTable && level.tables.includes(focusTable)
      ? focusTable
      : focus.length && rng.chance(0.45)
        ? rng.pick(focus)
        : rng.pick(level.tables);
  const f = rng.int(2, level.tableFactorMax);
  return rng.chance(0.5) ? { op: 'mul', a: t, b: f } : { op: 'mul', a: f, b: t };
}

/** Multiplicación de dos cifras (o tres, si está habilitado) por una cifra. */
export function genMulMultiDigit(level: LevelConfig, rng: Rng): Expression {
  if (level.threeDigit && rng.chance(0.35)) {
    const a = rng.int(100, 250);
    const b = rng.int(2, 4);
    return { op: 'mul', a, b };
  }
  if (level.twoDigit === 'regroup') {
    for (let i = 0; i < MAX_RETRIES; i++) {
      const a = rng.int(12, 49);
      const b = rng.int(2, 6);
      if (needsRegrouping(a, b)) return { op: 'mul', a, b };
    }
    return { op: 'mul', a: 24, b: 3 };
  }
  // Sin reagrupación (también se usa como versión suave en niveles 1 y 2).
  const maxB = level.twoDigit === 'none' ? 3 : 4;
  for (let i = 0; i < MAX_RETRIES * 2; i++) {
    const b = rng.int(2, maxB);
    const tens = rng.int(1, Math.max(1, Math.floor(9 / b)));
    const ones = rng.int(0, Math.floor(9 / b));
    const a = tens * 10 + ones;
    if (a >= 11 && !needsRegrouping(a, b)) return { op: 'mul', a, b };
  }
  return { op: 'mul', a: 12, b: 2 };
}

function exprForSkill(skill: Skill, level: LevelConfig, rng: Rng, focus?: NTFocus): Expression {
  switch (skill) {
    case 'bigAddSub':
      return genBig(level.id, rng, focus ?? {});
    case 'parity':
    case 'placeValue':
    case 'numberLine':
    case 'estimation':
      return genAddition(level, rng);
    case 'arrays':
      return genTable(level, rng, focus?.table);
    case 'addition':
      return genAddition(level, rng);
    case 'subtraction':
      return genSubtraction(level, rng);
    case 'mul2x1':
    case 'decomposition':
      return genMulMultiDigit(level, rng);
    case 'tables':
    case 'target':
      return genTable(level, rng, focus?.table);
    case 'problems':
      return rng.pick([genAddition, genSubtraction, genTable])(level, rng);
  }
}

// ------------------------------------------------------------ número objetivo

/** Indica si un objetivo tiene una multiplicación adecuada al nivel. */
export function targetFitsLevel(target: number, level: LevelConfig): boolean {
  const rules = targetRulesFor(level);
  if (!targetIsSolvable(target, rules)) return false;
  for (let a = 2; a * a <= target; a++) {
    if (target % a !== 0) continue;
    const b = target / a;
    const tableOk =
      (level.tables.includes(a) && b <= level.tableFactorMax) ||
      (level.tables.includes(b) && a <= level.tableFactorMax);
    const twoDigitOk = level.twoDigit !== 'none' && a <= 9 && b >= 10 && b <= 99;
    const threeDigitOk = level.threeDigit && a <= 9 && b >= 100;
    if (tableOk || twoDigitOk || threeDigitOk) return true;
  }
  return false;
}

/**
 * Elige un número objetivo. Usa primero la lista sugerida del mundo (filtrada por
 * el nivel); si ninguno sirve, lo construye multiplicando factores apropiados.
 */
export function generateTarget(
  level: LevelConfig,
  rng: Rng,
  suggested: readonly number[] = [],
  avoid: readonly number[] = [],
): number {
  const fits = suggested.filter((n) => n >= 6 && n <= Math.max(level.targetMax, 30) && targetFitsLevel(n, level));
  const fresh = fits.filter((n) => !avoid.includes(n));
  if (fresh.length) return rng.pick(fresh);
  if (fits.length && rng.chance(0.3)) return rng.pick(fits);
  for (let i = 0; i < MAX_RETRIES * 4; i++) {
    let target: number;
    if (level.twoDigit !== 'none' && rng.chance(0.4)) {
      const e = genMulMultiDigit(level, rng);
      target = e.a * e.b;
    } else {
      const e = genTable(level, rng);
      target = e.a * e.b;
    }
    if (target >= level.targetMin && target <= level.targetMax && targetFitsLevel(target, level)) {
      if (!avoid.includes(target) || i > MAX_RETRIES * 2) return target;
    }
  }
  return 12;
}

// ------------------------------------------------------------------- retos

export function challengeSignature(ch: Challenge): string {
  switch (ch.kind) {
    case 'result':
    case 'missing':
    case 'problem':
      return `${ch.kind}:${ch.expr.op}:${Math.min(ch.expr.a, ch.expr.b)}:${Math.max(ch.expr.a, ch.expr.b)}`;
    case 'choose':
    case 'target':
      return `${ch.kind}:${ch.target}`;
    case 'visual':
      return `visual:${ch.groups}:${ch.perGroup}`;
    case 'decompose':
      return `decompose:${ch.a}:${ch.b}`;
    case 'parity':
      return `parity:${ch.mode}:${ch.n}:${ch.a}:${ch.b}`;
    case 'abacus':
    case 'expand':
      return `${ch.kind}:${ch.n}`;
    case 'partial':
      return `partial:${ch.expr.op}:${ch.expr.a}:${ch.expr.b}`;
    case 'jump':
      return `jump:${ch.mode}:${ch.start}:${ch.delta}`;
    case 'estimate':
      return `estimate:${ch.expr.op}:${ch.expr.a}:${ch.expr.b}`;
    case 'hidden':
      return `hidden:${ch.a.join('')}:${ch.b.join('')}`;
    case 'array':
      return `array:${ch.rows}:${ch.cols}`;
  }
}

/** Tipos de reto posibles para cada habilidad. */
export const KINDS_BY_SKILL: Record<Skill, ChallengeKind[]> = {
  addition: ['result', 'missing', 'choose'],
  subtraction: ['result', 'missing', 'choose'],
  tables: ['result', 'missing', 'choose', 'visual'],
  mul2x1: ['result', 'missing'],
  decomposition: ['decompose'],
  target: ['target'],
  problems: ['problem'],
  parity: ['parity'],
  placeValue: ['abacus', 'expand'],
  bigAddSub: ['partial', 'partial', 'result', 'missing'],
  numberLine: ['jump'],
  estimation: ['estimate', 'hidden'],
  arrays: ['array'],
};

/** Representación por defecto según el nivel (si no la indica el sistema adaptativo). */
export function defaultRep(level: LevelConfig): Rep {
  return level.id <= 1 ? 0 : level.id <= 3 ? 1 : 2;
}

function makeChoose(skill: Skill, ctx: GenContext): Challenge {
  const { level, rng } = ctx;
  const correct = exprForSkill(skill, level, rng);
  const target = evaluate(correct);
  const options: Expression[] = [correct];
  const used = new Set<number>([target]);
  for (let i = 0; options.length < 3 && i < 60; i++) {
    const delta = rng.pick([-2, -1, 1, 2]);
    const changeA = rng.chance(0.5);
    const d: Expression = {
      op: correct.op,
      a: changeA ? correct.a + delta : correct.a,
      b: changeA ? correct.b : correct.b + delta,
    };
    if (d.a < 1 || d.b < 1) continue;
    const v = evaluate(d);
    if (v <= 0 || used.has(v)) continue;
    used.add(v);
    options.push(d);
  }
  // Respaldo: siempre tres opciones con un único valor correcto.
  let extra = 1;
  while (options.length < 3) {
    const d: Expression = { op: correct.op, a: correct.a + 2 + extra, b: correct.b };
    const v = evaluate(d);
    if (!used.has(v) && v > 0) {
      used.add(v);
      options.push(d);
    }
    extra++;
  }
  return { kind: 'choose', id: uid('ch'), skill, level: level.id, target, options: rng.shuffle(options) };
}

function makeVisual(ctx: GenContext): Challenge {
  const { level, rng } = ctx;
  const groups = rng.int(2, Math.min(6, Math.max(...level.tables)));
  const perGroup = rng.int(2, level.id === 1 ? 5 : 8);
  const item: VisualItem = rng.pick(['coin', 'gem', 'block', 'star'] as const);
  return { kind: 'visual', id: uid('ch'), skill: 'tables', level: level.id, groups, perGroup, item };
}

function makeProblem(ctx: GenContext): Challenge {
  const { level, rng } = ctx;
  const theme = ctx.theme ?? rng.pick(['pirate', 'builder', 'space', 'explorer', 'castle'] as const);
  const tpl = rng.pick(templatesFor(theme));
  let expr: Expression;
  // A partir del nivel 3, la mitad de los problemas de suma y resta usan números de 3 y 4 cifras.
  const big = level.id >= 3 && rng.chance(0.5);
  if (tpl.op === 'add') expr = big ? genBig(level.id, rng, {}, 'add') : genAddition(level, rng);
  else if (tpl.op === 'sub') expr = big ? genBig(level.id, rng, {}, 'sub') : genSubtraction(level, rng);
  else {
    // En los problemas de multiplicación: "a grupos de b". a pequeño para que la historia sea natural.
    const useTwoDigit = level.twoDigit !== 'none' && rng.chance(0.4);
    const e = useTwoDigit ? genMulMultiDigit(level, rng) : genTable(level, rng);
    const small = Math.min(e.a, e.b);
    const big = Math.max(e.a, e.b);
    expr = { op: 'mul', a: small, b: big };
  }
  return { kind: 'problem', id: uid('ch'), skill: 'problems', level: level.id, theme, template: tpl.id, expr };
}

function makeOne(skill: Skill, kind: ChallengeKind, ctx: GenContext, suggestedTargets?: readonly number[]): Challenge {
  const { level, rng } = ctx;
  switch (kind) {
    case 'result':
      return { kind, id: uid('ch'), skill, level: level.id, expr: exprForSkill(skill, level, rng, ctx.focus) };
    case 'missing': {
      const expr = exprForSkill(skill, level, rng, ctx.focus);
      // En la resta se oculta preferentemente el sustraendo (60 − [ ] = 48), que es más intuitivo.
      const hidden: 0 | 1 = expr.op === 'sub' ? (rng.chance(0.7) ? 1 : 0) : rng.chance(0.5) ? 0 : 1;
      return { kind, id: uid('ch'), skill, level: level.id, expr, hidden };
    }
    case 'choose':
      return makeChoose(skill, ctx);
    case 'visual':
      return makeVisual(ctx);
    case 'decompose': {
      const e = genMulMultiDigit(level, rng);
      const a = Math.max(e.a, e.b);
      const b = Math.min(e.a, e.b);
      return { kind, id: uid('ch'), skill: 'decomposition', level: level.id, a, b };
    }
    case 'problem':
      return makeProblem(ctx);
    case 'target': {
      const avoid = (ctx.recent ?? []).filter((s) => s.startsWith('target:')).map((s) => Number(s.split(':')[1]));
      const target = generateTarget(level, rng, suggestedTargets ?? [], avoid);
      return { kind, id: uid('ch'), skill: 'target', level: level.id, target, rules: targetRulesFor(level) };
    }
    default: {
      const nt = genNTChallenge(kind, {
        level: level.id,
        rep: ctx.rep ?? defaultRep(level),
        rng,
        ...(ctx.focus ? { focus: ctx.focus } : {}),
      });
      if (nt) return nt;
      return { kind: 'result', id: uid('ch'), skill, level: level.id, expr: genAddition(level, rng) };
    }
  }
}

/**
 * Genera un reto para una habilidad. Si se indica `kind`, se usa ese formato;
 * si no, se elige uno de los formatos de la habilidad. Se evitan repeticiones recientes.
 */
export function generateChallenge(
  skill: Skill,
  ctx: GenContext,
  kind?: ChallengeKind,
  suggestedTargets?: readonly number[],
): Challenge {
  const kinds = KINDS_BY_SKILL[skill];
  const recent = new Set(ctx.recent ?? []);
  let last: Challenge | null = null;
  for (let i = 0; i < MAX_RETRIES; i++) {
    const k = kind ?? ctx.rng.pick(kinds);
    const ch = makeOne(skill, k, ctx, suggestedTargets);
    last = ch;
    if (!recent.has(challengeSignature(ch))) return ch;
  }
  return last as Challenge;
}

/** Genera un ejercicio parecido a otro (después de mostrar una solución). */
export function generateSimilar(ch: Challenge, ctx: GenContext): Challenge {
  return generateChallenge(ch.skill, { ...ctx, recent: [...(ctx.recent ?? []), challengeSignature(ch)] }, ch.kind);
}
