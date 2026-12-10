import * as THREE from 'three';
import { box, type PhysicsWorld } from '../engine/physics';
import type { ItemType, WorldPalette } from '../worlds/definitions';
import { jitter, type Batcher } from './batcher';

type Rand = () => number;

// ---------------------------------------------------------------- decoración estática

export function tree(b: Batcher, ph: PhysicsWorld, x: number, y: number, z: number, p: WorldPalette, r: Rand): void {
  const h = 1.8 + r() * 1.2;
  b.add({ x, y: y + h / 2, z, sx: 0.55, sy: h, sz: 0.55, color: p.trunk });
  const s = 2 + r() * 0.8;
  b.add({ x, y: y + h + 0.6, z, sx: s, sy: 1.4, sz: s, color: jitter(p.leaves, 0.12, r) });
  b.add({ x, y: y + h + 1.6, z, sx: s * 0.6, sy: 0.9, sz: s * 0.6, color: jitter(p.leaves, 0.18, r) });
  ph.add(box(x, y + h / 2, z, 0.55, h, 0.55));
}

export function flowers(b: Batcher, x: number, y: number, z: number, r: Rand): void {
  const colors = ['#F472B6', '#FDE047', '#F8FAFC', '#FB923C', '#A78BFA'];
  for (let i = 0; i < 3; i++) {
    const c = colors[Math.floor(r() * colors.length)] as string;
    b.add({ x: x + (r() - 0.5) * 1.2, y: y + 0.12, z: z + (r() - 0.5) * 1.2, sx: 0.22, sy: 0.22, sz: 0.22, color: c });
  }
}

export function palm(b: Batcher, ph: PhysicsWorld, x: number, y: number, z: number, p: WorldPalette, r: Rand): void {
  const lean = (r() - 0.5) * 0.5;
  for (let i = 0; i < 5; i++) {
    b.add({
      x: x + lean * i * 0.3,
      y: y + 0.5 + i * 0.8,
      z,
      sx: 0.45,
      sy: 0.85,
      sz: 0.45,
      color: i % 2 ? p.trunk : '#A16207',
    });
  }
  const top = { x: x + lean * 1.5, y: y + 4.3, z };
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.add({
      x: top.x + Math.cos(a) * 1.0,
      y: top.y - 0.2,
      z: top.z + Math.sin(a) * 1.0,
      sx: 2.2,
      sy: 0.15,
      sz: 0.6,
      ry: -a,
      rz: 0.35,
      color: jitter(p.leaves, 0.12, r),
    });
  }
  b.add({ x: top.x, y: top.y - 0.4, z: top.z + 0.3, sx: 0.35, sy: 0.35, sz: 0.35, color: '#78350F' });
  ph.add(box(x, y + 2, z, 0.5, 4, 0.5));
}

export function rock(b: Batcher, x: number, y: number, z: number, p: WorldPalette, r: Rand): void {
  const s = 0.6 + r() * 0.8;
  b.add({ x, y: y + s / 2, z, sx: s * 1.3, sy: s, sz: s, ry: r() * 3, color: jitter(p.stone, 0.15, r) });
}

export function barrel(b: Batcher, ph: PhysicsWorld, x: number, y: number, z: number): void {
  b.add({ x, y: y + 0.5, z, sx: 0.8, sy: 1, sz: 0.8, color: '#92400E' });
  b.add({ x, y: y + 0.3, z, sx: 0.84, sy: 0.08, sz: 0.84, color: '#44403C' });
  b.add({ x, y: y + 0.75, z, sx: 0.84, sy: 0.08, sz: 0.84, color: '#44403C' });
  ph.add(box(x, y + 0.5, z, 0.8, 1, 0.8));
}

