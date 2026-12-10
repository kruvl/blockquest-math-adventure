import * as THREE from 'three';
import { CHARACTERS, shopItem, type CharacterId, type HatId } from '../game/catalog';
import type { Outfit } from '../storage/schema';

/** Geometría compartida por todas las piezas (cubo unitario escalado). */
const CUBE = new THREE.BoxGeometry(1, 1, 1);

function part(
  color: string,
  sx: number,
  sy: number,
  sz: number,
  opts: { emissive?: string; transparent?: boolean; opacity?: number } = {},
): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.75,
    metalness: 0.05,
    ...(opts.emissive ? { emissive: new THREE.Color(opts.emissive), emissiveIntensity: 0.6 } : {}),
    ...(opts.transparent ? { transparent: true, opacity: opts.opacity ?? 0.5 } : {}),
  });
  const m = new THREE.Mesh(CUBE, mat);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  return m;
}

export interface AvatarLook {
  character: CharacterId;
  outfit: Outfit;
}

export type AvatarAnim = 'idle' | 'walk' | 'jump' | 'celebrate';

/**
 * Personaje geométrico original: cabeza cúbica, cuerpo y extremidades articuladas,
 * con sombreros, mochilas y colores intercambiables.
 */
export class Avatar {
  readonly root = new THREE.Group();
  private body = new THREE.Group();
  private head = new THREE.Group();
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private legL = new THREE.Group();
  private legR = new THREE.Group();
  private hatSlot = new THREE.Group();
  private backSlot = new THREE.Group();
  private t = 0;
  private celebrateTime = 0;
  anim: AvatarAnim = 'idle';
  speed = 0;

  constructor(look: AvatarLook) {
    this.root.add(this.body);
    this.body.scale.setScalar(0.72);
    this.build(look);
  }

