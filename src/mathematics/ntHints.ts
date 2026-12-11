import type { Hint } from './hints';
import {
  digitSum,
  digitsOf,
  estimateSolution,
  friendlyJumps,
  hiddenRange,
  hiddenSolution,
  isEven,
  jumpTarget,
  partialSteps,
  placeValues,
} from './numberTalks';
import type { Challenge } from './types';

/**
 * Pistas progresivas de las actividades Number Talks: primero una idea (estrategia),
 * después una representación visual (pares, ábaco, bloques, recta, cuadrícula) y por
 * último un apoyo guiado. La solución explicada solo aparece si se pide.
 */
const H = (key: string, params: Hint['params'] = {}, extra: Partial<Hint> = {}): Hint => ({ key, params, ...extra });

/** Saltos para ir de un número a otro pasando por decenas, centenas y millares redondos. */
export function gapJumps(start: number, end: number): number[] {
  const jumps: number[] = [];
  let cur = start;
  for (const unit of [10, 100, 1000]) {
    const next = Math.ceil(cur / unit) * unit;
    if (next > cur && next <= end) {
      jumps.push(next - cur);
      cur = next;
    }
  }
  for (const j of friendlyJumps(end - cur)) jumps.push(j);
  return jumps;
}

function roundTo(n: number, unit: number): number {
  return Math.round(n / unit) * unit;
}

function skipCount(step: number, times: number): string {
  return Array.from({ length: times }, (_, i) => String(step * (i + 1))).join(', ');
}

type NT = Extract<
  Challenge,
  { kind: 'parity' | 'abacus' | 'expand' | 'partial' | 'jump' | 'estimate' | 'hidden' | 'array' }
>;

export function isNT(ch: Challenge): ch is NT {
  return ['parity', 'abacus', 'expand', 'partial', 'jump', 'estimate', 'hidden', 'array'].includes(ch.kind);
}

