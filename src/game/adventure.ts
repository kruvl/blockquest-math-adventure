import * as THREE from 'three';
import { audio } from '../audio/sfx';
import { Avatar } from '../characters/avatar';
import { Input } from '../controls/input';
import { Engine, QUALITY } from '../engine/renderer';
import type { Body } from '../engine/physics';
import { t } from '../i18n';
import { resetStationProgress, runStation, stepsDone } from '../missions/stationRunner';
import { h } from '../ui/dom';
import { Hud } from '../ui/hud';
import { showModal } from '../ui/modal';
import { buildWorld, type BuiltWorld, type StationVisual } from '../world/builder';
import { WORLDS, type WorldDef } from '../worlds/definitions';
import { CHARACTERS, WORLD_IDS, type WorldId } from './catalog';
import type { GameStore, StationResult } from './store';

export interface AdventureHost {
  store: GameStore;
  container: HTMLElement;
  exitToMenu: () => void;
  openSettings: (onClose: () => void) => void;
  openSeated: (world: WorldId) => void;
  startWorld: (world: WorldId) => void;
}

type Target =
  | { kind: 'station'; v: StationVisual; dist: number }
  | { kind: 'guide'; dist: number }
  | { kind: 'enter'; v: StationVisual; dist: number };

const SPEED = 6.5;
const JUMP = 9.5;

/**
 * Controlador del modo aventura 3D: une motor, mundo, personaje, controles, HUD y misiones.
 */
export class Adventure {
  private engine: Engine;
  private world: WorldDef;
  private built: BuiltWorld;
  private avatar: Avatar;
  private input: Input;
  private hud: Hud;
  private body: Body;
  private yaw = 0;
  private pitch = 0.42;
  private camDist = 8;
  private busy = false;
  private paused = false;
  private target: Target | null = null;
  private completedShown = false;
  private tutorial: { step: number; el: HTMLElement } | null = null;
  private unsubs: Array<() => void> = [];
  private layer: HTMLDivElement;
  private camPos = new THREE.Vector3();
  private lookAt = new THREE.Vector3();
  private stepTimer = 0;

  constructor(
    private host: AdventureHost,
    worldId: WorldId,
  ) {
    const store = host.store;
    this.world = WORLDS[worldId];
    store.enterWorld(worldId);
    if (store.data.worlds[worldId].stationsDone.length === 0) resetStationProgress(this.world);

    this.layer = h('div', { class: 'game-layer', role: 'application', 'aria-label': t('a11y.game') });
    host.container.appendChild(this.layer);
    const settings = store.data.settings;
    this.engine = new Engine(this.layer, settings.graphics);
    this.built = buildWorld(this.world, this.engine.scene, QUALITY[settings.graphics].shadowMap);

    this.avatar = new Avatar({ character: store.data.profile.character, outfit: store.data.profile.outfit });
    this.engine.scene.add(this.avatar.root);
    const [sx, sy, sz] = this.world.spawn;
    this.body = { x: sx, y: sy, z: sz, vx: 0, vy: 0, vz: 0, grounded: false, groundTag: 'start' };

    this.input = new Input(this.layer, {
      joystick: t('a11y.joystick'),
      camera: t('a11y.camera'),
      jump: t('hud.jump'),
      interact: t('hud.interact'),
      pause: t('hud.pause'),
    });
    this.input.sensitivity = settings.cameraSensitivity;
    this.input.onPause = () => (this.paused ? null : this.pause());
    this.input.onActivity = (k) => this.tutorialProgress(k);

    this.hud = new Hud(this.layer);
    this.hud.pauseBtn.addEventListener('click', () => this.pause());
    this.hud.helpBtn.addEventListener('click', () => this.showHelp());
    this.hud.onPromptClick = () => this.interact();
    this.hud.update(store, this.world);

    this.restoreState();
    this.bindStoreEvents();
    this.camPos.set(sx, sy + 4, sz + 8);
    this.engine.onFrame((dt, el) => this.frame(dt, el));
    this.engine.start();
    audio.startMusic();

    if (worldId === 'w1' && !settings.tutorialDone) this.startTutorial();
    else this.hud.toast(t(`world.${worldId}.name`), 'big', 2400);

    if (new URLSearchParams(location.search).has('e2e')) this.exposeTestHooks();
  }