export function building(
  b: Batcher,
  ph: PhysicsWorld,
  x: number,
  y: number,
  z: number,
  p: WorldPalette,
  r: Rand,
): void {
  const w = 2.4 + Math.floor(r() * 2);
  const d = 2.4 + Math.floor(r() * 2);
  const floors = 2 + Math.floor(r() * 3);
  const colors = ['#F97316', '#3B82F6', '#FACC15', '#94A3B8', '#14B8A6', '#EF4444'];
  const col = colors[Math.floor(r() * colors.length)] as string;
  const h = floors * 1.4;
  b.add({ x, y: y + h / 2, z, sx: w, sy: h, sz: d, color: col });
  b.add({ x, y: y + h + 0.15, z, sx: w + 0.2, sy: 0.3, sz: d + 0.2, color: p.stone });
  for (let f = 0; f < floors; f++) {
    for (const side of [-1, 1]) {
      b.addGlow({
        x: x + side * w * 0.22,
        y: y + 0.8 + f * 1.4,
        z: z + d / 2 + 0.02,
        sx: 0.5,
        sy: 0.55,
        sz: 0.04,
        color: '#BFDBFE',
      });
      b.addGlow({
        x: x + side * w * 0.22,
        y: y + 0.8 + f * 1.4,
        z: z - d / 2 - 0.02,
        sx: 0.5,
        sy: 0.55,
        sz: 0.04,
        color: '#BFDBFE',
      });
    }
  }
  ph.add(box(x, y + h / 2, z, w, h, d));
}

export function cone(b: Batcher, x: number, y: number, z: number): void {
  b.add({ x, y: y + 0.1, z, sx: 0.6, sy: 0.2, sz: 0.6, color: '#F97316' });
  b.add({ x, y: y + 0.45, z, sx: 0.35, sy: 0.5, sz: 0.35, color: '#F97316' });
  b.add({ x, y: y + 0.45, z, sx: 0.38, sy: 0.12, sz: 0.38, color: '#F8FAFC' });
}

export function crystal(b: Batcher, x: number, y: number, z: number, p: WorldPalette, r: Rand): void {
  const n = 2 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const h = 1 + r() * 2.2;
    b.addGlow({
      x: x + (r() - 0.5) * 1.2,
      y: y + h / 2,
      z: z + (r() - 0.5) * 1.2,
      sx: 0.35 + r() * 0.3,
      sy: h,
      sz: 0.35 + r() * 0.3,
      rx: (r() - 0.5) * 0.5,
      rz: (r() - 0.5) * 0.5,
      color: r() > 0.5 ? p.accent : p.accent2,
    });
  }
}

export function crater(b: Batcher, x: number, y: number, z: number, p: WorldPalette): void {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    b.add({
      x: x + Math.cos(a) * 1.3,
      y: y + 0.2,
      z: z + Math.sin(a) * 1.3,
      sx: 0.9,
      sy: 0.4,
      sz: 0.9,
      ry: a,
      color: p.stone,
    });
  }
}

export function tower(
  b: Batcher,
  ph: PhysicsWorld,
  x: number,
  y: number,
  z: number,
  p: WorldPalette,
  r: Rand,
  height = 4,
): void {
  const h = height + r() * 2;
  b.add({ x, y: y + h / 2, z, sx: 2, sy: h, sz: 2, color: p.stone });
  for (const [dx, dz] of [
    [-0.75, -0.75],
    [0.75, -0.75],
    [-0.75, 0.75],
    [0.75, 0.75],
  ] as const) {
    b.add({ x: x + dx, y: y + h + 0.3, z: z + dz, sx: 0.5, sy: 0.6, sz: 0.5, color: p.stone });
  }
  b.add({ x, y: y + h + 1.2, z, sx: 0.08, sy: 1.6, sz: 0.08, color: '#78350F' });
  b.add({ x: x + 0.35, y: y + h + 1.7, z, sx: 0.6, sy: 0.4, sz: 0.05, color: p.accent });
  b.addGlow({ x, y: y + h * 0.6, z: z + 1.01, sx: 0.4, sy: 0.6, sz: 0.04, color: '#FDE68A' });
  ph.add(box(x, y + h / 2, z, 2, h, 2));
}

export function hedge(b: Batcher, x: number, y: number, z: number, p: WorldPalette, r: Rand): void {
  b.add({ x, y: y + 0.45, z, sx: 1.6, sy: 0.9, sz: 0.9, color: jitter(p.leaves, 0.1, r) });
}

