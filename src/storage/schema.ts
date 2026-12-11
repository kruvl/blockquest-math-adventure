import { CHARACTER_IDS, WORLD_IDS, type CharacterId, type WorldId } from '../game/catalog';
import { SHOP_ITEMS } from '../game/catalog';
import { defaultPedagogy, type PedagogySettings } from '../mathematics/levels';
import { ALL_SKILLS, type ChallengeKind, type LevelId, type Skill } from '../mathematics/types';
import {
  ADAPT_DECISIONS,
  newSkillProgress,
  usesCPA,
  type AdaptEvent,
  type SkillProgress,
} from '../progression/adaptive';
import type { TagState } from '../progression/misconceptions';

/** Versión actual del esquema de datos guardados. */
export const SCHEMA_VERSION = 3;

export type Language = 'es-CO' | 'en-GB';
export const LANGUAGES: readonly Language[] = ['es-CO', 'en-GB'];
export type Graphics = 'low' | 'medium' | 'high';

export interface Settings {
  language: Language;
  /** Idioma de los retos matemáticos ('ui' = el mismo de la interfaz). */
  challengeLanguage: 'ui' | Language;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  reduceMotion: boolean;
  cameraSensitivity: number;
  graphics: Graphics;
  /** Modo sentado: acceso directo a las misiones sin recorrer el escenario 3D. */
  seatedMode: boolean;
  /** Retos un nivel más fáciles (lo elige el jugador o el adulto). */
  easyMode: boolean;
  tutorialDone: boolean;
  /** PIN local opcional para evitar cambios accidentales (no es seguridad real). */
  parentPin: string | null;
}

export interface Outfit {
  hat: string | null;
  back: string | null;
  shirt: string | null;
  pants: string | null;
  suit: string | null;
}

export interface WorldProgress {
  unlocked: boolean;
  completed: boolean;
  /** Estaciones resueltas en la visita actual. */
  stationsDone: string[];
  /** Misiones completadas alguna vez. */
  missionsDone: string[];
  gemsFound: number[];
  visits: number;
}

export interface Attempt {
  id: string;
  ts: number;
  mode: 'adventure' | 'training';
  world: WorldId | null;
  skill: Skill;
  kind: ChallengeKind;
  level: LevelId;
  /** Correcto en el primer intento, sin pistas. */
  firstTry: boolean;
  attempts: number;
  hints: number;
  solutionShown: boolean;
  completed: boolean;
  /** Tiempo activo en el ejercicio (ms), sin pausas largas. */
  activeMs: number;
}

export interface DayActivity {
  day: string;
  activeMs: number;
  exercises: number;
  firstTry: number;
}

/** Aciertos y errores de cada hecho de las tablas ("3x7" = 3 × 7 y 7 × 3). */
export interface FactStat {
  ok: number;
  err: number;
}

/** Misión diaria de Number Talks. */
export interface QuestState {
  /** Último día (AAAA-MM-DD) en que se completó la misión diaria. */
  lastDay: string | null;
  /** Días seguidos con misión completada (no se pierde nada si se rompe la racha). */
  streak: number;
  completed: number;
}

export interface SaveData {
  schemaVersion: number;
  createdAt: number;
  updatedAt: number;
  profile: { nickname: string; character: CharacterId; outfit: Outfit };
  settings: Settings;
  pedagogy: PedagogySettings & { worldsEnabled: Record<WorldId, boolean> };
  wallet: { coins: number; gems: number; totalEarned: number };
  inventory: string[];
  unlockedCharacters: CharacterId[];
  worlds: Record<WorldId, WorldProgress>;
  achievements: Record<string, number>;
  skills: Record<Skill, SkillProgress>;
  history: Attempt[];
  adaptLog: AdaptEvent[];
  /** Claves de recompensas ya entregadas (evita duplicados). */
  ledger: string[];
  days: DayActivity[];
  /** Errores frecuentes detectados (etiqueta → repeticiones). */
  errorTags: Record<string, TagState>;
  facts: Record<string, FactStat>;
  quest: QuestState;
}

export const LIMITS = {
  history: 800,
  adaptLog: 60,
  ledger: 1500,
  days: 90,
  nickname: 16,
  errorTags: 40,
} as const;

