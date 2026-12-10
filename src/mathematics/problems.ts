import type { Operation, ProblemTheme } from './types';

/**
 * Plantillas de problemas contextualizados. El texto está en los archivos de
 * traducción (clave `problem.<id>`), con los marcadores {a} y {b}.
 * Aquí solo se describen la operación y los rangos numéricos adecuados.
 */
export interface ProblemTemplate {
  id: string;
  theme: ProblemTheme;
  op: Operation;
}

export const PROBLEM_TEMPLATES: readonly ProblemTemplate[] = [
  { id: 'pirate_chests', theme: 'pirate', op: 'mul' },
  { id: 'pirate_found', theme: 'pirate', op: 'add' },
  { id: 'pirate_spent', theme: 'pirate', op: 'sub' },
  { id: 'builder_towers', theme: 'builder', op: 'mul' },
  { id: 'builder_bricks', theme: 'builder', op: 'add' },
  { id: 'builder_used', theme: 'builder', op: 'sub' },
  { id: 'space_batteries', theme: 'space', op: 'mul' },
  { id: 'space_stars', theme: 'space', op: 'add' },
  { id: 'space_fuel', theme: 'space', op: 'sub' },
  { id: 'explorer_baskets', theme: 'explorer', op: 'mul' },
  { id: 'explorer_shells', theme: 'explorer', op: 'add' },
  { id: 'explorer_birds', theme: 'explorer', op: 'sub' },
  { id: 'castle_crystals', theme: 'castle', op: 'mul' },
  { id: 'castle_steps', theme: 'castle', op: 'add' },
  { id: 'castle_knights', theme: 'castle', op: 'sub' },
];

export function templatesFor(theme: ProblemTheme): ProblemTemplate[] {
  return PROBLEM_TEMPLATES.filter((t) => t.theme === theme);
}