export function cloud(b: Batcher, x: number, y: number, z: number, r: Rand, color = '#FFFFFF'): void {
  const n = 3 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    b.add({
      x: x + i * 1.6 - n * 0.8,
      y: y + (r() - 0.5) * 0.6,
      z: z + (r() - 0.5) * 1.2,
      sx: 2 + r() * 1.5,
      sy: 1 + r() * 0.6,
      sz: 2 + r() * 1.2,
      color,
    });
  }
}

// ---------------------------------------------------------------- monumentos

export function windmill(b: Batcher, ph: PhysicsWorld, x: number, y: number, z: number): THREE.Group {
  for (let i = 0; i < 4; i++) {
    const s = 2.6 - i * 0.35;
    b.add({ x, y: y + 0.75 + i * 1.5, z, sx: s, sy: 1.5, sz: s, color: i % 2 ? '#F8FAFC' : '#E2E8F0' });
  }
  b.add({ x, y: y + 6.6, z, sx: 1.8, sy: 1, sz: 1.8, color: '#DC2626' });
  b.add({ x, y: y + 1, z: z + 1.31, sx: 0.8, sy: 1.6, sz: 0.05, color: '#78350F' });
  ph.add(box(x, y + 3, z, 2.6, 6, 2.6));
  const blades = new THREE.Group();
  blades.position.set(x, y + 5.4, z + 1.1);
  const mat = new THREE.MeshStandardMaterial({ color: '#FDE68A', flatShading: true });
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.2, 0.1), mat);
    blade.position.y = 1.6;
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    arm.add(blade);
    blades.add(arm);
  }
  blades.castShadow = true;
  return blades;
}

export function ship(b: Batcher, ph: PhysicsWorld, x: number, y: number, z: number): void {
  b.add({ x, y: y + 0.6, z, sx: 4, sy: 1.6, sz: 10, color: '#92400E' });
  b.add({ x, y: y + 1.5, z, sx: 4.2, sy: 0.3, sz: 10.2, color: '#78350F' });
  b.add({ x, y: y + 0.9, z: z + 5.4, sx: 2.6, sy: 1.6, sz: 1.2, color: '#92400E' });
  b.add({ x, y: y + 2.2, z: z - 3.8, sx: 4, sy: 1.2, sz: 2.4, color: '#B45309' });
  b.add({ x, y: y + 5, z, sx: 0.35, sy: 8, sz: 0.35, color: '#57534E' });
  b.add({ x, y: y + 5.5, z: z + 0.3, sx: 3.6, sy: 3.4, sz: 0.1, color: '#F8FAFC' });
  b.add({ x, y: y + 8.8, z, sx: 1, sy: 0.6, sz: 0.06, color: '#111827' });
  b.add({ x, y: y + 8.8, z: z + 0.04, sx: 0.3, sy: 0.3, sz: 0.06, color: '#F8FAFC' });
  ph.add(box(x, y + 0.85, z, 4, 1.7, 10));
}

export function crane(b: Batcher, ph: PhysicsWorld, x: number, y: number, z: number): THREE.Group {
  for (let i = 0; i < 9; i++) {
    b.add({ x, y: y + 0.5 + i, z, sx: 1, sy: 0.9, sz: 1, color: i % 2 ? '#FACC15' : '#EAB308' });
  }
  b.add({ x, y: y + 9.2, z, sx: 1.3, sy: 0.6, sz: 1.3, color: '#334155' });
  ph.add(box(x, y + 4.5, z, 1, 9, 1));
  const arm = new THREE.Group();
  arm.position.set(x, y + 9.7, z);
  const mat = new THREE.MeshStandardMaterial({ color: '#FACC15', flatShading: true });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(9, 0.5, 0.6), mat);
  beam.position.x = 3;
  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.9, 0.9),
    new THREE.MeshStandardMaterial({ color: '#475569' }),
  );
  counter.position.x = -1.3;
  const cable = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 3, 0.05),
    new THREE.MeshStandardMaterial({ color: '#111827' }),
  );
  cable.position.set(6.5, -1.5, 0);
  const load = new THREE.Mesh(new THREE.BoxGeometry(1, 0.8, 1), new THREE.MeshStandardMaterial({ color: '#F97316' }));
  load.position.set(6.5, -3.2, 0);
  arm.add(beam, counter, cable, load);
  arm.traverse((o) => (o.castShadow = true));
  return arm;
}

