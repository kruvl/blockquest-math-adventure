import { describe, expect, it } from 'vitest';
import { grantOnce, purchase, toggleEquip } from '../../src/rewards/economy';
import { checkAchievements } from '../../src/rewards/achievements';
import { defaultSave, sanitizeNickname, sanitizeSave, SCHEMA_VERSION } from '../../src/storage/schema';
import { migrate } from '../../src/storage/migrations';
import {
  BACKUP_KEY,
  CORRUPT_KEY,
  exportSave,
  loadSave,
  MemoryStore,
  parseImport,
  SAVE_KEY,
  writeSave,
} from '../../src/storage/storage';
import { computeStats, historyToCsv } from '../../src/analytics/stats';

describe('recompensas', () => {
  it('no duplica recompensas con la misma clave (doble clic, recarga, evento repetido)', () => {
    const s = defaultSave();
    expect(grantOnce(s, 'mission:w1:m1', 50)).toBe(true);
    expect(grantOnce(s, 'mission:w1:m1', 50)).toBe(false);
    expect(grantOnce(s, 'mission:w1:m1', 50)).toBe(false);
    expect(s.wallet.coins).toBe(50);
    // La protección sobrevive a guardar y recargar.
    const store = new MemoryStore();
    writeSave(store, s);
    const reloaded = loadSave(store).data;
    expect(grantOnce(reloaded, 'mission:w1:m1', 50)).toBe(false);
    expect(reloaded.wallet.coins).toBe(50);
  });

  it('nunca entrega cantidades negativas', () => {
    const s = defaultSave();
    grantOnce(s, 'x', -100);
    expect(s.wallet.coins).toBe(0);
  });

  it('compra accesorios con monedas virtuales y los equipa', () => {
    const s = defaultSave();
    expect(purchase(s, 'hat_pirate')).toBe('insufficient');
    s.wallet.coins = 100;
    expect(purchase(s, 'hat_pirate')).toBe('ok');
    expect(s.wallet.coins).toBe(40);
    expect(purchase(s, 'hat_pirate')).toBe('owned');
    expect(s.wallet.coins).toBe(40);
    expect(purchase(s, 'nope')).toBe('unknown');
    expect(toggleEquip(s, 'hat_pirate')).toBe(true);
    expect(s.profile.outfit.hat).toBe('hat_pirate');
    toggleEquip(s, 'hat_pirate');
    expect(s.profile.outfit.hat).toBeNull();
    expect(toggleEquip(s, 'hat_crown')).toBe(false); // no comprado
  });

  it('desbloquea logros con requisitos verificables una sola vez', () => {
    const s = defaultSave();
    s.worlds.w1.missionsDone.push('m1');
    expect(checkAchievements(s, 1).map((a) => a.id)).toContain('first_mission');
    expect(checkAchievements(s, 2)).toHaveLength(0);
  });
});

describe('persistencia', () => {
  it('guarda y recupera el progreso', () => {
    const store = new MemoryStore();
    const s = defaultSave();
    s.wallet.coins = 123;
    s.profile.nickname = 'Capi';
    writeSave(store, s);
    const r = loadSave(store);
    expect(r.status).toBe('loaded');
    expect(r.data.wallet.coins).toBe(123);
    expect(r.data.profile.nickname).toBe('Capi');
  });

  it('sin datos empieza una partida nueva', () => {
    expect(loadSave(new MemoryStore()).status).toBe('new');
  });

  it('recupera la copia de seguridad si el guardado principal está dañado', () => {
    const store = new MemoryStore();
    const s = defaultSave();
    s.wallet.coins = 10;
    writeSave(store, s);
    s.wallet.coins = 20;
    writeSave(store, s); // la versión con 10 pasa a la copia
    store.setItem(SAVE_KEY, '{esto no es json');
    const r = loadSave(store);
    expect(r.status).toBe('recovered');
    expect(r.data.wallet.coins).toBe(10);
    expect(store.getItem(CORRUPT_KEY)).toContain('esto no es json');
  });

  it('si todo está dañado, empieza de nuevo sin fallar', () => {
    const store = new MemoryStore();
    store.setItem(SAVE_KEY, 'xxx');
    store.setItem(BACKUP_KEY, 'yyy');
    expect(loadSave(store).status).toBe('reset');
  });

  it('migra datos de la versión 1 del esquema', () => {
    const v1 = { coins: 77, nickname: 'Luna', character: 'pirate', lang: 'en-GB', unlockedCharacters: ['pirate'] };
    const migrated = sanitizeSave(migrate(v1));
    expect(migrated.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.wallet.coins).toBe(77);
    expect(migrated.profile.nickname).toBe('Luna');
    expect(migrated.profile.character).toBe('pirate');
    expect(migrated.settings.language).toBe('en-GB');
  });

  it('rechaza versiones futuras', () => {
    expect(() => migrate({ schemaVersion: SCHEMA_VERSION + 1 })).toThrow('newerVersion');
  });
});

