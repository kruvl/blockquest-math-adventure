import { evaluate, factorPairs, OP_SYMBOL, placeValueParts } from './arithmetic';
import { isNT, ntHints, ntSolution } from './ntHints';
import type { Challenge, Expression, Operation } from './types';

/**
 * Ayudas graduales. Cada ayuda es una clave de traducción con parámetros;
 * la interfaz decide cómo mostrarla. Opcionalmente incluye una representación visual.
 */
export interface Hint {
  key: string;
  params: Record<string, string | number>;
  /** Grupos iguales para dibujar (p. ej. 4 grupos de 6). */
  groups?: { groups: number; perGroup: number };
  /** Índice de una opción incorrecta que la interfaz puede atenuar. */
  eliminateOption?: number;
  /** Objetos agrupados de dos en dos (pares e impares). */
  pairs?: number;
  /** Ábaco dibujado con un número. */
  abacus?: { n: number; columns: 3 | 4 };
  /** Bloques de base 10 que representan un número. */
  blocks?: number;
  /** Recta numérica con saltos (positivos hacia delante, negativos hacia atrás). */
  line?: { from: number; to: number; jumps: number[] };
  /** Disposición rectangular filas × columnas. */
  grid?: { rows: number; cols: number };
}

const H = (key: string, params: Record<string, string | number> = {}, extra: Partial<Hint> = {}): Hint => ({
  key,
  params,
  ...extra,
});

function splitTensOnes(n: number): { tens: number; ones: number } {
  return { tens: Math.floor(n / 10) * 10, ones: n % 10 };
}

/** Elige el divisor "más amable" para explicar una multiplicación. */
export function friendlyFactor(target: number): number {
  const pairs = factorPairs(target, 2);
  if (pairs.length === 0) return 1;
  // Preferir un factor entre 2 y 10 cuyo compañero también sea pequeño.
  const sorted = pairs.filter(([a]) => a <= 10).sort((p, q) => Math.abs(p[1] - 8) - Math.abs(q[1] - 8));
  return (sorted[0] ?? pairs[0] ?? [1])[0];
}

/**
 * Estrategias de comprensión (no de memoria) como en Number Talks: las tablas se relacionan
 * entre sí. ×4 es el doble de ×2, ×8 el doble de ×4, ×6 el doble de ×3, ×5 la mitad de ×10
 * y ×9 es ×10 menos una vez.
 */
export function derivedFactHint(a: number, b: number): Hint | null {
  const pick = (t: number): [number, number] | null => (a === t ? [a, b] : b === t ? [b, a] : null);
  for (const [table, base] of [
    [6, 3],
    [4, 2],
    [8, 4],
  ] as const) {
    const p = pick(table);
    if (p && p[1] <= 12) {
      const other = p[1];
      return H('hint.mul.double', { t: table, base, n: other, half: base * other });
    }
  }
  const nine = pick(9);
  if (nine && nine[1] <= 12) return H('hint.mul.nine', { n: nine[1], ten: 10 * nine[1] });
  const five = pick(5);
  if (five && five[1] <= 12 && five[1] % 2 === 0) return H('hint.mul.five', { n: five[1], ten: 10 * five[1] });
  return null;
}

