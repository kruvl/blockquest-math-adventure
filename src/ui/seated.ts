import { audio } from '../audio/sfx';
import { WORLD_IDS, type WorldId } from '../game/catalog';
import { t } from '../i18n';
import { runStation, stepsDone } from '../missions/stationRunner';
import { WORLDS } from '../worlds/definitions';
import type { App } from './app';
import { h } from './dom';
import { showModal } from './modal';

/**
 * Modo sentado / sin WebGL: acceso directo a las misiones sin recorrer el mundo 3D.
 * Usa exactamente las mismas misiones, retos y recompensas que el modo 3D.
 */
export function renderSeated(app: App, panel: HTMLElement, worldId: WorldId): void {
  const store = app.store;
  const world = WORLDS[worldId];
  if (!panel.dataset.entered) {
    store.enterWorld(worldId);
    panel.dataset.entered = '1';
  }
  const rerender = (): void => {
    panel.replaceChildren();
    renderSeated(app, panel, worldId);
  };
  app.header(panel, t('seated.title', { world: t(`world.${worldId}.name`) }), () => app.show('worlds'));
  panel.append(h('p', { class: 'field__hint', text: app.webgl ? t('seated.desc') : t('nowebgl.text') }));
  if (app.webgl && !store.data.settings.seatedMode) {
    panel.append(
      h(
        'button',
        { class: 'btn btn--secondary', type: 'button', onclick: () => app.play(worldId) },
        '🌍 ',
        t('seated.explore'),
      ),
    );
  }

  const done = store.data.worlds[worldId].stationsDone;
  let chestN = 0;
  for (const m of world.missions) {
    const unlocked = store.missionUnlocked(world, m.id);
    const missionDone = store.missionDoneInVisit(world, m.id);
    const list = h('div', { class: 'card-grid card-grid--stations' });
    for (const sid of m.stations) {
      const st = world.stations.find((s) => s.id === sid);
      if (!st) continue;
      const isDone = done.includes(sid);
      const label =
        st.type === 'chest'
          ? t('seated.chest', { n: ++chestN })
          : st.type === 'repair'
            ? t('seated.repair')
            : t('seated.portal');
      const icon = st.type === 'chest' ? (isDone ? '📭' : '🧰') : st.type === 'repair' ? '🔧' : '🌀';
      const progress = st.steps.length > 1 && !isDone ? ` (${stepsDone(world, st)}/${st.steps.length})` : '';
      list.append(
        h(
          'div',
          { class: `card station-card ${isDone ? 'card--selected' : ''} ${unlocked ? '' : 'card--locked'}` },
          h('span', { class: 'station-card__icon', 'aria-hidden': 'true' }, icon),
          h('h3', { class: 'card__title', text: label + progress }),
          isDone
            ? h('p', { class: 'card__meta', text: `✓ ${t('seated.done')}` })
            : h(
                'button',
                {
                  class: 'btn btn--primary',
                  type: 'button',
                  disabled: !unlocked,
                  'data-testid': `station-${sid}`,
                  onclick: () =>
                    runStation(store, world, st, app.root, {
                      onComplete: (res) => {
                        audio.play(st.type === 'portal' ? 'portal' : 'chest');
                        rerender();
                        if (res.worldCompleted) {
                          const next = WORLD_IDS[WORLD_IDS.indexOf(worldId) + 1];
                          audio.play('celebrate');
                          const actions = [];
                          if (next && store.isWorldAvailable(next))
                            actions.push({
                              label: `${t('complete.next')}: ${t(`world.${next}.name`)}`,
                              primary: true,
                              testId: 'next-world',
                              onClick: () => app.play(next),
                            });
                          actions.push({
                            label: t('complete.menu'),
                            primary: actions.length === 0,
                            onClick: () => app.show('menu'),
                          });
                          showModal(app.root, {
                            title: t('complete.title'),
                            icon: '🏆',
                            className: 'modal--celebrate',
                            body: [
                              t('complete.text', { name: store.data.profile.nickname || t('common.defaultName') }),
                            ],
                            actions,
                          });
                        } else if (res.missionCompleted) app.toast(t('reward.mission'));
                      },
                      onStep: () => undefined,
                      onClose: rerender,
                    }),
                },
                unlocked ? t('seated.open') : `🔒 ${t('seated.locked')}`,
              ),
        ),
      );
    }
    panel.append(
      h(
        'section',
        { class: 'mission-block' },
        h('h2', {
          class: 'section-title',
          text: `${missionDone ? '✅' : unlocked ? '🎯' : '🔒'} ${t(`mission.${worldId}.${m.id}.title`)}`,
        }),
        h('p', { class: 'field__hint', text: t(`mission.${worldId}.${m.id}.desc`) }),
        list,
      ),
    );
  }
}
