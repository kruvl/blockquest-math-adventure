import * as THREE from 'three';
import type { Graphics } from '../storage/schema';

/** Ajustes de calidad gráfica: resolución, antialiasing y sombras. */
export const QUALITY: Record<
  Graphics,
  { pixelRatio: number; shadows: boolean; shadowMap: number; antialias: boolean }
> = {
  low: { pixelRatio: 0.85, shadows: false, shadowMap: 512, antialias: false },
  medium: { pixelRatio: 1.25, shadows: true, shadowMap: 1024, antialias: true },
  high: { pixelRatio: 2, shadows: true, shadowMap: 2048, antialias: true },
};

/** Comprueba si el navegador puede crear un contexto WebGL. */
export function webglAvailable(): boolean {
  try {
    if (new URLSearchParams(location.search).has('nowebgl')) return false;
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch {
    return false;
  }
}

export type FrameCallback = (dt: number, elapsed: number) => void;

/**
 * Motor gráfico: renderizador, escena, cámara y bucle de animación.
 * Pausa el bucle cuando la pestaña no está visible para ahorrar batería.
 */
export class Engine {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private callbacks: FrameCallback[] = [];
  private running = false;
  private rafId = 0;
  private last = 0;
  private elapsed = 0;
  private resizeObserver: ResizeObserver;
  private onVisibility = (): void => {
    if (document.hidden) this.stopLoop();
    else if (this.wantRunning) this.startLoop();
  };
  private wantRunning = false;
  /** Medición de FPS (media móvil). */
  fps = 60;
  quality: Graphics;

  constructor(
    private container: HTMLElement,
    quality: Graphics,
  ) {
    this.quality = quality;
    const q = QUALITY[quality];
    this.renderer = new THREE.WebGLRenderer({ antialias: q.antialias, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.className = 'game-canvas';
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    container.appendChild(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
    this.applyQuality(quality);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.resize();
  }

  applyQuality(quality: Graphics): void {
    this.quality = quality;
    const q = QUALITY[quality];
    // En pantallas pequeñas (móviles) se limita más la resolución.
    const mobileCap = Math.min(window.innerWidth, window.innerHeight) < 600 ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio, mobileCap));
    this.renderer.shadowMap.enabled = q.shadows;
    this.resize();
  }

  resize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  onFrame(cb: FrameCallback): () => void {
    this.callbacks.push(cb);
    return () => {
      this.callbacks = this.callbacks.filter((c) => c !== cb);
    };
  }

  start(): void {
    this.wantRunning = true;
    if (!document.hidden) this.startLoop();
  }

  stop(): void {
    this.wantRunning = false;
    this.stopLoop();
  }

  private startLoop(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const tick = (now: number): void => {
      if (!this.running) return;
      // Límite de dt: evita saltos enormes tras una pausa.
      const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      this.elapsed += dt;
      if (dt > 0) this.fps = this.fps * 0.95 + (1 / dt) * 0.05;
      for (const cb of this.callbacks) cb(dt, this.elapsed);
      this.renderer.render(this.scene, this.camera);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }

  /** Libera geometrías, materiales y texturas de un objeto. */
  static disposeObject(obj: THREE.Object3D): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    obj.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) geometries.add(mesh.geometry);
      const m = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(m)) m.forEach((x) => materials.add(x));
      else if (m) materials.add(m);
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => {
      for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose();
      m.dispose();
    });
  }

  clearScene(): void {
    for (const child of this.scene.children.slice()) {
      this.scene.remove(child);
      Engine.disposeObject(child);
    }
    this.scene.fog = null;
    this.scene.background = null;
  }

  dispose(): void {
    this.stop();
    this.clearScene();
    this.callbacks = [];
    this.resizeObserver.disconnect();
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
