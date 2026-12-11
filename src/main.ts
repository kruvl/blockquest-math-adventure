import './styles/base.css';
import './styles/menu.css';
import './styles/game.css';
import './styles/challenge.css';
import './styles/parents.css';
import './styles/numbertalks.css';
import { GameStore } from './game/store';
import { setLanguage } from './i18n';
import { detectStore } from './storage/storage';
import { App } from './ui/app';

/** Punto de entrada: carga el progreso local, aplica el idioma y muestra el menú. */
function boot(): void {
  const root = document.getElementById('app');
  if (!root) return;
  const { store, persistent } = detectStore();
  const game = new GameStore(store, persistent);
  setLanguage(game.data.settings.language, game.data.settings.challengeLanguage);
  const app = new App(root, game);
  app.show('menu');
  // Guardar antes de cerrar o esconder la pestaña.
  window.addEventListener('pagehide', () => game.saveNow());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) game.saveNow();
  });
  if (new URLSearchParams(location.search).has('e2e')) {
    (window as unknown as Record<string, unknown>).__bqApp = { app, store: game };
  }
}

boot();
