import type { WorldId } from '../game/catalog';
import type { ChallengeKind, LevelId, ProblemTheme, Skill } from '../mathematics/types';

/**
 * Definición de datos de los cinco mundos. El constructor 3D (src/world) y el modo
 * de misiones directas (sin 3D) leen esta misma información, así la lógica no se duplica.
 */

export type StationType = 'chest' | 'repair' | 'portal';
export type ItemType = 'key' | 'map' | 'gear' | 'battery' | 'crystal';
export type Decoration = 'trees' | 'palms' | 'buildings' | 'crystals' | 'towers';
export type Landmark = 'windmill' | 'ship' | 'crane' | 'rocket' | 'castle';

export interface ChallengeStep {
  skill: Skill;
  kind?: ChallengeKind;
}

export interface StationDef {
  id: string;
  mission: string;
  type: StationType;
  /** Pasos del reto. Un cofre tiene un paso; una reparación tiene tres; el portal, el reto de los tres códigos. */
  steps: ChallengeStep[];
  /** Posición en el plano (x, z). La altura se calcula sobre la isla. */
  pos: [number, number];
  /** Isla donde está la estación (para calcular la altura). */
  island: string;
}

export interface MissionDef {
  id: string;
  /** Clave de traducción del título y la descripción: mission.<id>.title / .desc */
  stations: string[];
  /** Misión que debe completarse antes. */
  requires?: string;
}

export interface IslandDef {
  id: string;
  /** Centro (x, z), tamaño (ancho, fondo) y altura de la superficie. */
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}

export interface BridgeDef {
  id: string;
  from: [number, number, number];
  to: [number, number, number];
  /** Si se indica, el puente solo aparece al completar esa misión. */
  requiresMission?: string;
}

export interface WorldPalette {
  sky: string;
  fog: string;
  grass: string;
  dirt: string;
  stone: string;
  accent: string;
  accent2: string;
  water: string;
  leaves: string;
  trunk: string;
}

export interface WorldDef {
  id: WorldId;
  index: number;
  level: LevelId;
  theme: ProblemTheme;
  item: ItemType;
  decoration: Decoration;
  landmark: Landmark;
  palette: WorldPalette;
  targets: number[];
  gravity: number;
  islands: IslandDef[];
  bridges: BridgeDef[];
  stairs: Array<{ from: [number, number, number]; to: [number, number, number] }>;
  missions: MissionDef[];
  stations: StationDef[];
  gems: Array<[number, number, number]>;
  spawn: [number, number, number];
  guide: [number, number];
}

// Distribución común de islas: inicio, dos islas laterales, una isla alta y la isla del portal.
const ISLANDS: IslandDef[] = [
  { id: 'start', x: 0, z: 0, w: 22, d: 20, h: 0 },
  { id: 'west', x: -27, z: -4, w: 14, d: 14, h: 1 },
  { id: 'east', x: 27, z: -4, w: 14, d: 14, h: 1 },
  { id: 'high', x: 0, z: -27, w: 14, d: 12, h: 4 },
  { id: 'portal', x: 0, z: 29, w: 16, d: 14, h: 1 },
];

const BRIDGES: BridgeDef[] = [
  { id: 'b_west', from: [-11, 0, -4], to: [-20, 1, -4] },
  { id: 'b_east', from: [11, 0, -4], to: [20, 1, -4] },
  { id: 'b_portal', from: [0, 0, 10], to: [0, 1, 22], requiresMission: 'm2' },
];

// Escalones para llegar a la isla alta (practicar el salto).
const STAIRS: WorldDef['stairs'] = [{ from: [0, 0, -10], to: [0, 4, -21] }];

const GEMS: Array<[number, number, number]> = [
  [-8, 1.5, 7],
  [-28, 2.5, -9],
  [29, 2.5, 1],
  [4, 5.5, -30],
  [6, 2.5, 33],
];

function stations(
  prefix: string,
  chests: [ChallengeStep, ChallengeStep, ChallengeStep],
  repair: ChallengeStep[],
): StationDef[] {
  return [
    { id: `${prefix}.c1`, mission: 'm1', type: 'chest', steps: [chests[0]], pos: [-28, -2], island: 'west' },
    { id: `${prefix}.c2`, mission: 'm1', type: 'chest', steps: [chests[1]], pos: [28, -2], island: 'east' },
    { id: `${prefix}.c3`, mission: 'm1', type: 'chest', steps: [chests[2]], pos: [-3, -28], island: 'high' },
    { id: `${prefix}.repair`, mission: 'm2', type: 'repair', steps: repair, pos: [3.5, 8], island: 'start' },
    {
      id: `${prefix}.portal`,
      mission: 'm3',
      type: 'portal',
      steps: [{ skill: 'target', kind: 'target' }],
      pos: [0, 31],
      island: 'portal',
    },
  ];
}

const MISSIONS = (p: string): MissionDef[] => [
  { id: 'm1', stations: [`${p}.c1`, `${p}.c2`, `${p}.c3`] },
  { id: 'm2', stations: [`${p}.repair`], requires: 'm1' },
  { id: 'm3', stations: [`${p}.portal`], requires: 'm2' },
];

const common = {
  islands: ISLANDS,
  bridges: BRIDGES,
  stairs: STAIRS,
  gems: GEMS,
  spawn: [0, 2, 3] as [number, number, number],
  guide: [-3, 2] as [number, number],
};

