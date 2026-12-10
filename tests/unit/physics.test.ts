import { describe, expect, it } from 'vitest';
import { box, PhysicsWorld, type Body } from '../../src/engine/physics';

const body = (x: number, y: number, z: number): Body => ({
  x,
  y,
  z,
  vx: 0,
  vy: 0,
  vz: 0,
  grounded: false,
  groundTag: null,
});

describe('física', () => {
  it('la gravedad hace caer al jugador hasta el suelo', () => {
    const w = new PhysicsWorld();
    w.add(box(0, -0.5, 0, 10, 1, 10, 'start'));
    const b = body(0, 3, 0);
    for (let i = 0; i < 120; i++) w.step(b, 1 / 60);
    expect(b.y).toBeCloseTo(0, 3);
    expect(b.grounded).toBe(true);
    expect(b.groundTag).toBe('start');
  });

  it('las paredes bloquean el paso', () => {
    const w = new PhysicsWorld();
    w.add(box(0, -0.5, 0, 20, 1, 20));
    w.add(box(3, 1, 0, 1, 2, 4));
    const b = body(0, 0, 0);
    for (let i = 0; i < 120; i++) {
      b.vx = 5;
      w.step(b, 1 / 60);
    }
    expect(b.x).toBeLessThan(2.5);
  });

  it('sube escalones bajos automáticamente pero no los altos', () => {
    const w = new PhysicsWorld();
    w.add(box(0, -0.5, 0, 20, 1, 20));
    w.add(box(4, 0.15, 0, 4, 0.3, 4));
    const b = body(0, 0, 0);
    // 1 segundo a 4 unidades/s: termina en x = 4, encima del escalón (x de 2 a 6).
    for (let i = 0; i < 60; i++) {
      b.vx = 4;
      w.step(b, 1 / 60);
    }
    expect(b.y).toBeCloseTo(0.3, 2);
    const w2 = new PhysicsWorld();
    w2.add(box(0, -0.5, 0, 20, 1, 20));
    w2.add(box(4, 0.4, 0, 4, 0.8, 4));
    const c = body(0, 0, 0);
    for (let i = 0; i < 120; i++) {
      c.vx = 4;
      w2.step(c, 1 / 60);
    }
    expect(c.y).toBeCloseTo(0, 2);
  });

  it('las cajas desactivadas (puente sin reparar) no sostienen al jugador', () => {
    const w = new PhysicsWorld();
    const plank = w.add({ ...box(0, -0.15, 0, 3, 0.3, 3), enabled: false });
    const b = body(0, 0, 0);
    for (let i = 0; i < 30; i++) w.step(b, 1 / 60);
    expect(b.y).toBeLessThan(-0.5);
    plank.enabled = true;
    const c = body(0, 1, 0);
    for (let i = 0; i < 60; i++) w.step(c, 1 / 60);
    expect(c.grounded).toBe(true);
  });

  it('mantiene al jugador dentro de los límites del escenario', () => {
    const w = new PhysicsWorld();
    const b = body(0, 0, 0);
    b.vx = 1000;
    w.step(b, 0.5);
    expect(b.x).toBeLessThanOrEqual(w.bounds);
  });
});
