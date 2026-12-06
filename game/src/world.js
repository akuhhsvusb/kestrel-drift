// world.js — builds the Veyra Expanse from a seed: worlds with names,
// biomes and secrets, guild stations, asteroid belts and the twelve
// sleeping xeno signals. Pure data; rendering and play live elsewhere.

import { makeRng, randRange, randInt, pick } from './random.js';
import { WORLD, PLANET_COUNT, ANOMALY_COUNT, STATION_COUNT, BELT_COUNT, REWARDS } from './config.js';

const NAME_A = ['Vel', 'Tor', 'Aka', 'Mir', 'Zor', 'Kel', 'Ora', 'Nym', 'Syl', 'Dra', 'Ith', 'Vor', 'Hal', 'Ren', 'Osh', 'Qui'];
const NAME_B = ['andra', 'une', 'aris', 'oth', 'eya', 'ion', 'ara', 'ek', 'ossa', 'im', 'uur', 'eth'];
const NUMERAL = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

// Each biome: a paint job plus the findings a scan can turn up.
// A finding is { kind, text, credits?, xeno?, fuel?, hull? }.
export const BIOMES = {
  ocean: {
    label: 'Ocean world', deep: '#0d3f6e', lite: '#2f8fd0', rim: '#7fd4ff',
    findings: [
      { kind: 'life', text: 'Choir whales sing under a global sea. The Guild archives the song.', credits: 70 },
      { kind: 'life', text: 'Photosynthetic reefs, older than some stars. Samples taken.', credits: 55 },
      { kind: 'find', text: 'A drowned survey buoy, pre-Collapse make. Its charts sell well.', credits: 85 },
      { kind: 'calm', text: 'Endless blue. Nothing to sell but the view — and the view sells.', credits: 30 },
    ],
  },
  jungle: {
    label: 'Jungle world', deep: '#0d4d2a', lite: '#35a355', rim: '#9fe870',
    findings: [
      { kind: 'life', text: 'Canopy cities of woven light, no builders in sight. Recorded, not disturbed.', credits: 95 },
      { kind: 'life', text: 'A pollen that glows. Pharma scouts will pay for the coordinates.', credits: 80 },
      { kind: 'find', text: 'Ruins under the roots: cut stone, patient and exact.', credits: 65 },
      { kind: 'hazard', text: 'Spore squall on approach — filters clogged, hull scoured.', hull: -8, credits: 20 },
    ],
  },
  desert: {
    label: 'Desert world', deep: '#6e4413', lite: '#d09a3f', rim: '#ffd98a',
    findings: [
      { kind: 'find', text: 'Glass dunes where something burned the sky, long ago.', credits: 50 },
      { kind: 'find', text: 'A caravan of stone statues, all facing the same empty point.', credits: 88 },
      { kind: 'calm', text: 'Wind, sand, silence. The charts are worth a little.', credits: 28 },
      { kind: 'hazard', text: 'A grit storm strips paint and patience alike.', hull: -6, credits: 18 },
    ],
  },
  ice: {
    label: 'Ice world', deep: '#274b63', lite: '#7fb6d9', rim: '#d8f4ff',
    findings: [
      { kind: 'life', text: 'Under the ice: a warm sea, and something large moving in it.', credits: 92 },
      { kind: 'find', text: 'A frozen fleet, sails of ice, crews long gone to myth.', credits: 78 },
      { kind: 'calm', text: 'Auroras like slow water. Fuel cells recharge in the light.', fuel: 12, credits: 22 },
      { kind: 'hazard', text: 'Ice shear cracks a radiator fin on the way down.', hull: -7, credits: 15 },
    ],
  },
  lava: {
    label: 'Lava world', deep: '#571d08', lite: '#d3541e', rim: '#ffb03a',
    findings: [
      { kind: 'find', text: 'Obsidian spires in perfect rows. Not geology. Not quite.', credits: 96 },
      { kind: 'find', text: 'Rare melts pool in the caldera — scooped at a distance.', credits: 110 },
      { kind: 'hazard', text: 'An eruption throws slag across the approach lane.', hull: -12, credits: 30 },
      { kind: 'hazard', text: 'Heat shimmer hides a ridge until the last second.', hull: -9, credits: 12 },
    ],
  },
  crystal: {
    label: 'Crystal world', deep: '#33205e', lite: '#7a4fd0', rim: '#d3a6ff',
    findings: [
      { kind: 'life', text: 'The crystals hum in chords when the wind is right. Recorded in full.', credits: 84 },
      { kind: 'find', text: 'A lattice that computes tides. Left exactly as found.', credits: 105 },
      { kind: 'calm', text: 'Prisms split the star into slow rainbows. Charts updated.', credits: 34 },
      { kind: 'find', text: 'Resonant shards, legal to take, eager to be bought.', credits: 72 },
    ],
  },
  barren: {
    label: 'Barren world', deep: '#3a3f4a', lite: '#767e8f', rim: '#c3cbdd',
    findings: [
      { kind: 'calm', text: 'Rock, dust, honest nothing. The Guild still pays for certainty.', credits: 24 },
      { kind: 'find', text: 'An old claim marker: the Veyra Syndicate was here first, and left.', credits: 58 },
      { kind: 'calm', text: 'Craters within craters. A quiet place to be small.', credits: 20 },
      { kind: 'find', text: 'Buried tanks of refined fuel, seals intact. A gift from the past.', fuel: 20, credits: 10 },
    ],
  },
};

