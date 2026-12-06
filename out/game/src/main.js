// main.js — KESTREL DRIFT itself: the survey run. Flight with real
// drift, fuel that makes every route a decision, scanning, mining,
// docking, and the twelve sleeping signals. States: title, flying,
// paused, won, lost. Everything else lives in its own module.

import { WORLD, SHIP, SCAN, PRICES } from './config.js';
import { buildWorld, BIOMES } from './world.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { Sound } from './audio.js';
import { stageShot } from './shots.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const input = new Input(canvas);
const view = new Renderer(canvas, $('minimap'));
const sound = new Sound();

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || (Date.now() % 90000) + 7);
const world = buildWorld(seed);

const ship = {
  x: world.start.x, y: world.start.y, vx: 0, vy: 0, angle: -0.6,
  fuel: SHIP.maxFuel, hull: SHIP.maxHull, credits: SHIP.startCredits,
  boost: false,
};

const game = {
  state: 'title',        // title | play | pause | won | lost
  t: 0, mission: 0, xeno: 0, scannedCount: 0, earned: 0,
  scanTarget: null, scanProgress: 0, mineTarget: null,
  particles: [], cam: { x: ship.x, y: ship.y }, lostReason: '',
};
window.__kestrel = { game, ship, world }; // lets shots.js stage its scenes

// ---------- survey log & banner ----------

function clock() {
  const s = Math.floor(game.mission);
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

function addLog(text, cls = '') {
  const li = document.createElement('li');
  if (cls) li.className = cls;
  li.innerHTML = `<span class="lt">${clock()} — </span>` + text;
  const log = $('log');
  log.prepend(li);
  while (log.children.length > 30) log.lastChild.remove();
}

let bannerTimer = null;
function showBanner(big, small) {
  const b = $('banner');
  b.querySelector('.big').textContent = big;
  b.querySelector('.small').textContent = small || '';
  b.style.opacity = 1;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { b.style.opacity = 0; }, 3400);
}

// ---------- interaction targets ----------

function nearestTarget() {
  let best = null;
  const consider = (obj, kind, range) => {
    const d = Math.hypot(obj.x - ship.x, obj.y - ship.y);
    if (d < range && (!best || d < best.d)) best = { obj, kind, d };
  };
  for (const p of world.planets) if (!p.scanned) consider(p, 'scan', p.r + SCAN.rangePad);
  for (const a of world.anomalies) if (!a.found) consider(a, 'anomaly', a.r + 150);
  for (const s of world.stations) consider(s, 'dock', s.r + 120);
  for (const belt of world.belts) for (const r of belt.rocks) if (!r.mined) consider(r, 'mine', r.r + 95);
  return best;
}

function burst(x, y, color, n = 22) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, sp = 30 + Math.random() * 130;
    game.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.9, color });
  }
}

function finishScan(target) {
  const o = target.obj;
  if (target.kind === 'scan') {
    o.scanned = true; game.scannedCount++;
    const f = o.finding;
    let reward = '';
    if (f.credits) { ship.credits += f.credits; game.earned += f.credits; reward += ` +${f.credits} cr.`; }
    if (f.fuel) { ship.fuel = Math.min(SHIP.maxFuel, ship.fuel + f.fuel); reward += ` +${f.fuel} fuel.`; }
    if (f.hull) { ship.hull = Math.max(1, ship.hull + f.hull); reward += ` Hull ${f.hull}.`; }
    addLog(`<b>${o.name}</b> (${BIOMES[o.biome].label}) — ${f.text}${reward}`, f.hull ? 'hazard' : '');
    showBanner(o.name.toUpperCase(), f.text);
    sound.discovery(); burst(o.x, o.y, '#7fd4ff');
  } else if (target.kind === 'anomaly') {
    o.found = true; game.xeno++;
    addLog(`<b>${o.name}</b> — ${o.text}`, 'anomaly');
    showBanner('XENO DATA ' + game.xeno + ' / 12', o.name);
    sound.anomaly(); burst(o.x, o.y, '#ff4fd8', 40);
    if (game.xeno >= 12) endGame(true);
  } else if (target.kind === 'mine') {
    o.mined = true;
    ship.credits += o.value; game.earned += o.value;
    addLog(`Asteroid mined — refined ore sold for <b>${o.value} cr</b>.`);
    sound.coin(); burst(o.x, o.y, '#ffd278', 14);
  }
}

function dock(station) {
  let bought = 0, fixed = 0;
  if (ship.fuel <= 25 && ship.credits < (SHIP.maxFuel - ship.fuel) * PRICES.fuelPerUnit && !station.rationUsed) {
    ship.fuel += PRICES.emergencyFuel; station.rationUsed = true;
    addLog(`${station.name} issues the emergency ration: <b>+${PRICES.emergencyFuel} fuel</b>, on the Guild.`, 'station');
  }
  const wantFuel = SHIP.maxFuel - ship.fuel;
  const buyFuel = Math.min(wantFuel, ship.credits / PRICES.fuelPerUnit);
  if (buyFuel > 0.5) { ship.fuel += buyFuel; ship.credits -= buyFuel * PRICES.fuelPerUnit; bought = Math.round(buyFuel); }
  const wantHull = SHIP.maxHull - ship.hull;
  const buyHull = Math.min(wantHull, ship.credits / PRICES.hullPerUnit);
  if (buyHull > 0.5) { ship.hull += buyHull; ship.credits -= buyHull * PRICES.hullPerUnit; fixed = Math.round(buyHull); }
  if (bought || fixed) addLog(`${station.name} — refuelled ${bought}, repaired ${fixed}. Tanks and plating sing.`, 'station');
  else addLog(`${station.name} — tanks full, hull sound. The dockmaster waves you on.`, 'station');
  sound.dock();
}

