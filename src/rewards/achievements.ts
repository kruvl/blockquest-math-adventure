import { WORLD_IDS } from '../game/catalog';
import type { SaveData } from '../storage/schema';

/** Logros con requisitos claros y verificables. Texto en i18n: achievement.<id>.title / .desc */
export interface AchievementDef {
  id: string;
  icon: string;
  goal: number;
  progress: (s: SaveData) => number;
}

const done = (s: SaveData) => s.history.filter((a) => a.completed);
const count = (s: SaveData, pred: (a: SaveData['history'][number]) => boolean) => done(s).filter(pred).length;

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    id: 'first_mission',
    icon: '🏁',
    goal: 1,
    progress: (s) => WORLD_IDS.reduce((n, w) => n + s.worlds[w].missionsDone.length, 0),
  },
  { id: 'add_master', icon: '➕', goal: 20, progress: (s) => count(s, (a) => a.skill === 'addition') },
  { id: 'sub_master', icon: '➖', goal: 20, progress: (s) => count(s, (a) => a.skill === 'subtraction') },
  {
    id: 'mul_expert',
    icon: '✖️',
    goal: 30,
    progress: (s) => count(s, (a) => a.skill === 'tables' || a.skill === 'mul2x1'),
  },
  { id: 'portal_explorer', icon: '🌀', goal: 3, progress: (s) => count(s, (a) => a.kind === 'target') },
  { id: 'number_builder', icon: '🧱', goal: 10, progress: (s) => count(s, (a) => a.skill === 'decomposition') },
  { id: 'math_pirate', icon: '🏴', goal: 1, progress: (s) => (s.worlds.w2.completed ? 1 : 0) },
  { id: 'number_astronaut', icon: '🚀', goal: 1, progress: (s) => (s.worlds.w4.completed ? 1 : 0) },
  {
    id: 'perseverance',
    icon: '💪',
    goal: 10,
    progress: (s) => count(s, (a) => a.attempts >= 3 || a.hints > 0 || a.solutionShown),
  },
  { id: 'brave_learner', icon: '💡', goal: 5, progress: (s) => count(s, (a) => a.hints > 0) },
  { id: 'gem_hunter', icon: '💎', goal: 10, progress: (s) => s.wallet.gems },
  { id: 'odd_even', icon: '⚖️', goal: 10, progress: (s) => count(s, (a) => a.skill === 'parity') },
  { id: 'abacus_pro', icon: '🧮', goal: 10, progress: (s) => count(s, (a) => a.skill === 'placeValue') },
  { id: 'line_jumper', icon: '🐸', goal: 10, progress: (s) => count(s, (a) => a.skill === 'numberLine') },
  { id: 'estimator', icon: '🎯', goal: 10, progress: (s) => count(s, (a) => a.skill === 'estimation') },
  { id: 'array_builder', icon: '🟩', goal: 10, progress: (s) => count(s, (a) => a.skill === 'arrays') },
  { id: 'big_numbers', icon: '🔢', goal: 10, progress: (s) => count(s, (a) => a.skill === 'bigAddSub') },
  {
    id: 'tables_3_6',
    icon: '🥚',
    goal: 20,
    progress: (s) =>
      Object.entries(s.facts)
        .filter(([k]) => /(^|x)(3|6)(x|$)/.test(k))
        .reduce((n, [, v]) => n + v.ok, 0),
  },
  { id: 'daily_talker', icon: '🗣️', goal: 3, progress: (s) => s.quest.completed },
  {
    id: 'all_worlds',
    icon: '🌍',
    goal: 5,
    progress: (s) => WORLD_IDS.filter((w) => s.worlds[w].visits > 0).length,
  },
];

/** Revisa los logros y devuelve los recién conseguidos. */
export function checkAchievements(save: SaveData, now = Date.now()): AchievementDef[] {
  const fresh: AchievementDef[] = [];
  for (const a of ACHIEVEMENTS) {
    if (save.achievements[a.id]) continue;
    if (a.progress(save) >= a.goal) {
      save.achievements[a.id] = now;
      fresh.push(a);
    }
  }
  return fresh;
}
