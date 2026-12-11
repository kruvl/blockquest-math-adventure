import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/core/rng';
import { GameStore } from '../../src/game/store';
import { ChallengeSession } from '../../src/game/session';
import { esCO } from '../../src/i18n/es-CO';
import { enGB } from '../../src/i18n/en-GB';
import { correctAnswer } from '../../src/mathematics/answers';
import { generateChallenge, KINDS_BY_SKILL } from '../../src/mathematics/generator';
import { derivedFactHint, getHints, getSolution } from '../../src/mathematics/hints';
import { resolveLevel } from '../../src/mathematics/levels';
import { gapJumps } from '../../src/mathematics/ntHints';
import {
  beadsOk,
  digitSum,
  estimateSolution,
  hiddenSolution,
  jumpTarget,
  needsBorrow,
  needsCarry,
  NT_LEVELS,
  partialSteps,
} from '../../src/mathematics/numberTalks';
import { NT_SKILLS, type Challenge, type LevelId, type Rep } from '../../src/mathematics/types';
import { validateChallenge } from '../../src/mathematics/validation';
import { newSkillProgress, recordResult } from '../../src/progression/adaptive';
import { diagnose, reinforcementFor, swapSubtraction } from '../../src/progression/misconceptions';
import { planQuest } from '../../src/progression/quest';
import { migrate } from '../../src/storage/migrations';
import { defaultSave, sanitizeSave, SCHEMA_VERSION } from '../../src/storage/schema';
import { MemoryStore } from '../../src/storage/storage';
import { computeCompetencies, weeklyEvolution } from '../../src/analytics/stats';

const LEVELS: LevelId[] = [1, 2, 3, 4, 5];
const REPS: Rep[] = [0, 1, 2];

/** Comprueba que un reto Number Talks respeta sus límites matemáticos. */
function checkNT(ch: Challenge, lvl: LevelId): void {
  const cfg = NT_LEVELS[lvl];
  switch (ch.kind) {
    case 'parity':
      if (ch.mode === 'classify') expect(ch.n).toBeGreaterThanOrEqual(5);
      if (ch.mode === 'neighbours') expect(ch.a + 1 === ch.n && ch.b - 1 === ch.n).toBe(true);
      break;
    case 'abacus':
      expect(String(ch.n).length).toBeLessThanOrEqual(ch.columns);
      expect(ch.n).toBeLessThanOrEqual(cfg.placeMax);
      if (ch.mode === 'beads') {
        expect(ch.beads).toBeDefined();
        if (ch.beads) {
          expect(beadsOk(ch.n, ch.beads)).toBe(true);
          expect(ch.beads.count).toBe(digitSum(ch.n));
        }
      }
      break;
    case 'expand':
      expect(ch.n).toBeGreaterThanOrEqual(100);
      expect(ch.n).toBeLessThanOrEqual(cfg.placeMax);
      break;
    case 'partial': {
      const { a, b, op } = ch.expr;
      const result = op === 'add' ? a + b : a - b;
      expect(result).toBeGreaterThan(0);
      expect(result).toBeLessThanOrEqual(9999);
      if (!cfg.regroup) expect(op === 'add' ? needsCarry(a, b) : needsBorrow(a, b)).toBe(false);
      const steps = partialSteps(ch.expr);
      expect(steps[steps.length - 1]?.value).toBe(result);
      break;
    }
    case 'jump': {
      const end = jumpTarget(ch);
      expect(end).toBeGreaterThanOrEqual(0);
      expect(end).toBeLessThanOrEqual(cfg.lineMax);
      expect(ch.delta).toBeLessThanOrEqual(cfg.lineDeltaMax);
      expect(ch.delta).toBeGreaterThan(0);
      break;
    }
    case 'estimate': {
      const idx = estimateSolution(ch);
      expect(idx).toBeGreaterThanOrEqual(0);
      expect(idx).toBeLessThan(ch.segments);
      break;
    }
    case 'hidden': {
      const s = hiddenSolution(ch);
      expect(s.min).toBeGreaterThanOrEqual(0);
      expect(s.max).toBeGreaterThanOrEqual(s.min);
      expect(ch.a.filter((d) => d === null).length + ch.b.filter((d) => d === null).length).toBe(cfg.hiddenCount);
      expect(ch.a[0]).not.toBeNull();
      expect(ch.b[0]).not.toBeNull();
      break;
    }
    case 'array':
      expect(ch.rows).toBeGreaterThanOrEqual(2);
      expect(ch.cols).toBeGreaterThanOrEqual(2);
      expect(ch.rows).toBeLessThanOrEqual(10);
      expect(ch.cols).toBeLessThanOrEqual(10);
      expect(ch.mode).toBe(ch.rep === 0 ? 'shade' : 'count');
      break;
    default:
      break;
  }
}

