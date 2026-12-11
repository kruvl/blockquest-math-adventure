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

// ----------------------------------------------------------- Number Talks

export type CompetencyId =
  | 'parity'
  | 'placeValue'
  | 'bigAddSub'
  | 'numberLine'
  | 'estimation'
  | 'arrays'
  | 'tables36'
  | 'tables'
  | 'problems'
  | 'sameResult';

export type CompetencyStatus = 'mastered' | 'progress' | 'reinforce' | 'new';

export interface Competency {
  id: CompetencyId;
  status: CompetencyStatus;
  /** Aciertos al primer intento en los últimos ejercicios (0–1), o null si hay pocos. */
  rate: number | null;
  attempts: number;
  /** Etapa CPA (solo competencias con representación concreta/visual/simbólica). */
  stage: number | null;
  level: number | null;
}

/** Las competencias priorizadas (orden del cuaderno) y la habilidad que las trabaja. */
export const COMPETENCIES: ReadonlyArray<{ id: CompetencyId; skill: Skill | null }> = [
  { id: 'parity', skill: 'parity' },
  { id: 'placeValue', skill: 'placeValue' },
  { id: 'bigAddSub', skill: 'bigAddSub' },
  { id: 'numberLine', skill: 'numberLine' },
  { id: 'estimation', skill: 'estimation' },
  { id: 'arrays', skill: 'arrays' },
  { id: 'tables36', skill: null },
  { id: 'tables', skill: 'tables' },
  { id: 'problems', skill: 'problems' },
  { id: 'sameResult', skill: 'target' },
];

/** Competencia afectada por cada error frecuente. */
export function competencyOfTag(tag: string): CompetencyId {
  if (tag === 'regroup' || tag === 'subSwap') return 'bigAddSub';
  if (tag === 'placeValue') return 'placeValue';
  if (tag === 'parity' || tag === 'parityRule') return 'parity';
  if (tag === 'jump') return 'numberLine';
  if (tag === 'estimate' || tag === 'hidden') return 'estimation';
  if (tag === 'arrays') return 'arrays';
  if (tag === 'table3' || tag === 'table6') return 'tables36';
  return 'tables';
}

const MASTERY_WINDOW = 10;

export function computeCompetencies(save: SaveData): Competency[] {
  const recurrent = new Set(
    Object.entries(save.errorTags)
      .filter(([, v]) => v.n >= 2)
      .map(([k]) => competencyOfTag(k)),
  );
  return COMPETENCIES.map(({ id, skill }) => {
    let rate: number | null = null;
    let attempts: number;
    if (skill) {
      const list = save.history.filter((a) => a.skill === skill && a.completed);
      attempts = list.length;
      const recent = list.slice(-MASTERY_WINDOW);
      if (recent.length >= 3) rate = recent.filter((a) => a.firstTry).length / recent.length;
    } else {
      // Tablas del 3 y del 6: a partir de los hechos registrados.
      let ok = 0;
      let err = 0;
      for (const [k, v] of Object.entries(save.facts)) {
        if (!/(^|x)(3|6)(x|$)/.test(k)) continue;
        ok += v.ok;
        err += v.err;
      }
      attempts = ok + err;
      if (attempts >= 3) rate = ok / attempts;
    }
    let status: CompetencyStatus = 'progress';
    if (attempts < 3) status = 'new';
    else if (recurrent.has(id) || (rate !== null && rate < 0.6)) status = 'reinforce';
    else if (rate !== null && rate >= 0.8 && attempts >= 6) status = 'mastered';
    const sp = skill ? save.skills[skill] : null;
    return {
      id,
      status,
      rate,
      attempts,
      stage:
        sp && skill && ['parity', 'placeValue', 'bigAddSub', 'numberLine', 'estimation', 'arrays'].includes(skill)
          ? sp.stage
          : null,
      level: sp ? sp.level : null,
    };
  });
}

/** Lunes (AAAA-MM-DD) de la semana de una fecha local. */
export function weekStart(ts: number): string {
  const d = new Date(ts);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export interface WeekRow {
  week: string;
  /** Aciertos al primer intento por competencia (null = sin datos esa semana). */
  rates: Partial<Record<CompetencyId, number | null>>;
  total: number;
  overall: number | null;
}

/** Evolución semanal (últimas `weeks` semanas con actividad). */
export function weeklyEvolution(save: SaveData, weeks = 4): WeekRow[] {
  const byWeek = new Map<string, Attempt[]>();
  for (const a of save.history) {
    if (!a.completed) continue;
    const w = weekStart(a.ts);
    const list = byWeek.get(w) ?? [];
    list.push(a);
    byWeek.set(w, list);
  }
  const keys = Array.from(byWeek.keys()).sort().slice(-weeks);
  return keys.map((week) => {
    const list = byWeek.get(week) ?? [];
    const rates: WeekRow['rates'] = {};
    for (const { id, skill } of COMPETENCIES) {
      if (!skill) continue;
      const l = list.filter((a) => a.skill === skill);
      rates[id] = l.length ? l.filter((a) => a.firstTry).length / l.length : null;
    }
    return {
      week,
      rates,
      total: list.length,
      overall: list.length ? list.filter((a) => a.firstTry).length / list.length : null,
    };
  });
}
