// KALA BELT — the game itself: the loop, the state machine (title,
// playing, victory, stranded), scanning, docking, the discovery log, the
// camera, particles and the screenshot hook (?shot=title|play|discovery|
// victory&seed=N stages a frozen scene for the camera).

import { ANOMALY_TOTAL, CRYSTAL_TOTAL, baseSite, createWorld, nearestSite } from './world.js';
import { createShip, dockShip, shipSpeed, stepShip, undockShip } from './ship.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, drawScene } from './render.js';
import { createUI } from './ui.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();
const ui = createUI(document);

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shotName = params.get('shot');

// Docking is forgiving on purpose: the approach thrusters damp the ship
// near a world, so a pilot arriving under 110 u/s can latch on.
const DOCK_SPEED = 110;
const DOCK_RANGE = 60;

const game = {
  world: null,
  ship: null,
  camera: { x: 0, y: 0 },
  particles: [],
  scan: null,
  flash: 0,
  time: 0,
  elapsed: 0,
  state: 'title',
  nav: null,
  anomaliesFound: 0,
  autopilotTarget: null,
  shotMode: null,
  alarmTimer: 0,
};

function addLog(kind, text) {
  game.world.discoveries.push(text);
  ui.log(kind, text, game.elapsed);
}

function burst(x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    game.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0.7 + Math.random() * 0.6,
      maxLife: 1.3,
      size: 1.5 + Math.random() * 2.5,
      color,
    });
  }
}

function reset() {
  game.world = createWorld(seed);
  const base = baseSite(game.world);
  game.ship = createShip(base.x, base.y - base.r - 60, -Math.PI / 2);
  game.camera = { x: game.ship.x, y: game.ship.y };
  game.particles = [];
  game.scan = null;
  game.flash = 0;
  game.time = 0;
  game.elapsed = 0;
  game.anomaliesFound = 0;
  game.autopilotTarget = null;
  game.nav = null;
  game.alarmTimer = 0;
  game.state = 'title';
  ui.setFuel(100, 100);
  ui.setCrystals(0, CRYSTAL_TOTAL);
  ui.setAnomalies(0, ANOMALY_TOTAL);
  ui.setObjective(`FIND ${ANOMALY_TOTAL} ANOMALIES — THEN RETURN TO KALA BASE`);
  ui.setHint('W A S D — FLY   •   E — SCAN   •   F — DOCK   •   CLICK — SET NAV');
  ui.setFlight(0, game.ship.x, game.ship.y, null);
  ui.logList.innerHTML = '';
  addLog('info', 'Survey ship KSV Kala-1 launched. Good hunting, pilot.');
  ui.show('title');
}

function tryScan() {
  if (game.state !== 'playing' || game.scan) return;
  const site = nearestSite(game.world, game.ship.x, game.ship.y, 260);
  if (!site || site.scanned || site.kind === 'base') return;
  game.scan = { active: true, site, x: site.x, y: site.y, radius: site.r, elapsed: 0, duration: 1.4 };
  audio.scan();
  addLog('scan', `Scanning ${site.name}…`);
  ui.setHint(`SCANNING ${site.name}… hold position`);
}

function finishScan() {
  const site = game.scan.site;
  game.scan = null;
  site.scanned = true;
  addLog('scan', site.scan);
  burst(site.x, site.y, '#7de3ff', 26, 130);
  if (site.anomaly) {
    site.anomalyFound = true;
    game.anomaliesFound += 1;
    game.flash = 1;
    audio.discovery();
    addLog('anomaly', `ANOMALY DETECTED — ${site.anomaly} at ${site.name}! (${game.anomaliesFound}/${ANOMALY_TOTAL})`);
    ui.banner(`ANOMALY DETECTED — ${site.anomaly}`);
    ui.setAnomalies(game.anomaliesFound, ANOMALY_TOTAL);
  } else {
    audio.scanDone();
    addLog('scan', `${site.name} clear. No anomaly here.`);
  }
  ui.setHint('W A S D — FLY   •   E — SCAN   •   F — DOCK   •   CLICK — SET NAV');
}

