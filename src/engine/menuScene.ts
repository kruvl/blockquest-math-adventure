import * as THREE from 'three';
import { Avatar, type AvatarLook } from '../characters/avatar';
import { createRng } from '../core/rng';
import { Batcher, jitter } from '../world/batcher';
import { Portal, makeGem, makeGuide } from '../world/props';
import { Engine } from './renderer';

/** Escena 3D animada de fondo para el menú principal. */
export class MenuScene {
  readonly engine: Engine;
  private avatar: Avatar;
  private t = 0;

  constructor(
    container: HTMLElement,
    look: AvatarLook,
    quality: 'low' | 'medium' | 'high',
    private reduceMotion: boolean,
  ) {
    this.engine = new Engine(container, quality === 'high' ? 'medium' : quality);
    const scene = this.engine.scene;
    scene.background = new THREE.Color('#7CC8FF');
    scene.fog = new THREE.Fog('#BDE7FF', 30, 90);
    scene.add(new THREE.HemisphereLight('#FFFFFF', '#3F6212', 1.7));
    const sun = new THREE.DirectionalLight('#FFF7E0', 2.2);
    sun.position.set(10, 20, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    const rng = createRng(4);
    const r = (): number => rng.next();
    const b = new Batcher();
    const R = 7;
    for (let x = -R; x <= R; x++) {
      for (let z = -R; z <= R; z++) {
        if (x * x + z * z > R * R) continue;
        b.add({ x, y: -0.5, z, sx: 1, sy: 1, sz: 1, color: jitter('#4ADE80', 0.1, r) });
      }
    }
    for (let k = 1; k <= 5; k++) {
      const s = (R - k * 1.2) * 2;
      if (s > 1)
        b.add({ x: 0, y: -0.5 - k, z: 0, sx: s, sy: 1, sz: s, color: jitter(k < 2 ? '#A16207' : '#94A3B8', 0.1, r) });
    }
    const trees: Array<[number, number]> = [
      [-4, -3],
      [4.5, -2],
      [-3, 4],
      [3, 4.5],
    ];
    for (const [x, z] of trees) {
      b.add({ x, y: 1, z, sx: 0.5, sy: 2, sz: 0.5, color: '#78350F' });
      b.add({ x, y: 2.6, z, sx: 2.2, sy: 1.4, sz: 2.2, color: jitter('#16A34A', 0.12, r) });
      b.add({ x, y: 3.6, z, sx: 1.3, sy: 0.8, sz: 1.3, color: jitter('#22C55E', 0.12, r) });
    }
    for (let i = 0; i < 10; i++) {
      const a = r() * Math.PI * 2;
      const rad = 22 + r() * 18;
      for (let j = 0; j < 4; j++)
        b.add({
          x: Math.cos(a) * rad + j * 1.5,
          y: 6 + r() * 10,
          z: Math.sin(a) * rad,
          sx: 2.2,
          sy: 1.2,
          sz: 2,
          color: '#FFFFFF',
        });
    }
    // Islas pequeñas alrededor
    for (const [x, y, z, s, c] of [
      [-14, -2, -8, 4, '#FDE68A'],
      [15, 1, -10, 3, '#9CA3AF'],
      [12, -3, 9, 3.5, '#7C3AED'],
    ] as const) {
      b.add({ x, y, z, sx: s, sy: 1, sz: s, color: c });
      b.add({ x, y: y - 1, z, sx: s * 0.6, sy: 1, sz: s * 0.6, color: '#A16207' });
    }
    scene.add(b.build());

    const portal = new Portal('#94A3B8', '#8B5CF6');
    portal.group.position.set(0, 0, -4.5);
    portal.group.scale.setScalar(0.8);
    portal.activate();
    scene.add(portal.group);
    const guide = makeGuide('#3B82F6');
    guide.position.set(-2.4, 0, 1);
    guide.rotation.y = 0.6;
    scene.add(guide);
    const gem = makeGem();
    gem.position.set(2.5, 1.6, 1.5);
    scene.add(gem);

    this.avatar = new Avatar(look);
    this.avatar.root.position.set(0.6, 0, 1.2);
    this.avatar.root.rotation.y = -0.3;
    scene.add(this.avatar.root);

    this.engine.onFrame((dt, el) => {
      this.t = el;
      const rm = this.reduceMotion;
      const angle = rm ? 0.4 : el * 0.12;
      this.engine.camera.position.set(Math.sin(angle) * 19, 8, Math.cos(angle) * 19);
      this.engine.camera.lookAt(0, 3.2, 0);
      portal.update(dt, el, rm);
      gem.rotation.y += dt;
      gem.position.y = 1.6 + (rm ? 0 : Math.sin(el * 2) * 0.2);
      guide.position.y = rm ? 0 : Math.abs(Math.sin(el * 2)) * 0.1;
      this.avatar.update(dt, rm);
      if (!rm && Math.floor(this.t) % 6 === 0 && this.t % 1 < dt) this.avatar.celebrate(1.4);
    });
    this.engine.start();
  }

  setLook(look: AvatarLook): void {
    this.avatar.build(look);
  }

  setReduceMotion(v: boolean): void {
    this.reduceMotion = v;
  }

  dispose(): void {
    this.avatar.dispose();
    this.engine.dispose();
  }
}
