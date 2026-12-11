import { clampLevel } from '../mathematics/levels';
import { NT_SKILLS, type LevelId, type Rep, type Skill } from '../mathematics/types';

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
  /**
   * Representación actual (solo habilidades Number Talks): 0 concreta, 1 visual, 2 simbólica.
   * Primero se manipula, luego se observa y por último se trabaja solo con números.
   */
  stage: Rep;
}

export interface AdaptEvent {
  ts: number;
  skill: Skill;
  from: LevelId;
  to: LevelId;
  rate: number;
  /** advanceRep / supportRep: cambio de representación (concreta ↔ visual ↔ simbólica). */
  decision: 'promote' | 'keep' | 'support' | 'advanceRep' | 'supportRep';
  stage?: Rep;
}

export const ADAPT_DECISIONS: readonly AdaptEvent['decision'][] = [
  'promote',
  'keep',
  'support',
  'advanceRep',
  'supportRep',
];

export function usesCPA(skill: Skill): boolean {
  return NT_SKILLS.includes(skill);
}

export function newSkillProgress(level: LevelId, skill?: Skill): SkillProgress {
  return { level, current: [], strongBlocks: 0, blocks: 0, stage: skill && usesCPA(skill) ? 0 : 2 };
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
  if (usesCPA(skill)) return recordCPA(progress, skill, rate, from, opts);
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
 * Progresión concreto → visual → simbólico (CPA) para las habilidades Number Talks:
 * - bloque con 80 % o más: se avanza de representación; en la simbólica, dos bloques así suben el nivel
 *   (y se vuelve a la representación visual con los números nuevos);
 * - bloque por debajo del 60 %: se vuelve a una representación más concreta; si ya es concreta, baja el nivel.
 */
function recordCPA(
  progress: SkillProgress,
  skill: Skill,
  rate: number,
  from: LevelId,
  opts: { enabled: boolean; maxLevel: LevelId; now?: number },
): AdaptEvent {
  let decision: AdaptEvent['decision'] = 'keep';
  if (rate >= ADAPTIVE_RULES.promote) {
    if (progress.stage < 2) {
      decision = 'advanceRep';
      progress.strongBlocks = 0;
    } else {
      progress.strongBlocks += 1;
      if (progress.strongBlocks >= ADAPTIVE_RULES.promoteBlocks) {
        decision = progress.level < opts.maxLevel ? 'promote' : 'keep';
        progress.strongBlocks = 0;
      }
    }
  } else {
    progress.strongBlocks = 0;
    if (rate < ADAPTIVE_RULES.support) decision = progress.stage > 0 ? 'supportRep' : 'support';
  }
  if (opts.enabled) {
    if (decision === 'advanceRep') progress.stage = (progress.stage + 1) as Rep;
    if (decision === 'supportRep') progress.stage = (progress.stage - 1) as Rep;
    if (decision === 'promote') {
      progress.level = clampLevel(Math.min(progress.level + 1, opts.maxLevel));
      progress.stage = 1;
    }
    if (decision === 'support') progress.level = clampLevel(progress.level - 1);
  }
  return { ts: opts.now ?? Date.now(), skill, from, to: progress.level, rate, decision, stage: progress.stage };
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
