/**
 * Interfaz común para módulos educativos futuros (por ejemplo, vocabulario en
 * inglés, lectura o ciencias). El juego actual solo implementa matemáticas,
 * pero las estaciones del mundo 3D, las pistas y la economía de recompensas
 * pueden trabajar con cualquier módulo que cumpla este contrato.
 *
 * Reglas para cualquier módulo nuevo:
 * - generar contenido apropiado para la edad, sin datos personales;
 * - validar respuestas sin ejecutar texto como código;
 * - ofrecer pistas graduales y una solución explicada.
 */
export interface EducationalHint {
  /** Clave de traducción del texto de la pista. */
  key: string;
  params: Record<string, string | number>;
}

export interface EducationalValidation {
  correct: boolean;
  /** Corrección por casilla, para permitir corregir solo lo que está mal. */
  fields: boolean[];
}

export interface EducationalModule<TChallenge, TContext> {
  /** Identificador estable del módulo (se guarda en el historial). */
  readonly id: string;
  generate(ctx: TContext): TChallenge;
  generateSimilar(challenge: TChallenge, ctx: TContext): TChallenge;
  validate(challenge: TChallenge, input: Array<string | number>): EducationalValidation;
  hints(challenge: TChallenge): EducationalHint[];
  solution(challenge: TChallenge): EducationalHint;
}
