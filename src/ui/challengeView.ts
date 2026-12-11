import { audio } from '../audio/sfx';
import { ChallengeSession, type SessionOutcome } from '../game/session';
import { getChallengeLanguage, t, tc, tIn, type Params } from '../i18n';
import { OP_SYMBOL, placeValueParts } from '../mathematics/arithmetic';
import { correctAnswer } from '../mathematics/answers';
import type { Hint } from '../mathematics/hints';
import { digitSum, hiddenRange, jumpTarget, partialSteps, placeValues } from '../mathematics/numberTalks';
import type { Challenge, Expression, Operation } from '../mathematics/types';
import type { CodeResult } from '../mathematics/validation';
import { diagnose } from '../progression/misconceptions';
import { clear, h, pickRandom, trapFocus } from './dom';
import {
  abacus,
  baseTenBlocks,
  fmt,
  itemArray,
  lineBounds,
  numberLineSvg,
  pairsView,
  PLACE_LABELS,
  shadeGrid,
} from './ntWidgets';

export interface ChallengeViewOptions {
  container: HTMLElement;
  challenge: Challenge;
  stepLabel?: string;
  /** Reto resuelto: se llama al pulsar "Continuar". */
  onSolved: (outcome: SessionOutcome) => void;
  /** El jugador cerró el reto sin terminar (no hay penalización). */
  onClose: () => void;
  /** Se mostró la solución: se registra y se pide un ejercicio parecido. */
  onSolutionShown: (outcome: SessionOutcome) => Challenge;
  /** Cada código correcto del portal (para encender las gemas en 3D). */
  onProgress?: (lockedCodes: number) => void;
  reduceMotion: boolean;
}

const ICONS: Record<string, string> = {
  coin: '🪙',
  gem: '💎',
  block: '🟧',
  star: '⭐',
  triangle: '🔺',
  eggbox: '🥚',
};

/** Retos que se responden tocando una opción (sin teclado). */
function isOptionKind(ch: Challenge): boolean {
  return ch.kind === 'choose' || ch.kind === 'estimate' || (ch.kind === 'parity' && ch.mode !== 'neighbours');
}

function exprParts(e: Expression): [string, string, string] {
  return [String(e.a), OP_SYMBOL[e.op], String(e.b)];
}

/**
 * Ventana de reto matemático. Funciona igual en el mundo 3D, en el modo sentado,
 * en el modo sin WebGL y en el modo entrenamiento.
 */