export function rocket(b: Batcher, ph: PhysicsWorld, x: number, y: number, z: number): void {
  for (let i = 0; i < 6; i++) {
    const s = i < 5 ? 1.8 : 1.2;
    b.add({ x, y: y + 1 + i * 1.2, z, sx: s, sy: 1.2, sz: s, color: i === 2 ? '#3B82F6' : '#F1F5F9' });
  }
  b.add({ x, y: y + 8.3, z, sx: 0.7, sy: 0.8, sz: 0.7, color: '#EF4444' });
  for (const [dx, dz] of [
    [1.1, 0],
    [-1.1, 0],
    [0, 1.1],
    [0, -1.1],
  ] as const) {
    b.add({ x: x + dx, y: y + 0.9, z: z + dz, sx: dx ? 0.4 : 0.9, sy: 1.6, sz: dz ? 0.4 : 0.9, color: '#EF4444' });
  }
  b.addGlow({ x, y: y + 4.6, z: z + 0.92, sx: 0.7, sy: 0.7, sz: 0.04, color: '#67E8F9' });
  ph.add(box(x, y + 4, z, 1.8, 8, 1.8));
}

export function castle(
  b: Batcher,
  ph: PhysicsWorld,
  cx: number,
  y: number,
  cz: number,
  p: WorldPalette,
  r: Rand,
): void {
  // Muro trasero y torres detrás del portal.
  b.add({ x: cx, y: y + 2, z: cz, sx: 14, sy: 4, sz: 1.2, color: p.stone });
  for (let i = -6; i <= 6; i += 2) b.add({ x: cx + i, y: y + 4.35, z: cz, sx: 0.9, sy: 0.7, sz: 1.2, color: p.stone });
  ph.add(box(cx, y + 2, cz, 14, 4, 1.2));
  tower(b, ph, cx - 7, y, cz, p, r, 6);
  tower(b, ph, cx + 7, y, cz, p, r, 6);
  b.add({ x: cx, y: y + 7, z: cz + 0.2, sx: 3, sy: 6, sz: 2.4, color: '#93C5FD' });
  b.add({ x: cx, y: y + 10.5, z: cz + 0.2, sx: 3.4, sy: 1, sz: 2.8, color: p.accent2 });
  b.addGlow({ x: cx, y: y + 7, z: cz + 1.42, sx: 1, sy: 1.6, sz: 0.04, color: '#FDE68A' });
}

// ---------------------------------------------------------------- objetos interactivos

const ITEM_COLORS: Record<ItemType, string> = {
  key: '#FBBF24',
  map: '#FDE68A',
  gear: '#94A3B8',
  battery: '#22D3EE',
  crystal: '#A78BFA',
};

/** Objeto recompensa (llave, mapa, engranaje, batería o cristal). */
export function makeItem(type: ItemType): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: ITEM_COLORS[type],
    emissive: ITEM_COLORS[type],
    emissiveIntensity: 0.35,
    metalness: 0.4,
    roughness: 0.4,
  });
  const add = (sx: number, sy: number, sz: number, x = 0, y = 0, z = 0): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    g.add(m);
  };
  switch (type) {
    case 'key':
      add(0.5, 0.5, 0.12, 0, 0.35);
      add(0.12, 0.7, 0.12, 0, -0.15);
      add(0.25, 0.1, 0.12, 0.12, -0.4);
      add(0.18, 0.1, 0.12, 0.09, -0.22);
      break;
    case 'map':
      add(0.7, 0.5, 0.04);
      add(0.12, 0.12, 0.05, 0.15, 0.05);
      break;
    case 'gear':
      add(0.5, 0.5, 0.15);
      for (let i = 0; i < 4; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.16, 0.15), mat);
        m.rotation.z = (i * Math.PI) / 4;
        g.add(m);
      }
      break;
    case 'battery':
      add(0.35, 0.65, 0.35);
      add(0.15, 0.1, 0.15, 0, 0.38);
      break;
    case 'crystal':
      add(0.35, 0.8, 0.35);
      g.rotation.z = 0.2;
      break;
  }
  return g;
}

export class Chest {
  readonly group = new THREE.Group();
  private lid = new THREE.Group();
  private item: THREE.Group;
  private openT = 0;
  private opening = false;
  private glow: THREE.Mesh;
  done = false;