function exprHints(expr: Expression): Hint[] {
  const { a, b } = expr;
  // Con números de 3 y 4 cifras se piensa por valor posicional (descomposición).
  if (expr.op !== 'mul' && Math.max(a, b) >= 100) {
    return ntHints({ kind: 'partial', id: 'h', skill: 'bigAddSub', level: 1, rep: 2, expr });
  }
  const sym = OP_SYMBOL[expr.op];
  if (expr.op === 'add') {
    const { tens, ones } = splitTensOnes(b);
    return [
      H('hint.add.concept', { a, b }),
      tens > 0 && ones > 0
        ? H('hint.add.split', { a, b, tens, ones, partial: a + tens })
        : H('hint.add.count', { a, b }),
      tens > 0 && ones > 0
        ? H('hint.add.guided', { partial: a + tens, ones })
        : H('hint.add.guidedSmall', { a, b, sym }),
    ];
  }
  if (expr.op === 'sub') {
    const { tens, ones } = splitTensOnes(b);
    return [
      H('hint.sub.concept', { a, b }),
      tens > 0 && ones > 0
        ? H('hint.sub.split', { a, b, tens, ones, partial: a - tens })
        : H('hint.sub.count', { a, b }),
      tens > 0 && ones > 0 ? H('hint.sub.guided', { partial: a - tens, ones }) : H('hint.sub.guidedSmall', { a, b }),
    ];
  }
  // Multiplicación
  const small = Math.min(a, b);
  const big = Math.max(a, b);
  if (big >= 10 && small <= 9 && big > 10) {
    const parts = placeValueParts(big);
    return [
      H('hint.mul.conceptBig', { a: small, b: big }),
      H('hint.mul.split', { big, small, parts: parts.join(' + ') }),
      H('hint.mul.guidedSplit', {
        first: `${parts[0]} × ${small} = ${(parts[0] ?? 0) * small}`,
        rest:
          parts
            .slice(1)
            .map((p) => `${p} × ${small}`)
            .join(' + ') || '0',
      }),
    ];
  }
  const groups = small;
  const per = big;
  return [
    H('hint.mul.concept', { a: groups, b: per }),
    H(
      'hint.mul.groups',
      { a: groups, b: per, sum: Array(groups).fill(per).join(' + ') },
      { groups: { groups, perGroup: per } },
    ),
    derivedFactHint(a, b) ??
      (groups > 2
        ? H('hint.mul.guided', { prev: `${groups - 1} × ${per}`, prevValue: (groups - 1) * per, b: per })
        : H('hint.mul.guidedDouble', { b: per })),
  ];
}

function targetHints(target: number, op: Operation): Hint[] {
  if (op === 'add') {
    const { tens, ones } = splitTensOnes(target);
    const first = target >= 20 ? Math.floor(target / 2 / 10) * 10 || 10 : Math.ceil(target / 2);
    return [
      H('hint.target.add.concept', { t: target }),
      ones > 0 && tens > 0
        ? H('hint.target.add.split', { t: target, tens, ones })
        : H('hint.target.add.half', { t: target, half: target / 2 }),
      H('hint.target.add.guided', { a: first, t: target }),
    ];
  }
  if (op === 'sub') {
    const big = target < 20 ? target + 5 : (Math.floor(target / 10) + 1) * 10;
    return [
      H('hint.target.sub.concept', { t: target }),
      H('hint.target.sub.bigger', { t: target, big }),
      H('hint.target.sub.guided', { big, t: target }),
    ];
  }
  const f = friendlyFactor(target);
  return [
    H('hint.target.mul.concept', { t: target }),
    H('hint.target.mul.groups', { t: target, f }, { groups: { groups: f, perGroup: target / f } }),
    H('hint.target.mul.guided', { f, t: target }),
  ];
}

/**
 * Tres niveles de ayuda: pista conceptual, representación visual o descomposición,
 * y apoyo guiado. Para el reto de los tres códigos se indica la operación pendiente.
 */
