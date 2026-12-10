/** Gráficos sencillos en SVG (sin bibliotecas externas). */
const NS = 'http://www.w3.org/2000/svg';

function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

export interface StackedBar {
  label: string;
  /** Segmentos: valor, color y nombre (para la descripción accesible). */
  parts: Array<{ value: number; color: string; name: string }>;
}

/** Barras horizontales apiladas: una fila por habilidad. */
export function horizontalStacked(rows: StackedBar[], title: string): SVGSVGElement {
  const rowH = 30;
  const labelW = 190;
  const width = 560;
  const height = rows.length * rowH + 10;
  const max = Math.max(1, ...rows.map((r) => r.parts.reduce((n, p) => n + p.value, 0)));
  const root = svg('svg', { viewBox: `0 0 ${width} ${height}`, class: 'chart', role: 'img', 'aria-label': title });
  const t = svg('title', {});
  t.textContent = title;
  root.append(t);
  rows.forEach((r, i) => {
    const y = 5 + i * rowH;
    const label = svg('text', { x: labelW - 8, y: y + 18, 'text-anchor': 'end', class: 'chart__label' });
    label.textContent = r.label;
    root.append(label);
    let x = labelW;
    const total = r.parts.reduce((n, p) => n + p.value, 0);
    for (const p of r.parts) {
      const w = (p.value / max) * (width - labelW - 50);
      if (w > 0) {
        const rect = svg('rect', { x, y: y + 4, width: w, height: rowH - 10, rx: 4, fill: p.color });
        const tt = svg('title', {});
        tt.textContent = `${r.label} · ${p.name}: ${p.value}`;
        rect.append(tt);
        root.append(rect);
      }
      x += w;
    }
    const v = svg('text', { x: x + 6, y: y + 18, class: 'chart__value' });
    v.textContent = String(total);
    root.append(v);
  });
  return root;
}

/** Columnas por día: total de ejercicios y aciertos en primer intento. */
export function dailyColumns(
  days: Array<{ day: string; exercises: number; firstTry: number }>,
  title: string,
): SVGSVGElement {
  const width = 560;
  const height = 200;
  const pad = 30;
  const max = Math.max(1, ...days.map((d) => d.exercises));
  const root = svg('svg', { viewBox: `0 0 ${width} ${height}`, class: 'chart', role: 'img', 'aria-label': title });
  const tt = svg('title', {});
  tt.textContent = title;
  root.append(tt);
  root.append(svg('line', { x1: pad, y1: height - pad, x2: width - 10, y2: height - pad, class: 'chart__axis' }));
  const colW = Math.min(40, (width - pad - 20) / Math.max(1, days.length) - 8);
  days.forEach((d, i) => {
    const x = pad + 10 + i * (colW + 8);
    const hTotal = ((height - pad * 2) * d.exercises) / max;
    const hFirst = ((height - pad * 2) * d.firstTry) / max;
    const total = svg('rect', { x, y: height - pad - hTotal, width: colW, height: hTotal, rx: 3, class: 'chart__bar' });
    const first = svg('rect', {
      x,
      y: height - pad - hFirst,
      width: colW,
      height: hFirst,
      rx: 3,
      class: 'chart__bar chart__bar--strong',
    });
    const tip = svg('title', {});
    tip.textContent = `${d.day}: ${d.exercises} / ${d.firstTry}`;
    total.append(tip);
    root.append(total, first);
    const lbl = svg('text', { x: x + colW / 2, y: height - pad + 14, 'text-anchor': 'middle', class: 'chart__tick' });
    lbl.textContent = d.day.slice(5);
    root.append(lbl);
    const val = svg('text', {
      x: x + colW / 2,
      y: height - pad - hTotal - 4,
      'text-anchor': 'middle',
      class: 'chart__value',
    });
    val.textContent = String(d.exercises);
    root.append(val);
  });
  return root;
}
