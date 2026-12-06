// input.js — keyboard and mouse state for the Kestrel's helm.
// The ship steers toward the mouse; the keys are thrust, brake,
// boost and the one honest button: E, for everything else.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: window.innerWidth / 2, y: window.innerHeight / 3, down: false };
    this.pressed = new Set(); // edge-triggered, cleared each frame by main

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('mousemove', (e) => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; });
    canvas.addEventListener('mousedown', () => { this.mouse.down = true; this.pressed.add('Mouse'); });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
    window.addEventListener('blur', () => this.keys.clear());
  }

  down(...codes) { return codes.some(c => this.keys.has(c)); }
  hit(...codes) { return codes.some(c => this.pressed.has(c)); }
  endFrame() { this.pressed.clear(); }

  get thrust() { return this.down('KeyW', 'ArrowUp') || this.mouse.down; }
  get brake() { return this.down('KeyS', 'ArrowDown'); }
  get boost() { return this.down('ShiftLeft', 'ShiftRight'); }
  get interact() { return this.down('KeyE'); }
}
