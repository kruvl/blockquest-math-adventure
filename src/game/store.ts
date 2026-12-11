import { Emitter } from '../core/events';
import { createRng, type Rng } from '../core/rng';
import { earnedCharacters } from '../analytics/stats';
import { challengeSignature, defaultRep, generateChallenge } from '../mathematics/generator';
import type { NTFocus } from '../mathematics/numberTalks';
import { resolveLevel } from '../mathematics/levels';
import type { Challenge, ChallengeKind, LevelConfig, LevelId, Rep, Skill } from '../mathematics/types';
import { effectiveLevel, recordResult, usesCPA, type AdaptEvent } from '../progression/adaptive';
import { KNOWN_TAGS, practisesTag, recurrentTags, reinforcementFor, tableOf } from '../progression/misconceptions';
import type { ReinforceStep } from '../progression/misconceptions';
import { completeQuestDay, planQuest, SESSION_MINUTES, type QuestStep } from '../progression/quest';
import { ACHIEVEMENTS, checkAchievements, type AchievementDef } from '../rewards/achievements';
import { grantOnce, purchase, toggleEquip, type PurchaseResult } from '../rewards/economy';
import { LIMITS, defaultSave, sanitizeNickname, type Attempt, type SaveData, type Settings } from '../storage/schema';
import { clearSave, loadSave, writeSave, type KeyValueStore, type LoadResult } from '../storage/storage';
import { WORLDS, type WorldDef } from '../worlds/definitions';
import { REWARDS, WORLD_IDS, type CharacterId, type WorldId } from './catalog';
import type { SessionOutcome } from './session';

export interface RewardEvent {
  coins: number;
  gems: number;
  reason: 'exercise' | 'portal' | 'mission' | 'world' | 'gem' | 'quest' | 'perseverance';
}

export interface StoreEvents extends Record<string, unknown> {
  change: void;
  reward: RewardEvent;
  achievement: AchievementDef;
  character: CharacterId;
  adapt: AdaptEvent;
  saveError: void;
  /** Se sugiere un descanso (nunca se obliga). */
  breakTime: void;
}

export interface StationResult {
  missionCompleted: string | null;
  worldCompleted: boolean;
  unlockedWorld: WorldId | null;
}

/** Orden de reemplazo si el adulto desactiva una habilidad. */
const FALLBACK: Record<Skill, Skill[]> = {
  addition: ['subtraction', 'tables'],
  subtraction: ['addition', 'tables'],
  tables: ['addition', 'mul2x1'],
  mul2x1: ['tables', 'decomposition', 'addition'],
  decomposition: ['mul2x1', 'tables', 'addition'],
  target: ['target'],
  problems: ['addition', 'tables'],
  parity: ['addition', 'placeValue'],
  placeValue: ['decomposition', 'addition'],
  bigAddSub: ['addition', 'subtraction'],
  numberLine: ['addition', 'subtraction'],
  estimation: ['addition', 'bigAddSub'],
  arrays: ['tables', 'mul2x1'],
};

