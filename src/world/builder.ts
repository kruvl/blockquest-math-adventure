import * as THREE from 'three';
import { createRng } from '../core/rng';
import { box, PhysicsWorld } from '../engine/physics';
import { islandById, type IslandDef, type StationDef, type WorldDef } from '../worlds/definitions';
import { Batcher, jitter } from './batcher';
import * as P from './props';

export interface StationVisual {
  def: StationDef;
  position: THREE.Vector3;
  chest?: P.Chest;
  toolbox?: P.Toolbox;
  portal?: P.Portal;
}

export interface BuiltWorld {
  root: THREE.Group;
  physics: PhysicsWorld;
  stations: Map<string, StationVisual>;
  gems: Array<{ index: number; mesh: THREE.Mesh; position: THREE.Vector3; collected: boolean }>;
  guide: { group: THREE.Group; position: THREE.Vector3 };
  beacon: THREE.Group;
  /** Revela el puente reparable (0 = oculto, 1 = completo). */
  setBridge(fraction: number, animate: boolean): void;
  islandCenter(tag: string | null): THREE.Vector3;
  update(dt: number, t: number, reduceMotion: boolean): void;
}

const keepClear = (world: WorldDef): Array<[number, number, number]> => [
  ...world.stations.map((s) => [s.pos[0], s.pos[1], 3.2] as [number, number, number]),
  [world.guide[0], world.guide[1], 2.5],
  [world.spawn[0], world.spawn[2], 3],
  [0, 31, 4.5],
];

function onPath(x: number, z: number): boolean {
  // Caminos principales: eje z (centro) y eje x a la altura de los puentes laterales.
  return Math.abs(x) < 2.2 || Math.abs(z + 4) < 2.2;
}

/**
 * Construye la escena 3D de un mundo a partir de sus datos.
 * Los bloques estáticos se agrupan con InstancedMesh; los objetos animados son mallas propias.
 */
