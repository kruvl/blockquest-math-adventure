import { computeStats, historyToCsv } from '../analytics/stats';
import { WORLD_IDS } from '../game/catalog';
import { t } from '../i18n';
import { LEVEL_IDS } from '../mathematics/levels';
import { ALL_SKILLS, type LevelId, type Skill } from '../mathematics/types';
import { exportSave, parseImport } from '../storage/storage';
import type { App } from './app';
import { dailyColumns, horizontalStacked } from './charts';
import { downloadText, h } from './dom';
import { showModal } from './modal';

type Tab = 'summary' | 'skills' | 'settings' | 'data';
let unlockedThisSession = false;

/** Panel para adultos, separado de la interfaz infantil. */
export function renderParents(app: App, panel: HTMLElement, tab: Tab = 'summary'): void {
  app.header(panel, t('parents.title'));
  if (!unlockedThisSession) {
    renderGate(app, panel);
    return;
  }
  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const content = h('div', { class: 'tab-panel', role: 'tabpanel' });
  (['summary', 'skills', 'settings', 'data'] as Tab[]).forEach((id) => {
    tabs.append(
      h(
        'button',
        {
          class: `tab ${id === tab ? 'tab--on' : ''}`,
          type: 'button',
          role: 'tab',
          'aria-selected': String(id === tab),
          'data-testid': `tab-${id}`,
          onclick: () => {
            panel.replaceChildren();
            renderParents(app, panel, id);
          },
        },
        t(`parents.tab.${id}`),
      ),
    );
  });
  panel.append(tabs, content);
  if (!app.store.persistent)
    content.append(h('p', { class: 'notice notice--warn', text: t('parents.storageWarning') }));
  if (tab === 'summary') renderSummary(app, content);
  if (tab === 'skills') renderSkills(app, content);
  if (tab === 'settings')
    renderPedagogy(app, content, () => {
      panel.replaceChildren();
      renderParents(app, panel, 'settings');
    });
  if (tab === 'data') renderData(app, content);
}

function renderGate(app: App, panel: HTMLElement): void {
  const pin = app.store.data.settings.parentPin;
  const a = 6 + Math.floor(Math.random() * 4);
  const b = 12 + Math.floor(Math.random() * 7);
  const input = h('input', {
    class: 'text-input',
    type: 'password',
    inputmode: 'numeric',
    maxlength: pin ? 4 : 4,
    autocomplete: 'off',
    'data-testid': 'gate-input',
  }) as HTMLInputElement;
  const msg = h('p', { class: 'notice', role: 'status', 'aria-live': 'polite' });
  const submit = (): void => {
    const ok = pin ? input.value === pin : Number(input.value) === a * b;
    if (ok) {
      unlockedThisSession = true;
      panel.replaceChildren();
      renderParents(app, panel);
    } else {
      msg.textContent = pin ? t('parents.pinWrong') : t('parents.gateWrong');
      input.value = '';
    }
  };
  input.addEventListener('keydown', (e) => e.key === 'Enter' && submit());
  input.type = pin ? 'password' : 'text';
  panel.append(
    h(
      'div',
      { class: 'card card--center gate' },
      h('div', { class: 'modal__icon', 'aria-hidden': 'true' }, '👪'),
      h(
        'label',
        { class: 'field' },
        h('span', {
          class: 'field__label',
          'data-testid': 'gate-question',
          text: pin ? t('parents.pinPrompt') : t('parents.gate', { a, b }),
        }),
        input,
      ),
      h(
        'button',
        { class: 'btn btn--primary', type: 'button', 'data-testid': 'gate-submit', onclick: submit },
        t('parents.enter'),
      ),
      msg,
    ),
  );
  setTimeout(() => input.focus(), 30);
}

const metric = (label: string, value: string | number, testId?: string): HTMLElement =>
  h(
    'div',
    { class: 'metric' },
    h('strong', { class: 'metric__value', 'data-testid': testId, text: String(value) }),
    h('span', { class: 'metric__label', text: label }),
  );

