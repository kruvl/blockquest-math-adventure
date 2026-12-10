import { audio } from '../audio/sfx';
import { CHARACTERS, CHARACTER_IDS, SHOP_ITEMS, WORLD_IDS, type CharacterId, type ShopItem } from '../game/catalog';
import { t } from '../i18n';
import { LANGUAGES, type Graphics, type Language, type Settings } from '../storage/schema';
import { WORLDS } from '../worlds/definitions';
import type { App } from './app';
import { h } from './dom';

// ---------------------------------------------------------------- personaje

const CHAR_ICON: Record<CharacterId, string> = {
  explorer: '🧭',
  pirate: '🏴‍☠️',
  astronaut: '🚀',
  builder: '🏗️',
  robot: '🤖',
};

function unlockText(id: CharacterId): string {
  const rule = CHARACTERS[id].unlock;
  if (rule.type === 'free') return t('unlock.free');
  if (rule.type === 'worldCompleted') return t('unlock.world', { world: t(`world.${rule.world}.name`) });
  return t('unlock.exercises', { n: rule.count });
}

export function renderCharacter(app: App, panel: HTMLElement): void {
  const store = app.store;
  app.header(panel, t('characterScreen.title'));
  const nick = h('input', {
    class: 'text-input',
    type: 'text',
    maxlength: 16,
    value: store.data.profile.nickname,
    placeholder: t('common.defaultName'),
    'aria-describedby': 'nick-hint',
    'data-testid': 'nickname',
  }) as HTMLInputElement;
  nick.addEventListener('change', () => {
    store.setNickname(nick.value);
    nick.value = store.data.profile.nickname;
  });
  panel.append(
    h(
      'div',
      { class: 'card card--row' },
      h('label', { class: 'field' }, h('span', { class: 'field__label', text: t('characterScreen.nickname') }), nick),
      h('p', { id: 'nick-hint', class: 'field__hint', text: t('characterScreen.nicknameHint') }),
    ),
  );
  const grid = h('div', { class: 'card-grid' });
  for (const id of CHARACTER_IDS) {
    const unlocked = store.data.unlockedCharacters.includes(id);
    const selected = store.data.profile.character === id;
    const def = CHARACTERS[id];
    const swatch = h(
      'div',
      { class: 'char-swatch', 'aria-hidden': 'true' },
      h('span', { class: 'char-swatch__head', style: `background:${def.colors.head}` }),
      h('span', { class: 'char-swatch__body', style: `background:${def.colors.shirt}` }),
      h('span', { class: 'char-swatch__legs', style: `background:${def.colors.pants}` }),
    );
    const btn = h(
      'button',
      {
        class: `btn ${selected ? 'btn--primary' : 'btn--secondary'}`,
        type: 'button',
        disabled: !unlocked || selected,
        'data-testid': `char-${id}`,
        onclick: () => {
          if (store.selectCharacter(id)) {
            audio.play('click');
            app.refreshAvatar();
            app.show('character');
          }
        },
      },
      selected ? t('characterScreen.selected') : unlocked ? t('characterScreen.select') : `🔒 ${t('common.locked')}`,
    );
    grid.append(
      h(
        'div',
        { class: `card char-card ${unlocked ? '' : 'card--locked'} ${selected ? 'card--selected' : ''}` },
        h('div', { class: 'char-card__icon', 'aria-hidden': 'true' }, CHAR_ICON[id]),
        swatch,
        h('h2', { class: 'card__title', text: t(`character.${id}`) }),
        h('p', { class: 'card__text', text: unlockText(id) }),
        btn,
      ),
    );
  }
  panel.append(grid);
}

// ---------------------------------------------------------------- mundos