describe('importación y exportación', () => {
  it('exporta e importa el mismo progreso', () => {
    const s = defaultSave();
    s.wallet.coins = 300;
    s.worlds.w2.unlocked = true;
    const r = parseImport(exportSave(s));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.wallet.coins).toBe(300);
      expect(r.data.worlds.w2.unlocked).toBe(true);
    }
  });

  it('rechaza archivos que no son de BlockQuest o están dañados', () => {
    expect(parseImport('hola')).toEqual({ ok: false, error: 'notJson' });
    expect(parseImport('{"a":1}')).toEqual({ ok: false, error: 'notBlockquest' });
    expect(parseImport('null')).toEqual({ ok: false, error: 'notBlockquest' });
    expect(parseImport(JSON.stringify({ app: 'blockquest-math-adventure', data: { schemaVersion: 99 } }))).toEqual({
      ok: false,
      error: 'newerVersion',
    });
  });

  it('limpia valores peligrosos o inválidos de un archivo importado', () => {
    const evil = {
      app: 'blockquest-math-adventure',
      data: {
        schemaVersion: SCHEMA_VERSION,
        profile: {
          nickname: '<img src=x onerror=alert(1)>',
          character: 'hacker',
          outfit: { hat: 'javascript:alert(1)' },
        },
        wallet: { coins: -50, gems: 'mucho' },
        settings: { language: 'xx', parentPin: '12<script>', musicVolume: 99 },
        inventory: ['hat_crown', 'fake_item', 42],
        worlds: { w3: { unlocked: true, stationsDone: ['w1.c1', 'w3.c1'] } },
        achievements: { 'bad key!': 1, first_mission: 5 },
        history: [{ skill: 'evil', attempts: -3 }],
        __proto__: { polluted: true },
      },
    };
    const r = parseImport(JSON.stringify(evil));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const d = r.data;
    expect(d.profile.nickname).toBe('img srcx onerror');
    expect(d.profile.character).toBe('explorer');
    expect(d.profile.outfit.hat).toBeNull();
    expect(d.wallet.coins).toBe(0);
    expect(d.wallet.gems).toBe(0);
    expect(d.settings.language).toBe('es-CO');
    expect(d.settings.parentPin).toBeNull();
    expect(d.settings.musicVolume).toBe(1);
    expect(d.inventory).toEqual(['hat_crown']);
    expect(d.worlds.w3.stationsDone).toEqual(['w3.c1']);
    expect(d.achievements).toEqual({ first_mission: 5 });
    expect(d.history[0]?.skill).toBe('addition');
    expect(d.history[0]?.attempts).toBe(1);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('limpia apodos', () => {
    expect(sanitizeNickname('  Súper   Capitán 123!!  ')).toBe('Súper Capitán 12');
    expect(sanitizeNickname('a'.repeat(40))).toHaveLength(16);
    expect(sanitizeNickname(5)).toBe('');
  });
});

describe('analítica local', () => {
  it('separa aciertos en primer intento, varios intentos y con ayuda', () => {
    const s = defaultSave();
    const base = {
      mode: 'adventure' as const,
      world: 'w1' as const,
      kind: 'result' as const,
      level: 1 as const,
      completed: true,
      activeMs: 1000,
      solutionShown: false,
    };
    s.history.push({ ...base, id: '1', ts: 1, skill: 'addition', firstTry: true, attempts: 1, hints: 0 });
    s.history.push({ ...base, id: '2', ts: 2, skill: 'addition', firstTry: false, attempts: 3, hints: 0 });
    s.history.push({ ...base, id: '3', ts: 3, skill: 'tables', firstTry: false, attempts: 2, hints: 2 });
    const st = computeStats(s);
    expect(st.total).toBe(3);
    expect(st.firstTry).toBe(1);
    expect(st.multiAttempt).toBe(1);
    expect(st.withHelp).toBe(1);
    expect(st.hintsUsed).toBe(2);
    const csv = historyToCsv(s).trim().split('\n');
    expect(csv).toHaveLength(4);
    expect(csv[0]).toContain('acierto_primer_intento');
  });

  it('genera recomendaciones con reglas transparentes', () => {
    const s = defaultSave();
    expect(computeStats(s).recommendations[0]?.key).toBe('rec.start');
    for (let i = 0; i < 10; i++) {
      s.history.push({
        id: `a${i}`,
        ts: i,
        mode: 'training',
        world: null,
        skill: 'addition',
        kind: 'result',
        level: 1,
        firstTry: true,
        attempts: 1,
        hints: 0,
        solutionShown: false,
        completed: true,
        activeMs: 0,
      });
      s.history.push({
        id: `m${i}`,
        ts: i,
        mode: 'training',
        world: null,
        skill: 'mul2x1',
        kind: 'result',
        level: 3,
        firstTry: i < 3,
        attempts: 2,
        hints: 0,
        solutionShown: false,
        completed: true,
        activeMs: 0,
      });
    }
    const keys = computeStats(s).recommendations.map((r) => `${r.key}:${r.params.skill ?? ''}`);
    expect(keys).toContain('rec.strong:addition');
    expect(keys).toContain('rec.practice:mul2x1');
  });
});
