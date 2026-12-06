// audio.js — every sound in KESTREL DRIFT is synthesised live with
// WebAudio: no audio files, nothing borrowed. A low station drone,
// the scan's rising ping, and a small bright figure for a discovery.

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.thrustNode = null;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startDrone();
  }

  startDrone() {
    const c = this.ctx;
    const gain = c.createGain(); gain.gain.value = 0.035; gain.connect(this.master);
    [55, 55 * 1.5, 110.3].forEach((f, i) => {
      const o = c.createOscillator(); o.type = i === 2 ? 'triangle' : 'sine'; o.frequency.value = f;
      const lfo = c.createOscillator(); lfo.frequency.value = 0.05 + i * 0.03;
      const lg = c.createGain(); lg.gain.value = 0.012;
      lfo.connect(lg); lg.connect(gain.gain);
      o.connect(gain); o.start(); lfo.start();
    });
  }

  blip(freq, dur, type = 'sine', vol = 0.16, slide = 0) {
    if (!this.ctx || this.muted) return;
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  setThrust(on, boost) {
    if (!this.ctx) return;
    if (on && !this.thrustNode) {
      const c = this.ctx;
      const buffer = c.createBuffer(1, c.sampleRate * 1, c.sampleRate);
      const d = buffer.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource(); src.buffer = buffer; src.loop = true;
      const filter = c.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = boost ? 640 : 340;
      const g = c.createGain(); g.gain.value = this.muted ? 0 : 0.05;
      src.connect(filter); filter.connect(g); g.connect(this.master); src.start();
      this.thrustNode = { src, g, filter };
    } else if (!on && this.thrustNode) {
      try { this.thrustNode.src.stop(); } catch { /* already silent */ }
      this.thrustNode = null;
    } else if (on && this.thrustNode) {
      this.thrustNode.filter.frequency.value = boost ? 640 : 340;
    }
  }

  scanTick(p) { this.blip(500 + p * 700, 0.07, 'sine', 0.07); }
  discovery() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, 0.22, 'triangle', 0.14), i * 85)); }
  anomaly() { [392, 523, 659, 880, 1174].forEach((f, i) => setTimeout(() => this.blip(f, 0.3, 'sine', 0.13), i * 110)); }
  dock() { this.blip(180, 0.18, 'square', 0.08, -60); setTimeout(() => this.blip(240, 0.14, 'square', 0.07, -40), 120); }
  hurt() { this.blip(140, 0.25, 'sawtooth', 0.16, -70); }
  coin() { this.blip(988, 0.09, 'square', 0.08); setTimeout(() => this.blip(1318, 0.12, 'square', 0.08), 70); }
  toggleMute() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.5; return this.muted; }
}
