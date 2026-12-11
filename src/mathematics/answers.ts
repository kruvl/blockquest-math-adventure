import { placeValueParts } from './arithmetic';
import { digitsOf, hiddenSolution, partialSteps, placeValues } from './numberTalks';
import type { Challenge } from './types';
import { solutionValue, type ChallengeInput } from './validation';

/**
 * Una respuesta correcta para cualquier reto (en el formato de las casillas de la interfaz).
 * Se usa en las pruebas automáticas para comprobar que todos los retos generados se pueden resolver.
 */
export function correctAnswer(ch: Challenge): ChallengeInput {
  switch (ch.kind) {
    case 'target': {
      const t = ch.target;
      let f = 2;
      while (t % f !== 0 || t / f < 2) f++;
      return [String(t - 1), '1', String(t + 1), '1', String(f), String(t / f)];
    }
    case 'decompose':
      return [...placeValueParts(ch.a).map((p) => String(p * ch.b)), String(ch.a * ch.b)];
    case 'expand':
      return placeValues(ch.n).map(String);
    case 'partial':
      return partialSteps(ch.expr).map((s) => String(s.value));
    case 'hidden': {
      const s = hiddenSolution(ch);
      return [String(s.min), String(s.max)];
    }
    case 'array':
      return [String(ch.rows), String(ch.cols), String(ch.rows * ch.cols)];
    case 'abacus':
      // En el reto abierto vale el número con el que se construyó (cumple la regla).
      return [String(Number(digitsOf(ch.n).join('')))];
    default:
      return [String(solutionValue(ch))];
  }
}
