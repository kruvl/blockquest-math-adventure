import { audio } from '../audio/sfx';
import { ChallengeSession, type SessionOutcome } from '../game/session';
import { t, tc } from '../i18n';
import { OP_SYMBOL, placeValueParts } from '../mathematics/arithmetic';
import type { Hint } from '../mathematics/hints';
import type { Challenge, Expression, Operation } from '../mathematics/types';
import type { CodeResult } from '../mathematics/validation';
import { clear, h, pickRandom, trapFocus } from './dom';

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

const ICONS: Record<string, string> = { coin: '🪙', gem: '💎', block: '🟧', star: '⭐' };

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
    const ch = this.ch;
    const titleText =
      ch.kind === 'target'
        ? tc('challenge.title.target', { t: ch.target })
        : ch.kind === 'choose'
          ? tc('challenge.title.choose', { t: ch.target })
          : tc(`challenge.title.${ch.kind}`);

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
    const actions = h(
      'div',
      { class: 'challenge__actions' },
      this.hintBtn,
      ch.kind === 'choose' ? null : this.checkBtn,
    );
    this.dialog.append(this.feedback, this.hintBox);
    if (ch.kind !== 'choose') this.dialog.append(this.buildKeypad());
    this.dialog.append(actions);
    const first = this.inputs.find((i) => !i.disabled) ?? this.optionButtons[0];
    setTimeout(() => first?.focus(), 30);
  }

  private makeInput(label: string, width = 3): HTMLInputElement {
    const input = h('input', {
      class: 'num-input',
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
        this.activeInput && !this.activeInput.disabled ? this.activeInput : this.inputs.find((i) => !i.disabled);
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
          const open = this.inputs.filter((i) => !i.disabled);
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

  private check(optionIndex?: number): void {
    if (this.session.completed) return;
    const values: Array<string | number> = optionIndex !== undefined ? [optionIndex] : this.inputs.map((i) => i.value);
    if (optionIndex === undefined && this.inputs.filter((i) => !i.disabled).every((i) => i.value.trim() === '')) {
      this.say('feedback.reason.empty', {}, 'info');
      return;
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
      this.say(`feedback.retry.${1 + ((this.session.attempts - 1) % 4)}`, {}, 'retry');
    }
    if (this.session.attempts >= 2 && this.session.hintsShown < 3) this.hintBtn.classList.add('btn--pulse');
  }

  private markFields(fields: CodeResult[], optionIndex?: number): void {
    if (this.ch.kind === 'choose' && optionIndex !== undefined) {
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
    if (anyLocked) this.inputs.find((i) => !i.disabled)?.focus();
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