describe('actividades Number Talks', () => {
  it('miles de retos por nivel y representación: válidos, resolubles y con pistas en los dos idiomas', () => {
    const rng = createRng(77);
    let count = 0;
    for (const lvl of LEVELS) {
      const level = resolveLevel(lvl);
      for (const rep of REPS) {
        for (const skill of NT_SKILLS) {
          for (const kind of KINDS_BY_SKILL[skill]) {
            for (let i = 0; i < 40; i++) {
              const ch = generateChallenge(skill, { level, rng, rep }, kind);
              checkNT(ch, lvl);
              expect(validateChallenge(ch, correctAnswer(ch)).correct, JSON.stringify(ch)).toBe(true);
              // Una respuesta claramente equivocada nunca se acepta.
              expect(validateChallenge(ch, ['99999', '99999', '99999', '99999', '99999']).correct).toBe(false);
              const hints = getHints(ch);
              expect(hints).toHaveLength(3);
              for (const h of [...hints, getSolution(ch)]) {
                expect(esCO, h.key).toHaveProperty(h.key);
                expect(enGB, h.key).toHaveProperty(h.key);
              }
              count++;
            }
          }
        }
      }
    }
    expect(count).toBeGreaterThan(5000);
  });

  it('descompone sumas y restas como en el cuaderno', () => {
    expect(partialSteps({ op: 'add', a: 2315, b: 1632 }).map((s) => s.value)).toEqual([3000, 900, 40, 7, 3947]);
    expect(partialSteps({ op: 'sub', a: 5274, b: 2153 }).map((s) => s.value)).toEqual([3274, 3174, 3124, 3121]);
    // Con reagrupación, las partes pueden pasar de 10 (se juntan al final).
    expect(partialSteps({ op: 'add', a: 1234, b: 166 }).map((s) => s.value)).toEqual([1000, 300, 90, 10, 1400]);
  });

  it('dígitos ocultos: menor y mayor resultado posibles', () => {
    const ch: Challenge = {
      kind: 'hidden',
      id: 'x',
      skill: 'estimation',
      level: 2,
      rep: 1,
      op: 'add',
      a: [3, null, 4],
      b: [2, 5, 7],
    };
    expect(hiddenSolution(ch)).toEqual({ min: 304 + 257, max: 394 + 257 });
    const sub: Challenge = { ...ch, op: 'sub', a: [8, null, 0], b: [1, null, 5] };
    expect(hiddenSolution(sub)).toEqual({ min: 800 - 195, max: 890 - 105 });
  });

  it('el reto abierto del ábaco acepta cualquier número que cumpla la regla', () => {
    const ch: Challenge = {
      kind: 'abacus',
      id: 'x',
      skill: 'placeValue',
      level: 4,
      rep: 2,
      mode: 'beads',
      n: 2343,
      columns: 4,
      beads: { count: 12, min: 2000, max: 2999, parity: 'any' },
    };
    expect(validateChallenge(ch, ['2343']).correct).toBe(true);
    expect(validateChallenge(ch, ['2910']).correct).toBe(true); // otra respuesta válida
    expect(validateChallenge(ch, ['2911']).correct).toBe(false); // 13 cuentas
    expect(validateChallenge(ch, ['3900']).correct).toBe(false); // fuera del rango
  });

  it('filas × columnas: al contar vale cualquier orden; al colorear, las filas son filas', () => {
    const count: Challenge = {
      kind: 'array',
      id: 'x',
      skill: 'arrays',
      level: 2,
      rep: 1,
      mode: 'count',
      rows: 3,
      cols: 8,
    };
    expect(validateChallenge(count, ['3', '8', '24']).correct).toBe(true);
    expect(validateChallenge(count, ['8', '3', '24']).correct).toBe(true);
    const shade: Challenge = { ...count, rep: 0, mode: 'shade' };
    expect(validateChallenge(shade, ['8', '3', '24']).correct).toBe(false);
    expect(diagnose(shade, ['8', '3', '24'])).toContain('arrays');
  });

  it('saltos amables para "¿cuánto falta?" en la recta', () => {
    expect(gapJumps(435, 490)).toEqual([5, 50]);
    expect(gapJumps(4356, 4900)).toEqual([4, 40, 500]);
  });

  it('estrategias de tablas relacionadas (el 6 es el doble del 3)', () => {
    expect(derivedFactHint(6, 7)?.key).toBe('hint.mul.double');
    expect(derivedFactHint(6, 7)?.params.half).toBe(21);
    expect(derivedFactHint(9, 7)?.key).toBe('hint.mul.nine');
    expect(derivedFactHint(3, 7)).toBeNull();
  });
});