// ---------- flight ----------

function stepFlight(dt) {
  const mx = input.mouse.x - view.w / 2, my = input.mouse.y - view.h / 2;
  if (Math.hypot(mx, my) > 12) ship.angle = Math.atan2(my, mx);

  ship.boost = input.boost;
  let thrusting = false;
  if (input.thrust && ship.fuel > 0) {
    const power = SHIP.thrust * (ship.boost ? SHIP.boostMult : 1);
    ship.vx += Math.cos(ship.angle) * power * dt;
    ship.vy += Math.sin(ship.angle) * power * dt;
    ship.fuel = Math.max(0, ship.fuel - (ship.boost ? SHIP.boostBurn : SHIP.fuelBurn) * dt);
    thrusting = true;
    if (Math.random() < 0.6) {
      game.particles.push({
        x: ship.x - Math.cos(ship.angle) * 14, y: ship.y - Math.sin(ship.angle) * 14,
        vx: -ship.vx * 0.2 + (Math.random() - 0.5) * 22, vy: -ship.vy * 0.2 + (Math.random() - 0.5) * 22,
        life: 0.45, color: '#ffb03a',
      });
    }
  }
  if (input.brake) {
    const sp = Math.hypot(ship.vx, ship.vy);
    if (sp > 1) {
      const cut = Math.min(sp, SHIP.brake * dt);
      ship.vx -= (ship.vx / sp) * cut; ship.vy -= (ship.vy / sp) * cut;
    }
  }
  const dragK = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= dragK; ship.vy *= dragK;
  ship.x += ship.vx * dt; ship.y += ship.vy * dt;
  ship.x = Math.min(WORLD - 40, Math.max(40, ship.x));
  ship.y = Math.min(WORLD - 40, Math.max(40, ship.y));
  sound.setThrust(thrusting && game.state === 'play', ship.boost);
  ship.thrusting = thrusting;

  collide(world.planets, true);
  for (const belt of world.belts) collide(belt.rocks, false);

  // scanning / mining / docking
  const target = nearestTarget();
  const prompt = $('prompt');
  if (target) {
    const label = { scan: `Hold E — scan ${target.obj.name}`, anomaly: 'Hold E — investigate the signal', dock: `E — dock at ${target.obj.name}`, mine: 'Hold E — mine asteroid' }[target.kind];
    prompt.textContent = label; prompt.style.display = 'block';
    const active = target.kind === 'dock' ? input.hit('KeyE') : input.interact;
    if (active && target.kind === 'dock') { dock(target.obj); }
    else if (active && (target.kind !== 'dock')) {
      const need = target.kind === 'anomaly' ? SCAN.anomalySeconds : SCAN.seconds;
      game.scanTarget = target; game.scanProgress += dt / need;
      if (Math.random() < 0.25) sound.scanTick(game.scanProgress);
      if (game.scanProgress >= 1) { finishScan(target); game.scanTarget = null; game.scanProgress = 0; }
    } else { game.scanTarget = null; game.scanProgress = 0; }
  } else {
    prompt.style.display = 'none';
    game.scanTarget = null; game.scanProgress = 0;
  }

  if (ship.hull <= 0) { game.lostReason = 'The Kestrel broke apart under the strain. The sector keeps its secrets.'; endGame(false); }
  if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 8) {
    game.lostReason = 'Out of fuel and out of drift, the Kestrel falls silent between the stars.';
    endGame(false);
  }
}

function collide(bodies, isPlanet) {
  for (const b of bodies) {
    const dx = ship.x - b.x, dy = ship.y - b.y;
    const d = Math.hypot(dx, dy), min = b.r + SHIP.radius - 2;
    if (d > 0 && d < min) {
      const sp = Math.hypot(ship.vx, ship.vy);
      ship.x = b.x + (dx / d) * min; ship.y = b.y + (dy / d) * min;
      const nx = dx / d, ny = dy / d, dot = ship.vx * nx + ship.vy * ny;
      if (dot < 0) { ship.vx -= 1.6 * dot * nx; ship.vy -= 1.6 * dot * ny; }
      if (sp > 250) {
        const dmg = Math.round((sp - 250) / 28);
        ship.hull -= dmg; sound.hurt(); burst(ship.x, ship.y, '#ff5340', 16);
        addLog(`Hard contact with ${isPlanet ? b.name : 'an asteroid'} — hull -${dmg}.`, 'hazard');
      }
    }
  }
}

// ---------- game state ----------

