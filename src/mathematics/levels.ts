import type { LevelConfig, LevelId, Skill, TargetRules } from './types';

/**
 * Los cinco niveles pedagógicos. Son independientes de los mundos visuales:
 * un mundo indica un nivel sugerido, pero el adulto y el sistema adaptativo
 * pueden usar un nivel menor.
 */
export const LEVELS: Record<LevelId, LevelConfig> = {
  1: {
    id: 1,
    addMax: 30,
    subMax: 30,
    tables: [2, 3, 4, 5],
    tableFactorMax: 10,
    twoDigit: 'none',
    threeDigit: false,
    targetMin: 10,
    targetMax: 30,
    maxOperand: 100,
  },
  2: {
    id: 2,
    addMax: 99,
    subMax: 99,
    tables: [2, 3, 4, 5, 6, 7, 8, 9, 10],
    tableFactorMax: 10,
    twoDigit: 'none',
    threeDigit: false,
    targetMin: 20,
    targetMax: 50,
    maxOperand: 100,
  },
  3: {
    id: 3,
    addMax: 99,
    subMax: 99,
    tables: [2, 3, 4, 5, 6, 7, 8, 9, 10],
    tableFactorMax: 10,
    twoDigit: 'noRegroup',
    threeDigit: false,
    targetMin: 40,
    targetMax: 100,
    maxOperand: 200,
  },
  4: {
    id: 4,
    addMax: 200,
    subMax: 200,
    tables: [2, 3, 4, 5, 6, 7, 8, 9, 10],
    tableFactorMax: 10,
    twoDigit: 'regroup',
    threeDigit: false,
    targetMin: 60,
    targetMax: 150,
    maxOperand: 300,
  },
  5: {
    id: 5,
    addMax: 200,
    subMax: 200,
    tables: [2, 3, 4, 5, 6, 7, 8, 9, 10],
    tableFactorMax: 10,
    twoDigit: 'regroup',
    threeDigit: false,
    targetMin: 80,
    targetMax: 200,
    maxOperand: 999,
  },
};

export const LEVEL_IDS: readonly LevelId[] = [1, 2, 3, 4, 5];

/** Configuración pedagógica que el adulto puede modificar. */
export interface PedagogySettings {
  /** Nivel con el que empieza cada habilidad. */
  initialLevel: LevelId;
  /** Nivel máximo que puede alcanzar la adaptación automática. */
  maxLevel: LevelId;
  enabledSkills: Record<Skill, boolean>;
  /** Límite opcional para sumas y restas (null = el del nivel). */
  addSubMax: number | null;
  /** Tabla de multiplicar más alta permitida (2–10). */
  maxTable: number;
  /** Habilita multiplicaciones de tres cifras por una cifra en el nivel 5. */
  threeDigit: boolean;
  /** Dificultad adaptativa automática. */
  adaptive: boolean;
}

export function defaultPedagogy(): PedagogySettings {
  return {
    initialLevel: 1,
    maxLevel: 4,
    enabledSkills: {
      addition: true,
      subtraction: true,
      tables: true,
      mul2x1: true,
      decomposition: true,
      target: true,
      problems: true,
      parity: true,
      placeValue: true,
      bigAddSub: true,
      numberLine: true,
      estimation: true,
      arrays: true,
    },
    addSubMax: null,
    maxTable: 10,
    threeDigit: false,
    adaptive: true,
  };
}

export function clampLevel(n: number): LevelId {
  const r = Math.round(n);
  if (r <= 1) return 1;
  if (r >= 5) return 5;
  return r as LevelId;
}

/** Aplica la configuración del adulto sobre la configuración base del nivel. */
export function resolveLevel(id: LevelId, settings?: Partial<PedagogySettings>): LevelConfig {
  const base = LEVELS[id];
  const cfg: LevelConfig = { ...base, tables: base.tables.slice() };
  if (settings) {
    if (settings.addSubMax != null && settings.addSubMax >= 10) {
      cfg.addMax = Math.min(cfg.addMax, settings.addSubMax);
      cfg.subMax = Math.min(cfg.subMax, settings.addSubMax);
    }
    if (settings.maxTable != null) {
      const maxT = Math.max(2, Math.min(10, Math.round(settings.maxTable)));
      const filtered = cfg.tables.filter((t) => t <= maxT);
      cfg.tables = filtered.length ? filtered : [2];
    }
    if (id === 5 && settings.threeDigit) cfg.threeDigit = true;
  }
  return cfg;
}

/** Reglas visibles para el reto de los tres códigos. */
export function targetRulesFor(level: LevelConfig): TargetRules {
  return { minOperand: 1, maxOperand: level.maxOperand, minFactor: 2 };
}
