import { audio } from '../audio/sfx';
import { MenuScene } from '../engine/menuScene';
import { webglAvailable } from '../engine/renderer';
import { Adventure } from '../game/adventure';
import { WORLD_IDS, type WorldId } from '../game/catalog';
import type { GameStore } from '../game/store';
import { getLanguage, setLanguage, t } from '../i18n';
import { LANGUAGES, type Language } from '../storage/schema';
import { clear, h } from './dom';
import { renderParents } from './parents';
import { renderQuest } from './quest';
import { renderCharacter, renderRewards, renderSettings, renderWorlds } from './screens';
import { renderSeated } from './seated';
import { renderTraining } from './training';

export type ScreenId =
  'menu' | 'character' | 'worlds' | 'training' | 'quest' | 'rewards' | 'settings' | 'parents' | 'seated';

/**
 * Aplicación: gestiona las pantallas (menú, personaje, mundos, entrenamiento,
 * recompensas, configuración, panel de adultos) y el modo aventura 3D.
 */
export class App {
  readonly webgl: boolean;
  private bg: HTMLDivElement;
  private ui: HTMLDivElement;
  private toasts: HTMLDivElement;
  private menuScene: MenuScene | null = null;
  private adventure: Adventure | null = null;
  current: ScreenId = 'menu';

  constructor(
    readonly root: HTMLElement,
    readonly store: GameStore,
  ) {
    this.webgl = webglAvailable();
    clear(root);
    this.bg = h('div', { class: 'menu-bg', 'aria-hidden': 'true' });
    this.ui = h('div', { class: 'ui-layer' });
    this.toasts = h('div', { class: 'toasts toasts--global', role: 'status', 'aria-live': 'polite' });
    root.append(this.bg, this.ui, this.toasts);
    this.applySettings();
    store.events.on('saveError', () => this.toast(t('storage.saveError')));
    store.events.on('achievement', (a) => {
      if (!this.adventure) this.toast(`${a.icon} ${t('reward.achievement', { name: t(`achievement.${a.id}.title`) })}`);
    });
    store.events.on('character', (c) => {
      if (!this.adventure) this.toast(t('reward.character', { name: t(`character.${c}`) }));
    });
    store.events.on('breakTime', () => this.toast(`🧘 ${t('break.toast')}`, 7000));
    if (store.loadStatus === 'recovered') this.toast(t('storage.recovered'));
    if (store.loadStatus === 'reset') this.toast(t('storage.reset'));
    if (!store.persistent) this.toast(t('storage.memory'));
  }

  applySettings(): void {
    const s = this.store.data.settings;
    setLanguage(s.language, s.challengeLanguage);
    audio.setVolumes(s.sfxVolume, s.musicVolume, s.muted);
    document.documentElement.classList.toggle('reduce-motion', s.reduceMotion);
    this.menuScene?.setReduceMotion(s.reduceMotion);
  }

  toast(text: string, ms = 3000): void {
    const el = h('div', { class: 'toast toast--info' }, text);
    this.toasts.append(el);
    setTimeout(() => {
      el.classList.add('toast--out');
      setTimeout(() => el.remove(), 400);
    }, ms);
  }

  private ensureMenuScene(): void {
    if (this.menuScene || !this.webgl) return;
    try {
      const look = { character: this.store.data.profile.character, outfit: this.store.data.profile.outfit };
      this.menuScene = new MenuScene(
        this.bg,
        look,
        this.store.data.settings.graphics,
        this.store.data.settings.reduceMotion,
      );
    } catch {
      this.menuScene = null;
    }
  }

  refreshAvatar(): void {
    this.menuScene?.setLook({ character: this.store.data.profile.character, outfit: this.store.data.profile.outfit });
  }

  private stopAdventure(): void {
    if (this.adventure) {
      this.adventure.dispose();
      this.adventure = null;
    }
    this.root.classList.remove('in-game');
  }

  /** Muestra una pantalla de menú. */
  show(screen: ScreenId, arg?: WorldId): void {
    this.stopAdventure();
    this.current = screen;
    this.ensureMenuScene();
    clear(this.ui);
    const panel = h('div', { class: `screen screen--${screen}`, 'data-screen': screen });
    this.ui.append(panel);
    switch (screen) {
      case 'menu':
        this.renderMenu(panel);
        break;
      case 'character':
        renderCharacter(this, panel);
        break;
      case 'worlds':
        renderWorlds(this, panel);
        break;
      case 'training':
        renderTraining(this, panel);
        break;
      case 'quest':
        renderQuest(this, panel);
        break;
      case 'rewards':
        renderRewards(this, panel);
        break;
      case 'settings':
        renderSettings(this, panel, () => this.show('menu'));
        break;
      case 'parents':
        renderParents(this, panel);
        break;
      case 'seated':
        renderSeated(this, panel, arg ?? 'w1');
        break;
    }
    const heading = panel.querySelector('h1, h2');
    if (heading instanceof HTMLElement) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }

  /** Cabecera común: botón volver y título. */
  header(panel: HTMLElement, title: string, back: () => void = () => this.show('menu')): void {
    panel.append(
      h(
        'header',
        { class: 'screen__header' },
        h(
          'button',
          { class: 'btn btn--secondary btn--back', type: 'button', onclick: back, 'data-testid': 'back' },
          '← ',
          t('common.back'),
        ),
        h('h1', { class: 'screen__title', text: title }),
        h(
          'div',
          { class: 'wallet', title: t('common.coins') },
          h('span', { class: 'coin-icon', 'aria-hidden': 'true' }),
          h('span', { class: 'sr-only', text: t('common.coins') }),
          h('span', { 'data-testid': 'wallet-coins', text: String(this.store.data.wallet.coins) }),
        ),
      ),
    );
  }

