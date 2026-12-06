// shots.js — stages the scenes the screenshots are taken from, so a
// still frame shows the game as it truly plays: ?shot=start|play|
// discovery|end with &seed=n. It only moves the ship, the camera and
// the log into honest mid-game states; nothing is drawn that the
// game itself does not draw every frame.

export function stageShot({ game, ship, world, addLog, showBanner, startGame }) {
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (!shot) return;

  const scenic = world.planets.find(p => p.biome === 'ocean') || world.planets[0];

  if (shot === 'start') {
    // Title screen, drifting above the prettiest world in reach.
    ship.x = scenic.x - scenic.r - 320; ship.y = scenic.y + 120;
    ship.vx = 6; ship.vy = 2;
    return;
  }

  try { startGame(); } catch { /* audio may stay asleep in a still */ }

  if (shot === 'play' || shot === 'discovery') {
    // Mid-run: three worlds charted, the log already telling stories.
    const done = world.planets.slice(0, 3);
    done.forEach(p => { p.scanned = true; game.scannedCount++; });
    ship.credits = 342; ship.fuel = 68; ship.hull = 92;
    game.xeno = 3; game.earned = 512; game.mission = 754;
    world.anomalies.slice(0, 3).forEach(a => { a.found = true; });
    addLog('<b>Velandra II</b> (Ocean world) — Choir whales sing under a global sea. The Guild archives the song. +70 cr.');
    addLog('<b>The Listening Monolith</b> — A black slab, warm to the touch, repeating your own scan back a half-second early. Xeno data secured.', 'anomaly');
    addLog('Asteroid mined — refined ore sold for <b>26 cr</b>.');
    addLog('<b>Guild Station Anthe</b> — refuelled 31, repaired 0. Tanks and plating sing.', 'station');
    const target = world.planets.find(p => !p.scanned && p.biome === 'jungle') || world.planets[5];
    ship.x = target.x - target.r - 88; ship.y = target.y + 30;
    ship.angle = 0.4;
    if (shot === 'discovery') {
      const a = world.anomalies.find(an => !an.found);
      if (a) { a.x = ship.x - 330; a.y = ship.y - 175; }
      game.xeno = 7;
      showBanner('XENO DATA 7 / 12', 'The Glass Choir — a ring of glass figures, mid-song');
    }
    return;
  }

  if (shot === 'end') {
    game.scannedCount = 31; game.xeno = 12; game.earned = 2874; game.mission = 2436;
    document.querySelector('#ovStats').classList.remove('hidden');
    document.querySelector('#stWorlds').textContent = '31';
    document.querySelector('#stXeno').textContent = '12';
    document.querySelector('#stCredits').textContent = '2874';
    document.querySelector('#stTime').textContent = '40:36';
    const ov = document.querySelector('#overlay');
    ov.classList.remove('hidden');
    ov.querySelector('h1').textContent = 'SECTOR CHARTED';
    ov.querySelector('h2').textContent = 'ALL TWELVE SIGNALS ANSWERED';
    document.querySelector('#ovText').textContent =
      'Every signal in the Veyra Expanse has a name now, and every name is yours. The Guild pays in full — and somewhere behind you, twelve wonders keep their own counsel.';
    document.querySelector('#ovGo').textContent = 'CLICK OR PRESS ENTER TO FLY AGAIN';
    game.state = 'won';
  }
}