const ANOMALY_KINDS = [
  { name: 'The Listening Monolith', text: 'A black slab, warm to the touch, repeating your own scan back a half-second early. Xeno data secured.' },
  { name: 'Derelict Ark “Sorrow’s Gift”', text: 'A colony ark dead for nine centuries. Its seed vault still breathes. Xeno data secured.' },
  { name: 'The Glass Choir', text: 'A ring of glass figures mid-song, frozen by a sun that never rose. Xeno data secured.' },
  { name: 'Signal Reef', text: 'Coral of copper wire growing toward the galactic core, listening. Xeno data secured.' },
  { name: 'The Patient Garden', text: 'Trees planted in the shape of a star map — of a different galaxy. Xeno data secured.' },
  { name: 'Wreck of the ISV Tomorrow', text: 'A survey ship that has not launched yet, by any registry. Its log is in your handwriting. Xeno data secured.' },
  { name: 'The Hollow Moonlet', text: 'A moonlet rung like a bell, tuned to a note no throat can sing. Xeno data secured.' },
  { name: 'Archive of Rain', text: 'Machines that store weather from a world that no longer exists. It is raining there now. Xeno data secured.' },
  { name: 'The Ninth Tide', text: 'An ocean with eight moons and nine tides. Physics declines to comment. Xeno data secured.' },
  { name: 'Cradle of Static', text: 'A nursery of antennas, all pointed at you, politely. Xeno data secured.' },
  { name: 'The Unlit Lighthouse', text: 'A lighthouse on a world with no sea, sweeping a beam of darkness. Xeno data secured.' },
  { name: 'Library of Small Hours', text: 'Every clock inside runs one minute slow, and agrees about it. Xeno data secured.' },
];

function planetName(rng) {
  return pick(rng, NAME_A) + pick(rng, NAME_B) + ' ' + pick(rng, NUMERAL);
}

function farFromAll(x, y, placed, dist) {
  return placed.every(p => (p.x - x) ** 2 + (p.y - y) ** 2 > dist * dist);
}

// Build the whole sector. Deterministic for a given seed.
export function buildWorld(seed) {
  const rng = makeRng(seed);
  const placed = [];
  const planets = [];
  const biomeKeys = Object.keys(BIOMES);

  for (let i = 0; i < PLANET_COUNT; i++) {
    let x = 0, y = 0, tries = 0;
    do { x = randRange(rng, 700, WORLD - 700); y = randRange(rng, 700, WORLD - 700); tries++; }
    while (!farFromAll(x, y, placed, 1250) && tries < 60);
    const biome = pick(rng, biomeKeys);
    const rich = rng() < 0.3;
    const finding = { ...pick(rng, BIOMES[biome].findings) };
    if (finding.credits) {
      const [lo, hi] = rich ? REWARDS.richCredits : REWARDS.scanCredits;
      finding.credits = Math.max(finding.credits, randInt(rng, lo, hi));
    }
    const p = {
      x, y, r: randRange(rng, 54, 96), biome, name: planetName(rng),
      finding, scanned: false, seed: Math.floor(rng() * 1e9),
      ring: rng() < 0.22, spin: randRange(rng, 0.004, 0.02),
    };
    planets.push(p); placed.push(p);
  }

  const anomalies = [];
  for (let i = 0; i < ANOMALY_COUNT; i++) {
    let x = 0, y = 0, tries = 0;
    do { x = randRange(rng, 800, WORLD - 800); y = randRange(rng, 800, WORLD - 800); tries++; }
    while (!farFromAll(x, y, placed, 1500) && tries < 60);
    const a = { x, y, r: 30, ...ANOMALY_KINDS[i], found: false, seed: Math.floor(rng() * 1e9) };
    anomalies.push(a); placed.push(a);
  }

  const stations = [];
  for (let i = 0; i < STATION_COUNT; i++) {
    const x = randRange(rng, 900, WORLD - 900), y = randRange(rng, 900, WORLD - 900);
    const s = { x, y, r: 44, name: 'Guild Station ' + ['Anthe', 'Bras', 'Corv', 'Dema'][i], rationUsed: false, seed: Math.floor(rng() * 1e9) };
    stations.push(s); placed.push(s);
  }

  const belts = [];
  for (let i = 0; i < BELT_COUNT; i++) {
    const cx = randRange(rng, 1200, WORLD - 1200), cy = randRange(rng, 1200, WORLD - 1200);
    const rocks = [];
    const n = randInt(rng, 9, 15);
    for (let k = 0; k < n; k++) {
      rocks.push({
        x: cx + randRange(rng, -330, 330), y: cy + randRange(rng, -330, 330),
        r: randRange(rng, 12, 30), mined: false, seed: Math.floor(rng() * 1e9),
        value: randInt(rng, REWARDS.mineCredits[0], REWARDS.mineCredits[1]),
      });
    }
    belts.push({ x: cx, y: cy, rocks });
  }

  // The start: a quiet berth near the first station.
  const start = { x: stations[0].x + 260, y: stations[0].y + 180 };
  return { seed, planets, anomalies, stations, belts, start };
}