export function buildWorld(world: WorldDef, scene: THREE.Scene, shadowMapSize: number): BuiltWorld {
  const rng = createRng(world.index * 7919);
  const r = (): number => rng.next();
  const p = world.palette;
  const root = new THREE.Group();
  const physics = new PhysicsWorld();
  physics.gravity = world.gravity;
  const b = new Batcher();
  const animated: Array<(dt: number, t: number, rm: boolean) => void> = [];

  // --- cielo, niebla y luces
  scene.background = new THREE.Color(p.sky);
  scene.fog = new THREE.Fog(p.fog, 55, 140);
  const hemi = new THREE.HemisphereLight('#FFFFFF', p.dirt, world.id === 'w4' ? 1.2 : 1.6);
  root.add(hemi);
  const sun = new THREE.DirectionalLight('#FFF7E0', world.id === 'w4' ? 1.6 : 2.2);
  sun.position.set(30, 50, 20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
  const sc = sun.shadow.camera;
  sc.left = -48;
  sc.right = 48;
  sc.top = 48;
  sc.bottom = -48;
  sc.near = 1;
  sc.far = 140;
  sun.shadow.bias = -0.0008;
  root.add(sun);
  if (world.id === 'w4') root.add(new THREE.AmbientLight('#A78BFA', 0.6));

  // --- islas
  const islandBlocks = (isl: IslandDef): void => {
    const x0 = Math.round(isl.x - isl.w / 2);
    const z0 = Math.round(isl.z - isl.d / 2);
    for (let i = 0; i < isl.w; i++) {
      for (let j = 0; j < isl.d; j++) {
        b.add({
          x: x0 + i + 0.5,
          y: isl.h - 0.5,
          z: z0 + j + 0.5,
          sx: 1,
          sy: 1,
          sz: 1,
          color: jitter(p.grass, 0.08, r),
        });
      }
    }
    // Capas inferiores escalonadas (forma de isla flotante).
    const depth = 5;
    for (let k = 1; k <= depth; k++) {
      const shrink = k * 1.1 + r() * 0.4;
      const w = Math.max(2, isl.w - shrink * 2);
      const d = Math.max(2, isl.d - shrink * 2);
      b.add({
        x: isl.x,
        y: isl.h - 0.5 - k * 1.0,
        z: isl.z,
        sx: w,
        sy: 1,
        sz: d,
        color: jitter(k < 2 ? p.dirt : p.stone, 0.1, r),
      });
    }
    physics.add(box(isl.x, isl.h - 3, isl.z, isl.w, 6, isl.d, isl.id));
  };
  world.islands.forEach(islandBlocks);

  // --- puentes
  let bridgePlanks: Array<{ mesh: THREE.Mesh; collider: ReturnType<typeof box>; target: number }> = [];
  const plankMat = new THREE.MeshStandardMaterial({ color: '#A16207', flatShading: true });
  const plankGeo = new THREE.BoxGeometry(3, 0.3, 1.02);
  for (const br of world.bridges) {
    const [x1, y1, z1] = br.from;
    const [x2, y2, z2] = br.to;
    const len = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.ceil(len);
    const alongX = Math.abs(x2 - x1) > Math.abs(z2 - z1);
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      const x = x1 + (x2 - x1) * f;
      const z = z1 + (z2 - z1) * f;
      const top = y1 + (y2 - y1) * f;
      const sx = alongX ? 1.02 : 3;
      const sz = alongX ? 3 : 1.02;
      if (br.requiresMission) {
        const mesh = new THREE.Mesh(plankGeo, plankMat);
        if (alongX) mesh.rotation.y = Math.PI / 2;
        mesh.position.set(x, top - 0.15, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.visible = false;
        root.add(mesh);
        const collider = physics.add({ ...box(x, top - 0.15, z, sx, 0.3, sz), enabled: false });
        bridgePlanks.push({ mesh, collider, target: top - 0.15 });
      } else {
        b.add({ x, y: top - 0.15, z, sx, sy: 0.3, sz, color: jitter('#A16207', 0.1, r) });
        physics.add(box(x, top - 0.15, z, sx, 0.3, sz));
        if (i % 2 === 0) {
          for (const side of [-1.6, 1.6]) {
            const px = alongX ? x : x + side;
            const pz = alongX ? z + side : z;
            b.add({ x: px, y: top + 0.4, z: pz, sx: 0.15, sy: 1.1, sz: 0.15, color: '#78350F' });
          }
        }
      }
    }
    if (!br.requiresMission) {
      // Barandas laterales (no colisionan, solo decoran).
      for (const side of [-1.6, 1.6]) {
        b.add({
          x: alongX ? (x1 + x2) / 2 : x1 + side,
          y: (y1 + y2) / 2 + 0.9,
          z: alongX ? z1 + side : (z1 + z2) / 2,
          sx: alongX ? len : 0.1,
          sy: 0.1,
          sz: alongX ? 0.1 : len,
          rz: alongX ? Math.atan2(y2 - y1, x2 - x1) : 0,
          rx: alongX ? 0 : -Math.atan2(y2 - y1, z2 - z1),
          color: '#78350F',
        });
      }
    }
  }
  bridgePlanks = bridgePlanks.sort((a, c) => a.mesh.position.z - c.mesh.position.z);

  // --- escalones flotantes hacia la isla alta
  for (const st of world.stairs) {
    const [x1, y1, z1] = st.from;
    const [, y2, z2] = st.to;
    const steps = 5;
    for (let i = 1; i <= steps; i++) {
      const f = i / (steps + 0.5);
      const z = z1 + (z2 - z1) * f;
      const top = y1 + ((y2 - y1) * i) / steps;
      b.add({ x: x1, y: top - 0.5, z, sx: 3, sy: 1, sz: 2.2, color: jitter(p.grass, 0.1, r) });
      b.add({ x: x1, y: top - 1.3, z, sx: 2.4, sy: 0.6, sz: 1.6, color: p.dirt });
      physics.add(box(x1, top - 0.5, z, 3, 1, 2.2, 'start'));
    }
  }

  // --- decoración temática
  const clear = keepClear(world);
  const isClear = (x: number, z: number): boolean =>
    !onPath(x, z) && clear.every(([cx, cz, rad]) => Math.hypot(x - cx, z - cz) > rad);
  for (const isl of world.islands) {
    const count = Math.round((isl.w * isl.d) / 30);
    for (let i = 0; i < count; i++) {
      const x = isl.x + (r() - 0.5) * (isl.w - 2.5);
      const z = isl.z + (r() - 0.5) * (isl.d - 2.5);
      if (!isClear(x, z)) continue;
      const y = isl.h;
      switch (world.decoration) {
        case 'trees':
          if (r() > 0.35) P.tree(b, physics, x, y, z, p, r);
          else P.flowers(b, x, y, z, r);
          break;
        case 'palms':
          if (r() > 0.45) P.palm(b, physics, x, y, z, p, r);
          else if (r() > 0.5) P.barrel(b, physics, x, y, z);
          else P.rock(b, x, y, z, p, r);
          break;
        case 'buildings':
          if (isl.id !== 'start' && r() > 0.4) P.building(b, physics, x, y, z, p, r);
          else if (r() > 0.5) P.cone(b, x, y, z);
          else P.tree(b, physics, x, y, z, p, r);
          break;
        case 'crystals':
          if (r() > 0.5) P.crystal(b, x, y, z, p, r);
          else P.crater(b, x, y, z, p);
          break;
        case 'towers':
          if (isl.id !== 'start' && r() > 0.6) P.tower(b, physics, x, y, z, p, r, 3);
          else if (r() > 0.4) P.hedge(b, x, y, z, p, r);
          else P.tree(b, physics, x, y, z, p, r);
          break;
      }
    }
  }
  if (world.decoration === 'buildings') {
    // Carretera en la isla de inicio.
    b.add({ x: 0, y: 0.02, z: 0, sx: 3.2, sy: 0.05, sz: 20, color: '#374151' });
    for (let z = -9; z <= 9; z += 2) b.add({ x: 0, y: 0.05, z, sx: 0.15, sy: 0.02, sz: 0.9, color: '#FDE047' });
  }

  // --- monumento del mundo (en la isla de inicio o junto a ella)
  const lx = 7.5;
  const lz = -5;
  switch (world.landmark) {
    case 'windmill': {
      const blades = P.windmill(b, physics, lx, 0, lz);
      root.add(blades);
      animated.push((dt, _t, rm) => (blades.rotation.z += dt * (rm ? 0.2 : 0.8)));
      break;
    }
    case 'ship':
      P.ship(b, physics, 40, -1.4, 6);
      break;
    case 'crane': {
      const arm = P.crane(b, physics, lx, 0, lz);
      root.add(arm);
      animated.push((_dt, t, rm) => (arm.rotation.y = rm ? 0.6 : Math.sin(t * 0.3) * 1.2));
      break;
    }
    case 'rocket':
      P.rocket(b, physics, lx, 0, lz);
      break;
    case 'castle':
      P.castle(b, physics, 0, 1, 35.2, p, r);
      break;
  }

  // --- nubes o estrellas
  if (world.id === 'w4') {
    const n = 500;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const e = r() * Math.PI * 0.5;
      const rad = 150;
      pos[i * 3] = Math.cos(a) * Math.cos(e) * rad;
      pos[i * 3 + 1] = Math.sin(e) * rad - 10;
      pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * rad;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#FFFFFF', size: 0.7, fog: false }));
    root.add(stars);
    const planet = new THREE.Mesh(
      new THREE.IcosahedronGeometry(14, 1),
      new THREE.MeshStandardMaterial({ color: '#F472B6', flatShading: true }),
    );
    planet.position.set(-70, 35, -90);
    root.add(planet);
    animated.push((dt) => (planet.rotation.y += dt * 0.05));
  } else {
    for (let i = 0; i < 14; i++) {
      const a = r() * Math.PI * 2;
      const rad = 50 + r() * 40;
      P.cloud(b, Math.cos(a) * rad, 14 + r() * 18, Math.sin(a) * rad, r);
    }
  }

  // --- agua lejana (mar de nubes o de agua bajo las islas)
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400),
    new THREE.MeshStandardMaterial({ color: p.water, transparent: true, opacity: 0.85, roughness: 0.3 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -9;
  water.receiveShadow = true;
  root.add(water);

  root.add(b.build());

  // --- estaciones
  const stations = new Map<string, StationVisual>();
  for (const s of world.stations) {
    const isl = islandById(world, s.island);
    const pos = new THREE.Vector3(s.pos[0], isl.h, s.pos[1]);
    const v: StationVisual = { def: s, position: pos };
    if (s.type === 'chest') {
      v.chest = new P.Chest(world.id === 'w4' ? '#E2E8F0' : world.id === 'w3' ? '#F97316' : '#92400E', world.item);
      v.chest.group.position.copy(pos);
      v.chest.group.rotation.y = Math.atan2(-pos.x, -pos.z) + Math.PI;
      root.add(v.chest.group);
      physics.add(box(pos.x, pos.y + 0.5, pos.z, 1.2, 1, 1.2));
      const chest = v.chest;
      animated.push((dt, t) => chest.update(dt, t));
    } else if (s.type === 'repair') {
      v.toolbox = new P.Toolbox(p.accent);
      v.toolbox.group.position.copy(pos);
      root.add(v.toolbox.group);
      const tb = v.toolbox;
      animated.push((dt, t) => tb.update(dt, t));
    } else {
      v.portal = new P.Portal(p.stone, p.accent2);
      v.portal.group.position.copy(pos);
      root.add(v.portal.group);
      physics.add(box(pos.x - 2.2, pos.y + 2.5, pos.z, 1, 5, 1));
      physics.add(box(pos.x + 2.2, pos.y + 2.5, pos.z, 1, 5, 1));
      const portal = v.portal;
      animated.push((dt, t, rm) => portal.update(dt, t, rm));
    }
    stations.set(s.id, v);
  }

  // --- gemas flotantes
  const gems = world.gems.map(([x, y, z], index) => {
    const mesh = P.makeGem();
    mesh.position.set(x, y, z);
    root.add(mesh);
    return { index, mesh, position: new THREE.Vector3(x, y, z), collected: false };
  });
  animated.push((dt, t) => {
    for (const g of gems) {
      if (g.collected) continue;
      g.mesh.rotation.y += dt * 1.5;
      g.mesh.position.y = g.position.y + Math.sin(t * 2 + g.index) * 0.2;
    }
  });

  // --- guía
  const guide = P.makeGuide(p.accent2);
  const guidePos = new THREE.Vector3(world.guide[0], islandById(world, 'start').h, world.guide[1]);
  guide.position.copy(guidePos);
  guide.rotation.y = 0.5;
  root.add(guide);
  physics.add(box(guidePos.x, guidePos.y + 1, guidePos.z, 0.9, 2, 0.8));
  animated.push((_dt, t, rm) => {
    guide.position.y = guidePos.y + (rm ? 0 : Math.abs(Math.sin(t * 2)) * 0.12);
  });

  // --- marcador del objetivo
  const beacon = P.makeBeacon(p.accent);
  beacon.visible = false;
  root.add(beacon);
  animated.push((dt, t, rm) => {
    const d = beacon.getObjectByName('diamond');
    if (d) {
      d.rotation.y += dt * 2;
      d.position.y = rm ? 0 : Math.sin(t * 3) * 0.25;
    }
  });

  scene.add(root);

  let bridgeTarget = 0;
  let bridgeShown = 0;
  const applyBridge = (): void => {
    const visibleCount = Math.round(bridgePlanks.length * bridgeShown);
    bridgePlanks.forEach((pl, i) => {
      const on = i < visibleCount;
      pl.mesh.visible = on;
      pl.collider.enabled = on;
    });
  };
  animated.push((dt) => {
    if (bridgeShown < bridgeTarget) {
      bridgeShown = Math.min(bridgeTarget, bridgeShown + dt * 0.8);
      applyBridge();
    }
    for (const pl of bridgePlanks) {
      if (pl.mesh.visible && pl.mesh.position.y < pl.target)
        pl.mesh.position.y = Math.min(pl.target, pl.mesh.position.y + dt * 6);
    }
  });

  return {
    root,
    physics,
    stations,
    gems,
    guide: { group: guide, position: guidePos },
    beacon,
    setBridge(fraction, animate) {
      bridgeTarget = Math.max(0, Math.min(1, fraction));
      if (!animate) {
        bridgeShown = bridgeTarget;
        applyBridge();
      } else if (bridgeTarget < bridgeShown) {
        bridgeShown = bridgeTarget;
        applyBridge();
      } else {
        // Las tablas nuevas suben desde abajo.
        bridgePlanks.forEach((pl, i) => {
          if (i >= Math.round(bridgePlanks.length * bridgeShown)) pl.mesh.position.y = pl.target - 2;
        });
      }
    },
    islandCenter(tag) {
      const isl = world.islands.find((i) => i.id === tag) ?? world.islands[0];
      if (!isl) return new THREE.Vector3(...world.spawn);
      if (isl.id === 'start') return new THREE.Vector3(world.spawn[0], isl.h + 1, world.spawn[2]);
      return new THREE.Vector3(isl.x, isl.h + 1, isl.z + (isl.id === 'portal' ? -4 : 0));
    },
    update(dt, t, rm) {
      for (const fn of animated) fn(dt, t, rm);
    },
  };
}