export function ntHints(ch: NT): Hint[] {
  switch (ch.kind) {
    case 'parity': {
      if (ch.mode === 'classify') {
        const d = ch.n % 10;
        return [
          H('hint.parity.concept'),
          ch.n <= 30
            ? H('hint.parity.pairs', { n: ch.n }, { pairs: ch.n })
            : H('hint.parity.lastDigit', { n: ch.n, d }),
          H('hint.parity.digits', { n: ch.n, d }),
        ];
      }
      if (ch.mode === 'sum') {
        const k = `${isEven(ch.a) ? 'e' : 'o'}${isEven(ch.b) ? 'e' : 'o'}`;
        return [
          H('hint.parity.sumConcept', { a: ch.a, b: ch.b }),
          H('hint.parity.sumRule'),
          H(`hint.parity.sumGuided.${k}`, { a: ch.a, b: ch.b }),
        ];
      }
      return [
        H('hint.parity.neighConcept', { a: ch.a, n: ch.n, b: ch.b }),
        H('hint.parity.neighPattern', { a: ch.a, n: ch.n, b: ch.b }),
        H('hint.parity.neighGuided', { n: ch.n }),
      ];
    }
    case 'abacus': {
      const digits = digitsOf(ch.n, ch.columns);
      if (ch.mode === 'beads' && ch.beads) {
        const first = digits[0] ?? 0;
        return [
          H('hint.beads.concept', { count: ch.beads.count }),
          H('hint.beads.start', { min: ch.beads.min, max: ch.beads.max }),
          H(ch.beads.parity === 'any' ? 'hint.beads.guided' : `hint.beads.guided.${ch.beads.parity}`, {
            first,
            rest: ch.beads.count - first,
          }),
        ];
      }
      if (ch.mode === 'build') {
        return [
          H('hint.abacus.build', {
            n: ch.n,
            parts: placeValues(ch.n)
              .filter((x) => x > 0)
              .join(' + '),
          }),
          H('hint.abacus.buildCols', { digits: digits.join(' · ') }),
          H('hint.abacus.zero'),
        ];
      }
      return [
        H('hint.abacus.read'),
        H('hint.abacus.digits', { digits: digits.join(' · ') }, { abacus: { n: ch.n, columns: ch.columns } }),
        H('hint.abacus.zero'),
      ];
    }
    case 'expand': {
      const parts = placeValues(ch.n);
      return [
        H('hint.expand.concept', { n: ch.n }),
        H('hint.expand.blocks', {}, { blocks: ch.n }),
        H('hint.expand.guided', { first: parts[0] ?? 0 }),
      ];
    }
    case 'partial': {
      const steps = partialSteps(ch.expr);
      const first = steps[0];
      if (ch.expr.op === 'add') {
        return [
          H('hint.partial.addConcept'),
          H('hint.partial.first', { label: first?.label ?? '', value: first?.value ?? 0 }),
          H('hint.partial.total', {
            parts: steps
              .slice(0, -1)
              .map((s) => s.value)
              .join(' + '),
          }),
        ];
      }
      return [
        H('hint.partial.subConcept', {
          b: ch.expr.b,
          parts: placeValues(ch.expr.b)
            .filter((x) => x > 0)
            .join(' + '),
        }),
        H('hint.partial.subFirst', { a: ch.expr.a, label: first?.label ?? '', value: first?.value ?? 0 }),
        H('hint.partial.subGuided'),
      ];
    }
    case 'jump': {
      const end = jumpTarget(ch);
      const jumps = ch.mode === 'gap' ? gapJumps(ch.start, end) : friendlyJumps(ch.delta);
      const sign = ch.mode === 'backward' ? '−' : '+';
      const first = jumps[0] ?? 0;
      const afterFirst = ch.mode === 'backward' ? ch.start - first : ch.start + first;
      const line = {
        from: ch.start,
        to: ch.mode === 'gap' ? end : ch.mode === 'backward' ? ch.start - ch.delta : end,
        jumps: ch.mode === 'backward' ? jumps.map((j) => -j) : jumps,
      };
      return [
        H(`hint.jump.${ch.mode}`, { start: ch.start, delta: ch.delta, end, jumps: jumps.join(` ${sign} `) }),
        H('hint.jump.first', { start: ch.start, sign, j: first, v: afterFirst }, { line }),
        H(ch.mode === 'gap' ? 'hint.jump.gapGuided' : 'hint.jump.guided', {
          rest: jumps.slice(1).join(` ${sign} `) || '0',
          v: afterFirst,
          jumps: jumps.join(' + '),
        }),
      ];
    }
    case 'estimate': {
      const unit = ch.segStep / 10;
      const ra = roundTo(ch.expr.a, unit);
      const rb = roundTo(ch.expr.b, unit);
      const sym = ch.expr.op === 'add' ? '+' : '−';
      const approx = ch.expr.op === 'add' ? ra + rb : ra - rb;
      const idx = estimateSolution(ch);
      const loIdx = Math.max(0, Math.min(idx, ch.segments - 2));
      return [
        H('hint.estimate.round', { a: ch.expr.a, b: ch.expr.b, ra, rb }),
        H('hint.estimate.approx', { ra, rb, sym, approx }),
        H('hint.estimate.zone', { lo: ch.segMin + loIdx * ch.segStep, hi: ch.segMin + (loIdx + 2) * ch.segStep }),
      ];
    }
    case 'hidden': {
      const a = hiddenRange(ch.a);
      const b = hiddenRange(ch.b);
      const sym = ch.op === 'add' ? '+' : '−';
      return [
        H('hint.hidden.concept'),
        H(ch.op === 'add' ? 'hint.hidden.addMin' : 'hint.hidden.subMin'),
        H('hint.hidden.guided', {
          minExpr: ch.op === 'add' ? `${a.min} ${sym} ${b.min}` : `${a.min} ${sym} ${b.max}`,
          maxExpr: ch.op === 'add' ? `${a.max} ${sym} ${b.max}` : `${a.max} ${sym} ${b.min}`,
        }),
      ];
    }
    case 'array': {
      const grid = { rows: ch.rows, cols: ch.cols };
      const third =
        ch.rows === 6 && ch.cols <= 10
          ? H('hint.array.double', { cols: ch.cols, half: 3 * ch.cols })
          : H('hint.array.skip', { cols: ch.cols, seq: skipCount(ch.cols, ch.rows) });
      if (ch.mode === 'shade') {
        return [
          H('hint.array.shade', { rows: ch.rows, cols: ch.cols }),
          H('hint.array.tapCorner', { rows: ch.rows, cols: ch.cols }, { grid }),
          third,
        ];
      }
      return [H('hint.array.countConcept'), H('hint.array.rows', { rows: ch.rows, cols: ch.cols }, { grid }), third];
    }
  }
}

