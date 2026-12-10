import type { EducationalModule } from '../core/educationalChallenge';
import { generateChallenge, generateSimilar, type GenContext } from './generator';
import { getHints, getSolution } from './hints';
import type { Challenge, Skill } from './types';
import { validateChallenge } from './validation';

export interface MathModuleContext extends GenContext {
  skill: Skill;
}

/** El motor matemático expuesto con la interfaz común de módulos educativos. */
export const mathModule: EducationalModule<Challenge, MathModuleContext> = {
  id: 'math',
  generate: (ctx) => generateChallenge(ctx.skill, ctx),
  generateSimilar: (ch, ctx) => generateSimilar(ch, ctx),
  validate: (ch, input) => {
    const r = validateChallenge(ch, input);
    return { correct: r.correct, fields: r.fields.map((f) => f.correct) };
  },
  hints: (ch) => getHints(ch).map(({ key, params }) => ({ key, params })),
  solution: (ch) => {
    const { key, params } = getSolution(ch);
    return { key, params };
  },
};
