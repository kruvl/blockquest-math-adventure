import { audio } from '../audio/sfx';
import type { SessionOutcome } from '../game/session';
import { t } from '../i18n';
import { ALL_SKILLS, type Skill } from '../mathematics/types';
import type { App } from './app';
import { ChallengeView } from './challengeView';
import { h } from './dom';

/**
 * Modo entrenamiento: práctica libre por habilidad. Las cantidades (5, 10, 15) son
 * número de ejercicios, no límites de tiempo. Se puede terminar en cualquier momento.
 */
export function renderTraining(app: App, panel: HTMLElement): void {
  const store = app.store;
  app.header(panel, t('training.title'));
  let chosen: Skill | 'mixed' | 'reinforce' = store.reinforcement() ? 'reinforce' : 'addition';
  let count = 5;

  const skills = h('div', { class: 'chip-group', role: 'radiogroup', 'aria-label': t('training.choose') });
  const options: Array<Skill | 'mixed' | 'reinforce'> = [
    ...(store.reinforcement() ? (['reinforce'] as const) : []),
    ...ALL_SKILLS.filter((s) => store.data.pedagogy.enabledSkills[s]),
    'mixed',
  ];
  const renderChips = (): void => {
    skills.replaceChildren(
      ...options.map((s) =>
        h(
          'button',
          {
            class: `chip ${chosen === s ? 'chip--on' : ''}`,
            type: 'button',
            role: 'radio',
            'aria-checked': String(chosen === s),
            'data-testid': `skill-${s}`,
            onclick: () => {
              chosen = s;
              renderChips();
            },
          },
          s === 'mixed' ? t('training.mixed') : s === 'reinforce' ? `🛠️ ${t('training.reinforce')}` : t(`skill.${s}`),
        ),
      ),
    );
  };
  renderChips();
  const counts = h('div', { class: 'chip-group', role: 'radiogroup', 'aria-label': t('training.count') });
  const renderCounts = (): void => {
    counts.replaceChildren(
      ...[5, 10, 15].map((n) =>
        h(
          'button',
          {
            class: `chip ${count === n ? 'chip--on' : ''}`,
            type: 'button',
            role: 'radio',
            'aria-checked': String(count === n),
            'data-testid': `count-${n}`,
            onclick: () => {
              count = n;
              renderCounts();
            },
          },
          t('training.exercises', { n }),
        ),
      ),
    );
  };
  renderCounts();
  panel.append(
    h(
      'div',
      { class: 'card' },
      h('h2', { class: 'section-title', text: t('training.choose') }),
      skills,
      h('h2', { class: 'section-title', text: t('training.count') }),
      counts,
      h('p', { class: 'field__hint', text: t('training.noCount') }),
      h(
        'button',
        { class: 'btn btn--primary btn--big', type: 'button', 'data-testid': 'training-start', onclick: () => start() },
        '🎯 ',
        t('training.start'),
      ),
    ),
  );

  const start = (): void => {
    let done = 0;
    let coins = 0;
    const startCoins = store.data.wallet.coins;
    const pickChallenge = (): ReturnType<typeof store.newChallenge> => {
      if (chosen === 'reinforce') {
        const r = store.reinforcement();
        if (r)
          return store.newChallenge(r.skill, {
            ...(r.kind ? { kind: r.kind } : {}),
            ...(r.focus ? { focus: r.focus } : {}),
            reinforce: true,
          });
      }
      return store.newChallenge(pickSkill());
    };
    const pickSkill = (): Skill => {
      if (chosen !== 'mixed' && chosen !== 'reinforce') return chosen;
      const enabled = ALL_SKILLS.filter((s) => store.data.pedagogy.enabledSkills[s]);
      return enabled[Math.floor(store.rng.next() * enabled.length)] ?? 'addition';
    };
    const bar = h(
      'div',
      { class: 'training-bar' },
      h('span', { class: 'training-bar__text', 'data-testid': 'training-progress' }),
      h(
        'button',
        {
          class: 'btn btn--secondary btn--small',
          type: 'button',
          'data-testid': 'training-finish',
          onclick: () => finish(),
        },
        t('training.finish'),
      ),
    );
    app.root.append(bar);
    let view: ChallengeView | null = null;
    const updateBar = (): void => {
      const txt = bar.querySelector('.training-bar__text');
      if (txt) txt.textContent = t('training.progress', { n: Math.min(done + 1, count), total: count });
    };
    const finish = (): void => {
      if (view) {
        const v = view;
        view = null;
        v.close();
        return;
      }
      bar.remove();
      coins = store.data.wallet.coins - startCoins;
      audio.play('celebrate');
      panel.replaceChildren();
      app.header(panel, t('training.title'));
      panel.append(
        h(
          'div',
          { class: 'card card--center' },
          h('div', { class: 'modal__icon', 'aria-hidden': 'true' }, '🎉'),
          h('h2', { class: 'section-title', 'data-testid': 'training-summary', text: t('training.summary') }),
          h('p', { text: t('training.summaryText', { done, coins }) }),
          h(
            'button',
            { class: 'btn btn--primary', type: 'button', onclick: () => app.show('training') },
            t('training.again'),
          ),
        ),
      );
    };
    const next = (): void => {
      if (done >= count) {
        finish();
        return;
      }
      updateBar();
      view = new ChallengeView({
        container: app.root,
        challenge: pickChallenge(),
        reduceMotion: store.data.settings.reduceMotion,
        onSolved: (out: SessionOutcome) => {
          view = null;
          store.recordOutcome(out, 'training', null);
          done++;
          next();
        },
        onSolutionShown: (out) => {
          store.recordOutcome(out, 'training', null, Date.now(), false);
          return store.newChallenge(out.challenge.skill, { kind: out.challenge.kind });
        },
        onClose: () => {
          view = null;
          finish();
        },
      });
    };
    next();
  };
}
