// KALA BELT — the survey ship KSV Kala-1. Thrust and drift physics only:
// rotation, acceleration along the nose, gentle drag, a soft speed cap,
// the red dwarf's pull, heat near the star, and bumps off asteroids.

import { STAR, WORLD_HALF } from './world.js';

export const SHIP_CFG = {
  turnSpeed: 3.4,
  thrustAccel: 300,
  brakeAccel: 170,
  drag: 0.22,
  maxSpeed: 470,
  thrustBurn: 3.5,
  brakeBurn: 1.2,
  collisionFuel: 4,
  gravityRange: 1150,
  gravityPull: 78,
  heatRange: 540,
  heatBurn: 2.0,
  // Close to a world, the approach thrusters bite harder so docking
  // does not need pixel-perfect speed control.
  dockZone: 110,
  dockDrag: 0.85,
};

export function createShip(x, y, angle) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle,
    fuel: 100,
    maxFuel: 100,
    crystals: 0,
    artifacts: [],
    docked: null,
    thrusting: false,
    braking: false,
    heat: false,
  };
}

function clampSpeed(ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  const max = SHIP_CFG.maxSpeed;
  if (speed > max) {
    ship.vx = (ship.vx / speed) * max;
    ship.vy = (ship.vy / speed) * max;
  }
}

// Step the ship one frame. `input` carries the held keys; `events` collects
// one-frame happenings for the game to act on (bumps, heat, stranded).
export function stepShip(ship, input, dt, world, events) {
  if (ship.docked) {
    ship.vx = 0;
    ship.vy = 0;
    return;
  }
  ship.thrusting = false;
  ship.braking = false;

  if (input.left) ship.angle -= SHIP_CFG.turnSpeed * dt;
  if (input.right) ship.angle += SHIP_CFG.turnSpeed * dt;

  if (input.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP_CFG.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP_CFG.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP_CFG.thrustBurn * dt);
    ship.thrusting = true;
  }
  if (input.brake && ship.fuel > 0) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 4) {
      ship.vx -= (ship.vx / speed) * SHIP_CFG.brakeAccel * dt;
      ship.vy -= (ship.vy / speed) * SHIP_CFG.brakeAccel * dt;
    }
    ship.fuel = Math.max(0, ship.fuel - SHIP_CFG.brakeBurn * dt);
    ship.braking = true;
  }

  // The red dwarf tugs at anything that drifts too close.
  const dxStar = STAR.x - ship.x;
  const dyStar = STAR.y - ship.y;
  const distStar = Math.hypot(dxStar, dyStar);
  if (distStar < SHIP_CFG.gravityRange && distStar > STAR.r + 40) {
    const pull = SHIP_CFG.gravityPull * (1 - distStar / SHIP_CFG.gravityRange);
    ship.vx += (dxStar / distStar) * pull * dt;
    ship.vy += (dyStar / distStar) * pull * dt;
  }
  ship.heat = distStar < STAR.r + SHIP_CFG.heatRange;
  if (ship.heat && ship.fuel > 0) {
    ship.fuel = Math.max(0, ship.fuel - SHIP_CFG.heatBurn * dt);
    events.push({ type: 'heat' });
  }

  // Gentle drag so the ship settles instead of drifting forever.
  const drag = Math.exp(-SHIP_CFG.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  clampSpeed(ship);

  // Docking assist: near a world and moving slowly, the approach
  // thrusters damp the drift so the pilot can ease onto the dock.
  for (const site of world.sites) {
    const d = Math.hypot(site.x - ship.x, site.y - ship.y) - site.r;
    if (d < SHIP_CFG.dockZone && d > -20 && shipSpeed(ship) < 160) {
      const assist = Math.exp(-SHIP_CFG.dockDrag * dt);
      ship.vx *= assist;
      ship.vy *= assist;
      break;
    }
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The survey area is bounded: bounce softly off its edge.
  const m = WORLD_HALF - 60;
  if (ship.x < -m) { ship.x = -m; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > m) { ship.x = m; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < -m) { ship.y = -m; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > m) { ship.y = m; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Bumps off drifting rocks cost a little fuel and a lot of dignity.
  for (const rock of world.asteroids) {
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const d = Math.hypot(dx, dy);
    const min = rock.r + 14;
    if (d < min && d > 0.01) {
      const nx = dx / d;
      const ny = dy / d;
      const push = (min - d) + 26;
      ship.x += nx * push;
      ship.y += ny * push;
      const along = ship.vx * nx + ship.vy * ny;
      if (along < 0) {
        ship.vx -= 1.7 * along * nx;
        ship.vy -= 1.7 * along * ny;
      }
      if (ship.fuel > 0) {
        ship.fuel = Math.max(0, ship.fuel - SHIP_CFG.collisionFuel);
        events.push({ type: 'bump', x: ship.x, y: ship.y });
      }
    }
  }

  if (ship.fuel <= 0) events.push({ type: 'stranded' });
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

// Park the ship against a site's edge, nose pointing out.
export function dockShip(ship, site) {
  const dx = ship.x - site.x;
  const dy = ship.y - site.y;
  const d = Math.hypot(dx, dy) || 1;
  const dockR = site.r + 22;
  ship.x = site.x + (dx / d) * dockR;
  ship.y = site.y + (dy / d) * dockR;
  ship.angle = Math.atan2(dy, dx);
  ship.vx = 0;
  ship.vy = 0;
  ship.docked = site;
}

export function undockShip(ship) {
  ship.docked = null;
}