export function renderWorlds(app: App, panel: HTMLElement): void {
  const store = app.store;
  app.header(panel, t('worlds.title'));
  const easy = h('input', {
    type: 'checkbox',
    class: 'switch',
    checked: store.data.settings.easyMode,
    'data-testid': 'easy',
  }) as HTMLInputElement;
  easy.addEventListener('change', () => store.updateSettings({ easyMode: easy.checked }));
  panel.append(
    h(
      'div',
      { class: 'card card--row' },
      h('label', { class: 'toggle' }, easy, h('span', { text: t('worlds.easy') })),
      h('p', { class: 'field__hint', text: t('worlds.optional') }),
    ),
  );
  const grid = h('div', { class: 'card-grid card-grid--worlds' });
  for (const id of WORLD_IDS) {
    const w = WORLDS[id];
    const wp = store.data.worlds[id];
    const enabled = store.data.pedagogy.worldsEnabled[id];
    const available = store.isWorldAvailable(id);
    const stars = store.stars(id);
    const starRow = h('div', { class: 'stars-row', 'aria-label': t('worlds.starsLabel', { n: stars }) });
    for (let i = 0; i < 3; i++)
      starRow.append(h('span', { class: i < stars ? 'star star--on' : 'star', 'aria-hidden': 'true' }, '★'));
    grid.append(
      h(
        'div',
        {
          class: `card world-card ${available ? '' : 'card--locked'}`,
          style: `--w1:${w.palette.sky};--w2:${w.palette.grass};--w3:${w.palette.accent}`,
        },
        h(
          'div',
          { class: 'world-card__art', 'aria-hidden': 'true' },
          h('span', { class: 'world-card__num', text: String(w.index) }),
        ),
        h('h2', { class: 'card__title', text: t(`world.${id}.name`) }),
        h('p', { class: 'card__text', text: t(`world.${id}.desc`) }),
        h('p', { class: 'card__meta', text: t('common.level', { n: store.worldLevel(w) }) }),
        starRow,
        available
          ? h(
              'button',
              { class: 'btn btn--primary', type: 'button', 'data-testid': `world-${id}`, onclick: () => app.play(id) },
              wp.completed ? t('worlds.replay') : t('worlds.play'),
            )
          : h('p', { class: 'card__locked', text: `🔒 ${enabled ? t('worlds.lockedHint') : t('worlds.disabled')}` }),
      ),
    );
  }
  panel.append(grid);
}

// ---------------------------------------------------------------- recompensas y tienda

function itemSwatch(item: ShopItem): HTMLElement {
  if (item.category === 'shirtColor' || item.category === 'pantsColor') {
    return h('span', { class: 'shop-swatch', style: `background:${item.value}`, 'aria-hidden': 'true' });
  }
  const icons: Record<string, string> = {
    pirateHat: '🏴‍☠️',
    astroHelmet: '👩‍🚀',
    builderHelmet: '⛑️',
    crown: '👑',
    explorerHat: '🤠',
    backpack: '🎒',
    jetpack: '🚀',
    cape: '🦸',
    robot: '🤖',
  };
  return h('span', { class: 'shop-icon', 'aria-hidden': 'true' }, icons[item.value] ?? '🎁');
}