  /** Primer mundo disponible sin completar (o el último disponible). */
  nextWorld(): WorldId {
    const available = WORLD_IDS.filter((w) => this.store.isWorldAvailable(w));
    return available.find((w) => !this.store.data.worlds[w].completed) ?? available[available.length - 1] ?? 'w1';
  }

  /** Entra a un mundo (3D o modo sentado). */
  play(world: WorldId): void {
    if (!this.store.isWorldAvailable(world)) return;
    if (!this.webgl || this.store.data.settings.seatedMode) {
      this.show('seated', world);
      return;
    }
    this.stopAdventure();
    this.menuScene?.dispose();
    this.menuScene = null;
    clear(this.ui);
    this.root.classList.add('in-game');
    this.current = 'menu';
    try {
      this.adventure = new Adventure(
        {
          store: this.store,
          container: this.ui,
          exitToMenu: () => this.show('menu'),
          openSettings: (onClose) => this.openSettingsOverlay(onClose),
          openSeated: (w) => this.show('seated', w),
          startWorld: (w) => this.play(w),
        },
        world,
      );
    } catch (e) {
      console.error(e);
      this.show('seated', world);
    }
  }

  private openSettingsOverlay(onClose: () => void): void {
    const overlay = h('div', { class: 'overlay' });
    const panel = h('div', { class: 'screen screen--settings screen--overlay', role: 'dialog', 'aria-modal': 'true' });
    overlay.append(panel);
    this.ui.append(overlay);
    renderSettings(this, panel, () => {
      overlay.remove();
      onClose();
    });
  }

  private renderMenu(panel: HTMLElement): void {
    const store = this.store;
    const name = store.data.profile.nickname || t('common.defaultName');
    const btn = (
      label: string,
      icon: string,
      onClick: () => void,
      cls = 'btn--secondary',
      testId?: string,
    ): HTMLButtonElement =>
      h(
        'button',
        {
          class: `btn ${cls} menu__btn`,
          type: 'button',
          onclick: () => {
            audio.play('click');
            onClick();
          },
          'data-testid': testId,
        },
        h('span', { class: 'menu__icon', 'aria-hidden': 'true' }, icon),
        label,
      );

    const langSelect = h('select', {
      class: 'select',
      'aria-label': t('menu.language'),
      'data-testid': 'language',
    }) as HTMLSelectElement;
    for (const l of LANGUAGES) {
      const o = h('option', { value: l }, l === 'es-CO' ? 'Español (Colombia)' : 'English (UK)');
      if (l === getLanguage()) o.selected = true;
      langSelect.append(o);
    }
    langSelect.addEventListener('change', () => {
      store.updateSettings({ language: langSelect.value as Language });
      this.applySettings();
      this.show('menu');
    });

    const actions = h('nav', { class: 'menu__actions', 'aria-label': t('a11y.mainMenu') });
    if (store.hasProgress) {
      actions.append(
        btn(t('menu.continue'), '▶', () => this.play(this.nextWorld()), 'btn--primary btn--big', 'continue'),
      );
      actions.append(btn(t('menu.play'), '🌍', () => this.show('worlds'), 'btn--secondary btn--big', 'play'));
    } else {
      actions.append(btn(t('menu.play'), '▶', () => this.play('w1'), 'btn--primary btn--big', 'play'));
    }
    actions.append(
      btn(
        `${t('menu.quest')}${store.questDoneToday() ? ' ✅' : ''}`,
        '🗣️',
        () => this.show('quest'),
        'btn--quest btn--big',
        'menu-quest',
      ),
    );
    const grid = h(
      'div',
      { class: 'menu__grid' },
      btn(t('menu.character'), '🧑‍🚀', () => this.show('character'), 'btn--secondary', 'menu-character'),
      btn(t('menu.worlds'), '🗺️', () => this.show('worlds'), 'btn--secondary', 'menu-worlds'),
      btn(t('menu.training'), '🎯', () => this.show('training'), 'btn--secondary', 'menu-training'),
      btn(t('menu.rewards'), '🏆', () => this.show('rewards'), 'btn--secondary', 'menu-rewards'),
      btn(t('menu.settings'), '⚙️', () => this.show('settings'), 'btn--secondary', 'menu-settings'),
      btn(t('menu.parents'), '👪', () => this.show('parents'), 'btn--secondary', 'menu-parents'),
    );
    actions.append(grid);

    panel.append(
      h(
        'div',
        { class: 'menu' },
        h(
          'div',
          { class: 'logo', role: 'img', 'aria-label': `${t('app.title')} ${t('app.subtitle')}` },
          h(
            'div',
            { class: 'logo__blocks', 'aria-hidden': 'true' },
            ...'BLOCKQUEST'.split('').map((c, i) => h('span', { class: `logo__block logo__block--${i % 5}` }, c)),
          ),
          h('div', { class: 'logo__sub', 'aria-hidden': 'true', text: t('app.subtitle') }),
        ),
        h('p', { class: 'menu__slogan', text: t('app.slogan') }),
        store.hasProgress ? h('p', { class: 'menu__hello', text: t('menu.hello', { name }) }) : null,
        actions,
        h('label', { class: 'menu__lang' }, h('span', { 'aria-hidden': 'true' }, '🌐 '), langSelect),
        !this.webgl ? h('p', { class: 'notice', text: t('nowebgl.text') }) : null,
      ),
    );
  }
}