  constructor(color: string, itemType: ItemType) {
    const wood = new THREE.MeshStandardMaterial({ color, flatShading: true });
    const gold = new THREE.MeshStandardMaterial({ color: '#FBBF24', metalness: 0.5, roughness: 0.4 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 0.95), wood);
    base.position.y = 0.4;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.12, 1.0), gold);
    trim.position.y = 0.78;
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.06), gold);
    lock.position.set(0, 0.62, 0.5);
    this.lid.position.set(0, 0.8, -0.47);
    const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.35, 0.95), wood);
    lidMesh.position.set(0, 0.17, 0.47);
    const lidTrim = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 1.0), gold);
    lidTrim.position.set(0, 0.36, 0.47);
    this.lid.add(lidMesh, lidTrim);
    this.item = makeItem(itemType);
    this.item.position.y = 0.6;
    this.item.visible = false;
    this.glow = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.05, 1.3),
      new THREE.MeshBasicMaterial({ color: '#FDE68A', transparent: true, opacity: 0.5 }),
    );
    this.glow.position.y = 0.03;
    this.group.add(base, trim, lock, this.lid, this.item, this.glow);
    this.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true;
    });
  }

  open(animated = true): void {
    this.done = true;
    this.opening = animated;
    if (!animated) {
      this.lid.rotation.x = -1.9;
      this.glow.visible = false;
    }
  }

  reset(): void {
    this.done = false;
    this.opening = false;
    this.openT = 0;
    this.lid.rotation.x = 0;
    this.item.visible = false;
    this.glow.visible = true;
  }

  update(dt: number, t: number): void {
    if (!this.done) {
      (this.glow.material as THREE.MeshBasicMaterial).opacity = 0.3 + Math.sin(t * 3) * 0.2;
      return;
    }
    if (this.opening) {
      this.openT += dt;
      this.lid.rotation.x = -Math.min(1.9, this.openT * 4);
      this.item.visible = this.openT < 1.8;
      this.item.position.y = 0.6 + Math.min(1.6, this.openT * 1.5);
      this.item.rotation.y += dt * 5;
      this.glow.visible = false;
      if (this.openT > 2) this.opening = false;
    }
  }
}

export class Toolbox {
  readonly group = new THREE.Group();
  private sign: THREE.Mesh;
  done = false;
  constructor(accent: string) {
    const red = new THREE.MeshStandardMaterial({ color: '#DC2626', flatShading: true });
    const metal = new THREE.MeshStandardMaterial({ color: '#94A3B8', metalness: 0.6, roughness: 0.35 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.7, 0.7), red);
    base.position.y = 0.35;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.12), metal);
    handle.position.y = 0.85;
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 2, 0.12),
      new THREE.MeshStandardMaterial({ color: '#78350F' }),
    );
    post.position.set(-0.9, 1, 0);
    this.sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.8, 0.08),
      new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.4 }),
    );
    this.sign.position.set(-0.9, 2.2, 0);
    const wrench = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.1), metal);
    wrench.position.set(-0.9, 2.2, 0.06);
    wrench.rotation.z = 0.7;
    this.group.add(base, handle, post, this.sign, wrench);
    this.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true;
    });
  }
  update(_dt: number, t: number): void {
    this.sign.rotation.y = this.done ? 0 : Math.sin(t * 2) * 0.4;
  }
}

/** Portal con tres gemas: cada código correcto enciende una. */
export class Portal {
  readonly group = new THREE.Group();
  private gems: THREE.Mesh[] = [];
  private inner: THREE.Mesh;
  private particles: THREE.Points;
  active = false;
  private codes = 0;

