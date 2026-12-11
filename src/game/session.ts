import { getHints, getSolution, type Hint } from '../mathematics/hints';
import type { Challenge, Operation } from '../mathematics/types';
import { validateChallenge, type ChallengeInput, type ValidationResult } from '../mathematics/validation';
import { diagnose } from '../progression/misconceptions';

/** Pausas más largas que esto no cuentan como tiempo activo de práctica. */
export const IDLE_GAP_MS = 60_000;

export interface SessionOutcome {
  challenge: Challenge;
  firstTry: boolean;
  attempts: number;
  hints: number;
  solutionShown: boolean;
  activeMs: number;
  /** Errores frecuentes detectados en los intentos fallidos (sin repetir). */
  tags: string[];
}

/**
 * Lleva el estado de un reto: intentos, pistas, casillas ya resueltas y tiempo activo.
 * No depende del DOM, así se puede probar y reutilizar en el modo 3D y en el modo sin 3D.
 */
export class ChallengeSession {
  readonly challenge: Challenge;
  attempts = 0;
  hintsShown = 0;
  solutionShown = false;
  completed = false;
  /** Casillas correctas (permanecen visibles y bloqueadas). */
  locked: boolean[] = [];
  last: ValidationResult | null = null;
  /** Etiquetas de errores frecuentes observadas en este reto. */
  readonly tags = new Set<string>();
  private activeMs = 0;
  private lastTouch: number;

  constructor(challenge: Challenge, now = Date.now()) {
    this.challenge = challenge;
    this.lastTouch = now;
  }

  /** Registra actividad del jugador para medir el tiempo activo. */
  touch(now = Date.now()): void {
    const gap = now - this.lastTouch;
    if (gap > 0 && gap < IDLE_GAP_MS) this.activeMs += gap;
    this.lastTouch = now;
  }

  /** Operación del reto de tres códigos que aún falta (para enfocar la pista). */
  pendingOp(): Operation {
    if (this.challenge.kind !== 'target') return 'add';
    const ops: Operation[] = ['add', 'sub', 'mul'];
    const idx = ops.findIndex((_, i) => !this.locked[i * 2]);
    return ops[idx < 0 ? 0 : idx] as Operation;
  }

  submit(input: ChallengeInput, now = Date.now()): ValidationResult {
    this.touch(now);
    if (this.completed && this.last) return this.last;
    const result = validateChallenge(this.challenge, input);
    this.attempts += 1;
    if (!result.correct) for (const tag of diagnose(this.challenge, input)) this.tags.add(tag);
    // Una casilla correcta queda bloqueada aunque después se envíe otra cosa.
    result.fields.forEach((f, i) => {
      if (f.correct) this.locked[i] = true;
    });
    const allLocked = result.fields.length > 0 && result.fields.every((_, i) => this.locked[i]);
    if (allLocked) this.completed = true;
    this.last = { ...result, correct: allLocked };
    return this.last;
  }

  /** Siguiente ayuda (máximo tres). Usar pistas nunca descuenta monedas. */
  nextHint(now = Date.now()): Hint | null {
    this.touch(now);
    const hints = getHints(this.challenge, this.pendingOp());
    if (this.hintsShown >= hints.length) return null;
    const h = hints[this.hintsShown] as Hint;
    this.hintsShown += 1;
    return h;
  }

  get canShowSolution(): boolean {
    return this.hintsShown >= 3 && !this.completed;
  }

  showSolution(now = Date.now()): Hint {
    this.touch(now);
    this.solutionShown = true;
    return getSolution(this.challenge, this.pendingOp());
  }

  outcome(): SessionOutcome {
    return {
      challenge: this.challenge,
      firstTry: this.completed && this.attempts === 1 && this.hintsShown === 0 && !this.solutionShown,
      attempts: Math.max(1, this.attempts),
      hints: this.hintsShown,
      solutionShown: this.solutionShown,
      activeMs: this.activeMs,
      tags: Array.from(this.tags),
    };
  }
}
