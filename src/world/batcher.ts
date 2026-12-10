import * as THREE from 'three';

/**
 * Agrupa todos los bloques estáticos de un mundo en una sola InstancedMesh con
 * colores por instancia: miles de bloques en una única llamada de dibujo.
 */
export interface BlockSpec {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  color: string | THREE.Color;
  rx?: number;
  ry?: number;
  rz?: number;
}

const UNIT = new THREE.BoxGeometry(1, 1, 1);

export class Batcher {
  private blocks: BlockSpec[] = [];
  private glow: BlockSpec[] = [];

  add(b: BlockSpec): void {
    this.blocks.push(b);
  }

  /** Bloques luminosos (ventanas, cristales): material sin iluminación. */
  addGlow(b: BlockSpec): void {
    this.glow.push(b);
  }

  get count(): number {
    return this.blocks.length + this.glow.length;
  }

  private buildMesh(list: BlockSpec[], material: THREE.Material, shadows: boolean): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(UNIT, material, Math.max(1, list.length));
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const c = new THREE.Color();
    list.forEach((b, i) => {
      e.set(b.rx ?? 0, b.ry ?? 0, b.rz ?? 0);
      q.setFromEuler(e);
      p.set(b.x, b.y, b.z);
      s.set(b.sx, b.sy, b.sz);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, typeof b.color === 'string' ? c.set(b.color) : b.color);
    });
    mesh.count = list.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    mesh.computeBoundingSphere();
    return mesh;
  }

  build(): THREE.Group {
    const g = new THREE.Group();
    if (this.blocks.length) {
      g.add(
        this.buildMesh(
          this.blocks,
          new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.02, flatShading: true }),
          true,
        ),
      );
    }
    if (this.glow.length) {
      g.add(this.buildMesh(this.glow, new THREE.MeshBasicMaterial({ toneMapped: false }), false));
    }
    return g;
  }
}

/** Varía ligeramente un color para dar textura a los bloques. */
export function jitter(hex: string, amount: number, rand: () => number): THREE.Color {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + (rand() - 0.5) * amount)));
  return c;
}
