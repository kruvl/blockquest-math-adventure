import type { Rng } from '../core/rng';
import { uid } from '../core/rng';
import type { BeadsRule, Challenge, Expression, LevelId, Rep, VisualItem } from './types';

/**
 * Actividades inspiradas en la metodología Number Talks de Innovamat (3.º, Stretches 1 y 2):
 * pares e impares, valor posicional con ábaco y bloques de base 10, sumas y restas de 3 y 4
 * cifras por descomposición, saltos en la recta numérica, estimación con manchas que tapan
 * dígitos y multiplicación con disposiciones rectangulares (filas × columnas).
 *
 * Igual que el resto del motor, la generación es constructiva: primero se eligen números que
 * cumplen las reglas y luego se arma el reto, así nunca hay retos imposibles.
 */

export interface NTLevel {
  /** Número máximo para valor posicional. */
  placeMax: number;
  columns: 3 | 4;
  /** Cifras de las sumas y restas grandes. */
  bigDigits: 3 | 4;
  /** Se permiten llevadas / préstamos. */
  regroup: boolean;
  /** Límite de la recta numérica y salto máximo. */
  lineMax: number;
  lineDeltaMax: number;
  /** Cifras de los números en estimación. */
  estDigits: 3 | 4;
  hiddenDigits: 2 | 3 | 4;
  hiddenCount: 1 | 2;
  arrayRowsMax: number;
  arrayColsMax: number;
  parityMax: number;
}

export const NT_LEVELS: Record<LevelId, NTLevel> = {
  1: {
    placeMax: 999,
    columns: 3,
    bigDigits: 3,
    regroup: false,
    lineMax: 1000,
    lineDeltaMax: 99,
    estDigits: 3,
    hiddenDigits: 2,
    hiddenCount: 1,
    arrayRowsMax: 5,
    arrayColsMax: 6,
    parityMax: 50,
  },
  2: {
    placeMax: 999,
    columns: 3,
    bigDigits: 3,
    regroup: true,
    lineMax: 1000,
    lineDeltaMax: 350,
    estDigits: 3,
    hiddenDigits: 3,
    hiddenCount: 1,
    arrayRowsMax: 6,
    arrayColsMax: 8,
    parityMax: 999,
  },
  3: {
    placeMax: 9999,
    columns: 4,
    bigDigits: 4,
    regroup: false,
    lineMax: 10000,
    lineDeltaMax: 999,
    estDigits: 4,
    hiddenDigits: 3,
    hiddenCount: 2,
    arrayRowsMax: 8,
    arrayColsMax: 9,
    parityMax: 9999,
  },
  4: {
    placeMax: 9999,
    columns: 4,
    bigDigits: 4,
    regroup: true,
    lineMax: 10000,
    lineDeltaMax: 2999,
    estDigits: 4,
    hiddenDigits: 4,
    hiddenCount: 2,
    arrayRowsMax: 10,
    arrayColsMax: 10,
    parityMax: 9999,
  },
  5: {
    placeMax: 9999,
    columns: 4,
    bigDigits: 4,
    regroup: true,
    lineMax: 10000,
    lineDeltaMax: 4999,
    estDigits: 4,
    hiddenDigits: 4,
    hiddenCount: 2,
    arrayRowsMax: 10,
    arrayColsMax: 10,
    parityMax: 9999,
  },
};

/** Tablas que se trabajan con prioridad (Stretch 2: tablas del 3 y del 6). */
export const FOCUS_TABLES: readonly number[] = [3, 6];

/** Pistas para orientar el generador hacia un refuerzo concreto. */
export interface NTFocus {
  /** Forzar llevadas / préstamos. */
  regroup?: boolean;
  /** Forzar un cero intercalado (708, 4 105…). */
  zero?: boolean;
  /** Tabla que se quiere reforzar (filas de la disposición). */
  table?: number;
  /** Operación preferida en sumas y restas. */
  op?: 'add' | 'sub';
}

export interface NTContext {
  level: LevelId;
  rep: Rep;
  rng: Rng;
  focus?: NTFocus;
}

const RETRIES = 60;

// ------------------------------------------------------------------ utilidades

/** Dígitos de un número, de mayor a menor valor (708 → [7, 0, 8]). */
export function digitsOf(n: number, width = 0): number[] {
  const s = String(Math.max(0, Math.floor(n))).padStart(width, '0');
  return s.split('').map(Number);
}

