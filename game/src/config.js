// config.js — the tuned numbers of the survey run: world size, ship
// physics, fuel economy and what a discovery pays. One place to
// balance the whole game.

export const WORLD = 16000;            // the expanse is WORLD x WORLD units
export const PLANET_COUNT = 46;        // worlds to fill it with
export const ANOMALY_COUNT = 12;       // xeno signals to wake (the win)
export const STATION_COUNT = 4;        // guild stations: fuel, repairs
export const BELT_COUNT = 7;           // asteroid belts to mine

export const SHIP = {
  thrust: 260,          // units / s^2 under power
  boostMult: 2.1,       // shift-boost multiplier
  brake: 340,           // retro burn while braking
  drag: 0.12,           // gentle drift damping per second
  radius: 13,
  maxFuel: 100,
  maxHull: 100,
  fuelBurn: 1.5,        // per second of thrust
  boostBurn: 4.2,       // per second of boost
  startCredits: 120,
};

export const SCAN = {
  rangePad: 110,        // scan from planet radius + this
  seconds: 2.4,         // hold-to-scan time
  anomalySeconds: 3.4,  // anomalies are shy
};

export const PRICES = {
  fuelPerUnit: 0.5,     // credits at a station
  hullPerUnit: 1.2,
  emergencyFuel: 25,    // free ration when dry at a station, once each
};

export const REWARDS = {
  scanCredits: [25, 90],     // a routine world pays in this range
  richCredits: [110, 190],   // a rich world pays more
  mineCredits: [14, 30],     // per asteroid mined
};