function endGame(wonGame) {
  game.state = wonGame ? 'won' : 'lost';
  sound.setThrust(false);
  $('ovStats').classList.remove('hidden');
  $('stWorlds').textContent = game.scannedCount;
  $('stXeno').textContent = game.xeno;
  $('stCredits').textContent = game.earned;
  $('stTime').textContent = clock();
  const ov = $('overlay');
  ov.classList.remove('hidden');
  ov.querySelector('h1').textContent = wonGame ? 'SECTOR CHARTED' : 'THE DRIFT CLAIMS HER';
  ov.querySelector('h2').textContent = wonGame ? 'ALL TWELVE SIGNALS ANSWERED' : 'END OF THE SURVEY RUN';
  $('ovText').textContent = wonGame
    ? 'Every signal in the Veyra Expanse has a name now, and every name is yours. The Guild pays in full — and somewhere behind you, twelve wonders keep their own counsel.'
    : game.lostReason + ' The Guild will send another ship. It will fly a little more carefully around your ghost.';
  $('ovGo').textContent = 'CLICK OR PRESS ENTER TO FLY AGAIN';
}

function startGame() {
  sound.ensure();
  $('overlay').classList.add('hidden');
  if (game.state === 'won' || game.state === 'lost') location.reload();
  game.state = 'play';
  if (!game.loggedStart) {
    game.loggedStart = true;
    addLog('Survey run begun. Twelve xeno signals sleep in this sector — wake them all.', 'station');
    addLog('Guild Station Anthe is astern: fuel and repairs, for a price.', 'station');
  }
}

// ---------- HUD ----------

let lastHud = '';
function drawHud() {
  const key = [Math.round(ship.fuel), Math.round(ship.hull), Math.floor(ship.credits), game.xeno].join('|');
  if (key === lastHud) return;
  lastHud = key;
  $('fuelFill').style.width = ship.fuel + '%';
  $('hullFill').style.width = Math.max(0, ship.hull) + '%';
  $('fuelNum').textContent = Math.round(ship.fuel);
  $('hullNum').textContent = Math.max(0, Math.round(ship.hull));
  $('credits').textContent = Math.floor(ship.credits);
  $('xeno').textContent = game.xeno;
}

// ---------- render ----------

function draw() {
  const x = view.ctx;
  game.cam.x = ship.x - view.w / 2; game.cam.y = ship.y - view.h / 2;
  view.drawBackground(game.cam, game.t);
  const toScreen = (o) => [o.x - game.cam.x, o.y - game.cam.y];
  const visible = (sx, sy, pad) => sx > -pad && sy > -pad && sx < view.w + pad && sy < view.h + pad;

  for (const belt of world.belts) for (const r of belt.rocks) {
    const [sx, sy] = toScreen(r); if (visible(sx, sy, 80)) view.drawRock(r, sx, sy);
  }
  for (const p of world.planets) {
    const [sx, sy] = toScreen(p); if (visible(sx, sy, p.r * 2)) view.drawPlanet(p, sx, sy, game.t);
  }
  for (const a of world.anomalies) {
    if (a.found) continue;
    const [sx, sy] = toScreen(a); if (visible(sx, sy, 140)) view.drawAnomaly(a, sx, sy, game.t);
  }
  for (const s of world.stations) {
    const [sx, sy] = toScreen(s); if (visible(sx, sy, 120)) view.drawStation(s, sx, sy, game.t);
  }

  // particles
  game.particles = game.particles.filter(pt => (pt.life -= 0.016) > 0);
  for (const pt of game.particles) {
    pt.x += pt.vx * 0.016; pt.y += pt.vy * 0.016;
    x.globalAlpha = Math.max(0, pt.life);
    x.fillStyle = pt.color;
    x.beginPath(); x.arc(pt.x - game.cam.x, pt.y - game.cam.y, 2.4, 0, 6.283); x.fill();
  }
  x.globalAlpha = 1;

  view.drawShip(ship, view.w / 2, view.h / 2, ship.thrusting && game.state === 'play', game.t);

  if (game.scanTarget) {
    const [sx, sy] = toScreen(game.scanTarget.obj);
    view.drawScanRing(sx, sy, (game.scanTarget.obj.r || 30) + 22, game.scanProgress);
  }
  view.drawMinimap(world, ship);
}

// ---------- loop ----------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  game.t += dt;
  if (game.state === 'play') { game.mission += dt; stepFlight(dt); }
  draw();
  drawHud();
  input.endFrame();
  requestAnimationFrame(frame);
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Enter' && game.state !== 'play') startGame();
  if (e.code === 'KeyM') { sound.ensure(); showBanner(sound.toggleMute() ? 'SOUND OFF' : 'SOUND ON'); }
  if (e.code === 'KeyP' && game.state === 'play') { game.state = 'pause'; showBanner('PAUSED', 'Press P to resume'); }
  else if (e.code === 'KeyP' && game.state === 'pause') game.state = 'play';
});
$('overlay').addEventListener('click', () => { if (game.state !== 'play') startGame(); });

stageShot({ game, ship, world, addLog, showBanner, startGame });
requestAnimationFrame(frame);