export function digitSum(n: number): number {
  return digitsOf(n).reduce((a, b) => a + b, 0);
}

/** Valores posicionales con ceros (4105 → [4000, 100, 0, 5]). */
export function placeValues(n: number, width = 0): number[] {
  const d = digitsOf(n, width);
  return d.map((x, i) => x * 10 ** (d.length - i - 1));
}

/** ¿La suma necesita llevar en alguna columna? */
export function needsCarry(a: number, b: number): boolean {
  let x = a;
  let y = b;
  while (x > 0 || y > 0) {
    if ((x % 10) + (y % 10) >= 10) return true;
    x = Math.floor(x / 10);
    y = Math.floor(y / 10);
  }
  return false;
}

/** ¿La resta a − b necesita "pedir prestado" en alguna columna? */
export function needsBorrow(a: number, b: number): boolean {
  let x = a;
  let y = b;
  while (y > 0) {
    if (x % 10 < y % 10) return true;
    x = Math.floor(x / 10);
    y = Math.floor(y / 10);
  }
  return false;
}

export function isEven(n: number): boolean {
  return n % 2 === 0;
}

// ------------------------------------------------------- sumas y restas grandes

/** Suma o resta de 3 o 4 cifras, con o sin reagrupación según el nivel (o el refuerzo). */
export function genBig(level: LevelId, rng: Rng, focus: NTFocus = {}, forceOp?: 'add' | 'sub'): Expression {
  const cfg = NT_LEVELS[level];
  const op = forceOp ?? focus.op ?? (rng.chance(0.5) ? 'add' : 'sub');
  const lo = cfg.bigDigits === 3 ? 100 : 1000;
  const hi = cfg.bigDigits === 3 ? 999 : 9999;
  const wantRegroup = focus.regroup ?? (cfg.regroup ? rng.chance(0.65) : false);
  for (let i = 0; i < RETRIES * 3; i++) {
    if (op === 'add') {
      const sum = rng.int(lo + 100, hi);
      const a = rng.int(Math.max(lo, Math.floor(sum / 4)), sum - Math.max(10, Math.floor(lo / 10)));
      const b = sum - a;
      if (b < 10) continue;
      if (needsCarry(a, b) !== wantRegroup) continue;
      return { op: 'add', a, b };
    }
    const a = rng.int(lo + 50, hi);
    const b = rng.int(Math.max(10, Math.floor(lo / 10)), a - 10);
    if (needsBorrow(a, b) !== wantRegroup) continue;
    return { op: 'sub', a, b };
  }
  return op === 'add' ? { op: 'add', a: lo + 234, b: 125 } : { op: 'sub', a: lo + 586, b: 243 };
}

export interface PartialStep {
  /** Texto de la operación parcial ("300 + 600" o "− 100"). */
  label: string;
  value: number;
}

/**
 * Pasos de la descomposición (como en el cuaderno de Innovamat):
 * - suma: se suman unidades de millar, centenas, decenas y unidades por separado, y luego el total;
 * - resta: se resta el sustraendo por partes, empezando por la parte más grande.
 */
export function partialSteps(expr: Expression): PartialStep[] {
  const width = Math.max(String(expr.a).length, String(expr.b).length);
  const pa = placeValues(expr.a, width);
  const pb = placeValues(expr.b, width);
  if (expr.op === 'add') {
    const steps: PartialStep[] = [];
    pa.forEach((x, i) => {
      const y = pb[i] ?? 0;
      if (x + y > 0) steps.push({ label: `${x} + ${y}`, value: x + y });
    });
    steps.push({ label: '=', value: expr.a + expr.b });
    return steps;
  }
  const steps: PartialStep[] = [];
  let cur = expr.a;
  for (const part of pb) {
    if (part === 0) continue;
    cur -= part;
    steps.push({ label: `− ${part}`, value: cur });
  }
  if (steps.length === 0) steps.push({ label: '− 0', value: cur });
  return steps;
}

// ----------------------------------------------------------- pares e impares