  // ------------------------------------------------------------ estado inicial

  private restoreState(): void {
    const wp = this.host.store.data.worlds[this.world.id];
    for (const v of this.built.stations.values()) {
      const done = wp.stationsDone.includes(v.def.id);
      if (v.chest && done) v.chest.open(false);
      if (v.toolbox) {
        v.toolbox.done = done;
        this.built.setBridge(done ? 1 : stepsDone(this.world, v.def) / v.def.steps.length, false);
      }
      if (v.portal && done) v.portal.activate();
    }
    for (const g of this.built.gems) {
      if (wp.gemsFound.includes(g.index)) {
        g.collected = true;
        g.mesh.visible = false;
      }
    }
  }

  private bindStoreEvents(): void {
    const store = this.host.store;
    this.unsubs.push(
      store.events.on('reward', (r) => {
        if (r.coins > 0) this.hud.toast(t('reward.coins', { n: r.coins }), 'reward');
        if (r.gems > 0) this.hud.toast(t('reward.gem', { n: r.gems }), 'reward');
        if (r.reason === 'mission') this.hud.toast(t('reward.mission'), 'big');
        this.hud.update(store, this.world);
      }),
      store.events.on('achievement', (a) => {
        this.hud.toast(`${a.icon} ${t('reward.achievement', { name: t(`achievement.${a.id}.title`) })}`, 'big', 3500);
        audio.play('celebrate');
      }),
      store.events.on('character', (c) =>
        this.hud.toast(t('reward.character', { name: t(`character.${c}`) }), 'big', 3500),
      ),
      store.events.on('adapt', (e) => {
        if (e.decision === 'promote' && e.to !== e.from) this.hud.toast(t('feedback.adaptUp'), 'info', 3000);
      }),
      store.events.on('change', () => this.hud.update(store, this.world)),
    );
  }

  // ------------------------------------------------------------ bucle

  private frame(dt: number, elapsed: number): void {
    const store = this.host.store;
    const rm = store.data.settings.reduceMotion;
    this.built.update(dt, elapsed, rm);
    if (!this.paused && !this.busy) this.simulate(dt);
    else {
      this.body.vx = 0;
      this.body.vz = 0;
      this.avatar.anim = 'idle';
    }
    this.avatar.root.position.set(this.body.x, this.body.y, this.body.z);
    this.avatar.update(dt, rm);
    this.updateCamera(dt);
    this.updateBeacon();
    this.hud.setFps(new URLSearchParams(location.search).has('fps') ? this.engine.fps : null);
  }

  private simulate(dt: number): void {
    const cam = this.input.consumeCamera();
    this.yaw += cam.yaw;
    this.pitch = Math.min(1.15, Math.max(0.12, this.pitch + cam.pitch));
    const mv = this.input.move();
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    const tx = (rx * mv.x + fx * mv.y) * SPEED;
    const tz = (rz * mv.x + fz * mv.y) * SPEED;
    const k = Math.min(1, dt * (this.body.grounded ? 12 : 4));
    this.body.vx += (tx - this.body.vx) * k;
    this.body.vz += (tz - this.body.vz) * k;
    if (this.input.consumeJump() && this.body.grounded) {
      this.body.vy = JUMP;
      this.body.grounded = false;
      audio.play('jump');
    }
    this.built.physics.step(this.body, dt);

    const speed = Math.hypot(this.body.vx, this.body.vz);
    if (speed > 0.3) {
      const targetRot = Math.atan2(this.body.vx, this.body.vz);
      let diff = targetRot - this.avatar.root.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.avatar.root.rotation.y += diff * Math.min(1, dt * 12);
      this.stepTimer += dt * speed;
      if (this.body.grounded && this.stepTimer > 2.2) {
        this.stepTimer = 0;
        audio.play('step');
      }
    }
    this.avatar.speed = speed;
    this.avatar.anim = !this.body.grounded ? 'jump' : speed > 0.6 ? 'walk' : 'idle';

    // Recuperación automática si cae del mapa (nunca se pierde el progreso matemático).
    if (this.body.y < -12) {
      const p = this.built.islandCenter(this.body.groundTag);
      Object.assign(this.body, { x: p.x, y: p.y + 1, z: p.z, vx: 0, vy: 0, vz: 0 });
    }

    this.collectGems();
    this.findTarget();
    this.checkPortalEntry();
    if (this.input.consumeInteract()) this.interact();
  }

