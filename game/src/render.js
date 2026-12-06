// render.js — everything the eye gets: a seeded nebula, three depths
// of stars, worlds painted from their own seeds (no two alike), the
// Kestrel herself, and the survey minimap. Canvas 2D, no images.

import { makeRng, randRange } from './random.js';
import { WORLD } from './config.js';
import { BIOMES } from './world.js';

export class Renderer {
  constructor(canvas, minimap) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.mm = minimap.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.nebula = this.paintNebula();
    this.stars = this.makeStars();
  }

  resize() {
    this.w = this.cv.width = window.innerWidth;
    this.h = this.cv.height = window.innerHeight;
  }

  paintNebula() {
    const c = document.createElement('canvas'); c.width = c.height = 1024;
    const x = c.getContext('2d');
    x.fillStyle = '#04060e'; x.fillRect(0, 0, 1024, 1024);
    const rng = makeRng(777);
    const hues = ['rgba(38,64,140,', 'rgba(90,32,120,', 'rgba(16,80,96,', 'rgba(120,48,80,'];
    for (let i = 0; i < 46; i++) {
      const gx = rng() * 1024, gy = rng() * 1024, r = randRange(rng, 90, 320);
      const g = x.createRadialGradient(gx, gy, 0, gx, gy, r);
      const col = hues[i % hues.length];
      g.addColorStop(0, col + '0.20)'); g.addColorStop(1, col + '0)');
      x.fillStyle = g; x.fillRect(gx - r, gy - r, r * 2, r * 2);
    }
    return c;
  }

  makeStars() {
    const rng = makeRng(4242);
    const layers = [];
    for (let L = 0; L < 3; L++) {
      const pts = [];
      for (let i = 0; i < 210; i++) pts.push({ x: rng() * WORLD, y: rng() * WORLD, r: randRange(rng, 0.6, 1.9 - L * 0.4), tw: rng() * 6.28 });
      layers.push(pts);
    }
    return layers;
  }

  drawBackground(cam, t) {
    const x = this.ctx;
    x.fillStyle = '#04060e'; x.fillRect(0, 0, this.w, this.h);
    // nebula tiles drift at a fifth of camera speed
    const nx = -((cam.x * 0.2) % 1024), ny = -((cam.y * 0.2) % 1024);
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++)
      x.drawImage(this.nebula, nx + i * 1024, ny + j * 1024);
    // star layers at increasing parallax
    const depths = [0.35, 0.6, 0.85];
    this.stars.forEach((pts, L) => {
      const d = depths[L];
      x.fillStyle = `rgba(210,228,255,${0.35 + L * 0.25})`;
      for (const s of pts) {
        const sx = s.x - cam.x * d, sy = s.y - cam.y * d;
        const wx = ((sx % WORLD) + WORLD) % WORLD, wy = ((sy % WORLD) + WORLD) % WORLD;
        if (wx > this.w || wy > this.h) continue;
        const tw = 0.75 + 0.25 * Math.sin(t * 1.7 + s.tw);
        x.globalAlpha = tw;
        x.beginPath(); x.arc(wx, wy, s.r, 0, 6.283); x.fill();
      }
      x.globalAlpha = 1;
    });
  }

  drawPlanet(p, sx, sy, t) {
    const x = this.ctx, B = BIOMES[p.biome];
    const rng = makeRng(p.seed);
    // atmosphere
    const glow = x.createRadialGradient(sx, sy, p.r * 0.9, sx, sy, p.r * 1.35);
    glow.addColorStop(0, B.rim + '55'); glow.addColorStop(1, B.rim + '00');
    x.fillStyle = glow; x.beginPath(); x.arc(sx, sy, p.r * 1.35, 0, 6.283); x.fill();
    // body
    const g = x.createRadialGradient(sx - p.r * 0.4, sy - p.r * 0.4, p.r * 0.1, sx, sy, p.r);
    g.addColorStop(0, B.lite); g.addColorStop(0.75, B.deep); g.addColorStop(1, '#05070f');
    x.fillStyle = g; x.beginPath(); x.arc(sx, sy, p.r, 0, 6.283); x.fill();
    // surface weather: soft blobs turning slowly with the world
    x.save();
    x.beginPath(); x.arc(sx, sy, p.r, 0, 6.283); x.clip();
    const rot = t * p.spin;
    for (let i = 0; i < 7; i++) {
      const a = rot + rng() * 6.28, d = rng() * p.r * 0.62;
      const bx = sx + Math.cos(a) * d, by = sy + Math.sin(a) * d * 0.8;
      x.fillStyle = i % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.16)';
      x.beginPath(); x.ellipse(bx, by, p.r * randRange(rng, 0.14, 0.3), p.r * 0.12, a, 0, 6.283); x.fill();
    }
    x.restore();
    if (p.ring) {
      x.strokeStyle = B.rim + '88'; x.lineWidth = p.r * 0.1;
      x.beginPath(); x.ellipse(sx, sy, p.r * 1.45, p.r * 0.36, -0.35, 0, 6.283); x.stroke();
    }
    if (p.scanned) {
      x.strokeStyle = 'rgba(90,255,170,0.75)'; x.lineWidth = 2;
      x.beginPath(); x.arc(sx, sy, p.r + 9, 0, 6.283); x.stroke();
    }
    // name plate
    x.fillStyle = 'rgba(210,232,255,0.9)'; x.font = '12px "Segoe UI", sans-serif'; x.textAlign = 'center';
    x.fillText(p.name + ' · ' + B.label, sx, sy + p.r * 1.62);
  }

  drawAnomaly(a, sx, sy, t) {
    const x = this.ctx;
    const pulse = 0.7 + 0.3 * Math.sin(t * 2.2 + a.seed);
    const g = x.createRadialGradient(sx, sy, 0, sx, sy, 90);
    g.addColorStop(0, `rgba(255,79,216,${0.5 * pulse})`); g.addColorStop(1, 'rgba(255,79,216,0)');
    x.fillStyle = g; x.beginPath(); x.arc(sx, sy, 90, 0, 6.283); x.fill();
    x.save(); x.translate(sx, sy); x.rotate(t * 0.25);
    x.strokeStyle = '#ff9df3'; x.lineWidth = 2.5;
    x.beginPath();
    for (let i = 0; i < 6; i++) {
      const a1 = (i / 6) * 6.283, px = Math.cos(a1) * 26, py = Math.sin(a1) * 26;
      i ? x.lineTo(px, py) : x.moveTo(px, py);
    }
    x.closePath(); x.stroke();
    x.rotate(-t * 0.5);
    x.strokeStyle = 'rgba(255,157,243,0.6)';
    x.strokeRect(-13, -13, 26, 26);
    x.restore();
    x.fillStyle = '#ffd7fa'; x.font = '12px "Segoe UI", sans-serif'; x.textAlign = 'center';
    x.fillText('? UNCHARTED SIGNAL ?', sx, sy + 58);
  }

  drawStation(s, sx, sy, t) {
    const x = this.ctx;
    x.save(); x.translate(sx, sy);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 80);
    g.addColorStop(0, 'rgba(55,224,200,0.20)'); g.addColorStop(1, 'rgba(55,224,200,0)');
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, 80, 0, 6.283); x.fill();
    x.rotate(t * 0.12);
    x.strokeStyle = '#37e0c8'; x.lineWidth = 5;
    x.beginPath(); x.arc(0, 0, 40, 0, 6.283); x.stroke();
    x.strokeStyle = 'rgba(55,224,200,0.55)'; x.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * 6.283;
      x.beginPath(); x.moveTo(Math.cos(a) * 14, Math.sin(a) * 14); x.lineTo(Math.cos(a) * 40, Math.sin(a) * 40); x.stroke();
    }
    x.rotate(-t * 0.12);
    x.fillStyle = '#bffcf2'; x.beginPath(); x.arc(0, 0, 12, 0, 6.283); x.fill();
    x.fillStyle = '#062a26'; x.font = 'bold 11px sans-serif'; x.textAlign = 'center'; x.fillText('G', 0, 4);
    x.restore();
    x.fillStyle = 'rgba(190,252,242,0.9)'; x.font = '12px "Segoe UI", sans-serif'; x.textAlign = 'center';
    x.fillText(s.name + ' · fuel & repairs', sx, sy + 66);
  }

  drawRock(r, sx, sy) {
    const x = this.ctx;
    const rng = makeRng(r.seed);
    x.save(); x.translate(sx, sy); x.rotate(r.seed % 3);
    x.fillStyle = r.mined ? '#2c2f36' : '#5a5148';
    x.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283, d = r.r * (0.75 + rng() * 0.4);
      const px = Math.cos(a) * d, py = Math.sin(a) * d;
      i ? x.lineTo(px, py) : x.moveTo(px, py);
    }
    x.closePath(); x.fill();
    if (!r.mined) { x.fillStyle = 'rgba(255,210,120,0.8)'; x.beginPath(); x.arc(r.r * 0.25, -r.r * 0.2, 3, 0, 6.283); x.fill(); }
    x.restore();
  }

  drawShip(ship, sx, sy, thrusting, t) {
    const x = this.ctx;
    x.save(); x.translate(sx, sy); x.rotate(ship.angle);
    if (thrusting) {
      const flick = 16 + Math.random() * 10 + (ship.boost ? 14 : 0);
      const fg = x.createLinearGradient(-12, 0, -12 - flick, 0);
      fg.addColorStop(0, 'rgba(255,220,150,0.95)'); fg.addColorStop(0.4, 'rgba(255,140,50,0.8)'); fg.addColorStop(1, 'rgba(255,80,40,0)');
      x.fillStyle = fg;
      x.beginPath(); x.moveTo(-11, 5); x.lineTo(-12 - flick, 0); x.lineTo(-11, -5); x.closePath(); x.fill();
    }
    // the Kestrel: a slim survey dart with swept fins
    x.fillStyle = '#d7e6f5';
    x.beginPath();
    x.moveTo(18, 0); x.lineTo(-6, 6); x.lineTo(-13, 13); x.lineTo(-10, 3); x.lineTo(-10, -3); x.lineTo(-13, -13); x.lineTo(-6, -6);
    x.closePath(); x.fill();
    x.fillStyle = '#3f8fe0'; x.beginPath(); x.arc(6, 0, 3.6, 0, 6.283); x.fill();
    x.fillStyle = '#ff9d3c'; x.fillRect(-9, -1.6, 6, 3.2);
    x.restore();
  }

  drawScanRing(sx, sy, r, progress) {
    const x = this.ctx;
    x.strokeStyle = 'rgba(120,220,255,0.9)'; x.lineWidth = 3;
    x.beginPath(); x.arc(sx, sy, r, -Math.PI / 2, -Math.PI / 2 + progress * 6.283); x.stroke();
    x.strokeStyle = 'rgba(120,220,255,0.25)'; x.lineWidth = 1.5;
    x.beginPath(); x.arc(sx, sy, r, 0, 6.283); x.stroke();
  }

  drawMinimap(world, ship) {
    const x = this.mm, S = 190, k = S / WORLD;
    x.fillStyle = '#060d1a'; x.fillRect(0, 0, S, S);
    for (const p of world.planets) {
      x.fillStyle = p.scanned ? '#5affaa' : BIOMES[p.biome].lite;
      x.beginPath(); x.arc(p.x * k, p.y * k, 2.2, 0, 6.283); x.fill();
    }
    for (const s of world.stations) { x.fillStyle = '#37e0c8'; x.fillRect(s.x * k - 2.5, s.y * k - 2.5, 5, 5); }
    for (const a of world.anomalies) {
      if (a.found) continue;
      const near = Math.hypot(a.x - ship.x, a.y - ship.y) < 2600;
      x.fillStyle = near ? '#ff4fd8' : 'rgba(255,79,216,0.35)';
      x.beginPath(); x.arc(a.x * k, a.y * k, near ? 3 : 2, 0, 6.283); x.fill();
    }
    x.fillStyle = '#ffffff';
    x.beginPath(); x.arc(ship.x * k, ship.y * k, 3, 0, 6.283); x.fill();
    x.strokeStyle = 'rgba(140,190,255,0.5)'; x.strokeRect(0.5, 0.5, S - 1, S - 1);
  }
}