function genParity(ctx: NTContext): Challenge {
  const { level, rep, rng } = ctx;
  const cfg = NT_LEVELS[level];
  const modes: Array<'classify' | 'sum' | 'neighbours'> =
    level === 1 ? ['classify'] : level === 2 ? ['classify', 'sum'] : ['classify', 'sum', 'neighbours'];
  const mode = rep === 0 ? 'classify' : rng.pick(modes);
  let n = 0;
  let a = 0;
  let b = 0;
  if (mode === 'classify') {
    const hi = cfg.parityMax;
    if (rep === 0) n = rng.int(5, 24);
    else if (rep === 1) n = rng.int(11, Math.min(99, hi));
    else n = rng.int(hi > 200 ? 101 : 25, hi);
  } else if (mode === 'sum') {
    a = rng.int(11, level >= 3 ? 999 : 99);
    b = rng.int(11, level >= 3 ? 999 : 99);
  } else {
    n = rng.int(6, 150);
    a = n - 1;
    b = n + 1;
  }
  return { kind: 'parity', id: uid('ch'), skill: 'parity', level, rep, mode, n, a, b };
}

/** Respuesta de pares/impares: 0 = par, 1 = impar; en "vecinos", la suma. */
export function paritySolution(ch: Extract<Challenge, { kind: 'parity' }>): number {
  if (ch.mode === 'classify') return isEven(ch.n) ? 0 : 1;
  if (ch.mode === 'sum') return isEven(ch.a + ch.b) ? 0 : 1;
  return ch.a + ch.n + ch.b;
}

// --------------------------------------------------------- valor posicional

function genPlaceNumber(cfg: NTLevel, rng: Rng, zero: boolean): number {
  const lo = cfg.columns === 3 ? 100 : 1000;
  for (let i = 0; i < RETRIES; i++) {
    const n = rng.int(lo, cfg.placeMax);
    const inner = digitsOf(n).slice(1);
    if (zero && !inner.includes(0)) continue;
    if (!zero && inner.every((d) => d === 0)) continue;
    return n;
  }
  return cfg.columns === 3 ? 708 : 4105;
}

function genBeadsRule(cfg: NTLevel, rng: Rng): { n: number; rule: BeadsRule } {
  const n = genPlaceNumber(cfg, rng, false);
  const count = digitSum(n);
  const variant = rng.int(0, 2);
  const band = cfg.columns === 4 ? 1000 : 100;
  if (variant === 0) {
    const min = Math.floor(n / band) * band;
    return { n, rule: { count, min, max: min + band - 1, parity: 'any' } };
  }
  const parity = isEven(n) ? 'even' : 'odd';
  if (variant === 1) {
    const max = Math.min(cfg.placeMax, Math.ceil((n + 1) / band) * band);
    return { n, rule: { count, min: cfg.columns === 4 ? 1000 : 100, max, parity } };
  }
  const min = Math.floor(n / band) * band;
  return { n, rule: { count, min, max: cfg.placeMax, parity } };
}

function genAbacus(ctx: NTContext): Challenge {
  const { level, rep, rng } = ctx;
  const cfg = NT_LEVELS[level];
  const zero = ctx.focus?.zero ?? rng.chance(0.35);
  const base = {
    kind: 'abacus' as const,
    id: uid('ch'),
    skill: 'placeValue' as const,
    level,
    rep,
    columns: cfg.columns,
  };
  if (rep === 2 && level >= 2 && rng.chance(0.5)) {
    const { n, rule } = genBeadsRule(cfg, rng);
    return { ...base, mode: 'beads', n, beads: rule };
  }
  const n = genPlaceNumber(cfg, rng, zero);
  return { ...base, mode: rep === 0 ? 'build' : 'read', n };
}

function genExpand(ctx: NTContext): Challenge {
  const { level, rep, rng } = ctx;
  const cfg = NT_LEVELS[level];
  const n = genPlaceNumber(cfg, rng, ctx.focus?.zero ?? rng.chance(0.4));
  return { kind: 'expand', id: uid('ch'), skill: 'placeValue', level, rep, n };
}

/** ¿El número cumple la regla abierta del ábaco? */
export function beadsOk(n: number, rule: BeadsRule): boolean {
  if (digitSum(n) !== rule.count) return false;
  if (n < rule.min || n > rule.max) return false;
  if (rule.parity === 'even' && !isEven(n)) return false;
  if (rule.parity === 'odd' && isEven(n)) return false;
  return true;
}

// --------------------------------------------------------- recta numérica

const JUMP_CONTEXTS: Record<'forward' | 'backward' | 'gap', string[]> = {
  forward: ['signup', 'stickers'],
  backward: ['van', 'rocket'],
  gap: ['save', 'book'],
};

