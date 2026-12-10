/** Tipos del motor matemático. No dependen ni de Three.js ni del DOM. */

export type Operation = 'add' | 'sub' | 'mul';

/** Habilidades que se registran y adaptan por separado. */
export type Skill = 'addition' | 'subtraction' | 'tables' | 'mul2x1' | 'decomposition' | 'target' | 'problems';

export const ALL_SKILLS: readonly Skill[] = [
  'addition',
  'subtraction',
  'tables',
  'mul2x1',
  'decomposition',
  'target',
  'problems',
];

export type LevelId = 1 | 2 | 3 | 4 | 5;

/** Regla de la multiplicación de dos cifras por una cifra. */
export type TwoDigitMode = 'none' | 'noRegroup' | 'regroup';

export interface LevelConfig {
  id: LevelId;
  /** Resultado máximo de las sumas generadas. */
  addMax: number;
  /** Minuendo máximo de las restas generadas. */
  subMax: number;
  /** Tablas de multiplicar permitidas (primer factor). */
  tables: number[];
  /** Segundo factor máximo en las tablas. */
  tableFactorMax: number;
  /** Multiplicación de dos cifras por una cifra. */
  twoDigit: TwoDigitMode;
  /** Multiplicación de tres cifras por una cifra (solo si el adulto la habilita). */
  threeDigit: boolean;
  /** Rango de números objetivo para los portales. */
  targetMin: number;
  targetMax: number;
  /** Número máximo que el jugador puede escribir en un código de portal. */
  maxOperand: number;
}

/** Restricciones mostradas al jugador en el reto de los tres códigos. */
export interface TargetRules {
  /** Todos los números deben ser al menos este valor. */
  minOperand: number;
  /** Ningún número puede superar este valor. */
  maxOperand: number;
  /** Factor mínimo en la multiplicación (2 evita la respuesta trivial 1 × n). */
  minFactor: number;
}

export interface Expression {
  op: Operation;
  a: number;
  b: number;
}

export type VisualItem = 'coin' | 'gem' | 'block' | 'star';

export type ProblemTheme = 'pirate' | 'builder' | 'space' | 'explorer' | 'castle';

/** Retos disponibles (modalidades A–G de la especificación). */
export type Challenge =
  | { kind: 'result'; id: string; skill: Skill; level: LevelId; expr: Expression }
  | {
      kind: 'missing';
      id: string;
      skill: Skill;
      level: LevelId;
      expr: Expression;
      /** Posición del número oculto: 0 = primer número, 1 = segundo número. */
      hidden: 0 | 1;
    }
  | {
      kind: 'choose';
      id: string;
      skill: Skill;
      level: LevelId;
      target: number;
      options: Expression[];
    }
  | {
      kind: 'target';
      id: string;
      skill: 'target';
      level: LevelId;
      target: number;
      rules: TargetRules;
    }
  | {
      kind: 'visual';
      id: string;
      skill: 'tables';
      level: LevelId;
      groups: number;
      perGroup: number;
      item: VisualItem;
    }
  | {
      kind: 'decompose';
      id: string;
      skill: 'decomposition';
      level: LevelId;
      /** Número de dos (o tres) cifras. */
      a: number;
      /** Factor de una cifra. */
      b: number;
    }
  | {
      kind: 'problem';
      id: string;
      skill: 'problems';
      level: LevelId;
      theme: ProblemTheme;
      template: string;
      expr: Expression;
    };

export type ChallengeKind = Challenge['kind'];
