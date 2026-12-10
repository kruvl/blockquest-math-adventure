import { clampLevel } from '../mathematics/levels';
import type { LevelId, Skill } from '../mathematics/types';

/**
 * Sistema adaptativo sencillo, determinista y explicable.
 * Los umbrales son parámetros de diseño, no criterios clínicos ni evaluaciones oficiales.
 */
export const ADAPTIVE_RULES = {
  /** Ejercicios de una misma habilidad que forman un bloque. */
  blockSize: 5,
  /** Porcentaje de aciertos en primer intento para considerar subir. */
  promote: 0.8,
  /** Bloques consecutivos con desempeño alto necesarios para subir. */
  promoteBlocks: 2,
  /** Por debajo de este valor se ofrecen ejercicios más sencillos. */
  support: 0.6,
} as const;

export interface SkillProgress {
  level: LevelId;
  /** Resultados en primer intento del bloque en curso (true = acierto). */
  current: boolean[];
  /** Bloques consecutivos con desempeño alto. */
  strongBlocks: number;
  /** Total de bloques evaluados. */
  blocks: number;
}

export interface AdaptEvent {
  ts: number;
  skill: Skill;
  from: LevelId;
  to: LevelId;
  rate: number;
  decision: 'promote' | 'keep' | 'support';
}

export function newSkillProgress(level: LevelId): SkillProgress {
  return { level, current: [], strongBlocks: 0, blocks: 0 };
}

/**
 * Registra un ejercicio completado y, al cerrar un bloque, decide si cambiar el nivel.
 * Devuelve el evento de adaptación cuando se cierra un bloque.
 */
export function recordResult(
  progress: SkillProgress,
  skill: Skill,
  firstTry: boolean,
  opts: { enabled: boolean; maxLevel: LevelId; now?: number },
): AdaptEvent | null {
  progress.current.push(firstTry);
  if (progress.current.length < ADAPTIVE_RULES.blockSize) return null;
  const rate = progress.current.filter(Boolean).length / progress.current.length;
  progress.current = [];
  progress.blocks += 1;
  const from = progress.level;
  let decision: AdaptEvent['decision'] = 'keep';
  if (rate >= ADAPTIVE_RULES.promote) {
    progress.strongBlocks += 1;
    if (progress.strongBlocks >= ADAPTIVE_RULES.promoteBlocks) {
      decision = 'promote';
      progress.strongBlocks = 0;
    }
  } else if (rate < ADAPTIVE_RULES.support) {
    decision = 'support';
    progress.strongBlocks = 0;
  } else {
    progress.strongBlocks = 0;
  }
  if (opts.enabled) {
    if (decision === 'promote') progress.level = clampLevel(Math.min(progress.level + 1, opts.maxLevel));
    if (decision === 'support') progress.level = clampLevel(progress.level - 1);
  }
  return { ts: opts.now ?? Date.now(), skill, from, to: progress.level, rate, decision };
}

/**
 * Nivel efectivo de un ejercicio: el menor entre el nivel sugerido por el mundo y el
 * nivel alcanzado en la habilidad. El modo "más fácil" resta un nivel.
 * Nunca se quitan recompensas, rangos ni mundos por usar un nivel menor.
 */
export function effectiveLevel(
  worldLevel: LevelId,
  skillLevel: LevelId,
  opts: { adaptive: boolean; maxLevel: LevelId; easyMode: boolean },
): LevelId {
  // Sin adaptación se usa el nivel del mundo, limitado por el máximo que fija el adulto.
  const base = opts.adaptive ? Math.min(worldLevel, skillLevel) : worldLevel;
  const lvl = Math.min(base, opts.maxLevel) - (opts.easyMode ? 1 : 0);
  return clampLevel(lvl);
}