function genDelta(cfg: NTLevel, rng: Rng): number {
  const max = cfg.lineDeltaMax;
  for (let i = 0; i < RETRIES; i++) {
    const d = rng.int(Math.min(12, max), max);
    // Saltos con al menos dos cifras distintas de cero, para que se descompongan.
    if (placeValues(d).filter((x) => x > 0).length >= 2) return d;
  }
  return Math.min(max, 55);
}

function genJump(ctx: NTContext): Challenge {
  const { level, rep, rng } = ctx;
  const cfg = NT_LEVELS[level];
  const mode = rng.pick(['forward', 'backward', 'gap'] as const);
  const delta = genDelta(cfg, rng);
  const minStart = cfg.lineMax >= 10000 ? 1000 : 100;
  let start: number;
  if (mode === 'backward') start = rng.int(Math.max(minStart, delta + 10), cfg.lineMax - 1);
  else start = rng.int(minStart, cfg.lineMax - delta - 1);
  const context = rep === 2 && rng.chance(0.5) ? rng.pick(JUMP_CONTEXTS[mode]) : undefined;
  return {
    kind: 'jump',
    id: uid('ch'),
    skill: 'numberLine',
    level,
    rep,
    mode,
    start,
    delta,
    ...(context ? { context } : {}),
  };
}

/** Punto de llegada que hay que alcanzar en la recta. */
export function jumpTarget(ch: Extract<Challenge, { kind: 'jump' }>): number {
  return ch.mode === 'backward' ? ch.start - ch.delta : ch.start + ch.delta;
}

export function jumpSolution(ch: Extract<Challenge, { kind: 'jump' }>): number {
  return ch.mode === 'gap' ? ch.delta : jumpTarget(ch);
}

/** Saltos "amables" de una cantidad: primero los grandes (1000, 100, 10) y luego las unidades. */
export function friendlyJumps(delta: number): number[] {
  return placeValues(delta).filter((x) => x > 0);
}

// ---------------------------------------------------------------- estimación

function genEstimate(ctx: NTContext): Challenge {
  const { level, rep, rng } = ctx;
  const cfg = NT_LEVELS[level];
  const four = cfg.estDigits === 4;
  for (let i = 0; i < RETRIES; i++) {
    const useSub = level >= 3 && rng.chance(0.45);
    let expr: Expression;
    if (useSub) {
      const a = rng.int(four ? 3000 : 400, four ? 9800 : 980);
      const b = rng.int(four ? 1000 : 100, a - (four ? 500 : 50));
      expr = { op: 'sub', a, b };
    } else {
      const a = rng.int(four ? 1000 : 100, four ? 7500 : 750);
      const b = rng.int(four ? 1000 : 100, (four ? 9800 : 980) - a);
      expr = { op: 'add', a, b };
    }
    const value = expr.op === 'add' ? expr.a + expr.b : expr.a - expr.b;
    let segMin = 0;
    let segStep = four ? 1000 : 100;
    // En los niveles altos, a veces se hace "zoom" en un tramo de 1 000 dividido en centenas.
    if (four && level >= 4 && rng.chance(0.4)) {
      segStep = 100;
      segMin = Math.max(0, Math.floor(value / 100) * 100 - 100 * rng.int(2, 7));
    }
    const segments = 10;
    if (value < segMin || value >= segMin + segStep * segments) continue;
    // Se evitan resultados pegados a un borde: la estimación debe ser razonable, no una trampa.
    const offset = (value - segMin) % segStep;
    if (offset < segStep * 0.08 || offset > segStep * 0.92) continue;
    return { kind: 'estimate', id: uid('ch'), skill: 'estimation', level, rep, expr, segMin, segStep, segments };
  }
  return {
    kind: 'estimate',
    id: uid('ch'),
    skill: 'estimation',
    level,
    rep,
    expr: { op: 'add', a: 245, b: 312 },
    segMin: 0,
    segStep: 100,
    segments: 10,
  };
}

export function estimateSolution(ch: Extract<Challenge, { kind: 'estimate' }>): number {
  const v = ch.expr.op === 'add' ? ch.expr.a + ch.expr.b : ch.expr.a - ch.expr.b;
  return Math.floor((v - ch.segMin) / ch.segStep);
}

/** Valor mínimo y máximo de un número con dígitos tapados. */
export function hiddenRange(digits: Array<number | null>): { min: number; max: number } {
  let min = 0;
  let max = 0;
  digits.forEach((d, i) => {
    const lo = d ?? (i === 0 ? 1 : 0);
    const hi = d ?? 9;
    min = min * 10 + lo;
    max = max * 10 + hi;
  });
  return { min, max };
}

