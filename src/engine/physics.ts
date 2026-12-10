/**
 * Física sencilla con cajas alineadas a los ejes (AABB): gravedad, colisiones,
 * detección del suelo y subida automática de escalones bajos.
 */
export interface Box {
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
  /** Isla a la que pertenece (para reaparecer tras una caída). */
  tag?: string;
  /** Las cajas desactivadas no colisionan (p. ej. un puente aún no reparado). */
  enabled?: boolean;
}

export function box(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, tag?: string): Box {
  return {
    minX: cx - sx / 2,
    maxX: cx + sx / 2,
    minY: cy - sy / 2,
    maxY: cy + sy / 2,
    minZ: cz - sz / 2,
    maxZ: cz + sz / 2,
    ...(tag ? { tag } : {}),
  };
}

export interface Body {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
  groundTag: string | null;
}

export const PLAYER = { half: 0.32, height: 1.7, step: 0.45 } as const;

function overlaps(b: Body, c: Box): boolean {
  return (
    b.x + PLAYER.half > c.minX &&
    b.x - PLAYER.half < c.maxX &&
    b.z + PLAYER.half > c.minZ &&
    b.z - PLAYER.half < c.maxZ &&
    b.y + PLAYER.height > c.minY &&
    b.y < c.maxY
  );
}

export class PhysicsWorld {
  boxes: Box[] = [];
  gravity = 26;
  bounds = 70;

  add(b: Box): Box {
    this.boxes.push(b);
    return b;
  }

  private active(): Box[] {
    return this.boxes.filter((b) => b.enabled !== false);
  }

  /** Avanza la simulación un paso de tiempo. */
  step(body: Body, dt: number): void {
    const boxes = this.active();
    body.vy -= this.gravity * dt;
    if (body.vy < -40) body.vy = -40;

    // Eje X
    body.x += body.vx * dt;
    for (const c of boxes) {
      if (!overlaps(body, c)) continue;
      if (c.maxY - body.y <= PLAYER.step && body.vy <= 0.1) {
        body.y = c.maxY;
        continue;
      }
      body.x = body.vx > 0 ? c.minX - PLAYER.half - 0.001 : c.maxX + PLAYER.half + 0.001;
      body.vx = 0;
    }
    // Eje Z
    body.z += body.vz * dt;
    for (const c of boxes) {
      if (!overlaps(body, c)) continue;
      if (c.maxY - body.y <= PLAYER.step && body.vy <= 0.1) {
        body.y = c.maxY;
        continue;
      }
      body.z = body.vz > 0 ? c.minZ - PLAYER.half - 0.001 : c.maxZ + PLAYER.half + 0.001;
      body.vz = 0;
    }
    // Eje Y
    body.y += body.vy * dt;
    body.grounded = false;
    for (const c of boxes) {
      if (!overlaps(body, c)) continue;
      if (body.vy <= 0) {
        body.y = c.maxY;
        body.vy = 0;
        body.grounded = true;
        body.groundTag = c.tag ?? body.groundTag;
      } else {
        body.y = c.minY - PLAYER.height - 0.001;
        body.vy = 0;
      }
    }
    // Pequeña tolerancia: si está justo encima de una caja, cuenta como suelo.
    if (!body.grounded && body.vy <= 0) {
      for (const c of boxes) {
        if (
          Math.abs(body.y - c.maxY) < 0.03 &&
          body.x + PLAYER.half > c.minX &&
          body.x - PLAYER.half < c.maxX &&
          body.z + PLAYER.half > c.minZ &&
          body.z - PLAYER.half < c.maxZ
        ) {
          body.grounded = true;
          body.groundTag = c.tag ?? body.groundTag;
          break;
        }
      }
    }
    // Límites del escenario
    body.x = Math.max(-this.bounds, Math.min(this.bounds, body.x));
    body.z = Math.max(-this.bounds, Math.min(this.bounds, body.z));
  }

  /** Altura de la superficie más alta bajo un punto (para colocar objetos). */
  heightAt(x: number, z: number, fallback = 0): number {
    let best = -Infinity;
    for (const c of this.active()) {
      if (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) best = Math.max(best, c.maxY);
    }
    return best === -Infinity ? fallback : best;
  }
}
