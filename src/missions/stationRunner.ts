import { audio } from '../audio/sfx';
import type { GameStore, StationResult } from '../game/store';
import { t } from '../i18n';
import type { Challenge } from '../mathematics/types';
import { ChallengeView } from '../ui/challengeView';
import type { StationDef, WorldDef } from '../worlds/definitions';

/**
 * Ejecuta los retos de una estación (cofre, reparación o portal). Lo comparten el
 * mundo 3D, el modo sentado y el modo sin WebGL: la lógica de misiones es una sola.
 */
const repairProgress = new Map<string, number>();

export interface StationCallbacks {
  /** Un paso del reto resuelto (index empieza en 0). */
  onStep?: (index: number, total: number) => void;
  /** Progreso de códigos del portal (0–3). */
  onCodes?: (n: number) => void;
  onComplete: (result: StationResult) => void;
  onClose?: () => void;
}

export function stepsDone(world: WorldDef, station: StationDef): number {
  return repairProgress.get(`${world.id}:${station.id}`) ?? 0;
}

export function resetStationProgress(world: WorldDef): void {
  for (const key of Array.from(repairProgress.keys())) if (key.startsWith(`${world.id}:`)) repairProgress.delete(key);
}

export function runStation(
  store: GameStore,
  world: WorldDef,
  station: StationDef,
  container: HTMLElement,
  cb: StationCallbacks,
): void {
  const key = `${world.id}:${station.id}`;
  const total = station.steps.length;

  const openStep = (index: number): void => {
    const step = station.steps[index];
    if (!step) return;
    const make = (): Challenge => store.newChallenge(step.skill, { world, ...(step.kind ? { kind: step.kind } : {}) });
    new ChallengeView({
      container,
      challenge: make(),
      reduceMotion: store.data.settings.reduceMotion,
      ...(total > 1 ? { stepLabel: t('challenge.step', { n: index + 1, total }) } : {}),
      onProgress: (n) => cb.onCodes?.(n),
      onSolutionShown: (outcome) => {
        store.recordOutcome(outcome, 'adventure', world.id, Date.now(), false);
        return store.newChallenge(outcome.challenge.skill, { world, kind: outcome.challenge.kind });
      },
      onSolved: (outcome) => {
        store.recordOutcome(outcome, 'adventure', world.id);
        audio.play('coin');
        const next = index + 1;
        repairProgress.set(key, next);
        cb.onStep?.(index, total);
        if (next < total) {
          openStep(next);
        } else {
          repairProgress.delete(key);
          const result = store.completeStation(world, station.id);
          cb.onComplete(result);
        }
      },
      onClose: () => cb.onClose?.(),
    });
  };

  openStep(Math.min(stepsDone(world, station), total - 1));
}