  private clearGroup(g: THREE.Group): void {
    for (const c of g.children.slice()) {
      g.remove(c);
      c.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        m?.dispose();
      });
    }
  }

  /** Reconstruye el personaje con un nuevo aspecto. */
  build(look: AvatarLook): void {
    for (const g of [this.head, this.armL, this.armR, this.legL, this.legR, this.hatSlot, this.backSlot])
      this.clearGroup(g);
    this.clearGroup(this.body);
    const def = CHARACTERS[look.character];
    const isRobotSuit = look.outfit.suit === 'suit_robot' || look.character === 'robot';
    const shirt = shopItem(look.outfit.shirt ?? '')?.value ?? (isRobotSuit ? '#94A3B8' : def.colors.shirt);
    const pants = shopItem(look.outfit.pants ?? '')?.value ?? (isRobotSuit ? '#475569' : def.colors.pants);
    const skin = isRobotSuit ? '#CBD5E1' : def.colors.head;
    const accent = def.colors.accent;

    // Piernas (pivote en la cadera)
    for (const [leg, x] of [
      [this.legL, -0.22],
      [this.legR, 0.22],
    ] as const) {
      leg.position.set(x, 1.0, 0);
      const l = part(pants, 0.34, 0.95, 0.36);
      l.position.y = -0.48;
      const shoe = part('#1F2937', 0.38, 0.18, 0.46);
      shoe.position.set(0, -0.92, 0.05);
      leg.add(l, shoe);
      this.body.add(leg);
    }
    // Torso
    const torso = part(shirt, 0.9, 0.95, 0.5);
    torso.position.y = 1.47;
    this.body.add(torso);
    const belt = part(accent, 0.92, 0.12, 0.52);
    belt.position.y = 1.03;
    this.body.add(belt);
    if (isRobotSuit) {
      const panel = part('#0F172A', 0.5, 0.4, 0.05, { emissive: '#14B8A6' });
      panel.position.set(0, 1.5, 0.27);
      this.body.add(panel);
    } else {
      const badge = part(accent, 0.18, 0.18, 0.05);
      badge.position.set(-0.22, 1.65, 0.27);
      this.body.add(badge);
    }
    // Brazos (pivote en el hombro)
    for (const [arm, x] of [
      [this.armL, -0.6],
      [this.armR, 0.6],
    ] as const) {
      arm.position.set(x, 1.88, 0);
      const a = part(shirt, 0.28, 0.75, 0.3);
      a.position.y = -0.36;
      const hand = part(skin, 0.26, 0.22, 0.28);
      hand.position.y = -0.82;
      arm.add(a, hand);
      this.body.add(arm);
    }
    // Cabeza
    this.head.position.y = 2.0;
    const skull = part(skin, 0.78, 0.74, 0.74);
    skull.position.y = 0.38;
    const eyeMat = isRobotSuit ? { emissive: '#22D3EE' } : {};
    const eyeL = part(isRobotSuit ? '#0E7490' : '#111827', 0.12, 0.16, 0.04, eyeMat);
    eyeL.position.set(-0.17, 0.45, 0.38);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.17;
    const mouth = part('#7F1D1D', 0.26, 0.06, 0.04);
    mouth.position.set(0, 0.24, 0.38);
    this.head.add(skull, eyeL, eyeR, mouth);
    if (look.character === 'pirate' && !isRobotSuit) {
      const patch = part('#111827', 0.2, 0.2, 0.05);
      patch.position.set(0.17, 0.45, 0.39);
      this.head.add(patch);
    }
    this.head.add(this.hatSlot);
    this.body.add(this.head);
    this.body.add(this.backSlot);

    const hatId = (shopItem(look.outfit.hat ?? '')?.value as HatId | undefined) ?? def.hat;
    if (hatId) this.hatSlot.add(makeHat(hatId));
    const backId = shopItem(look.outfit.back ?? '')?.value;
    if (backId) this.backSlot.add(makeBack(backId, accent));
  }

  celebrate(seconds = 1.6): void {
    this.celebrateTime = seconds;
  }

  update(dt: number, reduceMotion = false): void {
    this.t += dt;
    if (this.celebrateTime > 0) this.celebrateTime -= dt;
    const anim: AvatarAnim = this.celebrateTime > 0 ? 'celebrate' : this.anim;
    const swing = reduceMotion ? 0.5 : 1;
    let armL = 0;
    let armR = 0;
    let legL = 0;
    let legR = 0;
    let bob = 0;
    let armSpreadL = 0;
    let armSpreadR = 0;
    if (anim === 'walk') {
      const s = Math.sin(this.t * (6 + this.speed * 0.8));
      armL = s * 0.8 * swing;
      armR = -s * 0.8 * swing;
      legL = -s * 0.7 * swing;
      legR = s * 0.7 * swing;
      bob = Math.abs(s) * 0.06;
    } else if (anim === 'jump') {
      armL = -2.6;
      armR = -2.6;
      legL = 0.4;
      legR = -0.2;
    } else if (anim === 'celebrate') {
      const s = Math.sin(this.t * 12);
      armL = -2.8 + s * 0.3 * swing;
      armR = -2.8 - s * 0.3 * swing;
      armSpreadL = -0.4;
      armSpreadR = 0.4;
      bob = Math.abs(Math.sin(this.t * 8)) * 0.25 * swing;
    } else {
      bob = Math.sin(this.t * 2) * 0.02;
      armSpreadL = -0.06;
      armSpreadR = 0.06;
    }
    const k = Math.min(1, dt * 14);
    this.armL.rotation.x += (armL - this.armL.rotation.x) * k;
    this.armR.rotation.x += (armR - this.armR.rotation.x) * k;
    this.armL.rotation.z += (armSpreadL - this.armL.rotation.z) * k;
    this.armR.rotation.z += (armSpreadR - this.armR.rotation.z) * k;
    this.legL.rotation.x += (legL - this.legL.rotation.x) * k;
    this.legR.rotation.x += (legR - this.legR.rotation.x) * k;
    this.body.position.y = bob;
    this.head.rotation.y = anim === 'celebrate' && !reduceMotion ? Math.sin(this.t * 6) * 0.3 : 0;
  }

  dispose(): void {
    this.root.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      m?.dispose();
    });
  }
}

