import type { Rng } from '../core/rng';
import { NT_SKILLS, type Skill } from '../mathematics/types';
import type { SaveData } from '../storage/schema';
import { recurrentTags, reinforcementFor, type ReinforceStep } from './misconceptions';

/**
 * Misión diaria "Number Talk": una sesión corta (unos 10–15 minutos) con una actividad a la vez.
 * Mezcla calentamiento, refuerzo de errores frecuentes, contenidos nuevos, las tablas del 3 y del 6
 * y, al final, el reto de construir varias operaciones con el mismo resultado (portal).
 */
export interface QuestStep extends ReinforceStep {
  reason: 'warmup' | 'reinforce' | 'learn' | 'tables' | 'build';
}

export const QUEST_SIZE = 7;
/** Duración recomendada de una sesión (minutos de juego activo). */
export const SESSION_MINUTES = 15;

/** Orden de los contenidos en el cuaderno (Stretch 1 → Stretch 2). */
const SEQUENCE: readonly Skill[] = ['placeValue', 'numberLine', 'parity', 'bigAddSub', 'estimation', 'arrays'];

/** Tasa de aciertos a la primera en los últimos ejercicios de una habilidad (null si hay pocos). */
export function recentRate(save: SaveData, skill: Skill, last = 10): number | null {
  const list = save.history.filter((a) => a.skill === skill && a.completed).slice(-last);
  if (list.length < 3) return null;
  return list.filter((a) => a.firstTry).length / list.length;
}

export function planQuest(save: SaveData, rng: Rng, size = QUEST_SIZE): QuestStep[] {
  const enabled = (s: Skill): boolean => save.pedagogy.enabledSkills[s];
  const nt = NT_SKILLS.filter(enabled);
  const steps: QuestStep[] = [];

  // 1. Calentamiento: algo sencillo y rápido para empezar con buen pie.
  const warm = rng.pick((['parity', 'numberLine', 'placeValue'] as Skill[]).filter(enabled).concat(['addition']));
  steps.push({ skill: warm, reason: 'warmup' });

  // 2. Refuerzo de errores recurrentes (como máximo dos, distintos).
  for (const tag of recurrentTags(save.errorTags).slice(0, 2)) {
    const r = reinforcementFor(tag);
    if (enabled(r.skill)) steps.push({ ...r, reason: 'reinforce' });
  }

  // 3. Contenidos: primero los menos practicados o con menos aciertos, siguiendo la secuencia del cuaderno.
  const score = (s: Skill): number => {
    const rate = recentRate(save, s);
    const order = SEQUENCE.indexOf(s);
    return (rate === null ? -1 : rate) * 10 + save.skills[s].stage + order * 0.1 + rng.next() * 0.5;
  };
  const learn = nt.slice().sort((a, b) => score(a) - score(b));
  const tablesStep: QuestStep = enabled('arrays')
    ? { skill: 'arrays', kind: 'array', focus: { table: rng.pick([3, 6]) }, reason: 'tables' }
    : { skill: 'tables', focus: { table: rng.pick([3, 6]) }, reason: 'tables' };
  const build: QuestStep = { skill: 'target', kind: 'target', reason: 'build' };
  let i = 0;
  while (steps.length < size - 2 && learn.length) {
    const s = learn[i % learn.length] as Skill;
    if (!(steps.length > 0 && steps[steps.length - 1]?.skill === s)) steps.push({ skill: s, reason: 'learn' });
    i++;
    if (i > 20) break;
  }
  steps.splice(Math.min(3, steps.length), 0, tablesStep);
  steps.push(build);
  return steps.slice(0, size);
}

/** Día local en formato AAAA-MM-DD. */
export function dayKey(now = Date.now()): string {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Actualiza la racha al completar la misión del día. Devuelve false si ya se hizo hoy. */
export function completeQuestDay(save: SaveData, now = Date.now()): boolean {
  const today = dayKey(now);
  if (save.quest.lastDay === today) return false;
  const yesterday = dayKey(now - 86_400_000);
  save.quest.streak = save.quest.lastDay === yesterday ? save.quest.streak + 1 : 1;
  save.quest.lastDay = today;
  save.quest.completed += 1;
  return true;
}