  private updateCamera(dt: number): void {
    // En pantallas verticales (móviles) la cámara se aleja para ver mejor el entorno.
    this.camDist = this.engine.camera.aspect < 1 ? 11 : 8;
    const target = new THREE.Vector3(this.body.x, this.body.y + 1.6, this.body.z);
    const off = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch) * this.camDist,
      Math.sin(this.pitch) * this.camDist,
      Math.cos(this.yaw) * Math.cos(this.pitch) * this.camDist,
    );
    const desired = target.clone().add(off);
    const k = Math.min(1, dt * 8);
    this.camPos.lerp(desired, k);
    this.lookAt.lerp(target, Math.min(1, dt * 12));
    this.engine.camera.position.copy(this.camPos);
    this.engine.camera.lookAt(this.lookAt);
  }

  private collectGems(): void {
    for (const g of this.built.gems) {
      if (g.collected) continue;
      const d = Math.hypot(
        g.mesh.position.x - this.body.x,
        g.mesh.position.y - (this.body.y + 0.9),
        g.mesh.position.z - this.body.z,
      );
      if (d < 1.4) {
        g.collected = true;
        g.mesh.visible = false;
        audio.play('gem');
        this.host.store.collectGem(this.world, g.index);
      }
    }
  }

  private findTarget(): void {
    const store = this.host.store;
    let best: Target | null = null;
    const px = this.body.x;
    const pz = this.body.z;
    const consider = (tgt: Target, range: number): void => {
      if (tgt.dist < range && (!best || tgt.dist < best.dist)) best = tgt;
    };
    const gd = Math.hypot(this.built.guide.position.x - px, this.built.guide.position.z - pz);
    consider({ kind: 'guide', dist: gd }, 2.8);
    for (const v of this.built.stations.values()) {
      if (Math.abs(v.position.y - this.body.y) > 3) continue;
      const d = Math.hypot(v.position.x - px, v.position.z - pz);
      const done = store.data.worlds[this.world.id].stationsDone.includes(v.def.id);
      if (v.portal && done) consider({ kind: 'enter', v, dist: d }, 3.6);
      else consider({ kind: 'station', v, dist: d }, v.portal ? 3.6 : 2.6);
    }
    this.target = best;
    const tgt = this.target as Target | null;
    if (!tgt) {
      this.hud.setPrompt(null);
      return;
    }
    const action =
      tgt.kind === 'guide'
        ? t('action.talk')
        : tgt.kind === 'enter'
          ? t('action.enter')
          : tgt.v.def.type === 'chest'
            ? t('action.chest')
            : tgt.v.def.type === 'repair'
              ? t('action.repair')
              : t('action.portal');
    this.hud.setPrompt(this.input.isTouch ? t('hud.tap', { action }) : t('hud.press', { action }));
  }

  private updateBeacon(): void {
    const store = this.host.store;
    const mission = store.currentMission(this.world);
    const beacon = this.built.beacon;
    if (!mission) {
      const portal = Array.from(this.built.stations.values()).find((v) => v.portal);
      if (portal) {
        beacon.visible = true;
        beacon.position.set(portal.position.x, portal.position.y + 8, portal.position.z);
      }
      return;
    }
    const def = this.world.missions.find((m) => m.id === mission);
    const done = store.data.worlds[this.world.id].stationsDone;
    let best: StationVisual | null = null;
    let bestD = Infinity;
    for (const id of def?.stations ?? []) {
      if (done.includes(id)) continue;
      const v = this.built.stations.get(id);
      if (!v) continue;
      const d = Math.hypot(v.position.x - this.body.x, v.position.z - this.body.z);
      if (d < bestD) {
        best = v;
        bestD = d;
      }
    }
    beacon.visible = Boolean(best) && bestD > 2;
    if (best) beacon.position.set(best.position.x, best.position.y + (best.portal ? 8 : 3.6), best.position.z);
  }

  // ------------------------------------------------------------ interacción

  private interact(): void {
    if (this.busy || this.paused || !this.target) return;
    const tgt = this.target;
    if (tgt.kind === 'guide') {
      this.talkToGuide();
      return;
    }
    if (tgt.kind === 'enter') {
      this.finishWorld();
      return;
    }
    const store = this.host.store;
    const v = tgt.v;
    if (store.data.worlds[this.world.id].stationsDone.includes(v.def.id)) {
      this.hud.toast(t('station.done'));
      return;
    }
    if (!store.missionUnlocked(this.world, v.def.mission)) {
      const req = this.world.missions.find((m) => m.id === v.def.mission)?.requires ?? 'm1';
      this.hud.toast(t('station.locked', { mission: t(`mission.${this.world.id}.${req}.title`) }), 'info', 3200);
      return;
    }
    this.openStation(v);
  }

  /** Abre los retos de una estación (también lo usa el modo de pruebas). */
  openStation(v: StationVisual): void {
    this.setBusy(true);
    runStation(this.host.store, this.world, v.def, this.layer, {
      onCodes: (n) => v.portal?.setCodes(n),
      onStep: (i, total) => {
        if (v.toolbox) {
          this.built.setBridge((i + 1) / total, true);
          if (i + 1 < total) this.hud.toast(t('reward.stepDone'), 'info');
        }
      },
      onComplete: (res) => this.onStationComplete(v, res),
      onClose: () => {
        if (v.portal && !this.host.store.data.worlds[this.world.id].stationsDone.includes(v.def.id))
          v.portal.setCodes(0);
        this.setBusy(false);
      },
    });
  }

  private onStationComplete(v: StationVisual, res: StationResult): void {
    this.setBusy(false);
    this.avatar.celebrate();
    if (v.chest) {
      v.chest.open(true);
      audio.play('chest');
      this.hud.toast(t('reward.itemFound', { item: t(`item.${this.world.item}`) }), 'big');
    } else if (v.toolbox) {
      v.toolbox.done = true;
      this.built.setBridge(1, true);
      this.hud.toast(t('reward.bridge'), 'big');
    } else if (v.portal) {
      v.portal.activate();
      audio.play('portal');
      this.hud.toast(t('reward.portal'), 'big');
    }
    if (res.missionCompleted) audio.play('celebrate');
    this.hud.update(this.host.store, this.world);
  }

  private checkPortalEntry(): void {
    if (this.completedShown) return;
    for (const v of this.built.stations.values()) {
      if (!v.portal?.active) continue;
      if (
        Math.abs(this.body.z - v.position.z) < 0.6 &&
        Math.abs(this.body.x - v.position.x) < 1.6 &&
        Math.abs(this.body.y - v.position.y) < 1.5
      ) {
        this.finishWorld();
      }
    }
  }

  private finishWorld(): void {
    if (this.completedShown) return;
    this.completedShown = true;
    this.setBusy(true);
    audio.play('celebrate');
    this.avatar.celebrate(3);
    const store = this.host.store;
    const idx = WORLD_IDS.indexOf(this.world.id);
    const next = WORLD_IDS[idx + 1];
    const name = store.data.profile.nickname || t('common.defaultName');
    const stars = h('div', {
      class: 'stars-row',
      'aria-label': t('worlds.starsLabel', { n: store.stars(this.world.id) }),
    });
    for (let i = 0; i < 3; i++)
      stars.append(h('span', { class: i < store.stars(this.world.id) ? 'star star--on' : 'star' }, '★'));
    const actions = [];
    if (next && store.isWorldAvailable(next)) {
      actions.push({
        label: `${t('complete.next')}: ${t(`world.${next}.name`)}`,
        primary: true,
        testId: 'next-world',
        onClick: () => this.host.startWorld(next),
      });
    }
    actions.push({ label: t('complete.menu'), primary: actions.length === 0, onClick: () => this.host.exitToMenu() });
    actions.push({
      label: t('complete.stay'),
      onClick: () => {
        this.setBusy(false);
        // Alejar al jugador del portal para no volver a activarlo al instante.
        this.body.z -= 3;
        setTimeout(() => (this.completedShown = false), 1500);
      },
    });
    showModal(this.layer, {
      title: t('complete.title'),
      icon: '🏆',
      className: 'modal--celebrate',
      body: [stars, t('complete.text', { name })],
      actions,
    });
  }

  private talkToGuide(): void {
    this.setBusy(true);
    const store = this.host.store;
    const name = store.data.profile.nickname || t('common.defaultName');
    const mission = store.currentMission(this.world);
    const lines = [t('guide.hello', { name }), t(`guide.${this.world.id}`)];
    if (mission) {
      lines.push(t('guide.current', { mission: t(`mission.${this.world.id}.${mission}.title`) }));
      lines.push(t(`mission.${this.world.id}.${mission}.desc`));
    } else lines.push(t('guide.done'));
    showModal(this.layer, {
      title: 'Bloki',
      icon: '🤖',
      body: lines,
      actions: [{ label: t('common.ok'), primary: true, onClick: () => this.setBusy(false) }],
      onEscape: () => this.setBusy(false),
    });
    this.tutorialProgress('talk');
  }

  private showHelp(): void {
    this.setBusy(true);
    const store = this.host.store;
    const mission = store.currentMission(this.world);
    showModal(this.layer, {
      title: t('hud.help'),
      icon: '❓',
      body: [
        mission
          ? `${t(`mission.${this.world.id}.${mission}.title`)}: ${t(`mission.${this.world.id}.${mission}.desc`)}`
          : t('hud.allDone'),
        this.input.isTouch
          ? `${t('tutorial.moveTouch')} ${t('tutorial.jumpTouch')} ${t('tutorial.cameraTouch')}`
          : t('pause.controls'),
      ],
      actions: [{ label: t('common.ok'), primary: true, onClick: () => this.setBusy(false) }],
      onEscape: () => this.setBusy(false),
    });
  }

  private setBusy(b: boolean): void {
    this.busy = b;
    this.input.enabled = !b && !this.paused;
    this.input.reset();
    if (b) this.hud.setPrompt(null);
  }

  // ------------------------------------------------------------ pausa

  pause(): void {
    if (this.paused || this.busy) return;
    this.paused = true;
    this.input.enabled = false;
    this.hud.setPrompt(null);
    const resume = (): void => {
      this.paused = false;
      this.input.enabled = !this.busy;
      this.input.reset();
    };
    showModal(this.layer, {
      title: t('pause.title'),
      icon: '⏸',
      body: [
        t('pause.saved'),
        h('p', { class: 'modal__small', text: this.input.isTouch ? t('tutorial.moveTouch') : t('pause.controls') }),
      ],
      actions: [
        { label: t('pause.resume'), primary: true, testId: 'resume', onClick: resume },
        { label: t('pause.missions'), onClick: () => this.host.openSeated(this.world.id) },
        {
          label: t('pause.settings'),
          onClick: () =>
            this.host.openSettings(() => {
              this.applySettings();
              resume();
            }),
        },
        { label: t('pause.exit'), testId: 'exit', onClick: () => this.host.exitToMenu() },
      ],
      onEscape: resume,
    });
  }

  private applySettings(): void {
    const s = this.host.store.data.settings;
    this.input.sensitivity = s.cameraSensitivity;
    if (s.graphics !== this.engine.quality) this.engine.applyQuality(s.graphics);
    audio.setVolumes(s.sfxVolume, s.musicVolume, s.muted);
  }

  // ------------------------------------------------------------ tutorial

  private startTutorial(): void {
    const el = h('div', { class: 'tutorial', role: 'status', 'aria-live': 'polite' });
    this.layer.appendChild(el);
    this.tutorial = { step: 0, el };
    this.renderTutorial();
  }

  private tutorialSteps(): string[] {
    const touch = this.input.isTouch;
    return [
      touch ? 'tutorial.moveTouch' : 'tutorial.move',
      touch ? 'tutorial.jumpTouch' : 'tutorial.jump',
      touch ? 'tutorial.cameraTouch' : 'tutorial.camera',
      touch ? 'tutorial.talkTouch' : 'tutorial.talk',
    ];
  }

  private renderTutorial(): void {
    if (!this.tutorial) return;
    const steps = this.tutorialSteps();
    const el = this.tutorial.el;
    el.replaceChildren();
    const key = steps[this.tutorial.step];
    if (!key) {
      el.append(h('p', { class: 'tutorial__text', text: t('tutorial.done') }));
      this.host.store.updateSettings({ tutorialDone: true });
      setTimeout(() => this.endTutorial(), 2500);
      return;
    }
    el.append(
      h('span', { class: 'tutorial__step', text: `${t('tutorial.title')} ${this.tutorial.step + 1}/${steps.length}` }),
      h('p', { class: 'tutorial__text', 'data-testid': 'tutorial-text', text: t(key) }),
      h(
        'button',
        {
          class: 'btn btn--ghost btn--small',
          type: 'button',
          onclick: () => {
            this.host.store.updateSettings({ tutorialDone: true });
            this.endTutorial();
          },
        },
        t('tutorial.skip'),
      ),
    );
  }

  private tutorialProgress(kind: 'move' | 'jump' | 'camera' | 'talk'): void {
    if (!this.tutorial) return;
    const order = ['move', 'jump', 'camera', 'talk'];
    if (order[this.tutorial.step] === kind) {
      this.tutorial.step += 1;
      setTimeout(() => this.renderTutorial(), 400);
    }
  }

  private endTutorial(): void {
    this.tutorial?.el.remove();
    this.tutorial = null;
  }

  // ------------------------------------------------------------ pruebas

  private exposeTestHooks(): void {
    (window as unknown as Record<string, unknown>).__bq = {
      player: () => ({ x: this.body.x, y: this.body.y, z: this.body.z, grounded: this.body.grounded }),
      teleport: (x: number, z: number) => {
        const y = this.built.physics.heightAt(x, z, 0);
        Object.assign(this.body, { x, y: y + 0.5, z, vx: 0, vy: 0, vz: 0 });
      },
      stationPos: (id: string) => {
        const v = this.built.stations.get(id);
        return v ? { x: v.position.x, y: v.position.y, z: v.position.z } : null;
      },
      target: () => (this.target ? this.target.kind : null),
      fps: () => this.engine.fps,
      character: () => CHARACTERS[this.host.store.data.profile.character].id,
    };
  }

  dispose(): void {
    this.unsubs.forEach((u) => u());
    this.endTutorial();
    this.engine.dispose();
    this.avatar.dispose();
    this.input.dispose();
    this.hud.dispose();
    this.layer.remove();
    delete (window as unknown as Record<string, unknown>).__bq;
  }
}
