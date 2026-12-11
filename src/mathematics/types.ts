/** Tipos del motor matemático. No dependen ni de Three.js ni del DOM. */

export type Operation = 'add' | 'sub' | 'mul';

/** Habilidades que se registran y adaptan por separado. */
export type Skill =
  | 'addition'
  | 'subtraction'
  | 'tables'
  | 'mul2x1'
  | 'decomposition'
  | 'target'
  | 'problems'
  // Number Talks (Innovamat, Stretches 1 y 2)
  | 'parity'
  | 'placeValue'
  | 'bigAddSub'
  | 'numberLine'
  | 'estimation'
  | 'arrays';

/** Habilidades Number Talks: siguen la progresión concreto → visual → simbólico. */
export const NT_SKILLS: readonly Skill[] = ['parity', 'placeValue', 'bigAddSub', 'numberLine', 'estimation', 'arrays'];

export const ALL_SKILLS: readonly Skill[] = [
  'addition',
  'subtraction',
  'tables',
  'mul2x1',
  'decomposition',
  'target',
  'problems',
  ...NT_SKILLS,
];

/**
 * Representación del reto (progresión CPA):
 * 0 = concreta (se manipula: ábaco, saltos, casillas), 1 = visual (se observa un dibujo),
 * 2 = simbólica (solo números).
 */
export type Rep = 0 | 1 | 2;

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

export type VisualItem = 'coin' | 'gem' | 'block' | 'star' | 'triangle' | 'eggbox';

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
    }
  // ------------------------------------------------ Number Talks
  | {
      kind: 'parity';
      id: string;
      skill: 'parity';
      level: LevelId;
      rep: Rep;
      /** classify: ¿n es par o impar? · sum: ¿a + b será par o impar? (sin calcular) · neighbours: (n−1) + n + (n+1) */
      mode: 'classify' | 'sum' | 'neighbours';
      n: number;
      a: number;
      b: number;
    }
  | {
      kind: 'abacus';
      id: string;
      skill: 'placeValue';
      level: LevelId;
      rep: Rep;
      /** read: leer el ábaco · build: representar n · beads: reto abierto con un número fijo de cuentas */
      mode: 'read' | 'build' | 'beads';
      n: number;
      columns: 3 | 4;
      beads?: BeadsRule;
    }
  | { kind: 'expand'; id: string; skill: 'placeValue'; level: LevelId; rep: Rep; n: number }
  | {
      kind: 'partial';
      id: string;
      skill: 'bigAddSub';
      level: LevelId;
      rep: Rep;
      /** Suma o resta de 3–4 cifras resuelta por descomposición. */
      expr: Expression;
    }
  | {
      kind: 'jump';
      id: string;
      skill: 'numberLine';
      level: LevelId;
      rep: Rep;
      /** forward: start + delta · backward: start − delta · gap: ¿cuánto hay de start a end? */
      mode: 'forward' | 'backward' | 'gap';
      start: number;
      delta: number;
      context?: string;
    }
  | {
      kind: 'estimate';
      id: string;
      skill: 'estimation';
      level: LevelId;
      rep: Rep;
      expr: Expression;
      /** Recta dividida en tramos de colores: [segMin, segMin + segStep), ... */
      segMin: number;
      segStep: number;
      segments: number;
    }
  | {
      kind: 'hidden';
      id: string;
      skill: 'estimation';
      level: LevelId;
      rep: Rep;
      op: 'add' | 'sub';
      /** Dígitos de cada número; null = dígito tapado por una mancha. */
      a: Array<number | null>;
      b: Array<number | null>;
    }
  | {
      kind: 'array';
      id: string;
      skill: 'arrays';
      level: LevelId;
      rep: Rep;
      /** shade: colorear un rectángulo filas × columnas · count: contar una disposición rectangular */
      mode: 'shade' | 'count';
      rows: number;
      cols: number;
      item?: VisualItem;
    };

/** Reto abierto del ábaco: un número con exactamente `count` cuentas que cumpla las condiciones. */
export interface BeadsRule {
  count: number;
  min: number;
  max: number;
  parity: 'any' | 'even' | 'odd';
}

export type ChallengeKind = Challenge['kind'];