function renderSummary(app: App, el: HTMLElement): void {
  const st = computeStats(app.store.data);
  el.append(
    h(
      'div',
      { class: 'metrics' },
      metric(t('parents.activities'), st.total, 'm-total'),
      metric(t('parents.firstTry'), st.firstTry, 'm-first'),
      metric(t('parents.multi'), st.multiAttempt),
      metric(t('parents.help'), st.withHelp),
      metric(t('parents.hints'), st.hintsUsed),
      metric(t('parents.worlds'), `${st.worldsUnlocked}/5`),
      metric(t('parents.worldsDone'), `${st.worldsCompleted}/5`),
      metric(t('parents.minutes'), st.activeMinutes),
    ),
  );
  el.append(h('h2', { class: 'section-title', text: t('parents.recommendations') }));
  el.append(
    h(
      'ul',
      { class: 'rec-list' },
      ...st.recommendations.map((r) =>
        h('li', { text: t(r.key, { skill: r.params.skill ? t(`skill.${r.params.skill}`) : '' }) }),
      ),
    ),
  );
  el.append(h('h2', { class: 'section-title', text: t('parents.evolution') }));
  if (st.days.length) {
    el.append(
      h('div', { class: 'chart-wrap' }, dailyColumns(st.days, t('parents.evolution'))),
      h('p', { class: 'field__hint', text: t('parents.evolutionLegend') }),
    );
  } else el.append(h('p', { class: 'field__hint', text: t('parents.noData') }));
  el.append(h('p', { class: 'notice', text: `${t('parents.disclaimer')} ${t('parents.privacy')}` }));
}

function renderSkills(app: App, el: HTMLElement): void {
  const st = computeStats(app.store.data);
  const colors = { first: '#16A34A', multi: '#3B82F6', help: '#F59E0B' };
  el.append(h('h2', { class: 'section-title', text: t('parents.distribution') }));
  el.append(
    h(
      'div',
      { class: 'chart-wrap' },
      horizontalStacked(
        st.bySkill.map((s) => ({
          label: t(`skill.${s.skill}`).slice(0, 26),
          parts: [
            { value: s.firstTry, color: colors.first, name: t('parents.firstTry') },
            { value: s.multiAttempt, color: colors.multi, name: t('parents.multi') },
            { value: s.withHelp, color: colors.help, name: t('parents.help') },
          ],
        })),
        t('parents.distribution'),
      ),
    ),
    h(
      'div',
      { class: 'legend' },
      h('span', {}, h('i', { class: 'legend__sw', style: `background:${colors.first}` }), ' ▲ ', t('parents.firstTry')),
      h('span', {}, h('i', { class: 'legend__sw', style: `background:${colors.multi}` }), ' ● ', t('parents.multi')),
      h('span', {}, h('i', { class: 'legend__sw', style: `background:${colors.help}` }), ' ◆ ', t('parents.help')),
    ),
  );
  const table = h(
    'table',
    { class: 'table' },
    h(
      'thead',
      {},
      h(
        'tr',
        {},
        ...[
          t('parents.skill'),
          t('parents.total'),
          t('parents.firstTry'),
          t('parents.multi'),
          t('parents.help'),
          t('parents.level'),
        ].map((c) => h('th', { scope: 'col', text: c })),
      ),
    ),
    h(
      'tbody',
      {},
      ...st.bySkill.map((s) =>
        h(
          'tr',
          {},
          h('th', { scope: 'row', text: t(`skill.${s.skill}`) }),
          h('td', { text: String(s.total) }),
          h('td', { text: String(s.firstTry) }),
          h('td', { text: String(s.multiAttempt) }),
          h('td', { text: String(s.withHelp) }),
          h('td', { text: String(s.level) }),
        ),
      ),
    ),
  );
  el.append(h('h2', { class: 'section-title', text: t('parents.bySkill') }), h('div', { class: 'table-wrap' }, table));
  const log = app.store.data.adaptLog.slice(-10).reverse();
  el.append(h('h2', { class: 'section-title', text: t('parents.adaptLog') }));
  el.append(
    log.length
      ? h(
          'ul',
          { class: 'rec-list' },
          ...log.map((e) =>
            h('li', {
              text: `${new Date(e.ts).toLocaleDateString()} · ${t(`parents.decision.${e.decision}`, { skill: t(`skill.${e.skill}`), to: e.to, rate: Math.round(e.rate * 100) })}`,
            }),
          ),
        )
      : h('p', { class: 'field__hint', text: t('parents.noData') }),
  );
}

