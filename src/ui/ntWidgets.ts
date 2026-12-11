import { audio } from '../audio/sfx';
import { digitsOf } from '../mathematics/numberTalks';
import { h } from './dom';

/**
 * Representaciones interactivas de Number Talks: ábaco, bloques de base 10, recta numérica
 * con saltos, cuadrícula de filas × columnas y objetos en pares. Todo se construye con DOM y
 * SVG generados en código (sin imágenes externas) y funciona con el dedo en una tableta.
 */

const SVG = 'http://www.w3.org/2000/svg';

function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
  text?: string,
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  if (text !== undefined) el.textContent = text;
  return el;
}

/** Formato con separador de miles fino (2 315), como en el cuaderno, sin depender del idioma. */
export function fmt(n: number): string {
  return n >= 10000 || n <= -10000 ? n.toLocaleString('en-GB') : String(n);
}

export const PLACE_LABELS = ['1,000', '100', '10', '1'];
const BEAD_COLORS = ['#16a34a', '#2563eb', '#dc2626', '#f59e0b'];

// ------------------------------------------------------------------- ábaco

export interface AbacusOptions {
  columns: 3 | 4;
  value: number;
  interactive: boolean;
  /** Se llama cada vez que cambia el número representado. */
  onChange?: (value: number) => void;
  labels: { add: string; remove: string; column: (place: string) => string };
}

/** Ábaco de 3 o 4 columnas. En modo interactivo cada columna tiene botones ＋ y −. */
export function abacus(opts: AbacusOptions): { el: HTMLElement; value: () => number } {
  const digits = digitsOf(opts.value, opts.columns).slice(-opts.columns);
  const labels = PLACE_LABELS.slice(4 - opts.columns);
  const colorOffset = 4 - opts.columns;
  const wrap = h('div', { class: `abacus abacus--${opts.columns}`, role: 'group' });
  const cols: HTMLElement[] = [];
  const digitEls: HTMLElement[] = [];

  const draw = (i: number): void => {
    const rod = cols[i];
    if (!rod) return;
    rod.replaceChildren();
    for (let k = 0; k < (digits[i] ?? 0); k++) {
      rod.append(h('span', { class: 'abacus__bead', style: `background:${BEAD_COLORS[i + colorOffset]}` }));
    }
    const d = digitEls[i];
    if (d) d.textContent = String(digits[i] ?? 0);
  };
  const value = (): number => digits.reduce((acc, d) => acc * 10 + d, 0);

  labels.forEach((place, i) => {
    const rod = h('div', { class: 'abacus__rod', 'aria-hidden': 'true' });
    cols.push(rod);
    const digit = h('span', { class: 'abacus__digit', 'aria-hidden': 'true' });
    digitEls.push(digit);
    const col = h(
      'div',
      { class: 'abacus__col', role: 'group', 'aria-label': opts.labels.column(place) },
      h('span', { class: 'abacus__label', text: place }),
      rod,
    );
    if (opts.interactive) {
      const change = (delta: number): void => {
        const next = (digits[i] ?? 0) + delta;
        if (next < 0 || next > 9) return;
        digits[i] = next;
        audio.play('click');
        draw(i);
        opts.onChange?.(value());
      };
      col.append(
        digit,
        h(
          'div',
          { class: 'abacus__btns' },
          h(
            'button',
            {
              class: 'abacus__btn',
              type: 'button',
              'aria-label': `${opts.labels.add} (${place})`,
              'data-testid': `bead-add-${i}`,
              onclick: () => change(1),
            },
            '＋',
          ),
          h(
            'button',
            {
              class: 'abacus__btn abacus__btn--minus',
              type: 'button',
              'aria-label': `${opts.labels.remove} (${place})`,
              onclick: () => change(-1),
            },
            '−',
          ),
        ),
      );
    }
    wrap.append(col);
    draw(i);
  });
  wrap.append(h('div', { class: 'abacus__base', 'aria-hidden': 'true' }));
  return { el: wrap, value };
}

// --------------------------------------------------------- bloques de base 10

/** Bloques de base 10: cubo (1 000), placa (100), barra (10) y cubito (1). */
export function baseTenBlocks(n: number): HTMLElement {
  const wrap = h('div', { class: 'b10', 'aria-hidden': 'true' });
  const [th, hu, te, on] = digitsOf(n, 4).slice(-4);
  const group = (count: number, cls: string): void => {
    if (!count) return;
    const g = h('div', { class: 'b10__group' });
    for (let i = 0; i < count; i++) g.append(h('span', { class: `b10__${cls}` }));
    wrap.append(g);
  };
  group(th ?? 0, 'thousand');
  group(hu ?? 0, 'hundred');
  group(te ?? 0, 'ten');
  group(on ?? 0, 'one');
  return wrap;
}

// ---------------------------------------------------------- pares e impares

/** Objetos colocados de dos en dos: si sobra uno, el número es impar. */
export function pairsView(n: number): HTMLElement {
  const wrap = h('div', { class: 'pairs', 'aria-hidden': 'true' });
  for (let i = 0; i < n; i += 2) {
    const col = h('div', { class: 'pairs__col' });
    col.append(h('span', { class: 'pairs__block' }));
    if (i + 1 < n) col.append(h('span', { class: 'pairs__block' }));
    else col.classList.add('pairs__col--alone');
    wrap.append(col);
  }
  return wrap;
}

// ------------------------------------------------------------ recta numérica

function niceUnit(span: number): number {
  for (const u of [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000]) if (span / u <= 10) return u;
  return 5000;
}

export interface LineModel {
  min: number;
  max: number;
  start: number;
  /** Bandera de llegada (en el modo "¿cuánto falta?"). */
  flag?: number;
  jumps: number[];
}

