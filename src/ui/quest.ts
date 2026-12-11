import { audio } from '../audio/sfx';
import { REWARDS } from '../game/catalog';
import type { SessionOutcome } from '../game/session';
import { t } from '../i18n';
import type { QuestStep } from '../progression/quest';
import type { App } from './app';
import { ChallengeView } from './challengeView';
import { h } from './dom';

const REASON_ICON: Record<QuestStep['reason'], string> = {
  warmup: '🔥',
  reinforce: '🛠️',
  learn: '🧠',
  tables: '🥚',
  build: '🌀',
};

/**
 * Misión diaria "Number Talk": 7 retos cortos elegidos por el sistema adaptativo (calentamiento,
 * refuerzo de errores frecuentes, contenidos nuevos, tablas del 3 y del 6, y construir el mismo
 * resultado de tres maneras). Sin reloj: se puede parar en cualquier momento sin perder nada.
 */
export function renderQuest(app: App, panel: HTMLElement): void {
  const store = app.store;
  app.header(panel, t('quest.title'));
  const doneToday = store.questDoneToday();
  const plan = store.planQuest();
  panel.append(
    h(
      'div',
      { class: 'card card--center quest' },
      h('div', { class: 'modal__icon', 'aria-hidden': 'true' }, '🗣️'),
      h('p', { class: 'quest__intro', text: t('quest.intro') }),
      h(
        'ol',
        { class: 'quest__steps', 'aria-label': t('quest.title') },
        ...plan.map((s) =>
          h(
            'li',
            { class: `quest__step quest__step--${s.reason}` },
            h('span', { 'aria-hidden': 'true' }, REASON_ICON[s.reason]),
            h('span', { text: t(`quest.reason.${s.reason}`) }),
          ),
        ),
      ),
      store.data.quest.streak > 0
        ? h('p', { class: 'quest__streak', text: t('quest.streak', { n: store.data.quest.streak }) })
        : null,
      h('p', { class: 'field__hint', text: doneToday ? t('quest.already') : t('quest.reward', { n: REWARDS.quest }) }),
      h(
        'button',
        { class: 'btn btn--primary btn--big', type: 'button', 'data-testid': 'quest-start', onclick: () => start() },
        '🚀 ',
        doneToday ? t('quest.again') : t('quest.start'),
      ),
    ),
  );

  const start = (): void => {
    let index = 0;
    const startCoins = store.data.wallet.coins;
    const bar = h(
      'div',
      { class: 'training-bar' },
      h('span', { class: 'training-bar__text', 'data-testid': 'quest-progress' }),
      h('button', { class: 'btn btn--secondary btn--small', type: 'button', onclick: () => stop() }, t('quest.finish')),
    );
    app.root.append(bar);
    let view: ChallengeView | null = null;

    const stop = (): void => {
      if (view) {
        const v = view;
        view = null;
        v.close();
        return;
      }
      bar.remove();
      app.show('menu');
    };

    const finish = (): void => {
      bar.remove();
      store.completeQuest();
      const coins = store.data.wallet.coins - startCoins;
      audio.play('celebrate');
      panel.replaceChildren();
      app.header(panel, t('quest.title'));
      panel.append(
        h(
          'div',
          { class: 'card card--center' },
          h('div', { class: 'modal__icon', 'aria-hidden': 'true' }, '🏆'),
          h('h2', { class: 'section-title', 'data-testid': 'quest-done', text: t('quest.done') }),
          h('p', { text: t('quest.doneText', { coins }) }),
          h('p', { class: 'quest__streak', text: t('quest.streak', { n: store.data.quest.streak }) }),
          h(
            'button',
            { class: 'btn btn--primary', type: 'button', onclick: () => app.show('menu') },
            t('common.continue'),
          ),
        ),
      );
    };

    const next = (): void => {
      const step = plan[index];
      if (!step) {
        finish();
        return;
      }
      const txt = bar.querySelector('.training-bar__text');
      if (txt)
        txt.textContent = `${REASON_ICON[step.reason]} ${t(`quest.reason.${step.reason}`)} · ${t('quest.progress', {
          n: index + 1,
          total: plan.length,
        })}`;
      const make = (): ReturnType<typeof store.newChallenge> =>
        store.newChallenge(step.skill, {
          ...(step.kind ? { kind: step.kind } : {}),
          ...(step.focus ? { focus: step.focus } : {}),
          reinforce: step.reason === 'reinforce',
        });
      view = new ChallengeView({
        container: app.root,
        challenge: make(),
        stepLabel: t('quest.progress', { n: index + 1, total: plan.length }),
        reduceMotion: store.data.settings.reduceMotion,
        onSolved: (out: SessionOutcome) => {
          view = null;
          store.recordOutcome(out, 'training', null);
          index++;
          next();
        },
        onSolutionShown: (out) => {
          store.recordOutcome(out, 'training', null, Date.now(), false);
          return store.newChallenge(out.challenge.skill, { kind: out.challenge.kind, reinforce: true });
        },
        onClose: () => {
          view = null;
          stop();
        },
      });
    };
    next();
  };
}