export function hiddenSolution(ch: Extract<Challenge, { kind: 'hidden' }>): { min: number; max: number } {
  const a = hiddenRange(ch.a);
  const b = hiddenRange(ch.b);
  if (ch.op === 'add') return { min: a.min + b.min, max: a.max + b.max };
  return { min: a.min - b.max, max: a.max - b.min };
}

function genHidden(ctx: NTContext): Challenge {
  const { level, rep, rng } = ctx;
  const cfg = NT_LEVELS[level];
  const width = cfg.hiddenDigits;
  const lo = 10 ** (width - 1);
  const hi = 10 ** width - 1;
  for (let i = 0; i < RETRIES; i++) {
    const op = level >= 2 && rng.chance(0.4) ? 'sub' : 'add';
    const a = rng.int(lo, hi);
    const b = rng.int(lo, op === 'sub' ? a : hi);
    const da: Array<number | null> = digitsOf(a);
    const db: Array<number | null> = digitsOf(b);
    // Se tapan dígitos que no sean el primero (así el tamaño del número sigue siendo claro).
    const slots: Array<[0 | 1, number]> = [];
    for (let k = 1; k < width; k++) slots.push([0, k], [1, k]);
    for (const [which, pos] of rng.shuffle(slots).slice(0, cfg.hiddenCount)) {
      if (which === 0) da[pos] = null;
      else db[pos] = null;
    }
    const ch: Extract<Challenge, { kind: 'hidden' }> = {
      kind: 'hidden',
      id: uid('ch'),
      skill: 'estimation',
      level,
      rep,
      op,
      a: da,
      b: db,
    };
    const sol = hiddenSolution(ch);
    if (sol.min < 0 || sol.max > 99999) continue;
    return ch;
  }
  return { kind: 'hidden', id: uid('ch'), skill: 'estimation', level, rep, op: 'add', a: [3, null], b: [2, 5] };
}

// ------------------------------------------------- disposiciones rectangulares

function genArray(ctx: NTContext): Challenge {
  const { level, rep, rng } = ctx;
  const cfg = NT_LEVELS[level];
  let rows: number;
  const focusTable = ctx.focus?.table;
  if (focusTable && focusTable <= cfg.arrayRowsMax + 2) rows = Math.min(10, focusTable);
  else if (rng.chance(0.6)) rows = rng.pick(FOCUS_TABLES.filter((t) => t <= cfg.arrayRowsMax + 1));
  else rows = rng.int(2, cfg.arrayRowsMax);
  let cols = rng.int(2, cfg.arrayColsMax);
  if (cols === rows && rng.chance(0.5)) cols = Math.min(cfg.arrayColsMax, cols + 1);
  const mode = rep === 0 ? 'shade' : 'count';
  const item: VisualItem =
    rows === 3 ? 'triangle' : rows === 6 ? 'eggbox' : rng.pick(['star', 'gem', 'block'] as const);
  return { kind: 'array', id: uid('ch'), skill: 'arrays', level, rep, mode, rows, cols, item };
}

// ------------------------------------------------------------- punto de entrada

export function genNTChallenge(kind: Challenge['kind'], ctx: NTContext): Challenge | null {
  switch (kind) {
    case 'parity':
      return genParity(ctx);
    case 'abacus':
      return genAbacus(ctx);
    case 'expand':
      return genExpand(ctx);
    case 'partial':
      return {
        kind: 'partial',
        id: uid('ch'),
        skill: 'bigAddSub',
        level: ctx.level,
        rep: ctx.rep,
        expr: genBig(ctx.level, ctx.rng, ctx.focus ?? {}),
      };
    case 'jump':
      return genJump(ctx);
    case 'estimate':
      return genEstimate(ctx);
    case 'hidden':
      return genHidden(ctx);
    case 'array':
      return genArray(ctx);
    default:
      return null;
  }
}

/** Número de casillas de respuesta de cada reto Number Talks. */
export function ntFieldCount(ch: Challenge): number | null {
  switch (ch.kind) {
    case 'parity':
    case 'abacus':
    case 'jump':
    case 'estimate':
      return 1;
    case 'expand':
      return digitsOf(ch.n).length;
    case 'partial':
      return partialSteps(ch.expr).length;
    case 'hidden':
      return 2;
    case 'array':
      return 3;
    default:
      return null;
  }
}