export function renderRewards(app: App, panel: HTMLElement): void {
  const store = app.store;
  app.header(panel, t('rewards.title'));
  const d = store.data;
  const totalStars = WORLD_IDS.reduce((n, w) => n + store.stars(w), 0);
  const unlockedAch = Object.keys(d.achievements).length;
  panel.append(
    h(
      'div',
      { class: 'stat-row' },
      h(
        'div',
        { class: 'stat' },
        h('span', { class: 'stat__icon', 'aria-hidden': 'true' }, '🪙'),
        h('strong', { text: String(d.wallet.coins) }),
        h('span', { text: t('common.coins') }),
      ),
      h(
        'div',
        { class: 'stat' },
        h('span', { class: 'stat__icon', 'aria-hidden': 'true' }, '💎'),
        h('strong', { text: String(d.wallet.gems) }),
        h('span', { text: t('common.gems') }),
      ),
      h(
        'div',
        { class: 'stat' },
        h('span', { class: 'stat__icon', 'aria-hidden': 'true' }, '⭐'),
        h('strong', { text: `${totalStars}/15` }),
        h('span', { text: t('common.stars') }),
      ),
      h(
        'div',
        { class: 'stat' },
        h('span', { class: 'stat__icon', 'aria-hidden': 'true' }, '🏅'),
        h('strong', { text: `${unlockedAch}` }),
        h('span', { text: t('rewards.achievements') }),
      ),
    ),
    h('p', {
      class: 'field__hint',
      text: `${t('rewards.summary', { total: d.wallet.totalEarned })} ${t('rewards.note')}`,
    }),
  );

  const msg = h('p', { class: 'notice', role: 'status', 'aria-live': 'polite' });
  const shop = h('div', { class: 'card-grid card-grid--shop' });
  for (const item of SHOP_ITEMS) {
    const owned = d.inventory.includes(item.id);
    const slot =
      item.category === 'hat'
        ? 'hat'
        : item.category === 'back'
          ? 'back'
          : item.category === 'suit'
            ? 'suit'
            : item.category === 'shirtColor'
              ? 'shirt'
              : 'pants';
    const equipped = d.profile.outfit[slot] === item.id;
    const missing = item.price - d.wallet.coins;
    let action: HTMLElement;
    if (owned) {
      action = h(
        'button',
        {
          class: `btn ${equipped ? 'btn--primary' : 'btn--secondary'} btn--small`,
          type: 'button',
          'data-testid': `equip-${item.id}`,
          onclick: () => {
            store.equip(item.id);
            app.refreshAvatar();
            app.show('rewards');
          },
        },
        equipped ? t('rewards.unequip') : t('rewards.equip'),
      );
    } else {
      action = h(
        'button',
        {
          class: 'btn btn--primary btn--small',
          type: 'button',
          disabled: missing > 0,
          'data-testid': `buy-${item.id}`,
          onclick: () => {
            if (store.buy(item.id) === 'ok') {
              audio.play('coin');
              app.refreshAvatar();
              app.show('rewards');
              app.toast(t('rewards.bought'));
            }
          },
        },
        missing > 0 ? t('rewards.missing', { n: missing }) : t('rewards.buy'),
      );
    }
    shop.append(
      h(
        'div',
        { class: `card shop-card ${equipped ? 'card--selected' : ''}` },
        itemSwatch(item),
        h('h3', { class: 'card__title', text: t(`shop.${item.id}`) }),
        h(
          'p',
          { class: 'card__meta' },
          owned
            ? `✓ ${t('rewards.owned')}`
            : h(
                'span',
                {},
                h('span', { class: 'coin-icon coin-icon--small', 'aria-hidden': 'true' }),
                ' ',
                t('rewards.price', { n: item.price }),
              ),
        ),
        action,
      ),
    );
  }
  panel.append(h('h2', { class: 'section-title', text: `🛒 ${t('rewards.shop')}` }), msg, shop);

  const ach = h('div', { class: 'card-grid card-grid--ach' });
  for (const a of store.achievementsList()) {
    ach.append(
      h(
        'div',
        { class: `card ach-card ${a.unlocked ? 'card--selected' : 'card--locked'}` },
        h('span', { class: 'ach-card__icon', 'aria-hidden': 'true' }, a.unlocked ? a.def.icon : '🔒'),
        h('h3', { class: 'card__title', text: t(`achievement.${a.def.id}.title`) }),
        h('p', { class: 'card__text', text: t(`achievement.${a.def.id}.desc`) }),
        h(
          'div',
          {
            class: 'progress',
            role: 'progressbar',
            'aria-valuemin': 0,
            'aria-valuemax': a.def.goal,
            'aria-valuenow': a.progress,
          },
          h('div', { class: 'progress__fill', style: `width:${(a.progress / a.def.goal) * 100}%` }),
        ),
        h('p', {
          class: 'card__meta',
          text: a.unlocked
            ? `✓ ${t('rewards.unlockedOn')}`
            : t('rewards.progress', { n: a.progress, goal: a.def.goal }),
        }),
      ),
    );
  }
  panel.append(h('h2', { class: 'section-title', text: `🏅 ${t('rewards.achievements')}` }), ach);
}

// ---------------------------------------------------------------- configuración