export function getHints(ch: Challenge, focus: Operation = 'add'): Hint[] {
  switch (ch.kind) {
    case 'result':
      return exprHints(ch.expr);
    case 'problem': {
      const base = exprHints(ch.expr);
      return [
        H(`hint.problem.${ch.expr.op}`, { a: ch.expr.a, b: ch.expr.b }),
        H('hint.problem.write', { expr: `${ch.expr.a} ${OP_SYMBOL[ch.expr.op]} ${ch.expr.b}` }),
        base[2] as Hint,
      ];
    }
    case 'missing': {
      const t = evaluate(ch.expr);
      const known = ch.hidden === 0 ? ch.expr.b : ch.expr.a;
      const answer = ch.hidden === 0 ? ch.expr.a : ch.expr.b;
      const low = Math.max(0, answer - 3);
      const op = ch.expr.op;
      const second: Hint =
        op === 'add'
          ? H('hint.missing.add', { known, t })
          : op === 'sub'
            ? ch.hidden === 1
              ? H('hint.missing.subB', { a: ch.expr.a, t })
              : H('hint.missing.subA', { b: ch.expr.b, t })
            : H('hint.missing.mul', { known, t }, { groups: { groups: answer, perGroup: known } });
      return [H('hint.missing.concept', { t }), second, H('hint.missing.range', { low, high: low + 6 })];
    }
    case 'choose': {
      const first = ch.options[0] as Expression;
      const wrong = ch.options.findIndex((o) => evaluate(o) !== ch.target);
      return [
        H('hint.choose.concept', { t: ch.target }),
        H('hint.choose.first', { expr: `${first.a} ${OP_SYMBOL[first.op]} ${first.b}`, value: evaluate(first) }),
        H('hint.choose.eliminate', {}, { eliminateOption: wrong }),
      ];
    }
    case 'visual':
      return [
        H('hint.visual.concept'),
        H('hint.visual.groups', { g: ch.groups, p: ch.perGroup }),
        H('hint.visual.guided', { sum: Array(ch.groups).fill(ch.perGroup).join(' + ') }),
      ];
    case 'decompose': {
      const parts = placeValueParts(ch.a);
      return [
        H('hint.decompose.concept', { a: ch.a, parts: parts.join(' + ') }),
        H('hint.decompose.each', { b: ch.b }),
        H('hint.decompose.guided', { first: `${parts[0]} × ${ch.b} = ${(parts[0] ?? 0) * ch.b}` }),
      ];
    }
    case 'target':
      return targetHints(ch.target, focus);
    default:
      return isNT(ch) ? ntHints(ch) : [];
  }
}

/** Explicación completa de la solución (se muestra solo si el jugador la pide). */
export function getSolution(ch: Challenge, focus: Operation = 'add'): Hint {
  switch (ch.kind) {
    case 'result':
    case 'problem':
      return H('solution.expr', {
        expr: `${ch.expr.a} ${OP_SYMBOL[ch.expr.op]} ${ch.expr.b}`,
        value: evaluate(ch.expr),
      });
    case 'missing': {
      const answer = ch.hidden === 0 ? ch.expr.a : ch.expr.b;
      return H('solution.missing', {
        expr: `${ch.expr.a} ${OP_SYMBOL[ch.expr.op]} ${ch.expr.b}`,
        value: evaluate(ch.expr),
        answer,
      });
    }
    case 'choose': {
      const ok = ch.options.find((o) => evaluate(o) === ch.target) as Expression;
      return H('solution.expr', { expr: `${ok.a} ${OP_SYMBOL[ok.op]} ${ok.b}`, value: ch.target });
    }
    case 'visual':
      return H('solution.visual', { g: ch.groups, p: ch.perGroup, value: ch.groups * ch.perGroup });
    case 'decompose': {
      const parts = placeValueParts(ch.a);
      return H('solution.decompose', {
        steps: parts.map((p) => `${p} × ${ch.b} = ${p * ch.b}`).join('; '),
        sum: parts.map((p) => p * ch.b).join(' + '),
        value: ch.a * ch.b,
      });
    }
    case 'target': {
      const t = ch.target;
      let expr: string;
      if (focus === 'add') {
        const a = Math.ceil(t / 2);
        expr = `${a} + ${t - a}`;
      } else if (focus === 'sub') {
        const big = t + 10 <= ch.rules.maxOperand ? t + 10 : t + 1;
        expr = `${big} − ${big - t}`;
      } else {
        const f = friendlyFactor(t);
        expr = `${f} × ${t / f}`;
      }
      return H('solution.expr', { expr, value: t });
    }
    default:
      return isNT(ch) ? ntSolution(ch) : H('solution.title');
  }
}