  constructor(stone: string, accent: string) {
    const stoneMat = new THREE.MeshStandardMaterial({ color: stone, flatShading: true });
    const pillarGeo = new THREE.BoxGeometry(1, 5, 1);
    const left = new THREE.Mesh(pillarGeo, stoneMat);
    left.position.set(-2.2, 2.5, 0);
    const right = left.clone();
    right.position.x = 2.2;
    const top = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1, 1), stoneMat);
    top.position.y = 5.3;
    const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.3, 2), stoneMat);
    base.position.y = 0.15;
    this.group.add(left, right, top, base);
    for (let i = 0; i < 3; i++) {
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.38),
        new THREE.MeshStandardMaterial({ color: '#475569', emissive: '#000000', flatShading: true }),
      );
      gem.position.set(-1.4 + i * 1.4, 6.3, 0);
      this.gems.push(gem);
      this.group.add(gem);
    }
    this.inner = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 4.6),
      new THREE.MeshBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    this.inner.position.y = 2.6;
    this.group.add(this.inner);
    const n = 80;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 3.2;
      pos[i * 3 + 1] = Math.random() * 4.6 + 0.3;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 0.6;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.particles = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: '#FDE68A', size: 0.15, transparent: true, opacity: 0.9 }),
    );
    this.particles.visible = false;
    this.group.add(this.particles);
    this.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o !== this.inner) o.castShadow = true;
    });
  }

  setCodes(n: number): void {
    this.codes = n;
    const colors = ['#FBBF24', '#14B8A6', '#8B5CF6'];
    this.gems.forEach((g, i) => {
      const m = g.material as THREE.MeshStandardMaterial;
      const on = i < n;
      m.color.set(on ? (colors[i] as string) : '#475569');
      m.emissive.set(on ? (colors[i] as string) : '#000000');
      m.emissiveIntensity = on ? 0.9 : 0;
    });
  }

  activate(): void {
    this.active = true;
    this.setCodes(3);
    this.particles.visible = true;
  }

  reset(): void {
    this.active = false;
    this.setCodes(0);
    this.particles.visible = false;
  }

  update(dt: number, t: number, reduceMotion: boolean): void {
    const mat = this.inner.material as THREE.MeshBasicMaterial;
    mat.opacity = this.active ? 0.65 + Math.sin(t * 4) * 0.15 : 0.18 + this.codes * 0.08 + Math.sin(t * 2) * 0.04;
    this.gems.forEach((g, i) => (g.rotation.y = t * (i < this.codes ? 2 : 0.5)));
    if (this.active && !reduceMotion) {
      this.particles.rotation.y += dt * 0.5;
      const pos = this.particles.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) + dt * 1.5;
        if (y > 5) y = 0.3;
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
    }
  }
}

/** Bloki, el guía: un pequeño robot-bloque amistoso. */
export function makeGuide(accent: string): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: '#F8FAFC', flatShading: true });
  const acc = new THREE.MeshStandardMaterial({ color: accent, flatShading: true });
  const dark = new THREE.MeshBasicMaterial({ color: '#0F172A' });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.7), acc);
  torso.position.y = 0.7;
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 0.9), body);
  head.position.y = 1.6;
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.55, 0.05), dark);
  screen.position.set(0, 1.6, 0.46);
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#5EEAD4', toneMapped: false });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.03), eyeMat);
  eyeL.position.set(-0.18, 1.65, 0.49);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.18;
  const smile = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.03), eyeMat);
  smile.position.set(0, 1.45, 0.49);
  const antenna = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.06), body);
  antenna.position.y = 2.25;
  const tip = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 8, 6),
    new THREE.MeshBasicMaterial({ color: '#FBBF24', toneMapped: false }),
  );
  tip.position.y = 2.5;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.35, 0.25), body);
  legL.position.set(-0.22, 0.17, 0);
  const legR = legL.clone();
  legR.position.x = 0.22;
  g.add(torso, head, screen, eyeL, eyeR, smile, antenna, tip, legL, legR);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return g;
}

export function makeGem(): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.4),
    new THREE.MeshStandardMaterial({
      color: '#22D3EE',
      emissive: '#0891B2',
      emissiveIntensity: 0.6,
      flatShading: true,
      metalness: 0.3,
    }),
  );
  m.castShadow = true;
  return m;
}

/** Marcador flotante que señala el siguiente objetivo de la misión. */
export function makeBeacon(color: string): THREE.Group {
  const g = new THREE.Group();
  const diamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.35),
    new THREE.MeshBasicMaterial({ color, toneMapped: false }),
  );
  diamond.name = 'diamond';
  const column = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 6, 8, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, toneMapped: false, depthWrite: false }),
  );
  column.position.y = -3;
  g.add(diamond, column);
  return g;
}