export class ChallengeView {
  readonly el: HTMLDivElement;
  private dialog: HTMLDivElement;
  private body!: HTMLDivElement;
  private feedback!: HTMLDivElement;
  private hintBox!: HTMLDivElement;
  private hintBtn!: HTMLButtonElement;
  private checkBtn!: HTMLButtonElement;
  private inputs: HTMLInputElement[] = [];
  private optionButtons: HTMLButtonElement[] = [];
  /** Textos mostrados en el reto, para la ayuda opcional en español. */
  private helpTexts: Array<[string, Params]> = [];
  private esBox: HTMLDivElement | null = null;
  private lastHint: Hint | null = null;
  private activeInput: HTMLInputElement | null = null;
  private session: ChallengeSession;
  private releaseTrap: () => void;
  private previousFocus: Element | null;
  private onKeydown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      e.preventDefault();
      this.close();
    }
  };

  constructor(private opts: ChallengeViewOptions) {
    this.previousFocus = document.activeElement;
    this.session = new ChallengeSession(opts.challenge);
    this.el = h('div', { class: 'overlay overlay--challenge' });
    this.dialog = h('div', {
      class: 'challenge',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'challenge-title',
    });
    this.el.appendChild(this.dialog);
    opts.container.appendChild(this.el);
    this.releaseTrap = trapFocus(this.dialog);
    this.el.addEventListener('keydown', this.onKeydown);
    this.render();
  }

  private get ch(): Challenge {
    return this.session.challenge;
  }

  // ------------------------------------------------------------ construcción

  private render(): void {
    // Modo de pruebas automáticas: expone el reto actual (solo con ?e2e en la URL).
    if (new URLSearchParams(location.search).has('e2e'))
      (window as unknown as Record<string, unknown>).__bqChallenge = this.session.challenge;
    clear(this.dialog);
    this.inputs = [];
    this.optionButtons = [];
    this.activeInput = null;
    this.helpTexts = [];
    this.esBox = null;
    this.lastHint = null;
    const ch = this.ch;
    const titleText =
      ch.kind === 'target'
        ? this.ctext('challenge.title.target', { t: ch.target })
        : ch.kind === 'choose'
          ? this.ctext('challenge.title.choose', { t: ch.target })
          : this.ctext(`challenge.title.${ch.kind}`);
    if (new URLSearchParams(location.search).has('e2e')) {
      const w = window as unknown as Record<string, unknown>;
      w.__bqAnswer = (values: string[], option?: number) => this.answerForTests(values, option);
      w.__bqCorrect = () => correctAnswer(this.session.challenge);
    }

    const header = h(
      'div',
      { class: 'challenge__header' },
      h(
        'div',
        { class: 'challenge__titles' },
        this.opts.stepLabel ? h('span', { class: 'challenge__step', text: this.opts.stepLabel }) : null,
        h('h2', {
          id: 'challenge-title',
          class: ch.kind === 'target' ? 'challenge__title challenge__title--portal' : 'challenge__title',
          text: titleText,
        }),
      ),
      h(
        'div',
        { class: 'challenge__tools' },
        getChallengeLanguage() === 'en-GB'
          ? h(
              'button',
              {
                class: 'btn btn--ghost btn--small challenge__es-btn',
                type: 'button',
                'aria-pressed': 'false',
                'data-testid': 'es-help',
                title: 'Ayuda en español',
                onclick: (e: Event) => this.toggleSpanish(e.currentTarget as HTMLButtonElement),
              },
              '🇪🇸 ES',
            )
          : null,
        h(
          'button',
          {
            class: 'icon-btn',
            type: 'button',
            'aria-label': t('challenge.close'),
            title: t('challenge.close'),
            onclick: () => this.close(),
          },
          '✕',
        ),
      ),
    );
    this.body = h('div', { class: 'challenge__body' });
    this.feedback = h('div', { class: 'challenge__feedback', role: 'status', 'aria-live': 'polite' });
    this.hintBox = h('div', { class: 'challenge__hint', 'aria-live': 'polite' });
    this.hintBtn = h(
      'button',
      { class: 'btn btn--ghost', type: 'button', onclick: () => this.showHint() },
      '💡 ',
      t('challenge.hint'),
    );
    this.checkBtn = h(
      'button',
      { class: 'btn btn--primary btn--big', type: 'button', 'data-testid': 'check', onclick: () => this.check() },
      '✔ ',
      t('common.check'),
    );

    this.dialog.append(header, this.body);
    this.buildBody();
    const actions = h('div', { class: 'challenge__actions' }, this.hintBtn, isOptionKind(ch) ? null : this.checkBtn);
    this.dialog.append(this.feedback, this.hintBox);
    const typed = this.inputs.some((i) => !i.readOnly);
    if (!isOptionKind(ch) && typed) this.dialog.append(this.buildKeypad());
    this.dialog.append(actions);
    const first = this.inputs.find((i) => !i.disabled && !i.readOnly) ?? this.optionButtons[0];
    setTimeout(() => first?.focus(), 30);
  }

  /** Texto del reto en su idioma; se recuerda para la ayuda en español. */
  private ctext(key: string, params: Params = {}): string {
    this.helpTexts.push([key, params]);
    return tc(key, params);
  }

  private toggleSpanish(btn: HTMLButtonElement): void {
    if (this.esBox) {
      this.esBox.remove();
      this.esBox = null;
      btn.setAttribute('aria-pressed', 'false');
      return;
    }
    btn.setAttribute('aria-pressed', 'true');
    const items = [...this.helpTexts];
    if (this.lastHint) items.push([this.lastHint.key, this.lastHint.params]);
    this.esBox = h(
      'div',
      { class: 'challenge__es', lang: 'es-CO', 'data-testid': 'es-box' },
      h('strong', { text: '🇪🇸 En español' }),
      ...items.map(([k, p]) => h('p', { text: tIn('es-CO', k, p) })),
    );
    this.body.before(this.esBox);
  }

  /** Solo pruebas automáticas (?e2e): escribe la respuesta y comprueba. */
  private answerForTests(values: string[], option?: number): void {
    if (option !== undefined) {
      this.check(option);
      return;
    }
    values.forEach((v, i) => {
      const input = this.inputs[i];
      if (input && !input.disabled) input.value = v;
    });
    this.check();
  }

  private makeInput(label: string, width = 3, readOnly = false): HTMLInputElement {
    const input = h('input', {
      class: `num-input ${readOnly ? 'num-input--readonly' : ''}`,
      readonly: readOnly,
      tabindex: readOnly ? -1 : undefined,
      type: 'text',
      inputmode: 'numeric',
      pattern: '[0-9]*',
      maxlength: 5,
      autocomplete: 'off',
      'aria-label': label,
      style: `--chars:${width}`,
    });
    input.addEventListener('input', () => {
      // Solo dígitos: cualquier otro carácter se elimina al escribir.
      const clean = input.value.replace(/\D/g, '').slice(0, 5);
      if (clean !== input.value) input.value = clean;
      input.classList.remove('num-input--wrong');
      this.session.touch();
    });
    input.addEventListener('focus', () => (this.activeInput = input));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.check();
      }
    });
    this.inputs.push(input);
    return input;
  }

  private eqRow(parts: Array<string | HTMLElement>, cls = ''): HTMLDivElement {
    return h(
      'div',
      { class: `equation ${cls}` },
      ...parts.map((p) => (typeof p === 'string' ? h('span', { class: 'equation__token', text: p }) : p)),
    );
  }

  private buildBody(): void {
    const ch = this.ch;
    const b = this.body;
    switch (ch.kind) {
      case 'result': {
        const [a, op, c] = exprParts(ch.expr);
        b.append(this.eqRow([a, op, c, '=', this.makeInput(tc('challenge.answer'), 4)]));
        break;
      }
      case 'missing': {
        const [a, op, c] = exprParts(ch.expr);
        const value = String(
          ch.expr.op === 'add'
            ? ch.expr.a + ch.expr.b
            : ch.expr.op === 'sub'
              ? ch.expr.a - ch.expr.b
              : ch.expr.a * ch.expr.b,
        );
        const input = this.makeInput(tc('challenge.answer'));
        b.append(this.eqRow(ch.hidden === 0 ? [input, op, c, '=', value] : [a, op, input, '=', value]));
        break;
      }
      case 'choose': {
        const grid = h('div', { class: 'options' });
        ch.options.forEach((o, i) => {
          const label = `${o.a} ${OP_SYMBOL[o.op]} ${o.b}`;
          const btn = h(
            'button',
            {
              class: 'option',
              type: 'button',
              'aria-label': tc('challenge.option', { n: i + 1, expr: label }),
              onclick: () => this.check(i),
            },
            label,
          );
          this.optionButtons.push(btn);
          grid.append(btn);
        });
        b.append(grid);
        break;
      }
      case 'visual': {
        const item = tc(`item.${ch.item}`);
        b.append(
          h('p', {
            class: 'challenge__text',
            text: tc('challenge.visual.question', { g: ch.groups, p: ch.perGroup, item }),
          }),
        );
        const groups = h('div', { class: 'visual-groups' });
        for (let g = 0; g < ch.groups; g++) {
          const grp = h('div', { class: 'visual-group', role: 'group', 'aria-label': `${g + 1}` });
          for (let i = 0; i < ch.perGroup; i++) {
            // Tocar un objeto lo marca como contado (ayuda a contar sin escribir).
            const it = h(
              'button',
              { class: 'visual-item', type: 'button', 'aria-pressed': 'false', tabindex: -1 },
              ICONS[ch.item] ?? '•',
            );
            it.addEventListener('click', () => {
              const on = it.getAttribute('aria-pressed') !== 'true';
              it.setAttribute('aria-pressed', String(on));
              if (on) audio.play('click');
            });
            grp.append(it);
          }
          groups.append(grp);
        }
        b.append(groups);
        b.append(
          this.eqRow([String(ch.groups), '×', String(ch.perGroup), '=', this.makeInput(tc('challenge.answer'))]),
        );
        break;
      }
      case 'decompose': {
        const parts = placeValueParts(ch.a);
        b.append(
          h('p', {
            class: 'challenge__text',
            text: tc('challenge.decompose.intro', { a: ch.a, parts: parts.join(' + '), b: ch.b }),
          }),
        );
        b.append(this.placeValueBlocks(ch.a));
        parts.forEach((part) =>
          b.append(
            this.eqRow(
              [String(part), '×', String(ch.b), '=', this.makeInput(`${part} × ${ch.b}`, 4)],
              'equation--small',
            ),
          ),
        );
        b.append(h('p', { class: 'challenge__text challenge__text--small', text: tc('challenge.decompose.total') }));
        b.append(
          this.eqRow([String(ch.a), '×', String(ch.b), '=', this.makeInput(`${ch.a} × ${ch.b}`, 4)], 'equation--small'),
        );
        break;
      }
      case 'problem': {
        b.append(
          h('p', { class: 'challenge__story', text: tc(`problem.${ch.template}`, { a: ch.expr.a, b: ch.expr.b }) }),
        );
        b.append(this.eqRow(['=', this.makeInput(tc('challenge.answer'), 4)]));
        break;
      }
      case 'target': {
        b.append(h('p', { class: 'challenge__text', text: tc('challenge.target.intro', { t: ch.target }) }));
        const ops: Operation[] = ['add', 'sub', 'mul'];
        ops.forEach((op, i) => {
          const row = h('div', { class: 'code-row', 'data-code': i });
          const label = h('span', { class: 'code-row__label', text: tc('challenge.code', { n: i + 1 }) });
          const a = this.makeInput(tc('challenge.firstNumber', { n: i + 1 }));
          const c = this.makeInput(tc('challenge.secondNumber', { n: i + 1 }));
          const status = h('span', { class: 'code-row__status', 'aria-hidden': 'true' }, '🔒');
          row.append(label, this.eqRow([a, OP_SYMBOL[op], c, '=', String(ch.target)], 'equation--code'), status);
          b.append(row);
        });
        b.append(
          h('p', {
            class: 'challenge__rules',
            text: tc('challenge.rules', { min: ch.rules.minOperand, max: ch.rules.maxOperand }),
          }),
        );
        break;
      }
      default:
        this.buildNT();
    }
  }

  /** Actividades Number Talks: la representación depende de la etapa (concreta, visual o simbólica). */
  private buildNT(): void {
    const ch = this.ch;
    const b = this.body;
    const text = (key: string, params: Params = {}, cls = 'challenge__text'): HTMLElement =>
      h('p', { class: cls, text: this.ctext(key, params) });
    const optionBtn = (label: string, i: number, cls = 'option'): HTMLButtonElement => {
      const btn = h(
        'button',
        { class: cls, type: 'button', 'data-testid': `option-${i}`, onclick: () => this.check(i) },
        label,
      );
      this.optionButtons.push(btn);
      return btn;
    };
    switch (ch.kind) {
      case 'parity': {
        if (ch.mode === 'neighbours') {
          b.append(text('challenge.parity.neighbours', { n: ch.n }));
          b.append(
            this.eqRow([fmt(ch.a), '+', fmt(ch.n), '+', fmt(ch.b), '=', this.makeInput(tc('challenge.answer'), 4)]),
          );
          break;
        }
        if (ch.mode === 'classify') {
          b.append(text('challenge.parity.classify', { n: ch.n }));
          if (ch.rep === 0) b.append(pairsView(ch.n));
          b.append(h('div', { class: 'big-number', text: fmt(ch.n) }));
        } else {
          b.append(text('challenge.parity.sum', { a: ch.a, b: ch.b }));
          b.append(this.eqRow([fmt(ch.a), '+', fmt(ch.b), '=', h('span', { class: 'blot', text: '?' })]));
        }
        b.append(
          h(
            'div',
            { class: 'options options--two' },
            optionBtn(`⚖️ ${tc('parity.even')}`, 0),
            optionBtn(`🧩 ${tc('parity.odd')}`, 1),
          ),
        );
        break;
      }
      case 'abacus': {
        const labels = {
          add: tc('abacus.add'),
          remove: tc('abacus.remove'),
          column: (place: string) => tc('abacus.column', { place }),
        };
        if (ch.mode === 'read') {
          b.append(text('challenge.abacus.read'));
          b.append(abacus({ columns: ch.columns, value: ch.n, interactive: false, labels }).el);
          b.append(this.eqRow(['=', this.makeInput(tc('challenge.answer'), 4)]));
          break;
        }
        if (ch.mode === 'build') b.append(text('challenge.abacus.build', { n: fmt(ch.n) }));
        else if (ch.beads)
          b.append(
            text(`challenge.abacus.beads.${ch.beads.parity}`, {
              count: ch.beads.count,
              min: fmt(ch.beads.min),
              max: fmt(ch.beads.max),
            }),
          );
        const out = this.makeInput(tc('abacus.yourNumber'), 4, true);
        const counter = h('span', { class: 'abacus__counter', 'data-testid': 'bead-count' });
        const showCount = (v: number): void => {
          if (ch.mode === 'beads' && ch.beads)
            counter.textContent = tc('abacus.beadsUsed', { n: digitSum(v), count: ch.beads.count });
        };
        const ab = abacus({
          columns: ch.columns,
          value: 0,
          interactive: true,
          labels,
          onChange: (v) => {
            out.value = String(v);
            out.classList.remove('num-input--wrong');
            showCount(v);
            this.session.touch();
          },
        });
        showCount(0);
        b.append(
          ab.el,
          h('div', { class: 'equation equation--small' }, h('span', { text: tc('abacus.yourNumber') }), out),
        );
        if (ch.mode === 'beads') b.append(counter);
        break;
      }
      case 'expand': {
        b.append(text('challenge.expand', { n: fmt(ch.n) }));
        if (ch.rep < 2) b.append(baseTenBlocks(ch.n));
        const parts = placeValues(ch.n);
        const labels = PLACE_LABELS.slice(4 - parts.length);
        const row: Array<string | HTMLElement> = [fmt(ch.n), '='];
        parts.forEach((_, i) => {
          if (i > 0) row.push('+');
          const place = labels[i] ?? '';
          row.push(
            h(
              'span',
              { class: 'place-slot' },
              this.makeInput(tc('expand.slot', { place }), 4),
              h('small', { class: 'place-slot__label', text: place }),
            ),
          );
        });
        b.append(this.eqRow(row, 'equation--small equation--wrap'));
        break;
      }
      case 'partial': {
        const sym = ch.expr.op === 'add' ? '+' : '−';
        b.append(text(ch.expr.op === 'add' ? 'challenge.partial.add' : 'challenge.partial.sub'));
        b.append(
          h('div', { class: 'big-number big-number--expr', text: `${fmt(ch.expr.a)} ${sym} ${fmt(ch.expr.b)}` }),
        );
        if (ch.rep === 0 && ch.expr.op === 'add' && ch.expr.a + ch.expr.b < 1000) {
          b.append(h('div', { class: 'b10-pair' }, baseTenBlocks(ch.expr.a), baseTenBlocks(ch.expr.b)));
        }
        const steps = partialSteps(ch.expr);
        const list = h('div', { class: 'partial-steps' });
        steps.forEach((step, i) => {
          const last = i === steps.length - 1;
          const input = this.makeInput(step.label, 5);
          if (ch.expr.op === 'add') {
            list.append(
              last
                ? this.eqRow([tc('partial.total'), '=', input], 'equation--small partial-steps__total')
                : this.eqRow([step.label, '=', input], 'equation--small'),
            );
          } else {
            const from = i === 0 ? fmt(ch.expr.a) : '↑';
            list.append(
              this.eqRow([from, step.label, '=', input], `equation--small ${last ? 'partial-steps__total' : ''}`),
            );
          }
        });
        b.append(list);
        break;
      }
      case 'jump': {
        const end = jumpTarget(ch);
        if (ch.context)
          b.append(
            text(
              `jump.ctx.${ch.context}`,
              { start: fmt(ch.start), delta: fmt(ch.delta), end: fmt(end) },
              'challenge__story',
            ),
          );
        else b.append(text(`challenge.jump.${ch.mode}`, { start: fmt(ch.start), delta: fmt(ch.delta), end: fmt(end) }));
        const input = this.makeInput(tc('challenge.answer'), 5);
        const eq =
          ch.mode === 'gap'
            ? this.eqRow([fmt(ch.start), '+', input, '=', fmt(end)])
            : this.eqRow([fmt(ch.start), ch.mode === 'forward' ? '+' : '−', fmt(ch.delta), '=', input]);
        if (ch.rep < 2) {
          const { min, max } = lineBounds(ch.start, end);
          const jumps: number[] = [];
          const lineHolder = h('div', { class: 'nline-wrap' });
          const pos = h('span', { class: 'jump-pos', 'data-testid': 'jump-pos' });
          const draw = (): void => {
            const total = jumps.reduce((x, y) => x + y, 0);
            lineHolder.replaceChildren(
              numberLineSvg({ min, max, start: ch.start, jumps, ...(ch.mode === 'gap' ? { flag: end } : {}) }),
            );
            pos.textContent = tc(ch.mode === 'gap' ? 'jump.jumped' : 'jump.position', {
              n: fmt(ch.mode === 'gap' ? total : ch.start + total),
            });
            // En la etapa concreta, la casilla sigue a la rana (la respuesta se construye saltando).
            if (ch.rep === 0) input.value = jumps.length ? String(ch.mode === 'gap' ? total : ch.start + total) : '';
          };
          const sign = ch.mode === 'backward' ? -1 : 1;
          const sizes = [1000, 100, 10, 1].filter((x) => x <= Math.max(ch.delta, 1) * 1.2 || x === 1);
          const btns = h('div', { class: 'jump-btns', role: 'group', 'aria-label': tc('jump.tools') });
          for (const size of sizes) {
            btns.append(
              h(
                'button',
                {
                  class: 'jump-btn',
                  type: 'button',
                  'data-testid': `jump-${size}`,
                  onclick: () => {
                    const total = jumps.reduce((x, y) => x + y, 0) + sign * size;
                    if (ch.start + total < 0 || ch.start + total > max + 1000) return;
                    jumps.push(sign * size);
                    audio.play('click');
                    this.session.touch();
                    draw();
                  },
                },
                `${sign > 0 ? '+' : '−'}${fmt(size)}`,
              ),
            );
          }
          btns.append(
            h(
              'button',
              {
                class: 'jump-btn jump-btn--undo',
                type: 'button',
                'aria-label': tc('jump.undo'),
                onclick: () => {
                  jumps.pop();
                  draw();
                },
              },
              '↶',
            ),
          );
          draw();
          b.append(lineHolder, btns, pos);
        }
        b.append(eq);
        break;
      }
      case 'estimate': {
        const sym = ch.expr.op === 'add' ? '+' : '−';
        b.append(text('challenge.estimate'));
        b.append(this.eqRow([fmt(ch.expr.a), sym, fmt(ch.expr.b), '=', h('span', { class: 'blot', text: '?' })]));
        const bar = h('div', { class: 'est-line', role: 'group', 'aria-label': tc('challenge.estimate') });
        for (let i = 0; i < ch.segments; i++) {
          const lo = ch.segMin + i * ch.segStep;
          const btn = optionBtn('', i, `est-seg est-seg--${i}`);
          btn.setAttribute('aria-label', tc('estimate.segment', { lo: fmt(lo), hi: fmt(lo + ch.segStep) }));
          bar.append(btn);
        }
        const ticks = h('div', { class: 'est-ticks', 'aria-hidden': 'true' });
        for (let i = 0; i <= ch.segments; i++) {
          ticks.append(h('span', { text: i % 2 === 0 || ch.segStep >= 1000 ? fmt(ch.segMin + i * ch.segStep) : '' }));
        }
        b.append(h('div', { class: 'est-wrap' }, bar, ticks));
        break;
      }
      case 'hidden': {
        const num = (digits: Array<number | null>): HTMLElement =>
          h(
            'span',
            { class: 'hidden-num' },
            ...digits.map((d) => (d === null ? h('span', { class: 'blot blot--digit', text: '?' }) : String(d))),
          );
        b.append(text('challenge.hidden'));
        b.append(
          h(
            'div',
            { class: 'equation' },
            num(ch.a),
            h('span', { class: 'equation__token', text: ch.op === 'add' ? '+' : '−' }),
            num(ch.b),
          ),
        );
        const a = hiddenRange(ch.a);
        b.append(
          h('p', {
            class: 'challenge__text challenge__text--small',
            text: this.ctext('hidden.range', { amin: a.min, amax: a.max }),
          }),
        );
        b.append(this.eqRow([tc('hidden.min'), this.makeInput(tc('hidden.min'), 5)], 'equation--small'));
        b.append(this.eqRow([tc('hidden.max'), this.makeInput(tc('hidden.max'), 5)], 'equation--small'));
        break;
      }
      case 'array': {
        if (ch.mode === 'shade') {
          b.append(text('challenge.array.shade', { rows: ch.rows, cols: ch.cols }));
          const rIn = this.makeInput(tc('array.rows'), 2, true);
          const cIn = this.makeInput(tc('array.cols'), 2, true);
          const grid = shadeGrid({
            rows: 10,
            cols: 10,
            interactive: true,
            cellLabel: (r, c) => tc('array.cell', { r, c }),
            onChange: (r, c) => {
              rIn.value = r ? String(r) : '';
              cIn.value = c ? String(c) : '';
              rIn.classList.remove('num-input--wrong');
              cIn.classList.remove('num-input--wrong');
              this.session.touch();
            },
          });
          b.append(grid);
          b.append(
            this.eqRow(
              [
                rIn,
                h('small', { text: tc('array.rows') }),
                '×',
                cIn,
                h('small', { text: tc('array.cols') }),
                '=',
                this.makeInput(tc('challenge.answer'), 3),
              ],
              'equation--small equation--wrap',
            ),
          );
        } else {
          b.append(text('challenge.array.count'));
          b.append(itemArray(ch.rows, ch.cols, ICONS[ch.item ?? 'star'] ?? '⭐'));
          b.append(
            this.eqRow(
              [
                this.makeInput(tc('array.rows'), 2),
                '×',
                this.makeInput(tc('array.cols'), 2),
                '=',
                this.makeInput(tc('challenge.answer'), 3),
              ],
              'equation--small',
            ),
          );
        }
        break;
      }
      default:
        break;
    }
  }

  /** Bloques de decenas y unidades para la descomposición. */
  private placeValueBlocks(n: number): HTMLElement {
    const wrap = h('div', { class: 'place-blocks', 'aria-hidden': 'true' });
    const hundreds = Math.floor(n / 100);
    const tens = Math.floor((n % 100) / 10);
    const ones = n % 10;
    for (let i = 0; i < hundreds; i++) wrap.append(h('span', { class: 'pv pv--hundred' }));
    for (let i = 0; i < tens; i++) wrap.append(h('span', { class: 'pv pv--ten' }));
    for (let i = 0; i < ones; i++) wrap.append(h('span', { class: 'pv pv--one' }));
    return wrap;
  }

  /** Teclado numérico virtual con aspecto de bloques numéricos. */
  private buildKeypad(): HTMLElement {
    const pad = h('div', { class: 'keypad', role: 'group', 'aria-label': t('challenge.keypad') });
    const press = (key: string): void => {
      const target =
        this.activeInput && !this.activeInput.disabled && !this.activeInput.readOnly
          ? this.activeInput
          : this.inputs.find((i) => !i.disabled && !i.readOnly);
      if (!target) return;
      audio.play('click');
      if (key === '⌫') target.value = target.value.slice(0, -1);
      else if (target.value.length < 5) target.value += key;
      target.classList.remove('num-input--wrong');
      this.session.touch();
      this.activeInput = target;
      target.focus({ preventScroll: true });
    };
    for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '→']) {
      const btn = h(
        'button',
        {
          class: `key ${k === '→' ? 'key--next' : ''} ${k === '⌫' ? 'key--del' : ''}`,
          type: 'button',
          'aria-label': k === '⌫' ? t('challenge.clear') : k === '→' ? t('common.next') : k,
        },
        k,
      );
      btn.addEventListener('pointerdown', (e) => e.preventDefault()); // no quitar el foco de la casilla
      btn.addEventListener('click', () => {
        if (k === '→') {
          const open = this.inputs.filter((i) => !i.disabled && !i.readOnly);
          const idx = this.activeInput ? open.indexOf(this.activeInput) : -1;
          const next = open[(idx + 1) % Math.max(1, open.length)];
          next?.focus();
        } else press(k);
      });
      pad.append(btn);
    }
    return pad;
  }

  // ------------------------------------------------------------ lógica

  private emptyKey(): string {
    const ch = this.ch;
    if (ch.kind === 'array' && ch.mode === 'shade' && !this.inputs[0]?.value) return 'feedback.shadeFirst';
    if (ch.kind === 'abacus' && ch.mode !== 'read' && !this.inputs[0]?.value) return 'feedback.buildFirst';
    return 'feedback.reason.empty';
  }

  private check(optionIndex?: number): void {
    if (this.session.completed) return;
    const values: Array<string | number> = optionIndex !== undefined ? [optionIndex] : this.inputs.map((i) => i.value);
    if (optionIndex === undefined && this.inputs.filter((i) => !i.disabled).some((i) => i.value.trim() === '')) {
      if (this.inputs.filter((i) => !i.disabled).every((i) => i.value.trim() === '') || this.ch.kind !== 'target') {
        this.say(this.emptyKey(), {}, 'info');
        return;
      }
    }
    const res = this.session.submit(values);
    this.markFields(res.fields, optionIndex);
    if (res.correct) {
      this.onCorrect();
      return;
    }
    audio.play('retry');
    if (this.ch.kind === 'target') {
      const wrongIdx = res.fields.findIndex((f, i) => !f.correct && !this.session.locked[i]);
      this.sayReason(res.fields[wrongIdx], Math.floor(Math.max(0, wrongIdx) / 2));
      this.opts.onProgress?.([0, 2, 4].filter((i) => this.session.locked[i]).length);
    } else {
      // Si el error encaja con una concepción errónea conocida, se explica de forma concreta.
      const tag = diagnose(this.ch, values)[0];
      if (tag) this.say(tag.startsWith('table') ? 'feedback.tag.table' : `feedback.tag.${tag}`, {}, 'retry');
      else this.say(`feedback.retry.${1 + ((this.session.attempts - 1) % 4)}`, {}, 'retry');
    }
    if (this.session.attempts >= 2 && this.session.hintsShown < 3) this.hintBtn.classList.add('btn--pulse');
  }

  private markFields(fields: CodeResult[], optionIndex?: number): void {
    if (optionIndex !== undefined) {
      const btn = this.optionButtons[optionIndex];
      if (btn) {
        btn.classList.add(fields[0]?.correct ? 'option--correct' : 'option--wrong');
        btn.prepend(fields[0]?.correct ? '✓ ' : '✗ ');
        if (!fields[0]?.correct) btn.disabled = true;
      }
      return;
    }
    let anyLocked = 0;
    fields.forEach((_f, i) => {
      const input = this.inputs[i];
      if (!input) return;
      if (this.session.locked[i]) {
        input.disabled = true;
        input.classList.add('num-input--ok');
        input.classList.remove('num-input--wrong');
        input.setAttribute('aria-label', `${input.getAttribute('aria-label') ?? ''} — ${t('feedback.fieldOk')}`);
        anyLocked++;
      } else if (input.value.trim() !== '') {
        input.classList.add('num-input--wrong');
      }
    });
    if (this.ch.kind === 'target') {
      this.body.querySelectorAll<HTMLElement>('.code-row').forEach((row, i) => {
        const status = row.querySelector('.code-row__status');
        const ok = this.session.locked[i * 2];
        row.classList.toggle('code-row--ok', Boolean(ok));
        if (status) status.textContent = ok ? '✅' : '🔒';
      });
    }
    // Llevar el foco a la primera casilla pendiente.
    if (anyLocked) this.inputs.find((i) => !i.disabled && !i.readOnly)?.focus();
  }

  private sayReason(f: CodeResult | undefined, opIndex: number): void {
    if (!f || this.ch.kind !== 'target') {
      this.say('feedback.retry.1', {}, 'retry');
      return;
    }
    const rules = this.ch.rules;
    if (f.reason === 'mathWrong' && f.computed !== undefined) {
      const op = (['add', 'sub', 'mul'] as const)[opIndex] ?? 'add';
      const a = this.inputs[opIndex * 2]?.value ?? '';
      const b = this.inputs[opIndex * 2 + 1]?.value ?? '';
      this.say(
        'feedback.reason.mathWrong',
        { expr: `${a} ${OP_SYMBOL[op]} ${b}`, computed: f.computed, target: this.ch.target },
        'retry',
      );
    } else {
      this.say(`feedback.reason.${f.reason}`, { min: rules.minOperand, max: rules.maxOperand }, 'retry');
    }
  }

  private say(key: string, params: Record<string, string | number>, kind: 'ok' | 'retry' | 'info'): void {
    clear(this.feedback);
    const icon = kind === 'ok' ? '✅' : kind === 'retry' ? '🔁' : 'ℹ️';
    this.feedback.className = `challenge__feedback challenge__feedback--${kind}`;
    this.feedback.append(
      h('span', { class: 'challenge__feedback-icon', 'aria-hidden': 'true' }, icon),
      h('span', { text: tc(key, params) }),
    );
  }

  private onCorrect(): void {
    audio.play('correct');
    const effort = this.session.attempts >= 3 || this.session.hintsShown > 0;
    this.say(effort ? 'feedback.effort' : `feedback.correct.${1 + Math.floor(Math.random() * 4)}`, {}, 'ok');
    this.opts.onProgress?.(3);
    this.dialog.classList.add('challenge--solved');
    if (!this.opts.reduceMotion) this.confetti();
    this.hintBtn.disabled = true;
    this.checkBtn.remove();
    const cont = h(
      'button',
      { class: 'btn btn--primary btn--big', type: 'button', 'data-testid': 'continue' },
      t('common.continue'),
      ' ➜',
    );
    cont.addEventListener('click', () => {
      const outcome = this.session.outcome();
      this.destroy();
      this.opts.onSolved(outcome);
    });
    this.dialog.querySelector('.keypad')?.remove();
    this.dialog.querySelector('.challenge__actions')?.append(cont);
    setTimeout(() => cont.focus(), 30);
  }

  private showHint(): void {
    const hint = this.session.nextHint();
    if (!hint) {
      this.offerSolution();
      return;
    }
    this.hintBtn.classList.remove('btn--pulse');
    this.renderHint(hint, false);
    if (this.session.hintsShown >= 3) {
      this.hintBtn.textContent = `📖 ${t('challenge.solution')}`;
    }
  }

  private renderHint(hint: Hint, solution: boolean): void {
    clear(this.hintBox);
    this.hintBox.className = `challenge__hint ${solution ? 'challenge__hint--solution' : ''}`;
    this.lastHint = hint;
    if (this.esBox) this.esBox.append(h('p', { text: tIn('es-CO', hint.key, hint.params) }));
    const label = solution ? t('solution.title') : t('challenge.hintsLeft', { n: this.session.hintsShown });
    this.hintBox.append(h('strong', { text: label }), h('p', { text: tc(hint.key, hint.params) }));
    if (hint.groups && hint.groups.groups <= 12 && hint.groups.perGroup <= 12) {
      const grid = h('div', { class: 'hint-groups', 'aria-hidden': 'true' });
      for (let g = 0; g < hint.groups.groups; g++) {
        const row = h('div', { class: 'hint-groups__row' });
        for (let i = 0; i < hint.groups.perGroup; i++) row.append(h('span', { class: 'hint-dot' }));
        grid.append(row);
      }
      this.hintBox.append(grid);
    }
    if (hint.pairs !== undefined) this.hintBox.append(pairsView(hint.pairs));
    if (hint.blocks !== undefined) this.hintBox.append(baseTenBlocks(hint.blocks));
    if (hint.abacus) {
      this.hintBox.append(
        abacus({
          columns: hint.abacus.columns,
          value: hint.abacus.n,
          interactive: false,
          labels: { add: '', remove: '', column: (place) => place },
        }).el,
      );
    }
    if (hint.line) {
      const { min, max } = lineBounds(hint.line.from, hint.line.to);
      this.hintBox.append(
        h(
          'div',
          { class: 'nline-wrap', 'aria-hidden': 'true' },
          numberLineSvg({ min, max, start: hint.line.from, jumps: hint.line.jumps }),
        ),
      );
    }
    if (hint.grid)
      this.hintBox.append(
        shadeGrid({ rows: hint.grid.rows, cols: hint.grid.cols, shaded: hint.grid, interactive: false }),
      );
    if (hint.eliminateOption !== undefined) {
      const btn = this.optionButtons[hint.eliminateOption];
      if (btn) {
        btn.disabled = true;
        btn.classList.add('option--eliminated');
      }
    }
  }

  private offerSolution(): void {
    if (!this.session.canShowSolution) return;
    const sol = this.session.showSolution();
    this.renderHint(sol, true);
    this.hintBtn.disabled = true;
    this.checkBtn.remove();
    this.dialog.querySelector('.keypad')?.remove();
    const btn = h(
      'button',
      { class: 'btn btn--primary btn--big', type: 'button', 'data-testid': 'similar' },
      '🔁 ',
      t('feedback.similar'),
    );
    btn.addEventListener('click', () => {
      const next = this.opts.onSolutionShown(this.session.outcome());
      this.session = new ChallengeSession(next);
      this.dialog.classList.remove('challenge--solved');
      this.render();
      this.say('feedback.similar', {}, 'info');
    });
    this.dialog.querySelector('.challenge__actions')?.append(btn);
    setTimeout(() => btn.focus(), 30);
  }

  private confetti(): void {
    const layer = h('div', { class: 'confetti', 'aria-hidden': 'true' });
    const colors = ['#FBBF24', '#22C55E', '#3B82F6', '#8B5CF6', '#14B8A6', '#F472B6'];
    for (let i = 0; i < 40; i++) {
      const piece = h('span', { class: 'confetti__piece' });
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.background = colors[i % colors.length] as string;
      piece.style.animationDelay = `${Math.random() * 0.3}s`;
      piece.style.setProperty('--drift', `${(Math.random() - 0.5) * 120}px`);
      layer.append(piece);
    }
    this.dialog.append(layer);
    setTimeout(() => layer.remove(), 1800);
  }

  /** Estado del reto para el modo de pruebas automáticas. */
  get current(): Challenge {
    return this.session.challenge;
  }

  close(): void {
    this.destroy();
    this.opts.onClose();
  }

  private destroy(): void {
    this.releaseTrap();
    this.el.removeEventListener('keydown', this.onKeydown);
    this.el.remove();
    if (this.previousFocus instanceof HTMLElement) this.previousFocus.focus({ preventScroll: true });
  }
}

/** Mensaje positivo aleatorio (útil para notificaciones). */
export function positiveMessage(): string {
  return t(pickRandom(['feedback.correct.1', 'feedback.correct.2', 'feedback.correct.3', 'feedback.correct.4']));
}
