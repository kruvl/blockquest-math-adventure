import type { Expression, Operation } from './types';

/**
 * Aritmética explícita y segura. Nunca se evalúa texto como código (no se usa eval).
 */
export function apply(op: Operation, a: number, b: number): number {
  switch (op) {
    case 'add':
      return a + b;
    case 'sub':
      return a - b;
    case 'mul':
      return a * b;
  }
}

export function evaluate(expr: Expression): number {
  return apply(expr.op, expr.a, expr.b);
}

export const OP_SYMBOL: Record<Operation, string> = { add: '+', sub: '−', mul: '×' };

export function formatExpression(expr: Expression): string {
  return `${expr.a} ${OP_SYMBOL[expr.op]} ${expr.b}`;
}

/** Factorizaciones a × b = n con a ≤ b y a ≥ minFactor. */
export function factorPairs(n: number, minFactor = 2): Array<[number, number]> {
  const pairs: Array<[number, number]> = [];
  for (let a = Math.max(1, minFactor); a * a <= n; a++) {
    if (n % a === 0) pairs.push([a, n / a]);
  }
  return pairs;
}

/** Cuenta cuántas reagrupaciones (llevadas) produce a × b, con b de una cifra. */
export function needsRegrouping(a: number, b: number): boolean {
  let n = a;
  while (n > 0) {
    if ((n % 10) * b >= 10) return true;
    n = Math.floor(n / 10);
  }
  return false;
}

/** Separa un número en decenas y unidades (o centenas, decenas y unidades). */
export function placeValueParts(n: number): number[] {
  const parts: number[] = [];
  const digits = String(n).split('');
  digits.forEach((d, i) => {
    const value = Number(d) * 10 ** (digits.length - i - 1);
    if (value > 0) parts.push(value);
  });
  return parts.length ? parts : [0];
}