describe('errores frecuentes', () => {
  const res = (op: 'add' | 'sub' | 'mul', a: number, b: number): Challenge => ({
    kind: 'result',
    id: 'x',
    skill: op === 'mul' ? 'tables' : 'bigAddSub',
    level: 3,
    expr: { op, a, b },
  });
  it('reconoce las concepciones erróneas típicas', () => {
    expect(swapSubtraction(52, 17)).toBe(45);
    expect(diagnose(res('sub', 52, 17), ['45'])).toContain('subSwap');
    expect(diagnose(res('add', 478, 245), ['623'])).toContain('regroup'); // olvidó una llevada
    expect(diagnose(res('mul', 6, 7), ['40'])).toEqual(['table6']);
    const abacus: Challenge = {
      kind: 'abacus',
      id: 'x',
      skill: 'placeValue',
      level: 1,
      rep: 1,
      mode: 'read',
      n: 708,
      columns: 3,
    };
    expect(diagnose(abacus, ['78'])).toEqual(['placeValue']);
    const parity: Challenge = {
      kind: 'parity',
      id: 'x',
      skill: 'parity',
      level: 2,
      rep: 1,
      mode: 'sum',
      n: 0,
      a: 35,
      b: 47,
    };
    expect(diagnose(parity, ['1'])).toEqual(['parityRule']);
    expect(diagnose(res('add', 478, 245), ['723'])).toEqual([]); // correcto: sin etiquetas
  });

  it('cada error tiene una actividad de refuerzo', () => {
    expect(reinforcementFor('regroup')).toMatchObject({ skill: 'bigAddSub', kind: 'partial' });
    expect(reinforcementFor('table6')).toMatchObject({ skill: 'arrays', focus: { table: 6 } });
    expect(reinforcementFor('placeValue').focus?.zero).toBe(true);
  });

  it('el juego registra errores, propone refuerzo y deja de hacerlo al practicar bien', () => {
    const store = new GameStore(new MemoryStore(), true, 5);
    for (let i = 0; i < 2; i++) {
      const ch = store.newChallenge('bigAddSub', { kind: 'result' });
      const s = new ChallengeSession(ch);
      if (ch.kind !== 'result') throw new Error('kind');
      const wrong = ch.expr.op === 'add' ? ch.expr.a + ch.expr.b + 10 : ch.expr.a - ch.expr.b + 10;
      s.submit([String(wrong)]);
      s.submit(correctAnswer(ch));
      store.recordOutcome(s.outcome(), 'training', null);
    }
    expect(store.data.errorTags.regroup?.n).toBe(2);
    const r = store.reinforcement();
    expect(r).toMatchObject({ skill: 'bigAddSub', kind: 'partial' });
    // El reto de refuerzo es más concreto que la etapa actual y obliga a reagrupar.
    const ch = store.newChallenge(r!.skill, { kind: r!.kind!, focus: r!.focus!, reinforce: true });
    expect(ch.kind).toBe('partial');
    if (ch.kind === 'partial') {
      const { a, b, op } = ch.expr;
      expect(op === 'add' ? needsCarry(a, b) : needsBorrow(a, b)).toBe(true);
    }
    const s = new ChallengeSession(ch);
    s.submit(correctAnswer(ch));
    store.recordOutcome(s.outcome(), 'training', null);
    expect(store.data.errorTags.regroup?.n).toBe(1);
    expect(store.reinforcement()).toBeNull();
  });

  it('registra los hechos de las tablas', () => {
    const store = new GameStore(new MemoryStore(), true, 9);
    const ch: Challenge = { kind: 'result', id: 'f1', skill: 'tables', level: 2, expr: { op: 'mul', a: 7, b: 6 } };
    const s = new ChallengeSession(ch);
    s.submit(['42']);
    store.recordOutcome(s.outcome(), 'training', null);
    expect(store.data.facts['6x7']).toEqual({ ok: 1, err: 0 });
  });
});