function today(now = Date.now()): string {
  const d = new Date(now);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Hecho de las tablas que trabaja un reto ("3x7"), si es una multiplicación de una cifra. */
export function factOf(ch: Challenge): string | null {
  let pair: [number, number];
  if ((ch.kind === 'result' || ch.kind === 'missing' || ch.kind === 'problem') && ch.expr.op === 'mul')
    pair = [ch.expr.a, ch.expr.b];
  else if (ch.kind === 'visual') pair = [ch.groups, ch.perGroup];
  else if (ch.kind === 'array') pair = [ch.rows, ch.cols];
  else return null;
  const [a, b] = pair;
  if (!tableOf(a, b)) return null;
  return `${Math.min(a, b)}x${Math.max(a, b)}`;
}

/**
 * Estado del juego: única fuente de verdad del progreso. Guarda automáticamente.
 */
export class GameStore {
  data: SaveData;
  readonly loadStatus: LoadResult['status'];
  readonly persistent: boolean;
  readonly events = new Emitter<StoreEvents>();
  rng: Rng;
  private recent: string[] = [];
  /** Tiempo activo en esta sesión (no se guarda) para sugerir descansos. */
  private sessionMs = 0;
  private breakSuggested = false;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private store: KeyValueStore,
    persistent = true,
    seed?: number,
  ) {
    const res = loadSave(store);
    this.data = res.data;
    this.loadStatus = res.status;
    this.persistent = persistent;
    this.rng = createRng(seed);
  }

  /** Hay progreso guardado (para mostrar "Continuar aventura"). */
  get hasProgress(): boolean {
    return this.data.history.length > 0 || WORLD_IDS.some((w) => this.data.worlds[w].visits > 0);
  }

  // ------------------------------------------------------------ guardado

  saveNow(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    if (!writeSave(this.store, this.data)) this.events.emit('saveError', undefined);
  }

  /** Guardado automático agrupado (evita escribir en cada fotograma). */
  scheduleSave(): void {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => this.saveNow(), 400);
  }

  private changed(immediate = false): void {
    if (immediate) this.saveNow();
    else this.scheduleSave();
    this.events.emit('change', undefined);
  }

  // ------------------------------------------------------------ niveles

  worldLevel(world: WorldDef): LevelId {
    if (world.id === 'w5' && this.data.pedagogy.threeDigit && this.data.pedagogy.maxLevel >= 5) return 5;
    return world.level;
  }

  /** Configuración matemática efectiva para una habilidad (y un mundo, si aplica). */
  levelFor(skill: Skill, world?: WorldDef): LevelConfig {
    const p = this.data.pedagogy;
    const worldLevel: LevelId = world ? this.worldLevel(world) : 5;
    const lvl = effectiveLevel(worldLevel, this.data.skills[skill].level, {
      adaptive: p.adaptive,
      maxLevel: p.maxLevel,
      easyMode: this.data.settings.easyMode,
    });
    return resolveLevel(lvl, p);
  }

  /** Sustituye habilidades desactivadas por el adulto. */
  resolveSkill(skill: Skill): Skill {
    const enabled = this.data.pedagogy.enabledSkills;
    if (enabled[skill]) return skill;
    for (const alt of FALLBACK[skill]) if (enabled[alt]) return alt;
    return 'addition';
  }

  /** Representación (concreta, visual o simbólica) para una habilidad Number Talks. */
  repFor(skill: Skill, level: LevelConfig, reinforce = false): Rep {
    const sp = this.data.skills[skill];
    let rep: number = this.data.pedagogy.adaptive && usesCPA(skill) ? sp.stage : defaultRep(level);
    // Más fácil o refuerzo: una representación más concreta.
    if (this.data.settings.easyMode || reinforce) rep -= 1;
    return Math.max(0, Math.min(2, rep)) as Rep;
  }

  newChallenge(
    skill: Skill,
    opts: { world?: WorldDef; kind?: ChallengeKind; focus?: NTFocus; reinforce?: boolean } = {},
  ): Challenge {
    const s = this.resolveSkill(skill);
    const kind = s === skill ? opts.kind : undefined;
    const level = this.levelFor(s, opts.world);
    const ch = generateChallenge(
      s,
      {
        level,
        rng: this.rng,
        recent: this.recent,
        rep: this.repFor(s, level, opts.reinforce),
        ...(opts.focus && s === skill ? { focus: opts.focus } : {}),
        ...(opts.world ? { theme: opts.world.theme } : {}),
      },
      kind,
      opts.world?.targets,
    );
    this.recent.push(challengeSignature(ch));
    if (this.recent.length > 30) this.recent.shift();
    return ch;
  }

  // ------------------------------------------------------------ ejercicios

  /** Registra un ejercicio terminado: historial, adaptación, actividad diaria y logros. */
  recordOutcome(
    out: SessionOutcome,
    mode: Attempt['mode'],
    world: WorldId | null,
    now = Date.now(),
    completed = true,
  ): void {
    const ch = out.challenge;
    const attempt: Attempt = {
      id: ch.id,
      ts: now,
      mode,
      world,
      skill: ch.skill,
      kind: ch.kind,
      level: ch.level,
      firstTry: out.firstTry,
      attempts: out.attempts,
      hints: out.hints,
      solutionShown: out.solutionShown,
      completed,
      activeMs: out.activeMs,
    };
    if (this.data.history.some((a) => a.id === attempt.id)) return; // evento duplicado
    this.data.history.push(attempt);
    if (this.data.history.length > LIMITS.history)
      this.data.history.splice(0, this.data.history.length - LIMITS.history);

    const ev = recordResult(this.data.skills[ch.skill], ch.skill, out.firstTry, {
      enabled: this.data.pedagogy.adaptive,
      maxLevel: this.data.pedagogy.maxLevel,
      now,
    });
    if (ev) {
      this.data.adaptLog.push(ev);
      if (this.data.adaptLog.length > LIMITS.adaptLog) this.data.adaptLog.shift();
      this.events.emit('adapt', ev);
    }
    this.trackLearning(out, now);

    const day = today(now);
    let entry = this.data.days.find((d) => d.day === day);
    if (!entry) {
      entry = { day, activeMs: 0, exercises: 0, firstTry: 0 };
      this.data.days.push(entry);
      if (this.data.days.length > LIMITS.days) this.data.days.shift();
    }
    entry.exercises += 1;
    entry.activeMs += out.activeMs;
    if (out.firstTry) entry.firstTry += 1;

    // Monedas por operación correcta (una sola vez por ejercicio).
    const coins = ch.kind === 'target' ? REWARDS.operation * 3 : REWARDS.operation;
    // Si se mostró la solución sin resolverlo, se registra (cuenta para la adaptación) pero no da monedas.
    if (completed && grantOnce(this.data, `ex:${ch.id}`, coins)) {
      this.events.emit('reward', { coins, gems: 0, reason: 'exercise' });
    }
    // Se premia perseverar: resolverlo tras equivocarse (sin ver la solución) da un extra.
    if (completed && !out.firstTry && !out.solutionShown && out.attempts >= 2) {
      if (grantOnce(this.data, `persist:${ch.id}`, REWARDS.perseverance)) {
        this.events.emit('reward', { coins: REWARDS.perseverance, gems: 0, reason: 'perseverance' });
      }
    }
    this.afterProgress();
    this.changed(true);
    this.sessionMs += out.activeMs;
    if (!this.breakSuggested && this.sessionMs >= SESSION_MINUTES * 60_000) {
      this.breakSuggested = true;
      this.events.emit('breakTime', undefined);
    }
  }

  /** Errores frecuentes y hechos de las tablas (para el refuerzo y el panel de adultos). */
  private trackLearning(out: SessionOutcome, now: number): void {
    const ch = out.challenge;
    for (const tag of out.tags) {
      if (!KNOWN_TAGS.includes(tag)) continue;
      const st = this.data.errorTags[tag] ?? { n: 0, last: 0 };
      st.n = Math.min(999, st.n + 1);
      st.last = now;
      this.data.errorTags[tag] = st;
    }
    // Practicar bien a la primera hace que un error deje de considerarse recurrente.
    if (out.firstTry) {
      for (const [tag, st] of Object.entries(this.data.errorTags)) {
        if (st.n > 0 && practisesTag(ch, tag)) st.n -= 1;
      }
    }
    const fact = factOf(ch);
    if (fact) {
      const f = this.data.facts[fact] ?? { ok: 0, err: 0 };
      if (out.firstTry) f.ok += 1;
      else f.err += 1;
      this.data.facts[fact] = f;
    }
  }

  /** Actividad de refuerzo del error recurrente más frecuente (o null si no hay). */
  reinforcement(): ReinforceStep | null {
    for (const tag of recurrentTags(this.data.errorTags)) {
      const r = reinforcementFor(tag);
      if (this.data.pedagogy.enabledSkills[r.skill]) return r;
    }
    return null;
  }

  /** Plan de la misión diaria (se genera al empezar). */
  planQuest(): QuestStep[] {
    return planQuest(this.data, this.rng);
  }

  /** ¿Ya se completó hoy la misión diaria? */
  questDoneToday(now = Date.now()): boolean {
    return this.data.quest.lastDay === today(now);
  }

  /** Marca la misión diaria como completada y entrega la recompensa (una vez al día). */
  completeQuest(now = Date.now()): boolean {
    const fresh = completeQuestDay(this.data, now);
    if (fresh && grantOnce(this.data, `quest:${today(now)}`, REWARDS.quest)) {
      this.events.emit('reward', { coins: REWARDS.quest, gems: 0, reason: 'quest' });
    }
    this.afterProgress();
    this.changed(true);
    return fresh;
  }

  /** Revisa logros y personajes después de cualquier progreso. */
  private afterProgress(): void {
    for (const a of checkAchievements(this.data)) this.events.emit('achievement', a);
    for (const c of earnedCharacters(this.data)) {
      if (!this.data.unlockedCharacters.includes(c)) {
        this.data.unlockedCharacters.push(c);
        this.events.emit('character', c);
      }
    }
  }

  // ------------------------------------------------------------ mundos y misiones

  isWorldAvailable(id: WorldId): boolean {
    return this.data.worlds[id].unlocked && this.data.pedagogy.worldsEnabled[id];
  }

  enterWorld(id: WorldId): void {
    const w = this.data.worlds[id];
    w.visits += 1;
    // Si el mundo ya se completó, se puede volver a jugar: las estaciones se reinician
    // pero las recompensas de misiones y mundo no se entregan dos veces.
    if (w.completed && w.stationsDone.length >= WORLDS[id].stations.length) w.stationsDone = [];
    this.afterProgress();
    this.changed(true);
  }

  missionUnlocked(world: WorldDef, missionId: string): boolean {
    const m = world.missions.find((x) => x.id === missionId);
    if (!m?.requires) return true;
    return this.missionDoneInVisit(world, m.requires);
  }

  missionDoneInVisit(world: WorldDef, missionId: string): boolean {
    const m = world.missions.find((x) => x.id === missionId);
    if (!m) return false;
    const done = this.data.worlds[world.id].stationsDone;
    return m.stations.every((s) => done.includes(s));
  }

  /** Misión activa (la primera sin terminar en esta visita). */
  currentMission(world: WorldDef): string | null {
    for (const m of world.missions) if (!this.missionDoneInVisit(world, m.id)) return m.id;
    return null;
  }

  completeStation(world: WorldDef, stationId: string): StationResult {
    const wp = this.data.worlds[world.id];
    const result: StationResult = { missionCompleted: null, worldCompleted: false, unlockedWorld: null };
    if (wp.stationsDone.includes(stationId)) return result;
    wp.stationsDone.push(stationId);
    const station = world.stations.find((s) => s.id === stationId);
    if (station?.type === 'portal' && grantOnce(this.data, `portal:${world.id}`, REWARDS.portal)) {
      this.events.emit('reward', { coins: REWARDS.portal, gems: 0, reason: 'portal' });
    }
    for (const m of world.missions) {
      if (!m.stations.includes(stationId) || !this.missionDoneInVisit(world, m.id)) continue;
      result.missionCompleted = m.id;
      if (!wp.missionsDone.includes(m.id)) wp.missionsDone.push(m.id);
      if (grantOnce(this.data, `mission:${world.id}:${m.id}`, REWARDS.mission)) {
        this.events.emit('reward', { coins: REWARDS.mission, gems: 0, reason: 'mission' });
      }
    }
    if (world.missions.every((m) => this.missionDoneInVisit(world, m.id))) {
      result.worldCompleted = true;
      wp.completed = true;
      if (grantOnce(this.data, `world:${world.id}`, REWARDS.world)) {
        this.events.emit('reward', { coins: REWARDS.world, gems: 0, reason: 'world' });
      }
      const idx = WORLD_IDS.indexOf(world.id);
      const next = WORLD_IDS[idx + 1];
      if (next && !this.data.worlds[next].unlocked) {
        this.data.worlds[next].unlocked = true;
        result.unlockedWorld = next;
      }
    }
    this.afterProgress();
    this.changed(true);
    return result;
  }

  collectGem(world: WorldDef, index: number): boolean {
    const wp = this.data.worlds[world.id];
    if (wp.gemsFound.includes(index)) return false;
    wp.gemsFound.push(index);
    if (grantOnce(this.data, `gem:${world.id}:${index}`, 0, REWARDS.gem)) {
      this.events.emit('reward', { coins: 0, gems: REWARDS.gem, reason: 'gem' });
    }
    this.afterProgress();
    this.changed();
    return true;
  }

  /** Estrellas de un mundo: una por misión completada alguna vez. */
  stars(id: WorldId): number {
    return this.data.worlds[id].missionsDone.length;
  }

  // ------------------------------------------------------------ perfil y tienda

  buy(itemId: string): PurchaseResult {
    const r = purchase(this.data, itemId);
    if (r === 'ok') {
      toggleEquip(this.data, itemId);
      this.changed(true);
    }
    return r;
  }

  equip(itemId: string): void {
    if (toggleEquip(this.data, itemId)) this.changed();
  }

  selectCharacter(id: CharacterId): boolean {
    if (!this.data.unlockedCharacters.includes(id)) return false;
    this.data.profile.character = id;
    this.changed();
    return true;
  }

  setNickname(name: string): void {
    this.data.profile.nickname = sanitizeNickname(name);
    this.changed();
  }

  updateSettings(patch: Partial<Settings>): void {
    Object.assign(this.data.settings, patch);
    this.changed();
  }

  updatePedagogy(patch: Partial<SaveData['pedagogy']>): void {
    Object.assign(this.data.pedagogy, patch);
    this.data.pedagogy.enabledSkills.target = true;
    this.data.pedagogy.worldsEnabled.w1 = true;
    if (patch.initialLevel) {
      // Cambiar el nivel inicial reinicia el punto de partida de todas las habilidades.
      for (const s of Object.keys(this.data.skills) as Skill[]) {
        this.data.skills[s].level = patch.initialLevel;
        this.data.skills[s].current = [];
        this.data.skills[s].strongBlocks = 0;
      }
    }
    this.changed();
  }

  /** Sustituye todo el progreso por un archivo importado (ya validado). */
  replaceData(data: SaveData): void {
    this.data = data;
    this.afterProgress();
    this.changed(true);
  }

  /** Reinicia el progreso (el adulto lo confirma explícitamente). */
  resetAll(): void {
    clearSave(this.store);
    const fresh = defaultSave();
    // Se mantienen idioma y preferencias de accesibilidad para no sorprender al jugador.
    fresh.settings = { ...this.data.settings, tutorialDone: false, parentPin: this.data.settings.parentPin };
    this.data = fresh;
    this.changed(true);
  }

  achievementsList(): Array<{ def: AchievementDef; unlocked: boolean; progress: number }> {
    return ACHIEVEMENTS.map((def) => ({
      def,
      unlocked: Boolean(this.data.achievements[def.id]),
      progress: Math.min(def.goal, def.progress(this.data)),
    }));
  }
}