export const WORLDS: Record<WorldId, WorldDef> = {
  w1: {
    ...common,
    id: 'w1',
    index: 1,
    level: 1,
    theme: 'explorer',
    item: 'key',
    decoration: 'trees',
    landmark: 'windmill',
    gravity: 26,
    targets: [12, 15, 16, 18, 20, 24],
    palette: {
      sky: '#8FD3FF',
      fog: '#BDE7FF',
      grass: '#4ADE80',
      dirt: '#A16207',
      stone: '#94A3B8',
      accent: '#FBBF24',
      accent2: '#3B82F6',
      water: '#38BDF8',
      leaves: '#16A34A',
      trunk: '#78350F',
    },
    missions: MISSIONS('w1'),
    stations: stations(
      'w1',
      [
        { skill: 'addition', kind: 'result' },
        { skill: 'subtraction', kind: 'missing' },
        { skill: 'tables', kind: 'visual' },
      ],
      [{ skill: 'tables', kind: 'choose' }, { skill: 'addition', kind: 'missing' }, { skill: 'problems' }],
    ),
  },
  w2: {
    ...common,
    id: 'w2',
    index: 2,
    level: 2,
    theme: 'pirate',
    item: 'map',
    decoration: 'palms',
    landmark: 'ship',
    gravity: 26,
    targets: [24, 28, 30, 32, 35, 36, 40, 42],
    palette: {
      sky: '#7DD3FC',
      fog: '#A5F3FC',
      grass: '#FDE68A',
      dirt: '#B45309',
      stone: '#A8A29E',
      accent: '#FBBF24',
      accent2: '#14B8A6',
      water: '#2DD4BF',
      leaves: '#22C55E',
      trunk: '#92400E',
    },
    missions: MISSIONS('w2'),
    stations: stations(
      'w2',
      [{ skill: 'problems' }, { skill: 'tables', kind: 'missing' }, { skill: 'subtraction', kind: 'result' }],
      [{ skill: 'addition', kind: 'missing' }, { skill: 'tables', kind: 'choose' }, { skill: 'problems' }],
    ),
  },
  w3: {
    ...common,
    id: 'w3',
    index: 3,
    level: 3,
    theme: 'builder',
    item: 'gear',
    decoration: 'buildings',
    landmark: 'crane',
    gravity: 26,
    targets: [44, 48, 54, 56, 60, 63, 72],
    palette: {
      sky: '#BAE6FD',
      fog: '#E2E8F0',
      grass: '#9CA3AF',
      dirt: '#57534E',
      stone: '#64748B',
      accent: '#F97316',
      accent2: '#FACC15',
      water: '#60A5FA',
      leaves: '#84CC16',
      trunk: '#44403C',
    },
    missions: MISSIONS('w3'),
    stations: stations(
      'w3',
      [{ skill: 'mul2x1', kind: 'result' }, { skill: 'decomposition' }, { skill: 'problems' }],
      [{ skill: 'mul2x1', kind: 'missing' }, { skill: 'addition', kind: 'result' }, { skill: 'decomposition' }],
    ),
  },
  w4: {
    ...common,
    id: 'w4',
    index: 4,
    level: 4,
    theme: 'space',
    item: 'battery',
    decoration: 'crystals',
    landmark: 'rocket',
    gravity: 17,
    targets: [72, 80, 84, 90, 96, 100],
    palette: {
      sky: '#1E1B4B',
      fog: '#312E81',
      grass: '#7C3AED',
      dirt: '#3B0764',
      stone: '#6366F1',
      accent: '#2DD4BF',
      accent2: '#F472B6',
      water: '#22D3EE',
      leaves: '#A78BFA',
      trunk: '#4C1D95',
    },
    missions: MISSIONS('w4'),
    stations: stations(
      'w4',
      [{ skill: 'tables', kind: 'result' }, { skill: 'mul2x1', kind: 'result' }, { skill: 'problems' }],
      [{ skill: 'tables', kind: 'missing' }, { skill: 'decomposition' }, { skill: 'subtraction', kind: 'choose' }],
    ),
  },
  w5: {
    ...common,
    id: 'w5',
    index: 5,
    level: 4,
    theme: 'castle',
    item: 'crystal',
    decoration: 'towers',
    landmark: 'castle',
    gravity: 26,
    targets: [100, 108, 120, 132, 144, 150],
    palette: {
      sky: '#A5B4FC',
      fog: '#C7D2FE',
      grass: '#34D399',
      dirt: '#065F46',
      stone: '#CBD5E1',
      accent: '#FBBF24',
      accent2: '#1D4ED8',
      water: '#818CF8',
      leaves: '#059669',
      trunk: '#064E3B',
    },
    missions: MISSIONS('w5'),
    stations: stations(
      'w5',
      [{ skill: 'problems' }, { skill: 'decomposition' }, { skill: 'mul2x1', kind: 'missing' }],
      [{ skill: 'problems' }, { skill: 'tables', kind: 'visual' }, { skill: 'subtraction', kind: 'missing' }],
    ),
  },
};

export function islandById(world: WorldDef, id: string): IslandDef {
  const isl = world.islands.find((i) => i.id === id);
  if (!isl) throw new Error(`Isla desconocida: ${id}`);
  return isl;
}

export function stationById(world: WorldDef, id: string): StationDef | undefined {
  return world.stations.find((s) => s.id === id);
}