describe('progresión concreto → visual → simbólico', () => {
  const opts = { enabled: true, maxLevel: 4 as LevelId, now: 1 };
  const block = (p: ReturnType<typeof newSkillProgress>, ok: boolean) => {
    let ev = null;
    for (let i = 0; i < 5; i++) ev = recordResult(p, 'numberLine', ok, opts);
    return ev;
  };
  it('avanza de representación antes de subir de nivel, y vuelve atrás si hace falta', () => {
    const p = newSkillProgress(1, 'numberLine');
    expect(p.stage).toBe(0);
    expect(block(p, true)?.decision).toBe('advanceRep');
    expect(p.stage).toBe(1);
    block(p, true);
    expect(p.stage).toBe(2);
    expect(block(p, true)?.decision).toBe('keep');
    expect(block(p, true)?.decision).toBe('promote');
    expect(p.level).toBe(2);
    expect(p.stage).toBe(1); // números nuevos: vuelve a apoyarse en dibujos
    expect(block(p, false)?.decision).toBe('supportRep');
    expect(p.stage).toBe(0);
    expect(block(p, false)?.decision).toBe('support');
    expect(p.level).toBe(1);
  });
  it('las habilidades de siempre no cambian su regla', () => {
    const p = newSkillProgress(1, 'addition');
    expect(p.stage).toBe(2);
    for (let i = 0; i < 10; i++) recordResult(p, 'addition', true, opts);
    expect(p.level).toBe(2);
  });
  it('el juego usa la etapa de la habilidad para elegir la representación', () => {
    const store = new GameStore(new MemoryStore(), true, 3);
    expect(store.newChallenge('arrays')).toMatchObject({ kind: 'array', rep: 0, mode: 'shade' });
    store.data.skills.arrays.stage = 1;
    expect(store.newChallenge('arrays')).toMatchObject({ rep: 1, mode: 'count' });
  });
});

describe('misión diaria', () => {
  it('es corta, empieza con calentamiento, incluye tablas del 3 y del 6 y termina construyendo', () => {
    const save = defaultSave();
    save.errorTags = { table6: { n: 3, last: 1 } };
    const plan = planQuest(save, createRng(4));
    expect(plan).toHaveLength(7);
    expect(plan[0]?.reason).toBe('warmup');
    expect(plan[plan.length - 1]).toMatchObject({ skill: 'target', reason: 'build' });
    expect(plan.some((s) => s.reason === 'tables' && [3, 6].includes(s.focus?.table ?? 0))).toBe(true);
    expect(plan.some((s) => s.reason === 'reinforce')).toBe(true);
  });
  it('la recompensa se entrega una vez al día y la racha crece en días seguidos', () => {
    const store = new GameStore(new MemoryStore(), true, 1);
    const day1 = new Date(2026, 11, 10, 17).getTime();
    expect(store.completeQuest(day1)).toBe(true);
    const coins = store.data.wallet.coins;
    expect(coins).toBe(60);
    expect(store.completeQuest(day1 + 3600_000)).toBe(false);
    expect(store.data.wallet.coins).toBe(coins);
    store.completeQuest(day1 + 86_400_000);
    expect(store.data.quest.streak).toBe(2);
    expect(store.data.quest.completed).toBe(2);
  });
});