export function renderSettings(app: App, panel: HTMLElement, onBack: () => void): void {
  const store = app.store;
  const s = store.data.settings;
  app.header(panel, t('settings.title'), onBack);
  const update = (patch: Partial<Settings>, rerender = false): void => {
    store.updateSettings(patch);
    app.applySettings();
    if (rerender) {
      panel.replaceChildren();
      renderSettings(app, panel, onBack);
    }
  };
  const select = <T extends string>(
    label: string,
    value: T,
    options: Array<[T, string]>,
    onChange: (v: T) => void,
    testId?: string,
  ): HTMLElement => {
    const sel = h('select', { class: 'select', 'data-testid': testId }) as HTMLSelectElement;
    for (const [v, l] of options) {
      const o = h('option', { value: v }, l);
      if (v === value) o.selected = true;
      sel.append(o);
    }
    sel.addEventListener('change', () => onChange(sel.value as T));
    return h('label', { class: 'field' }, h('span', { class: 'field__label', text: label }), sel);
  };
  const range = (
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    onChange: (v: number) => void,
  ): HTMLElement => {
    const input = h('input', { type: 'range', class: 'range', min, max, step, value }) as HTMLInputElement;
    const out = h('output', { class: 'range__value', text: String(Math.round(value * 100)) + '%' });
    input.addEventListener('input', () => {
      out.textContent = `${Math.round(Number(input.value) * 100)}%`;
      onChange(Number(input.value));
    });
    return h(
      'label',
      { class: 'field' },
      h('span', { class: 'field__label', text: label }),
      h('span', { class: 'range-wrap' }, input, out),
    );
  };
  const toggle = (
    label: string,
    value: boolean,
    onChange: (v: boolean) => void,
    hint?: string,
    testId?: string,
  ): HTMLElement => {
    const input = h('input', {
      type: 'checkbox',
      class: 'switch',
      checked: value,
      'data-testid': testId,
    }) as HTMLInputElement;
    input.addEventListener('change', () => onChange(input.checked));
    return h(
      'div',
      { class: 'field' },
      h('label', { class: 'toggle' }, input, h('span', { text: label })),
      hint ? h('p', { class: 'field__hint', text: hint }) : null,
    );
  };
  const langName = (l: Language): string => (l === 'es-CO' ? 'Español (Colombia)' : 'English (UK)');

  panel.append(
    h(
      'div',
      { class: 'card settings' },
      select(
        t('settings.language'),
        s.language,
        LANGUAGES.map((l) => [l, langName(l)] as [Language, string]),
        (v) => update({ language: v }, true),
        'settings-language',
      ),
      select(
        t('settings.challengeLanguage'),
        s.challengeLanguage,
        [['ui', t('settings.sameAsUI')], ...LANGUAGES.map((l) => [l, langName(l)] as [Language, string])],
        (v) => update({ challengeLanguage: v }),
      ),
      range(t('settings.music'), s.musicVolume, 0, 1, 0.05, (v) => update({ musicVolume: v })),
      range(t('settings.sfx'), s.sfxVolume, 0, 1, 0.05, (v) => update({ sfxVolume: v })),
      toggle(t('settings.mute'), s.muted, (v) => update({ muted: v })),
      toggle(t('settings.reduceMotion'), s.reduceMotion, (v) => update({ reduceMotion: v })),
      range(t('settings.camera'), s.cameraSensitivity, 0.3, 2.5, 0.1, (v) => update({ cameraSensitivity: v })),
      select(
        t('settings.graphics'),
        s.graphics,
        (['low', 'medium', 'high'] as Graphics[]).map((g) => [g, t(`settings.graphics.${g}`)] as [Graphics, string]),
        (v) => update({ graphics: v }),
      ),
      toggle(
        t('settings.seated'),
        s.seatedMode,
        (v) => update({ seatedMode: v }),
        t('settings.seatedDesc'),
        'seated-toggle',
      ),
      toggle(t('settings.easy'), s.easyMode, (v) => update({ easyMode: v })),
      h(
        'div',
        { class: 'field' },
        h(
          'button',
          {
            class: 'btn btn--secondary',
            type: 'button',
            onclick: () => {
              update({ tutorialDone: false });
              app.toast(t('settings.tutorialReset'));
            },
          },
          t('settings.tutorial'),
        ),
      ),
    ),
  );
}
