/**
 * Controles: teclado (W A S D / flechas, Espacio, E, Esc), ratón (arrastrar para
 * girar la cámara) y controles táctiles (joystick virtual, botones y arrastre de cámara).
 */
export interface InputLabels {
  joystick: string;
  camera: string;
  jump: string;
  interact: string;
  pause: string;
}

export class Input {
  enabled = true;
  sensitivity = 1;
  private keys = new Set<string>();
  private jumpQueued = false;
  private interactQueued = false;
  private camDX = 0;
  private camDY = 0;
  private joyX = 0;
  private joyY = 0;
  private dragging: { id: number; x: number; y: number } | null = null;
  private joyPointer: number | null = null;
  private joyCenter = { x: 0, y: 0 };
  readonly touchLayer: HTMLDivElement;
  private knob: HTMLDivElement;
  private joyBase: HTMLDivElement;
  readonly interactButton: HTMLButtonElement;
  readonly isTouch: boolean;
  onPause: (() => void) | null = null;
  /** Se llama al detectar movimiento/salto/cámara (para el tutorial). */
  onActivity: ((kind: 'move' | 'jump' | 'camera') => void) | null = null;

  private handlers: Array<[EventTarget, string, EventListener]> = [];

  constructor(
    private surface: HTMLElement,
    labels: InputLabels,
  ) {
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

    this.touchLayer = document.createElement('div');
    this.touchLayer.className = 'touch-controls';
    if (!this.isTouch) this.touchLayer.classList.add('touch-controls--hidden');

    this.joyBase = document.createElement('div');
    this.joyBase.className = 'joystick';
    this.joyBase.setAttribute('role', 'application');
    this.joyBase.setAttribute('aria-label', labels.joystick);
    this.knob = document.createElement('div');
    this.knob.className = 'joystick__knob';
    this.joyBase.appendChild(this.knob);

    const jump = document.createElement('button');
    jump.className = 'touch-btn touch-btn--jump';
    jump.type = 'button';
    jump.textContent = '⤒';
    jump.setAttribute('aria-label', labels.jump);

    this.interactButton = document.createElement('button');
    this.interactButton.className = 'touch-btn touch-btn--interact';
    this.interactButton.type = 'button';
    this.interactButton.textContent = '✋';
    this.interactButton.setAttribute('aria-label', labels.interact);

    this.touchLayer.append(this.joyBase, jump, this.interactButton);
    surface.appendChild(this.touchLayer);

    this.listen(window, 'keydown', (e) => this.onKey(e as KeyboardEvent, true));
    this.listen(window, 'keyup', (e) => this.onKey(e as KeyboardEvent, false));
    this.listen(window, 'blur', () => this.keys.clear());
    this.listen(surface, 'pointerdown', (e) => this.onPointerDown(e as PointerEvent));
    this.listen(window, 'pointermove', (e) => this.onPointerMove(e as PointerEvent));
    this.listen(window, 'pointerup', (e) => this.onPointerUp(e as PointerEvent));
    this.listen(window, 'pointercancel', (e) => this.onPointerUp(e as PointerEvent));
    this.listen(jump, 'pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.jumpQueued = true;
      this.onActivity?.('jump');
    });
    this.listen(this.interactButton, 'pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.interactQueued = true;
    });
    this.listen(this.joyBase, 'pointerdown', (e) => this.onJoyDown(e as PointerEvent));
  }

  private listen(target: EventTarget, type: string, fn: EventListener): void {
    target.addEventListener(type, fn, { passive: false });
    this.handlers.push([target, type, fn]);
  }

  private typingInField(): boolean {
    const el = document.activeElement;
    return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
  }

  private onKey(e: KeyboardEvent, down: boolean): void {
    if (this.typingInField() || e.defaultPrevented) return;
    if (down && e.code === 'Escape') {
      // Si hay una ventana abierta, Escape la cierra; no abre la pausa.
      if (document.querySelector('.overlay')) return;
      this.onPause?.();
      return;
    }
    if (!this.enabled) {
      this.keys.clear();
      return;
    }
    const handled = [
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Space',
      'KeyE',
    ];
    if (!handled.includes(e.code)) return;
    // Evita que la página se desplace con las flechas o el espacio.
    if (!(document.activeElement instanceof HTMLButtonElement) || e.code !== 'Space') e.preventDefault();
    if (down) {
      if (e.code === 'Space' && !e.repeat) {
        this.jumpQueued = true;
        this.onActivity?.('jump');
      }
      if (e.code === 'KeyE' && !e.repeat) this.interactQueued = true;
      this.keys.add(e.code);
      if (e.code !== 'Space' && e.code !== 'KeyE') this.onActivity?.('move');
    } else {
      this.keys.delete(e.code);
    }
  }

  private onPointerDown(e: PointerEvent): void {
    if (!this.enabled) return;
    if (e.target !== this.surface && !(e.target as HTMLElement).classList.contains('game-canvas')) return;
    if (this.dragging) return;
    this.dragging = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }

  private onPointerMove(e: PointerEvent): void {
    if (this.joyPointer === e.pointerId) {
      const dx = e.clientX - this.joyCenter.x;
      const dy = e.clientY - this.joyCenter.y;
      const max = 48;
      const len = Math.hypot(dx, dy);
      const k = len > max ? max / len : 1;
      this.knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      this.joyX = (dx * k) / max;
      this.joyY = (dy * k) / max;
      if (len > 8) this.onActivity?.('move');
      return;
    }
    if (this.dragging && this.dragging.id === e.pointerId) {
      this.camDX += e.clientX - this.dragging.x;
      this.camDY += e.clientY - this.dragging.y;
      this.dragging.x = e.clientX;
      this.dragging.y = e.clientY;
      this.onActivity?.('camera');
    }
  }

  private onPointerUp(e: PointerEvent): void {
    if (this.joyPointer === e.pointerId) {
      this.joyPointer = null;
      this.joyX = 0;
      this.joyY = 0;
      this.knob.style.transform = '';
    }
    if (this.dragging?.id === e.pointerId) this.dragging = null;
  }

  private onJoyDown(e: PointerEvent): void {
    e.stopPropagation();
    e.preventDefault();
    const r = this.joyBase.getBoundingClientRect();
    this.joyCenter = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    this.joyPointer = e.pointerId;
    this.onPointerMove(e);
  }

  /** Dirección de movimiento: x a la derecha, y hacia delante (−1..1). */
  move(): { x: number; y: number } {
    if (!this.enabled) return { x: 0, y: 0 };
    let x = this.joyX;
    let y = -this.joyY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  consumeJump(): boolean {
    const j = this.jumpQueued && this.enabled;
    this.jumpQueued = false;
    return j;
  }

  consumeInteract(): boolean {
    const i = this.interactQueued && this.enabled;
    this.interactQueued = false;
    return i;
  }

  /** Giro de cámara acumulado desde la última lectura (radianes). */
  consumeCamera(): { yaw: number; pitch: number } {
    const k = 0.005 * this.sensitivity;
    const out = { yaw: -this.camDX * k, pitch: this.camDY * k };
    this.camDX = 0;
    this.camDY = 0;
    return this.enabled ? out : { yaw: 0, pitch: 0 };
  }

  /** Simula una pulsación (usado por las pruebas automáticas y el botón táctil). */
  press(code: 'jump' | 'interact'): void {
    if (code === 'jump') this.jumpQueued = true;
    else this.interactQueued = true;
  }

  reset(): void {
    this.keys.clear();
    this.jumpQueued = false;
    this.interactQueued = false;
    this.joyX = 0;
    this.joyY = 0;
  }

  dispose(): void {
    for (const [t, type, fn] of this.handlers) t.removeEventListener(type, fn);
    this.handlers = [];
    this.touchLayer.remove();
  }
}
