// KALA BELT — screenshot staging behind ?shot=title|play|discovery|
// victory. Each scene plays the real rules forward from a fresh world
// with a simple autopilot (steer at the nearest unscanned site, thrust
// when lined up, scan in range, dock slow, collect, move on), so the
// frame is what a short real game looks like and one seed gives one frame.
// ?debug=1 prints a flight trace into the page (dev hook, off by default).

import { REFUEL_SITE_IDS, baseSite, nearestSite, unscannedSites } from './world.js';
import { dockShip, shipSpeed, undockShip } from './ship.js';

const STEP = 1 / 60;
const PLAY_SECONDS = 16;
const DISCOVERY_LIMIT = 9000;
const VICTORY_LIMIT = 24000;

// One autopilot tick: returns the input the pilot would hold this frame.
// It cruises fast on long legs, then brakes early and creeps in slow,
// so it always arrives inside the docking window — never parked just
// outside it with no thrust and no brake (the old dead zone).
function autopilot(game) {
  const ship = game.ship;
  const input = { thrust: false, brake: false, left: false, right: false };
  const target = game.autopilotTarget;
  if (!target) return input;
  const want = Math.atan2(target.y - ship.y, target.x - ship.x);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (diff > 0.12) input.right = true;
  else if (diff < -0.12) input.left = true;
  const dist = Math.hypot(target.x - ship.x, target.y - ship.y) - target.r;
  const speed = shipSpeed(ship);
  const cruise = dist > 400 ? 200 : 90;
  if (dist > 60 && Math.abs(diff) < 0.45 && speed < cruise) input.thrust = true;
  if (dist <= 300 && speed > 70) input.brake = true;
  return input;
}