/** Dibuja la recta numérica con los saltos hechos como arcos. */
export function numberLineSvg(m: LineModel): SVGSVGElement {
  const W = 600;
  const Hh = 150;
  const pad = 30;
  const y = 105;
  const x = (v: number): number => pad + ((v - m.min) / Math.max(1, m.max - m.min)) * (W - pad * 2);
  const el = svg('svg', { viewBox: `0 0 ${W} ${Hh}`, class: 'nline', role: 'img' });
  el.append(svg('line', { x1: pad - 10, y1: y, x2: W - pad + 10, y2: y, class: 'nline__axis' }));
  const unit = niceUnit(m.max - m.min);
  for (let v = Math.ceil(m.min / unit) * unit; v <= m.max; v += unit) {
    el.append(svg('line', { x1: x(v), y1: y - 8, x2: x(v), y2: y + 8, class: 'nline__tick' }));
    el.append(svg('text', { x: x(v), y: y + 28, class: 'nline__num' }, fmt(v)));
  }
  let cur = m.start;
  m.jumps.forEach((j, i) => {
    const a = x(cur);
    const b = x(cur + j);
    // Los saltos cortos se escalonan en altura para que sus etiquetas no se monten.
    const small = Math.abs(b - a) < 44;
    const top = small ? y - 26 - (i % 4) * 17 : y - 30 - (i % 2) * 14 - Math.min(30, Math.abs(b - a) / 6);
    el.append(
      svg('path', {
        d: `M ${a} ${y} Q ${(a + b) / 2} ${top} ${b} ${y}`,
        class: j < 0 ? 'nline__arc nline__arc--back' : 'nline__arc',
      }),
    );
    el.append(
      svg('text', { x: (a + b) / 2, y: top + 8 - 6, class: 'nline__jump' }, `${j < 0 ? '−' : '+'}${fmt(Math.abs(j))}`),
    );
    cur += j;
  });
  el.append(svg('circle', { cx: x(m.start), cy: y, r: 7, class: 'nline__start' }));
  el.append(svg('text', { x: x(m.start), y: y + 46, class: 'nline__label' }, fmt(m.start)));
  if (m.flag !== undefined) {
    el.append(svg('text', { x: x(m.flag), y: y - 12, class: 'nline__flag' }, '🏁'));
    el.append(svg('text', { x: x(m.flag), y: y + 46, class: 'nline__label' }, fmt(m.flag)));
  }
  if (m.jumps.length) {
    el.append(svg('text', { x: x(cur), y: y - 6, class: 'nline__frog' }, '🐸'));
  } else {
    el.append(svg('text', { x: x(m.start), y: y - 6, class: 'nline__frog' }, '🐸'));
  }
  return el;
}

/** Límites de la recta para que se vean el inicio, el final y algo de margen. */
export function lineBounds(a: number, b: number, extra = 0): { min: number; max: number } {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b) + extra;
  const unit = niceUnit(Math.max(10, hi - lo));
  const min = Math.max(0, Math.floor(lo / unit) * unit - unit);
  const max = Math.ceil(hi / unit) * unit + unit;
  return { min, max };
}

// --------------------------------------------------------------- cuadrícula

export interface GridOptions {
  rows: number;
  cols: number;
  /** Rectángulo coloreado inicialmente (filas, columnas). */
  shaded?: { rows: number; cols: number };
  interactive: boolean;
  onChange?: (rows: number, cols: number) => void;
  cellLabel?: (r: number, c: number) => string;
}

/**
 * Cuadrícula para colorear rectángulos filas × columnas. Tocar una casilla colorea el
 * rectángulo desde la esquina superior izquierda hasta esa casilla (fácil con el dedo).
 */
export function shadeGrid(opts: GridOptions): HTMLElement {
  const wrap = h('div', {
    class: `sgrid ${opts.interactive ? 'sgrid--interactive' : ''}`,
    style: `--cols:${opts.cols}`,
    role: opts.interactive ? 'grid' : 'img',
  });
  let cur = opts.shaded ?? { rows: 0, cols: 0 };
  const cells: HTMLElement[] = [];
  const paint = (): void => {
    cells.forEach((cell, i) => {
      const r = Math.floor(i / opts.cols);
      const c = i % opts.cols;
      cell.classList.toggle('sgrid__cell--on', r < cur.rows && c < cur.cols);
    });
  };
  for (let r = 0; r < opts.rows; r++) {
    for (let c = 0; c < opts.cols; c++) {
      const cell = opts.interactive
        ? h('button', {
            class: 'sgrid__cell',
            type: 'button',
            tabindex: r === 0 && c === 0 ? 0 : -1,
            'aria-label': opts.cellLabel?.(r + 1, c + 1) ?? `${r + 1} × ${c + 1}`,
            'data-r': r + 1,
            'data-c': c + 1,
          })
        : h('span', { class: 'sgrid__cell' });
      if (opts.interactive) {
        cell.addEventListener('click', () => {
          cur = cur.rows === r + 1 && cur.cols === c + 1 ? { rows: 0, cols: 0 } : { rows: r + 1, cols: c + 1 };
          audio.play('click');
          paint();
          opts.onChange?.(cur.rows, cur.cols);
        });
      }
      cells.push(cell);
      wrap.append(cell);
    }
  }
  paint();
  return wrap;
}

/** Disposición rectangular de objetos (filas × columnas) para contar. */
export function itemArray(rows: number, cols: number, icon: string): HTMLElement {
  const wrap = h('div', { class: 'iarray', style: `--cols:${cols}`, 'aria-hidden': 'true' });
  for (let i = 0; i < rows * cols; i++) wrap.append(h('span', { class: 'iarray__item' }, icon));
  return wrap;
}