function renderPedagogy(app: App, el: HTMLElement, rerender: () => void): void {
  const store = app.store;
  const p = store.data.pedagogy;
  const saved = (): void => app.toast(t('parents.saved'), 1500);
  const levelSelect = (label: string, value: LevelId, onChange: (v: LevelId) => void, testId: string): HTMLElement => {
    const sel = h('select', { class: 'select', 'data-testid': testId }) as HTMLSelectElement;
    for (const l of LEVEL_IDS) {
      const o = h('option', { value: l }, t('common.level', { n: l }));
      if (l === value) o.selected = true;
      sel.append(o);
    }
    sel.addEventListener('change', () => {
      onChange(Number(sel.value) as LevelId);
      saved();
    });
    return h('label', { class: 'field' }, h('span', { class: 'field__label', text: label }), sel);
  };
  const toggle = (
    label: string,
    value: boolean,
    onChange: (v: boolean) => void,
    disabled = false,
    testId?: string,
  ): HTMLElement => {
    const input = h('input', {
      type: 'checkbox',
      class: 'switch',
      checked: value,
      disabled,
      'data-testid': testId,
    }) as HTMLInputElement;
    input.addEventListener('change', () => {
      onChange(input.checked);
      saved();
    });
    return h('label', { class: 'toggle' }, input, h('span', { text: label }));
  };
  const addSub = h('select', { class: 'select' }) as HTMLSelectElement;
  for (const v of ['', '20', '30', '50', '100', '200']) {
    const o = h('option', { value: v }, v === '' ? t('parents.noLimit') : v);
    if ((p.addSubMax === null && v === '') || String(p.addSubMax) === v) o.selected = true;
    addSub.append(o);
  }
  addSub.addEventListener('change', () => {
    store.updatePedagogy({ addSubMax: addSub.value ? Number(addSub.value) : null });
    saved();
  });
  const maxTable = h('select', { class: 'select' }) as HTMLSelectElement;
  for (let n = 2; n <= 10; n++) {
    const o = h('option', { value: n }, String(n));
    if (n === p.maxTable) o.selected = true;
    maxTable.append(o);
  }
  maxTable.addEventListener('change', () => {
    store.updatePedagogy({ maxTable: Number(maxTable.value) });
    saved();
  });

  const pinInput = h('input', {
    class: 'text-input',
    type: 'text',
    inputmode: 'numeric',
    maxlength: 4,
    placeholder: '0000',
  }) as HTMLInputElement;

  el.append(
    h(
      'div',
      { class: 'card settings' },
      h('p', { class: 'field__hint', text: t('parents.levelNames') }),
      levelSelect(
        t('parents.initialLevel'),
        p.initialLevel,
        (v) => store.updatePedagogy({ initialLevel: v }),
        'initial-level',
      ),
      levelSelect(t('parents.maxLevel'), p.maxLevel, (v) => store.updatePedagogy({ maxLevel: v }), 'max-level'),
      toggle(t('parents.adaptive'), p.adaptive, (v) => store.updatePedagogy({ adaptive: v }), false, 'adaptive'),
      h('label', { class: 'field' }, h('span', { class: 'field__label', text: t('parents.addSubMax') }), addSub),
      h('label', { class: 'field' }, h('span', { class: 'field__label', text: t('parents.maxTable') }), maxTable),
      toggle(t('parents.threeDigit'), p.threeDigit, (v) => store.updatePedagogy({ threeDigit: v })),
      h('h3', { class: 'section-title', text: t('parents.contents') }),
      ...ALL_SKILLS.map((s: Skill) =>
        toggle(
          t(`skill.${s}`),
          p.enabledSkills[s],
          (v) => store.updatePedagogy({ enabledSkills: { ...store.data.pedagogy.enabledSkills, [s]: v } }),
          s === 'target',
          `skill-toggle-${s}`,
        ),
      ),
      h('p', { class: 'field__hint', text: t('parents.targetAlways') }),
      h('h3', { class: 'section-title', text: t('parents.worldsEnabled') }),
      ...WORLD_IDS.map((w) =>
        toggle(
          t(`world.${w}.name`),
          p.worldsEnabled[w],
          (v) => store.updatePedagogy({ worldsEnabled: { ...store.data.pedagogy.worldsEnabled, [w]: v } }),
          w === 'w1',
        ),
      ),
      h('h3', { class: 'section-title', text: t('parents.sound') }),
      toggle(t('settings.mute'), store.data.settings.muted, (v) => {
        store.updateSettings({ muted: v });
        app.applySettings();
      }),
      h('h3', { class: 'section-title', text: t('parents.pin') }),
      h(
        'div',
        { class: 'row' },
        pinInput,
        h(
          'button',
          {
            class: 'btn btn--secondary btn--small',
            type: 'button',
            onclick: () => {
              if (/^\d{4}$/.test(pinInput.value)) {
                store.updateSettings({ parentPin: pinInput.value });
                app.toast(t('parents.pinSaved'));
                pinInput.value = '';
              }
            },
          },
          t('parents.pinSave'),
        ),
        store.data.settings.parentPin
          ? h(
              'button',
              {
                class: 'btn btn--secondary btn--small',
                type: 'button',
                onclick: () => {
                  store.updateSettings({ parentPin: null });
                  rerender();
                },
              },
              t('parents.pinRemove'),
            )
          : null,
      ),
      h('p', { class: 'field__hint', text: t('parents.pinNote') }),
    ),
  );
}