function tryDock() {
  if (game.state !== 'playing' || game.ship.docked) return;
  const site = nearestSite(game.world, game.ship.x, game.ship.y, DOCK_RANGE);
  if (!site || shipSpeed(game.ship) >= DOCK_SPEED) return;
  dockShip(game.ship, site);
  audio.dock();
  burst(game.ship.x, game.ship.y, '#ffd27a', 14, 70);
  if (site.crystalsLeft > 0) {
    const n = site.crystalsLeft;
    game.ship.crystals += n;
    site.crystalsLeft = 0;
    addLog('crystal', `Collected ${n} crystal${n > 1 ? 's' : ''} at ${site.name}.`);
    ui.setCrystals(game.ship.crystals, CRYSTAL_TOTAL);
  }
  if (site.artifact && !site.artifactTaken) {
    site.artifactTaken = true;
    game.ship.artifacts.push(site.artifact);
    addLog('artifact', `ARTIFACT RECOVERED — ${site.artifact} (${site.name}).`);
    ui.banner(`ARTIFACT — ${site.artifact}`);
  }
  if (site.fuel > 0 && !site.fuelUsed) {
    site.fuelUsed = true;
    game.ship.fuel = Math.min(game.ship.maxFuel, game.ship.fuel + site.fuel);
    addLog('fuel', `Refuelled +${site.fuel} at ${site.name}.`);
  }
  if (site.kind === 'base') {
    game.ship.fuel = game.ship.maxFuel;
    addLog('fuel', 'Docked at KALA BASE — tanks full.');
    if (game.anomaliesFound >= ANOMALY_TOTAL) finishVictory();
  }
  ui.setFuel(game.ship.fuel, game.ship.maxFuel);
}

function finishVictory() {
  if (game.state !== 'playing') return;
  game.state = 'victory';
  audio.victory();
  audio.setThrust(false);
  const timeBonus = Math.max(0, Math.round(1800 - game.elapsed * 5));
  const score = game.ship.crystals * 150
    + game.anomaliesFound * 500
    + game.ship.artifacts.length * 250
    + timeBonus
    + Math.round(game.ship.fuel) * 2;
  const mm = String(Math.floor(game.elapsed / 60)).padStart(2, '0');
  const ss = String(Math.floor(game.elapsed % 60)).padStart(2, '0');
  ui.setVictoryStats([
    ['MISSION TIME', `${mm}:${ss}`],
    ['CRYSTALS', `${game.ship.crystals} / ${CRYSTAL_TOTAL}`],
    ['ANOMALIES', `${game.anomaliesFound} / ${ANOMALY_TOTAL}`],
    ['ARTIFACTS', `${game.ship.artifacts.length} / 3`],
    ['FUEL LEFT', `${Math.round(game.ship.fuel)}%`],
    ['TIME BONUS', `+${timeBonus}`],
    ['FINAL SCORE', `${score}`],
  ]);
  // Keep the top bar honest too: it froze at the last flown frame.
  ui.setAnomalies(game.anomaliesFound, ANOMALY_TOTAL);
  ui.setCrystals(game.ship.crystals, CRYSTAL_TOTAL);
  ui.setFuel(game.ship.fuel, game.ship.maxFuel);
  ui.setFlight(0, game.ship.x, game.ship.y, null);
  ui.show('victory');
}

function finishStranded() {
  if (game.state !== 'playing') return;
  game.state = 'stranded';
  audio.stranded();
  audio.setThrust(false);
  addLog('danger', 'Fuel exhausted. The Kala-1 drifts dark among the rocks.');
  ui.show('stranded');
}

