import type { GameStore } from '../game/store';
import { t } from '../i18n';
import type { WorldDef } from '../worlds/definitions';
import { clear, h } from './dom';

/** Interfaz durante el juego: monedas, misión actual, progreso, pausa y ayuda. */
export class Hud {
  readonly el: HTMLDivElement;
  private coins: HTMLSpanElement;
  private gems: HTMLSpanElement;
  private missionTitle: HTMLDivElement;
  private missionProgress: HTMLDivElement;
  private progressBar: HTMLDivElement;
  private prompt: HTMLButtonElement;
  private toasts: HTMLDivElement;
  private fps: HTMLDivElement;
  readonly pauseBtn: HTMLButtonElement;
  readonly helpBtn: HTMLButtonElement;
  onPromptClick: (() => void) | null = null;

  constructor(container: HTMLElement) {
    this.coins = h('span', { class: 'hud-counter__value', 'data-testid': 'coins' }, '0');
    this.gems = h('span', { class: 'hud-counter__value', 'data-testid': 'gems' }, '0');
    this.missionTitle = h('div', { class: 'hud-mission__title', 'data-testid': 'mission-title' });
    this.missionProgress = h('div', { class: 'hud-mission__count' });
    this.progressBar = h('div', { class: 'hud-mission__bar-fill' });
    this.pauseBtn = h(
      'button',
      { class: 'hud-btn', type: 'button', 'aria-label': t('hud.pause'), title: t('hud.pause') },
      '⏸',
    );
    this.helpBtn = h(
      'button',
      { class: 'hud-btn', type: 'button', 'aria-label': t('hud.help'), title: t('hud.help') },
      '?',
    );
    this.prompt = h('button', { class: 'hud-prompt', type: 'button', hidden: true, 'data-testid': 'prompt' });
    this.prompt.addEventListener('click', () => this.onPromptClick?.());
    this.toasts = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
    this.fps = h('div', { class: 'hud-fps', hidden: true });
    this.el = h(
      'div',
      { class: 'hud' },
      h(
        'div',
        { class: 'hud-top' },
        h(
          'div',
          { class: 'hud-counters' },
          h(
            'div',
            { class: 'hud-counter', title: t('common.coins') },
            h('span', { class: 'coin-icon', 'aria-hidden': 'true' }),
            h('span', { class: 'sr-only', text: t('common.coins') }),
            this.coins,
          ),
          h(
            'div',
            { class: 'hud-counter hud-counter--gem', title: t('common.gems') },
            h('span', { 'aria-hidden': 'true' }, '💎'),
            h('span', { class: 'sr-only', text: t('common.gems') }),
            this.gems,
          ),
        ),
        h(
          'div',
          { class: 'hud-mission' },
          h('div', { class: 'hud-mission__label', text: t('hud.mission') }),
          this.missionTitle,
          h('div', { class: 'hud-mission__bar', 'aria-hidden': 'true' }, this.progressBar),
          this.missionProgress,
        ),
        h('div', { class: 'hud-buttons' }, this.helpBtn, this.pauseBtn),
      ),
      this.prompt,
      this.toasts,
      this.fps,
    );
    container.appendChild(this.el);
  }

  update(store: GameStore, world: WorldDef): void {
    this.coins.textContent = String(store.data.wallet.coins);
    this.gems.textContent = String(store.data.wallet.gems);
    const mission = store.currentMission(world);
    if (!mission) {
      this.missionTitle.textContent = t('hud.allDone');
      this.missionProgress.textContent = '';
      this.progressBar.style.width = '100%';
      return;
    }
    const def = world.missions.find((m) => m.id === mission);
    const done = def ? def.stations.filter((s) => store.data.worlds[world.id].stationsDone.includes(s)).length : 0;
    const total = def?.stations.length ?? 1;
    this.missionTitle.textContent = t(`mission.${world.id}.${mission}.title`);
    this.missionProgress.textContent = t('hud.progress', { done, total });
    this.progressBar.style.width = `${(done / total) * 100}%`;
  }

  setPrompt(text: string | null): void {
    if (!text) {
      this.prompt.hidden = true;
      return;
    }
    this.prompt.hidden = false;
    if (this.prompt.textContent !== text) this.prompt.textContent = text;
  }

  setFps(n: number | null): void {
    this.fps.hidden = n === null;
    if (n !== null) this.fps.textContent = t('hud.fps', { n: Math.round(n) });
  }

  toast(text: string, kind: 'info' | 'reward' | 'big' = 'info', ms = 2600): void {
    const el = h('div', { class: `toast toast--${kind}` }, text);
    this.toasts.append(el);
    while (this.toasts.children.length > 4) this.toasts.firstChild?.remove();
    setTimeout(() => {
      el.classList.add('toast--out');
      setTimeout(() => el.remove(), 400);
    }, ms);
  }

  clearToasts(): void {
    clear(this.toasts);
  }

  dispose(): void {
    this.el.remove();
  }
}
