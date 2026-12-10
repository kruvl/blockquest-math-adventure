import { CHARACTERS, CHARACTER_IDS, WORLD_IDS, type CharacterId } from '../game/catalog';
import { ALL_SKILLS, type Skill } from '../mathematics/types';
import type { Attempt, SaveData } from '../storage/schema';

/**
 * Analítica local: todo se calcula en el navegador a partir del historial guardado.
 * No se envía ningún dato a servidores externos.
 */
export interface SkillStats {
  skill: Skill;
  total: number;
  /** Correctos en el primer intento sin ayuda. */
  firstTry: number;
  /** Completados después de varios intentos (sin ayuda). */
  multiAttempt: number;
  /** Completados con pistas o con la solución mostrada. */
  withHelp: number;
  level: number;
}

export interface Recommendation {
  key: string;
  params: Record<string, string>;
}

export interface Stats {
  total: number;
  firstTry: number;
  multiAttempt: number;
  withHelp: number;
  hintsUsed: number;
  bySkill: SkillStats[];
  worldsUnlocked: number;
  worldsCompleted: number;
  activeMinutes: number;
  days: Array<{ day: string; exercises: number; firstTry: number; minutes: number }>;
  recommendations: Recommendation[];
}

function category(a: Attempt): 'firstTry' | 'multi' | 'help' {
  if (a.hints > 0 || a.solutionShown) return 'help';
  if (a.firstTry) return 'firstTry';
  return 'multi';
}

export function computeStats(save: SaveData): Stats {
  const done = save.history.filter((a) => a.completed);
  const bySkill: SkillStats[] = ALL_SKILLS.map((skill) => {
    const list = done.filter((a) => a.skill === skill);
    return {
      skill,
      total: list.length,
      firstTry: list.filter((a) => category(a) === 'firstTry').length,
      multiAttempt: list.filter((a) => category(a) === 'multi').length,
      withHelp: list.filter((a) => category(a) === 'help').length,
      level: save.skills[skill].level,
    };
  });
  const total = done.length;
  const firstTry = bySkill.reduce((n, s) => n + s.firstTry, 0);
  const multiAttempt = bySkill.reduce((n, s) => n + s.multiAttempt, 0);
  const withHelp = bySkill.reduce((n, s) => n + s.withHelp, 0);
  const hintsUsed = done.reduce((n, a) => n + a.hints, 0);
  const activeMs = save.days.reduce((n, d) => n + d.activeMs, 0);

  const recommendations: Recommendation[] = [];
  if (total === 0) recommendations.push({ key: 'rec.start', params: {} });
  for (const s of bySkill) {
    if (!save.pedagogy.enabledSkills[s.skill]) continue;
    if (s.total >= 10) {
      const rate = s.firstTry / s.total;
      if (rate >= 0.8) recommendations.push({ key: 'rec.strong', params: { skill: s.skill } });
      else if (rate < 0.6) recommendations.push({ key: 'rec.practice', params: { skill: s.skill } });
    } else if (total >= 10 && s.total < 3) {
      recommendations.push({ key: 'rec.try', params: { skill: s.skill } });
    }
  }
  if (total >= 10 && withHelp / total > 0.5) recommendations.push({ key: 'rec.hints', params: {} });
  if (recommendations.length === 0) recommendations.push({ key: 'rec.keepGoing', params: {} });

  return {
    total,
    firstTry,
    multiAttempt,
    withHelp,
    hintsUsed,
    bySkill,
    worldsUnlocked: WORLD_IDS.filter((w) => save.worlds[w].unlocked).length,
    worldsCompleted: WORLD_IDS.filter((w) => save.worlds[w].completed).length,
    activeMinutes: Math.round(activeMs / 60000),
    days: save.days.slice(-14).map((d) => ({
      day: d.day,
      exercises: d.exercises,
      firstTry: d.firstTry,
      minutes: Math.round(d.activeMs / 60000),
    })),
    recommendations: recommendations.slice(0, 5),
  };
}

/** Informe CSV de los ejercicios (se abre con Excel, LibreOffice u hojas de cálculo). */
export function historyToCsv(save: SaveData): string {
  const header = [
    'fecha',
    'modo',
    'mundo',
    'habilidad',
    'tipo_reto',
    'nivel',
    'acierto_primer_intento',
    'intentos',
    'pistas',
    'solucion_mostrada',
    'completado',
    'segundos_activos',
  ];
  const rows = save.history.map((a) => [
    new Date(a.ts).toISOString(),
    a.mode,
    a.world ?? '',
    a.skill,
    a.kind,
    String(a.level),
    a.firstTry ? '1' : '0',
    String(a.attempts),
    String(a.hints),
    a.solutionShown ? '1' : '0',
    a.completed ? '1' : '0',
    String(Math.round(a.activeMs / 1000)),
  ]);
  return [header, ...rows].map((r) => r.join(',')).join('\n') + '\n';
}

/** Personajes que deberían estar desbloqueados según el progreso. */
export function earnedCharacters(save: SaveData): CharacterId[] {
  const done = save.history.filter((a) => a.completed).length;
  return CHARACTER_IDS.filter((id) => {
    const rule = CHARACTERS[id].unlock;
    if (rule.type === 'free') return true;
    if (rule.type === 'worldCompleted') return save.worlds[rule.world].completed;
    return done >= rule.count;
  });
}