function stepFrame(dt, inputState) {
  const ship = game.ship;
  const events = [];
  stepShip(ship, inputState, dt, game.world, events);
  game.elapsed += dt;
  game.time += dt;
  game.flash = Math.max(0, game.flash - dt * 1.4);

  for (const e of events) {
    if (e.type === 'bump') {
      audio.bump();
      burst(e.x, e.y, '#ffb060', 10, 90);
      addLog('danger', 'Hull scrape on an asteroid. Fuel lost.');
    }
    if (e.type === 'stranded') finishStranded();
  }

  // Scan channel: hold position, or it breaks off.
  if (game.scan) {
    const site = game.scan.site;
    const d = Math.hypot(site.x - ship.x, site.y - ship.y) - site.r;
    if (d > 300 || game.state !== 'playing') {
      game.scan = null;
      ui.setHint('SCAN INTERRUPTED — hold still inside scan range');
    } else {
      game.scan.elapsed += dt;
      if (game.scan.elapsed >= game.scan.duration) finishScan();
    }
  }

  // Thrust exhaust.
  if (ship.thrusting) {
    const bx = ship.x - Math.cos(ship.angle) * 16;
    const by = ship.y - Math.sin(ship.angle) * 16;
    game.particles.push({
      x: bx, y: by,
      vx: -Math.cos(ship.angle) * 120 + (Math.random() - 0.5) * 40,
      vy: -Math.sin(ship.angle) * 120 + (Math.random() - 0.5) * 40,
      life: 0.45, maxLife: 0.45, size: 2.5, color: '#ff9a3c',
    });
  }

  // Particles age and fade.
  for (let i = game.particles.length - 1; i >= 0; i -= 1) {
    const p = game.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) game.particles.splice(i, 1);
  }

  // Camera follows the ship with a little look-ahead.
  const tx = ship.x + ship.vx * 0.25;
  const ty = ship.y + ship.vy * 0.25;
  game.camera.x += (tx - game.camera.x) * Math.min(1, dt * 4);
  game.camera.y += (ty - game.camera.y) * Math.min(1, dt * 4);

  // Low-fuel alarm.
  if (ship.fuel < 20 && ship.fuel > 0 && game.state === 'playing') {
    game.alarmTimer -= dt;
    if (game.alarmTimer <= 0) {
      audio.alarm();
      game.alarmTimer = 1.2;
    }
  }

  audio.setThrust(ship.thrusting && game.state === 'playing');
  ui.setFuel(ship.fuel, ship.maxFuel);
  ui.setFlight(shipSpeed(ship), ship.x, ship.y, game.nav);
  if (ship.docked) {
    ui.setHint(`DOCKED AT ${ship.docked.name} — F TO UNDOCK, W TO THRUST AWAY`);
  } else if (ship.heat && game.state === 'playing') {
    ui.setHint('HEAT WARNING — too close to the red dwarf! Pull away!');
  } else if (!game.scan && game.state === 'playing') {
    ui.setHint('W A S D — FLY   •   E — SCAN   •   F — DOCK   •   CLICK — SET NAV');
  }
}

function handleInput() {
  if (input.wasPressed('KeyM')) audio.setMuted(!audio.muted);
  if (game.state === 'title') {
    if (input.wasPressed('Enter') || input.wasPressed('Space') || input.mouse.clicked) {
      audio.unlock();
      game.state = 'playing';
      ui.show('none');
      addLog('info', 'Engines hot. Survey the belt: scan the six sites.');
    }
    return;
  }
  if (game.state === 'victory' || game.state === 'stranded') {
    if (input.wasPressed('KeyR') || input.wasPressed('Enter')) {
      reset();
      game.state = 'playing';
      ui.show('none');
    }
    return;
  }
  // Playing.
  if (input.mouse.clicked) {
    const wx = input.mouse.clickX - 640 + game.camera.x;
    const wy = input.mouse.clickY - 360 + game.camera.y;
    game.nav = { x: wx, y: wy };
    audio.unlock();
  }
  if (input.wasPressed('KeyX')) game.nav = null;
  if (input.wasPressed('KeyE') || input.wasPressed('Space')) tryScan();
  if (input.wasPressed('KeyF')) {
    if (game.ship.docked) {
      undockShip(game.ship);
      audio.undock();
    } else {
      tryDock();
    }
  }
  if (game.ship.docked && input.thrust) {
    undockShip(game.ship);
    audio.undock();
  }
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000));
  last = now;
  if (game.shotMode) {
    // Frozen staged frame for the screenshot camera.
    drawScene(renderer, game);
    requestAnimationFrame(loop);
    return;
  }
  handleInput();
  if (game.state === 'playing') stepFrame(dt, input);
  else game.time += dt;
  drawScene(renderer, game);
  input.endFrame();
  requestAnimationFrame(loop);
}

// The game object the screenshot stager drives.
game.reset = reset;
game.stepFrame = stepFrame;
game.tryScan = tryScan;
game.tryDock = tryDock;
game.finishVictory = finishVictory;
game.ui = ui;

reset();
if (shotName) {
  game.shotMode = shotName;
  stageShot(shotName, game);
}
requestAnimationFrame(loop);