function stamp(): string {
  return new Date().toISOString().slice(0, 10);
}

function renderData(app: App, el: HTMLElement): void {
  const store = app.store;
  const fileInput = h('input', {
    type: 'file',
    accept: 'application/json,.json',
    class: 'sr-only',
    'data-testid': 'import-file',
  }) as HTMLInputElement;
  const msg = h('p', { class: 'notice', role: 'status', 'aria-live': 'polite', 'data-testid': 'data-msg' });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    const text = await file.text();
    const res = parseImport(text);
    if (!res.ok) {
      msg.textContent = t(`parents.importError.${res.error}`);
      return;
    }
    const cur = store.data;
    showModal(app.root, {
      title: t('parents.importJson'),
      icon: '📥',
      body: [
        t('parents.importConfirm', {
          coins: cur.wallet.coins,
          exercises: cur.history.length,
          coins2: res.data.wallet.coins,
          exercises2: res.data.history.length,
        }),
      ],
      actions: [
        { label: t('common.cancel'), onClick: () => undefined },
        {
          label: t('common.ok'),
          primary: true,
          testId: 'confirm-import',
          onClick: () => {
            store.replaceData(res.data);
            app.applySettings();
            app.refreshAvatar();
            msg.textContent = t('parents.importOk');
          },
        },
      ],
    });
  });
  const resetInput = h('input', {
    class: 'text-input',
    type: 'text',
    'aria-label': t('parents.resetConfirm'),
    'data-testid': 'reset-input',
  }) as HTMLInputElement;
  el.append(
    h(
      'div',
      { class: 'card settings' },
      h('p', { text: t('parents.transfer') }),
      h(
        'div',
        { class: 'row' },
        h(
          'button',
          {
            class: 'btn btn--primary',
            type: 'button',
            'data-testid': 'export-json',
            onclick: () =>
              downloadText(`blockquest-progreso-${stamp()}.json`, exportSave(store.data), 'application/json'),
          },
          '📤 ',
          t('parents.exportJson'),
        ),
        h(
          'button',
          {
            class: 'btn btn--secondary',
            type: 'button',
            'data-testid': 'import-json',
            onclick: () => fileInput.click(),
          },
          '📥 ',
          t('parents.importJson'),
        ),
        fileInput,
        h(
          'button',
          {
            class: 'btn btn--secondary',
            type: 'button',
            'data-testid': 'export-csv',
            onclick: () => downloadText(`blockquest-informe-${stamp()}.csv`, historyToCsv(store.data), 'text/csv'),
          },
          '📊 ',
          t('parents.exportCsv'),
        ),
      ),
      msg,
      h('p', { class: 'notice', text: t('parents.privacy') }),
      h('h3', { class: 'section-title', text: t('parents.reset') }),
      h('p', { class: 'field__hint', text: t('parents.resetConfirm') }),
      h(
        'div',
        { class: 'row' },
        resetInput,
        h(
          'button',
          {
            class: 'btn btn--danger',
            type: 'button',
            'data-testid': 'reset-btn',
            onclick: () => {
              if (resetInput.value.trim().toUpperCase() !== t('parents.resetWord')) return;
              store.resetAll();
              app.applySettings();
              app.refreshAvatar();
              resetInput.value = '';
              msg.textContent = t('parents.resetDone');
            },
          },
          t('parents.reset'),
        ),
      ),
    ),
  );
}