describe('progreso guardado (migración v2 → v3)', () => {
  const v2 = {
    schemaVersion: 2,
    createdAt: 1,
    updatedAt: 2,
    profile: { nickname: 'Beto', character: 'pirate', outfit: {} },
    settings: { language: 'es-CO', challengeLanguage: 'ui', tutorialDone: true },
    wallet: { coins: 345, gems: 4, totalEarned: 500 },
    unlockedCharacters: ['explorer', 'pirate'],
    worlds: {
      w1: {
        unlocked: true,
        completed: true,
        stationsDone: [],
        missionsDone: ['m1', 'm2', 'm3'],
        gemsFound: [0],
        visits: 3,
      },
    },
    skills: { addition: { level: 3, current: [true], strongBlocks: 1, blocks: 4 } },
    history: [
      {
        id: 'a',
        ts: 10,
        mode: 'adventure',
        world: 'w1',
        skill: 'addition',
        kind: 'result',
        level: 3,
        firstTry: true,
        attempts: 1,
        hints: 0,
        solutionShown: false,
        completed: true,
        activeMs: 5000,
      },
    ],
    ledger: ['world:w1'],
  };
  it('conserva monedas, mundos, historial y niveles, y añade lo nuevo', () => {
    const data = sanitizeSave(migrate(v2));
    expect(data.schemaVersion).toBe(SCHEMA_VERSION);
    expect(SCHEMA_VERSION).toBe(3);
    expect(data.wallet.coins).toBe(345);
    expect(data.profile.character).toBe('pirate');
    expect(data.worlds.w1.completed).toBe(true);
    expect(data.worlds.w2.unlocked).toBe(true);
    expect(data.history).toHaveLength(1);
    expect(data.skills.addition.level).toBe(3);
    expect(data.skills.addition.stage).toBe(2);
    expect(data.skills.numberLine.stage).toBe(0);
    expect(data.ledger).toContain('world:w1');
    expect(data.errorTags).toEqual({});
    expect(data.facts).toEqual({});
    expect(data.quest).toEqual({ lastDay: null, streak: 0, completed: 0 });
    // Retos en inglés británico con ayuda en español.
    expect(data.settings.challengeLanguage).toBe('en-GB');
    expect(data.settings.tutorialDone).toBe(true);
  });
  it('respeta un idioma de retos elegido antes', () => {
    const data = sanitizeSave(migrate({ ...v2, settings: { language: 'es-CO', challengeLanguage: 'es-CO' } }));
    expect(data.settings.challengeLanguage).toBe('es-CO');
  });
  it('descarta datos nuevos inválidos', () => {
    const data = sanitizeSave({
      ...defaultSave(),
      errorTags: { regroup: { n: 3, last: 5 }, '<script>': { n: 1, last: 1 } },
      facts: { '6x7': { ok: 2, err: 1 }, hack: { ok: 1, err: 1 } },
      quest: { lastDay: 'yesterday', streak: -4, completed: 2 },
    });
    expect(Object.keys(data.errorTags)).toEqual(['regroup']);
    expect(Object.keys(data.facts)).toEqual(['6x7']);
    expect(data.quest).toEqual({ lastDay: null, streak: 0, completed: 2 });
  });
});

describe('panel para adultos: competencias', () => {
  it('distingue competencias dominadas, en progreso, a reforzar y sin empezar', () => {
    const save = defaultSave();
    const add = (skill: 'parity' | 'numberLine', firstTry: boolean, i: number) =>
      save.history.push({
        id: `${skill}${i}`,
        ts: new Date(2026, 11, 1 + (i % 7)).getTime(),
        mode: 'training',
        world: null,
        skill,
        kind: skill === 'parity' ? 'parity' : 'jump',
        level: 2,
        firstTry,
        attempts: firstTry ? 1 : 2,
        hints: 0,
        solutionShown: false,
        completed: true,
        activeMs: 1000,
      });
    for (let i = 0; i < 10; i++) add('parity', true, i);
    for (let i = 0; i < 10; i++) add('numberLine', i % 2 === 0, i);
    save.errorTags = { table6: { n: 2, last: 1 } };
    save.facts = { '6x7': { ok: 1, err: 3 } };
    const comps = Object.fromEntries(computeCompetencies(save).map((c) => [c.id, c.status]));
    expect(comps.parity).toBe('mastered');
    expect(comps.numberLine).toBe('reinforce');
    expect(comps.tables36).toBe('reinforce');
    expect(comps.arrays).toBe('new');
    expect(weeklyEvolution(save).length).toBeGreaterThan(0);
  });
});