function makeHat(id: HatId): THREE.Group {
  const g = new THREE.Group();
  g.position.y = 0.75;
  switch (id) {
    case 'explorerHat': {
      const brim = part('#A16207', 1.15, 0.06, 1.15);
      const top = part('#CA8A04', 0.8, 0.32, 0.8);
      top.position.y = 0.17;
      const band = part('#78350F', 0.82, 0.08, 0.82);
      band.position.y = 0.06;
      g.add(brim, top, band);
      break;
    }
    case 'pirateHat': {
      const base = part('#111827', 1.25, 0.1, 0.8);
      const top = part('#111827', 0.85, 0.36, 0.7);
      top.position.y = 0.2;
      const skull = part('#F8FAFC', 0.16, 0.16, 0.04);
      skull.position.set(0, 0.22, 0.36);
      const trim = part('#FBBF24', 1.27, 0.04, 0.82);
      trim.position.y = 0.06;
      g.add(base, top, skull, trim);
      break;
    }
    case 'astroHelmet': {
      g.position.y = 0.38;
      const glass = part('#BAE6FD', 1.0, 0.95, 0.95, { transparent: true, opacity: 0.35 });
      const ring = part('#E2E8F0', 1.04, 0.14, 1.0);
      ring.position.y = -0.48;
      const visor = part('#FBBF24', 0.7, 0.2, 0.04, { transparent: true, opacity: 0.6 });
      visor.position.set(0, 0.25, 0.49);
      g.add(glass, ring, visor);
      break;
    }
    case 'builderHelmet': {
      const top = part('#FACC15', 0.86, 0.34, 0.86);
      top.position.y = 0.12;
      const brim = part('#EAB308', 0.95, 0.06, 1.05);
      brim.position.set(0, -0.02, 0.08);
      const ridge = part('#CA8A04', 0.14, 0.1, 0.88);
      ridge.position.y = 0.32;
      g.add(top, brim, ridge);
      break;
    }
    case 'crown': {
      const band = part('#FBBF24', 0.84, 0.2, 0.84, { emissive: '#92400E' });
      g.add(band);
      for (const [x, z] of [
        [-0.34, -0.34],
        [0.34, -0.34],
        [-0.34, 0.34],
        [0.34, 0.34],
        [0, 0.38],
        [0, -0.38],
      ] as const) {
        const spike = part('#FDE047', 0.14, 0.24, 0.14, { emissive: '#B45309' });
        spike.position.set(x, 0.2, z);
        g.add(spike);
      }
      const gem = part('#EF4444', 0.14, 0.14, 0.05, { emissive: '#991B1B' });
      gem.position.set(0, 0.02, 0.43);
      g.add(gem);
      break;
    }
    case 'robotAntenna': {
      const stick = part('#64748B', 0.06, 0.4, 0.06);
      stick.position.y = 0.2;
      const ball = part('#F43F5E', 0.16, 0.16, 0.16, { emissive: '#BE123C' });
      ball.position.y = 0.44;
      g.add(stick, ball);
      break;
    }
  }
  return g;
}

function makeBack(id: string, accent: string): THREE.Group {
  const g = new THREE.Group();
  g.position.set(0, 1.5, -0.35);
  if (id === 'backpack') {
    const bag = part('#B45309', 0.7, 0.75, 0.3);
    const pocket = part('#92400E', 0.5, 0.3, 0.08);
    pocket.position.set(0, -0.15, -0.18);
    const roll = part('#16A34A', 0.75, 0.16, 0.18);
    roll.position.y = 0.45;
    g.add(bag, pocket, roll);
  } else if (id === 'jetpack') {
    for (const x of [-0.2, 0.2]) {
      const tank = part('#CBD5E1', 0.3, 0.8, 0.3);
      tank.position.x = x;
      const flame = part('#F97316', 0.18, 0.25, 0.18, { emissive: '#F59E0B' });
      flame.position.set(x, -0.55, 0);
      g.add(tank, flame);
    }
  } else if (id === 'cape') {
    const cape = part(accent === '#FBBF24' ? '#B91C1C' : '#7C3AED', 0.95, 1.4, 0.06);
    cape.position.set(0, -0.35, -0.05);
    cape.rotation.x = 0.12;
    g.add(cape);
  }
  return g;
}