/** Una solución válida del reto abierto del ábaco (la que se usó para construirlo). */
export function ntSolution(ch: NT): Hint {
  switch (ch.kind) {
    case 'parity': {
      if (ch.mode === 'classify') return H(isEven(ch.n) ? 'solution.parity.even' : 'solution.parity.odd', { n: ch.n });
      if (ch.mode === 'sum')
        return H(isEven(ch.a + ch.b) ? 'solution.parity.sumEven' : 'solution.parity.sumOdd', {
          a: ch.a,
          b: ch.b,
          s: ch.a + ch.b,
        });
      return H('solution.expr', { expr: `${ch.a} + ${ch.n} + ${ch.b}`, value: ch.a + ch.n + ch.b });
    }
    case 'abacus':
      if (ch.mode === 'beads' && ch.beads)
        return H('solution.beads', {
          n: ch.n,
          sum: digitsOf(ch.n).join(' + '),
          count: digitSum(ch.n),
        });
      return H('solution.abacus', { digits: digitsOf(ch.n, ch.columns).join(' · '), n: ch.n });
    case 'expand':
      return H('solution.expand', { n: ch.n, parts: placeValues(ch.n).join(' + ') });
    case 'partial': {
      const steps = partialSteps(ch.expr);
      const text =
        ch.expr.op === 'add'
          ? steps
              .slice(0, -1)
              .map((s) => `${s.label} = ${s.value}`)
              .join('; ')
          : steps.map((s) => `${s.label} → ${s.value}`).join('; ');
      const result = steps[steps.length - 1]?.value ?? 0;
      return H('solution.partial', { steps: text, value: result });
    }
    case 'jump': {
      const end = jumpTarget(ch);
      const jumps = ch.mode === 'gap' ? gapJumps(ch.start, end) : friendlyJumps(ch.delta);
      const sign = ch.mode === 'backward' ? '−' : '+';
      return H('solution.jump', {
        start: ch.start,
        jumps: jumps.map((j) => `${sign}${j}`).join(' '),
        end,
        value: ch.mode === 'gap' ? ch.delta : end,
      });
    }
    case 'estimate': {
      const v = ch.expr.op === 'add' ? ch.expr.a + ch.expr.b : ch.expr.a - ch.expr.b;
      const idx = estimateSolution(ch);
      return H('solution.estimate', {
        expr: `${ch.expr.a} ${ch.expr.op === 'add' ? '+' : '−'} ${ch.expr.b}`,
        value: v,
        lo: ch.segMin + idx * ch.segStep,
        hi: ch.segMin + (idx + 1) * ch.segStep,
      });
    }
    case 'hidden': {
      const a = hiddenRange(ch.a);
      const b = hiddenRange(ch.b);
      const sol = hiddenSolution(ch);
      const sym = ch.op === 'add' ? '+' : '−';
      return H('solution.hidden', {
        minExpr: ch.op === 'add' ? `${a.min} ${sym} ${b.min}` : `${a.min} ${sym} ${b.max}`,
        maxExpr: ch.op === 'add' ? `${a.max} ${sym} ${b.max}` : `${a.max} ${sym} ${b.min}`,
        min: sol.min,
        max: sol.max,
      });
    }
    case 'array':
      return H('solution.array', { rows: ch.rows, cols: ch.cols, p: ch.rows * ch.cols });
  }
}
