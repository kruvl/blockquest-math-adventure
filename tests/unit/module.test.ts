import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/core/rng';
import { resolveLevel } from '../../src/mathematics/levels';
import { mathModule } from '../../src/mathematics/module';

describe('interfaz común de módulos educativos', () => {
  it('el módulo de matemáticas genera, valida y da pistas', () => {
    const ctx = { skill: 'addition' as const, level: resolveLevel(1), rng: createRng(3) };
    const ch = mathModule.generate(ctx);
    expect(mathModule.id).toBe('math');
    const wrong = mathModule.validate(ch, ['abc']);
    expect(wrong.correct).toBe(false);
    expect(mathModule.hints(ch).length).toBeGreaterThan(0);
    expect(mathModule.solution(ch).key).toBeTruthy();
    const similar = mathModule.generateSimilar(ch, ctx);
    expect(similar.skill).toBe('addition');
  });
});
