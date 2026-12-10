import { describe, expect, it } from 'vitest';
import { GameStore } from '../../src/game/store';
import { ChallengeSession } from '../../src/game/session';
import { MemoryStore } from '../../src/storage/storage';
import { WORLDS } from '../../src/worlds/definitions';
import { solutionValue } from '../../src/mathematics/validation';
import { placeValueParts } from '../../src/mathematics/arithmetic';
import type { Challenge } from '../../src/mathematics/types';

function solve(ch: Challenge): Array<string> {
  if (ch.kind === 'target') {
    let f = 2;
    while (ch.target % f !== 0) f++;
    return [String(ch.target - 1), '1', String(ch.target + 1), '1', String(f), String(ch.target / f)];
  }
  if (ch.kind === 'decompose') return [...placeValueParts(ch.a).map((p) => String(p * ch.b)), String(ch.a * ch.b)];
  return [String(solutionValue(ch))];
}

describe('ciclo completo de un mundo (sin 3D)', () => {
  it('explorar → resolver → recompensa → desbloquear → guardar y recuperar', () => {
    const kv = new MemoryStore();
    const store = new GameStore(kv, true, 123);
    const world = WORLDS.w1;
    store.enterWorld('w1');
    const rewards: string[] = [];
    store.events.on('reward', (r) => rewards.push(r.reason));

    expect(store.currentMission(world)).toBe('m1');
    expect(store.missionUnlocked(world, 'm2')).toBe(false);

    for (const station of world.stations) {
      for (const step of station.steps) {
        const ch = store.newChallenge(step.skill, { world, ...(step.kind ? { kind: step.kind } : {}) });
        const session = new ChallengeSession(ch);
        // Un error primero: no penaliza.
        session.submit(['99999']);
        const coinsBefore = store.data.wallet.coins;
        expect(session.submit(solve(ch)).correct).toBe(true);
        expect(store.data.wallet.coins).toBe(coinsBefore);
        store.recordOutcome(session.outcome(), 'adventure', 'w1');
        // Registrar dos veces el mismo ejercicio no duplica nada.
        store.recordOutcome(session.outcome(), 'adventure', 'w1');
      }
      store.completeStation(world, station.id);
      store.completeStation(world, station.id);
    }

    expect(store.data.worlds.w1.completed).toBe(true);
    expect(store.data.worlds.w2.unlocked).toBe(true);
    expect(store.data.history).toHaveLength(7); // 3 cofres + 3 pasos de reparación + portal
    // 6 ejercicios × 10 + portal (3 códigos × 10) + portal 30 + 3 misiones × 50 + mundo 100
    expect(store.data.wallet.coins).toBe(60 + 30 + 30 + 150 + 100);
    expect(rewards.filter((r) => r === 'mission')).toHaveLength(3);
    expect(rewards.filter((r) => r === 'world')).toHaveLength(1);
    expect(store.data.unlockedCharacters).toContain('pirate');
    expect(store.data.achievements.first_mission).toBeTruthy();

    // Recargar la página: el progreso sigue ahí.
    store.saveNow();
    const reloaded = new GameStore(kv, true, 1);
    expect(reloaded.hasProgress).toBe(true);
    expect(reloaded.data.worlds.w1.completed).toBe(true);
    expect(reloaded.data.wallet.coins).toBe(store.data.wallet.coins);

    // Volver a jugar: las estaciones se reinician, los hitos no se pagan otra vez.
    reloaded.enterWorld('w1');
    expect(reloaded.data.worlds.w1.stationsDone).toHaveLength(0);
    const coins = reloaded.data.wallet.coins;
    for (const station of world.stations) reloaded.completeStation(world, station.id);
    expect(reloaded.data.wallet.coins).toBe(coins);
  });

  it('las gemas se recogen una sola vez', () => {
    const store = new GameStore(new MemoryStore(), true, 1);
    expect(store.collectGem(WORLDS.w1, 0)).toBe(true);
    expect(store.collectGem(WORLDS.w1, 0)).toBe(false);
    expect(store.data.wallet.gems).toBe(1);
  });

  it('respeta los contenidos desactivados por el adulto', () => {
    const store = new GameStore(new MemoryStore(), true, 1);
    store.updatePedagogy({
      enabledSkills: { ...store.data.pedagogy.enabledSkills, subtraction: false, problems: false },
    });
    for (let i = 0; i < 50; i++) {
      expect(store.newChallenge('subtraction').skill).not.toBe('subtraction');
      expect(store.newChallenge('problems').skill).not.toBe('problems');
    }
  });

  it('el modo fácil y los mundos anteriores usan un nivel menor', () => {
    const store = new GameStore(new MemoryStore(), true, 1);
    store.data.skills.tables.level = 3;
    expect(store.levelFor('tables', WORLDS.w3).id).toBe(3);
    store.updateSettings({ easyMode: true });
    expect(store.levelFor('tables', WORLDS.w3).id).toBe(2);
    expect(store.levelFor('tables', WORLDS.w1).id).toBe(1);
  });

  it('w5 usa el nivel 5 solo si el adulto habilita las tres cifras', () => {
    const store = new GameStore(new MemoryStore(), true, 1);
    expect(store.worldLevel(WORLDS.w5)).toBe(4);
    store.updatePedagogy({ threeDigit: true, maxLevel: 5 });
    expect(store.worldLevel(WORLDS.w5)).toBe(5);
  });
});