// Where the pilot heads next: the nearest unscanned site, unless the
// tanks are low — then the nearest place that refuels.
function pickTarget(game) {
  if (game.ship.fuel < 35) {
    let best = null;
    let bestD = Infinity;
    for (const s of game.world.sites) {
      if (!REFUEL_SITE_IDS.includes(s.id)) continue;
      if (s.id !== 'base' && s.fuelUsed) continue;
      const d = Math.hypot(s.x - game.ship.x, s.y - game.ship.y);
      if (d < bestD) {
        best = s;
        bestD = d;
      }
    }
    if (best) return best;
  }
  const remaining = unscannedSites(game.world);
  if (remaining.length === 0) return baseSite(game.world);
  let best = remaining[0];
  let bestD = Infinity;
  for (const s of remaining) {
    const d = Math.hypot(s.x - game.ship.x, s.y - game.ship.y);
    if (d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

// True when a site has nothing left to give: scanned, crystals taken,
// artifact taken (or none), fuel drawn (or none). The pilot stays on a
// target until it is done, so it docks to collect after scanning instead
// of flying off with the hold still empty.
function targetDone(site) {
  if (!site.scanned) return false;
  if (site.crystalsLeft > 0) return false;
  if (site.artifact && !site.artifactTaken) return false;
  if (site.fuel > 0 && !site.fuelUsed) return false;
  return true;
}

// Run the live rules for `steps` frames, driving the ship with the
// autopilot and firing scan / dock through the game's own handlers.
// Stops early when `stopWhen` says the scene is ready.
function simulate(game, steps, stopWhen) {
  for (let i = 0; i < steps; i += 1) {
    if (game.state !== 'playing') break;
    if (stopWhen && stopWhen(game)) break;
    if (!game.autopilotTarget || targetDone(game.autopilotTarget)) {
      game.autopilotTarget = pickTarget(game);
    }
    const input = autopilot(game);
    game.stepFrame(STEP, input);
    const target = game.autopilotTarget;
    if (target && !game.scan && !target.scanned) {
      const d = Math.hypot(target.x - game.ship.x, target.y - game.ship.y) - target.r;
      if (d < 240) game.tryScan();
    }
    if (target && !game.ship.docked) {
      const d = Math.hypot(target.x - game.ship.x, target.y - game.ship.y) - target.r;
      if (d < 60 && shipSpeed(game.ship) < 110) game.tryDock();
    }
    if (game.ship.docked) {
      const site = game.ship.docked;
      const leaveBase = site.kind === 'base'
        && game.ship.fuel >= game.ship.maxFuel - 1
        && unscannedSites(game.world).length > 0;
      if ((targetDone(site) && site.kind !== 'base') || leaveBase) undockShip(game.ship);
    }
    if (game.debug && i % 300 === 0) {
      const s = game.ship;
      game.trace.push(
        `${String(Math.round(i * STEP)).padStart(4, ' ')}s`
        + ` x=${Math.round(s.x)} y=${Math.round(s.y)}`
        + ` fuel=${s.fuel.toFixed(0)} spd=${Math.round(shipSpeed(s))}`
        + ` tgt=${game.autopilotTarget ? game.autopilotTarget.name : '-'}`
        + ` docked=${s.docked ? s.docked.name : '-'}`
        + ` scan=${game.scan ? game.scan.site.name : '-'}`
        + ` anom=${game.anomaliesFound}`,
      );
    }
  }
}

function idleInput() {
  return { thrust: false, brake: false, left: false, right: false };
}

// Park the ship beside a site and run a scan part-way, so the frame
// catches the ring mid-sweep with the log already telling the story.
function stageMidScan(game, site) {
  game.ship.x = site.x - site.r - 150;
  game.ship.y = site.y;
  game.ship.vx = 0;
  game.ship.vy = 0;
  game.ship.angle = 0;
  game.ship.docked = null;
  game.tryScan();
  for (let i = 0; i < 52; i += 1) {
    if (!game.scan) break;
    game.stepFrame(STEP, idleInput());
  }
}

// Put `game` into the named scene and freeze it there for the screenshot.
export function stageShot(name, game) {
  game.debug = new URLSearchParams(window.location.search).has('debug');
  game.trace = [];
  game.reset();
  game.state = 'playing';
  if (name === 'title') {
    game.state = 'title';
    game.ui.show('title');
    game.ui.setHint('W A S D — FLY   •   E — SCAN   •   F — DOCK   •   CLICK — SET NAV');
    return;
  }
  if (name === 'play') {
    game.autopilotTarget = pickTarget(game);
    simulate(game, PLAY_SECONDS / STEP);
    game.nav = { x: game.autopilotTarget.x, y: game.autopilotTarget.y };
    game.ui.setFlight(shipSpeed(game.ship), game.ship.x, game.ship.y, game.nav);
    game.ui.show('none');
    return;
  }
  if (name === 'discovery') {
    game.autopilotTarget = pickTarget(game);
    simulate(game, DISCOVERY_LIMIT, (g) => g.anomaliesFound > 0);
    if (game.state !== 'playing') {
      // The pilot ran dry on the way: revive it at the nearest anomaly.
      game.state = 'playing';
      game.ui.show('none');
      game.ship.fuel = 80;
    }
    if (game.anomaliesFound === 0) {
      const site = game.world.sites.find((s) => s.anomaly && !s.scanned);
      if (site) {
        stageMidScan(game, site);
        // Let that scan finish so the log holds a real discovery.
        for (let i = 0; i < 40 && game.scan; i += 1) game.stepFrame(STEP, idleInput());
        game.flash = 0.35;
      }
    } else {
      // One anomaly is already logged; open a fresh scan on the next
      // world so the frame shows ring and log side by side.
      const next = pickTarget(game);
      if (next && next.kind !== 'base') {
        stageMidScan(game, next);
        game.flash = 0.35;
      }
    }
    game.ui.show('none');
    return;
  }
  if (name === 'victory') {
    game.autopilotTarget = pickTarget(game);
    simulate(game, VICTORY_LIMIT, (g) => g.state === 'victory');
    if (game.state !== 'victory') {
      // Force the ending the same way a player would reach it: every
      // anomaly logged, ship docked at base, victory screen up.
      game.state = 'playing';
      game.ui.show('none');
      for (const s of game.world.sites) {
        if (s.anomaly && !s.anomalyFound) {
          s.scanned = true;
          s.anomalyFound = true;
          game.anomaliesFound += 1;
          game.ui.log('anomaly', `${s.name} — ${s.anomaly} logged.`, game.elapsed);
        }
      }
      const base = baseSite(game.world);
      dockShip(game.ship, base);
      game.ship.fuel = 62;
      game.finishVictory();
    }
    if (game.debug) {
      game.trace.push(
        `END state=${game.state} elapsed=${game.elapsed.toFixed(0)}s`
        + ` x=${Math.round(game.ship.x)} y=${Math.round(game.ship.y)}`
        + ` fuel=${game.ship.fuel.toFixed(0)} crystals=${game.ship.crystals}`
        + ` artifacts=${game.ship.artifacts.length} anom=${game.anomaliesFound}`,
      );
      const pre = document.createElement('pre');
      pre.id = 'trace';
      pre.textContent = game.trace.join('\n');
      document.body.appendChild(pre);
    }
    return;
  }
  game.state = 'title';
  game.ui.show('title');
}