export function defaultSettings(): Settings {
  return {
    language: 'es-CO',
    // Los retos en inglés británico (colegio bilingüe), con ayuda opcional en español.
    challengeLanguage: 'en-GB',
    musicVolume: 0.35,
    sfxVolume: 0.7,
    muted: false,
    reduceMotion: false,
    cameraSensitivity: 1,
    graphics: 'medium',
    seatedMode: false,
    easyMode: false,
    tutorialDone: false,
    parentPin: null,
  };
}

export function defaultSave(now = Date.now()): SaveData {
  const pedagogy = defaultPedagogy();
  const worlds = {} as Record<WorldId, WorldProgress>;
  const worldsEnabled = {} as Record<WorldId, boolean>;
  WORLD_IDS.forEach((id, i) => {
    worlds[id] = { unlocked: i === 0, completed: false, stationsDone: [], missionsDone: [], gemsFound: [], visits: 0 };
    worldsEnabled[id] = true;
  });
  const skills = {} as Record<Skill, SkillProgress>;
  ALL_SKILLS.forEach((s) => (skills[s] = newSkillProgress(pedagogy.initialLevel, s)));
  return {
    schemaVersion: SCHEMA_VERSION,
    createdAt: now,
    updatedAt: now,
    profile: {
      nickname: '',
      character: 'explorer',
      outfit: { hat: null, back: null, shirt: null, pants: null, suit: null },
    },
    settings: defaultSettings(),
    pedagogy: { ...pedagogy, worldsEnabled },
    wallet: { coins: 0, gems: 0, totalEarned: 0 },
    inventory: [],
    unlockedCharacters: ['explorer'],
    worlds,
    achievements: {},
    skills,
    history: [],
    adaptLog: [],
    ledger: [],
    days: [],
    errorTags: {},
    facts: {},
    quest: { lastDay: null, streak: 0, completed: 0 },
  };
}

// ------------------------------------------------------------ validación

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, def: number, min = -Infinity, max = Infinity): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def;
const int = (v: unknown, def: number, min = 0, max = Number.MAX_SAFE_INTEGER): number =>
  Math.round(num(v, def, min, max));
const bool = (v: unknown, def: boolean): boolean => (typeof v === 'boolean' ? v : def);
const oneOf = <T extends string | number>(v: unknown, options: readonly T[], def: T): T =>
  options.includes(v as T) ? (v as T) : def;
const strList = (v: unknown, allowed?: readonly string[], max = 2000): string[] =>
  Array.isArray(v)
    ? v
        .filter((x): x is string => typeof x === 'string' && x.length <= 80 && (!allowed || allowed.includes(x)))
        .slice(-max)
    : [];
const LEVELS: readonly LevelId[] = [1, 2, 3, 4, 5];
const KINDS: readonly ChallengeKind[] = [
  'result',
  'missing',
  'choose',
  'target',
  'visual',
  'decompose',
  'problem',
  'parity',
  'abacus',
  'expand',
  'partial',
  'jump',
  'estimate',
  'hidden',
  'array',
];

/** Limpia un apodo: solo letras, números, espacios y guiones; máximo 16 caracteres. */
export function sanitizeNickname(v: unknown): string {
  if (typeof v !== 'string') return '';
  return v
    .normalize('NFC')
    .replace(/[^\p{L}\p{N} _-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, LIMITS.nickname);
}

/**
 * Valida y normaliza cualquier objeto como datos guardados.
 * Los campos desconocidos se ignoran; los inválidos se sustituyen por valores por defecto.
 * Así un archivo importado nunca puede introducir datos con formato peligroso.
 */
export function sanitizeSave(raw: unknown, now = Date.now()): SaveData {
  const d = defaultSave(now);
  if (!isObj(raw)) return d;
  d.createdAt = int(raw.createdAt, now, 0);
  d.updatedAt = int(raw.updatedAt, now, 0);

  if (isObj(raw.profile)) {
    const p = raw.profile;
    d.profile.nickname = sanitizeNickname(p.nickname);
    d.profile.character = oneOf(p.character, CHARACTER_IDS, 'explorer');
    if (isObj(p.outfit)) {
      const o = p.outfit;
      const valueOk = (cat: string, val: unknown): string | null =>
        typeof val === 'string' && SHOP_ITEMS.some((i) => i.category === cat && i.id === val) ? val : null;
      d.profile.outfit = {
        hat: valueOk('hat', o.hat),
        back: valueOk('back', o.back),
        shirt: valueOk('shirtColor', o.shirt),
        pants: valueOk('pantsColor', o.pants),
        suit: valueOk('suit', o.suit),
      };
    }
  }

  if (isObj(raw.settings)) {
    const s = raw.settings;
    const def = d.settings;
    d.settings = {
      language: oneOf(s.language, LANGUAGES, def.language),
      challengeLanguage: oneOf(s.challengeLanguage, ['ui', ...LANGUAGES] as const, def.challengeLanguage),
      musicVolume: num(s.musicVolume, def.musicVolume, 0, 1),
      sfxVolume: num(s.sfxVolume, def.sfxVolume, 0, 1),
      muted: bool(s.muted, def.muted),
      reduceMotion: bool(s.reduceMotion, def.reduceMotion),
      cameraSensitivity: num(s.cameraSensitivity, def.cameraSensitivity, 0.2, 3),
      graphics: oneOf(s.graphics, ['low', 'medium', 'high'] as const, def.graphics),
      seatedMode: bool(s.seatedMode, def.seatedMode),
      easyMode: bool(s.easyMode, def.easyMode),
      tutorialDone: bool(s.tutorialDone, def.tutorialDone),
      parentPin: typeof s.parentPin === 'string' && /^\d{4}$/.test(s.parentPin) ? s.parentPin : null,
    };
  }

  if (isObj(raw.pedagogy)) {
    const p = raw.pedagogy;
    const def = d.pedagogy;
    d.pedagogy.initialLevel = oneOf(p.initialLevel, LEVELS, def.initialLevel);
    d.pedagogy.maxLevel = oneOf(p.maxLevel, LEVELS, def.maxLevel);
    d.pedagogy.addSubMax =
      p.addSubMax === null ? null : typeof p.addSubMax === 'number' ? int(p.addSubMax, 100, 10, 999) : null;
    d.pedagogy.maxTable = int(p.maxTable, def.maxTable, 2, 10);
    d.pedagogy.threeDigit = bool(p.threeDigit, def.threeDigit);
    d.pedagogy.adaptive = bool(p.adaptive, def.adaptive);
    if (isObj(p.enabledSkills)) {
      for (const s of ALL_SKILLS) d.pedagogy.enabledSkills[s] = bool(p.enabledSkills[s], true);
    }
    d.pedagogy.enabledSkills.target = true; // la actividad central siempre está disponible
    if (isObj(p.worldsEnabled)) {
      for (const w of WORLD_IDS) d.pedagogy.worldsEnabled[w] = bool(p.worldsEnabled[w], true);
    }
    d.pedagogy.worldsEnabled.w1 = true;
  }

  if (isObj(raw.wallet)) {
    d.wallet.coins = int(raw.wallet.coins, 0, 0, 10_000_000);
    d.wallet.gems = int(raw.wallet.gems, 0, 0, 1_000_000);
    d.wallet.totalEarned = Math.max(d.wallet.coins, int(raw.wallet.totalEarned, 0, 0, 10_000_000));
  }

  d.inventory = strList(
    raw.inventory,
    SHOP_ITEMS.map((i) => i.id),
    200,
  );
  d.unlockedCharacters = Array.from(
    new Set(['explorer', ...strList(raw.unlockedCharacters, CHARACTER_IDS)]),
  ) as CharacterId[];

  if (isObj(raw.worlds)) {
    for (const w of WORLD_IDS) {
      const src = raw.worlds[w];
      if (!isObj(src)) continue;
      d.worlds[w] = {
        unlocked: w === 'w1' ? true : bool(src.unlocked, false),
        completed: bool(src.completed, false),
        stationsDone: strList(src.stationsDone, undefined, 50).filter((s) => s.startsWith(`${w}.`)),
        missionsDone: strList(src.missionsDone, ['m1', 'm2', 'm3']),
        gemsFound: Array.isArray(src.gemsFound)
          ? Array.from(new Set(src.gemsFound.filter((g): g is number => Number.isInteger(g) && g >= 0 && g < 20)))
          : [],
        visits: int(src.visits, 0, 0, 1_000_000),
      };
    }
  }

  if (isObj(raw.achievements)) {
    for (const [k, v] of Object.entries(raw.achievements)) {
      if (/^[a-zA-Z0-9_]{1,40}$/.test(k) && typeof v === 'number' && Number.isFinite(v)) d.achievements[k] = v;
    }
  }

  if (isObj(raw.skills)) {
    for (const s of ALL_SKILLS) {
      const src = raw.skills[s];
      if (!isObj(src)) continue;
      d.skills[s] = {
        level: oneOf(src.level, LEVELS, d.pedagogy.initialLevel),
        current: Array.isArray(src.current)
          ? src.current.filter((x): x is boolean => typeof x === 'boolean').slice(-4)
          : [],
        strongBlocks: int(src.strongBlocks, 0, 0, 10),
        blocks: int(src.blocks, 0, 0, 1_000_000),
        stage: oneOf(src.stage, [0, 1, 2] as const, usesCPA(s) ? 0 : 2),
      };
    }
  }

  if (Array.isArray(raw.history)) {
    d.history = raw.history
      .filter(isObj)
      .map((a): Attempt => ({
        id: typeof a.id === 'string' ? a.id.slice(0, 40) : 'x',
        ts: int(a.ts, now, 0),
        mode: oneOf(a.mode, ['adventure', 'training'] as const, 'adventure'),
        world: a.world === null ? null : oneOf(a.world as WorldId, WORLD_IDS, 'w1'),
        skill: oneOf(a.skill, ALL_SKILLS, 'addition'),
        kind: oneOf(a.kind, KINDS, 'result'),
        level: oneOf(a.level, LEVELS, 1),
        firstTry: bool(a.firstTry, false),
        attempts: int(a.attempts, 1, 1, 999),
        hints: int(a.hints, 0, 0, 10),
        solutionShown: bool(a.solutionShown, false),
        completed: bool(a.completed, true),
        activeMs: int(a.activeMs, 0, 0, 3_600_000),
      }))
      .slice(-LIMITS.history);
  }

  if (Array.isArray(raw.adaptLog)) {
    d.adaptLog = raw.adaptLog
      .filter(isObj)
      .map((e): AdaptEvent => ({
        ts: int(e.ts, now, 0),
        skill: oneOf(e.skill, ALL_SKILLS, 'addition'),
        from: oneOf(e.from, LEVELS, 1),
        to: oneOf(e.to, LEVELS, 1),
        rate: num(e.rate, 0, 0, 1),
        decision: oneOf(e.decision, ADAPT_DECISIONS, 'keep'),
        ...(e.stage === 0 || e.stage === 1 || e.stage === 2 ? { stage: e.stage } : {}),
      }))
      .slice(-LIMITS.adaptLog);
  }

  d.ledger = Array.isArray(raw.ledger)
    ? raw.ledger.filter((k): k is string => typeof k === 'string' && k.length <= 80).slice(-LIMITS.ledger)
    : [];

  if (Array.isArray(raw.days)) {
    d.days = raw.days
      .filter(isObj)
      .filter((x) => typeof x.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.day))
      .map((x) => ({
        day: x.day as string,
        activeMs: int(x.activeMs, 0, 0, 86_400_000),
        exercises: int(x.exercises, 0, 0, 100_000),
        firstTry: int(x.firstTry, 0, 0, 100_000),
      }))
      .slice(-LIMITS.days);
  }

  if (isObj(raw.errorTags)) {
    const entries = Object.entries(raw.errorTags)
      .filter(([k, v]) => /^[a-zA-Z0-9]{1,20}$/.test(k) && isObj(v))
      .map(
        ([k, v]) =>
          [
            k,
            {
              n: int((v as Record<string, unknown>).n, 0, 0, 999),
              last: int((v as Record<string, unknown>).last, 0, 0),
            },
          ] as const,
      )
      .slice(-LIMITS.errorTags);
    d.errorTags = Object.fromEntries(entries);
  }

  if (isObj(raw.facts)) {
    for (const [k, v] of Object.entries(raw.facts)) {
      const m = /^(\d{1,2})x(\d{1,2})$/.exec(k);
      if (!m || !isObj(v) || Number(m[1]) > 12 || Number(m[2]) > 12) continue;
      d.facts[k] = { ok: int(v.ok, 0, 0, 100_000), err: int(v.err, 0, 0, 100_000) };
    }
  }

  if (isObj(raw.quest)) {
    const q = raw.quest;
    d.quest = {
      lastDay: typeof q.lastDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(q.lastDay) ? q.lastDay : null,
      streak: int(q.streak, 0, 0, 10_000),
      completed: int(q.completed, 0, 0, 100_000),
    };
  }

  // Coherencia: si un mundo está completado, el siguiente está desbloqueado.
  WORLD_IDS.forEach((w, i) => {
    const next = WORLD_IDS[i + 1];
    if (next && d.worlds[w].completed) d.worlds[next].unlocked = true;
  });

  d.schemaVersion = SCHEMA_VERSION;
  return d;
}
