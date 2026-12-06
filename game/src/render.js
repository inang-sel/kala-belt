// KALA BELT — every pixel is drawn on canvas: a pre-rendered nebula, a
// three-layer parallax starfield, the red dwarf, six distinct worlds, the
// drifting belt, the survey ship, exhaust, bursts and the scan ring.

import { STAR, WORLD_HALF } from './world.js';

const VIEW_W = 1280;
const VIEW_H = 720;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const nebula = document.createElement('canvas');
  nebula.width = VIEW_W;
  nebula.height = VIEW_H;
  const nctx = nebula.getContext('2d');
  const base = nctx.createLinearGradient(0, 0, VIEW_W, VIEW_H);
  base.addColorStop(0, '#0a0618');
  base.addColorStop(0.5, '#120a26');
  base.addColorStop(1, '#060a18');
  nctx.fillStyle = base;
  nctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const clouds = [
    [300, 180, 420, 'rgba(88, 40, 140, 0.20)'],
    [1000, 120, 380, 'rgba(20, 90, 120, 0.18)'],
    [760, 560, 460, 'rgba(140, 50, 70, 0.14)'],
    [120, 600, 320, 'rgba(30, 60, 140, 0.16)'],
    [1180, 640, 300, 'rgba(120, 70, 20, 0.12)'],
  ];
  for (const [x, y, r, color] of clouds) {
    const g = nctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    nctx.fillStyle = g;
    nctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return { ctx, nebula };
}

function toScreen(camera, wx, wy) {
  return { x: wx - camera.x + VIEW_W / 2, y: wy - camera.y + VIEW_H / 2 };
}

function drawStarfield(r, world, camera, time) {
  const factors = [0.18, 0.42, 0.68];
  const shades = ['#5a6a8a', '#8fa0c0', '#dfe8ff'];
  for (let layer = 0; layer < 3; layer += 1) {
    r.ctx.fillStyle = shades[layer];
    for (const s of world.stars[layer]) {
      const sx = s.x * factors[layer] - camera.x * factors[layer] + VIEW_W / 2;
      const sy = s.y * factors[layer] - camera.y * factors[layer] + VIEW_H / 2;
      if (sx < -4 || sx > VIEW_W + 4 || sy < -4 || sy > VIEW_H + 4) continue;
      const twinkle = 0.65 + 0.35 * Math.sin(time * 1.4 + s.tw);
      r.ctx.globalAlpha = twinkle;
      r.ctx.beginPath();
      r.ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      r.ctx.fill();
    }
    r.ctx.globalAlpha = 1;
  }
}

function drawStar(r, camera, time) {
  const p = toScreen(camera, STAR.x, STAR.y);
  const pulse = 1 + 0.03 * Math.sin(time * 2.1);
  const glow = r.ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, STAR.r * 2.6);
  glow.addColorStop(0, 'rgba(255, 120, 60, 0.55)');
  glow.addColorStop(0.4, 'rgba(220, 60, 40, 0.22)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  r.ctx.fillStyle = glow;
  r.ctx.fillRect(p.x - STAR.r * 2.6, p.y - STAR.r * 2.6, STAR.r * 5.2, STAR.r * 5.2);
  const body = r.ctx.createRadialGradient(p.x - 40, p.y - 40, 10, p.x, p.y, STAR.r * pulse);
  body.addColorStop(0, '#ffd9a0');
  body.addColorStop(0.55, '#ff7a3c');
  body.addColorStop(1, '#c22e18');
  r.ctx.fillStyle = body;
  r.ctx.beginPath();
  r.ctx.arc(p.x, p.y, STAR.r * pulse, 0, Math.PI * 2);
  r.ctx.fill();
}

function craters(ctx, x, y, r, count, seed) {
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  for (let i = 0; i < count; i += 1) {
    const a = rand() * Math.PI * 2;
    const d = rand() * r * 0.62;
    const cr = r * (0.06 + rand() * 0.1);
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, cr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < count / 2; i += 1) {
    const a = rand() * Math.PI * 2;
    const d = rand() * r * 0.62;
    const cr = r * (0.05 + rand() * 0.07);
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * d - 2, y + Math.sin(a) * d - 2, cr, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGasGiant(ctx, x, y, r, time) {
  // Clip to the disc, paint horizontal cloud bands, then the rings.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  const bands = ['#d8a860', '#b98a4e', '#e8c888', '#a87840', '#d8b070', '#8a5f30', '#e0bd85'];
  const bandH = (r * 2) / bands.length;
  for (let i = 0; i < bands.length; i += 1) {
    ctx.fillStyle = bands[i];
    const wobble = Math.sin(time * 0.6 + i * 1.7) * 4;
    ctx.fillRect(x - r, y - r + i * bandH + wobble, r * 2, bandH + 2);
  }
  // The great storm spot rides one band.
  ctx.fillStyle = '#c65a30';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.28, y + r * 0.18, r * 0.2, r * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e08a50';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.28, y + r * 0.18, r * 0.12, r * 0.06, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(232, 200, 136, 0.85)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 1.5, r * 0.34, -0.22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(160, 110, 60, 0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 1.72, r * 0.42, -0.22, 0, Math.PI * 2);
  ctx.stroke();
}

function drawSite(r, site, camera, time) {
  const p = toScreen(camera, site.x, site.y);
  if (p.x < -site.r * 2 || p.x > VIEW_W + site.r * 2 || p.y < -site.r * 2 || p.y > VIEW_H + site.r * 2) return;
  const ctx = r.ctx;
  // Soft atmosphere halo.
  const halo = ctx.createRadialGradient(p.x, p.y, site.r * 0.8, p.x, p.y, site.r * 1.5);
  halo.addColorStop(0, 'rgba(120,160,255,0.10)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(p.x - site.r * 1.5, p.y - site.r * 1.5, site.r * 3, site.r * 3);

  if (site.kind === 'gas') {
    drawGasGiant(ctx, p.x, p.y, site.r, time);
  } else if (site.kind === 'lava') {
    const g = ctx.createRadialGradient(p.x - site.r * 0.3, p.y - site.r * 0.3, 10, p.x, p.y, site.r);
    g.addColorStop(0, '#5a1a12');
    g.addColorStop(0.7, '#3a100c');
    g.addColorStop(1, '#200806');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, site.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255, ${110 + Math.floor(40 * Math.sin(time * 3))}, 30, 0.9)`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x - site.r * 0.7, p.y - site.r * 0.2);
    ctx.quadraticCurveTo(p.x, p.y - site.r * 0.55, p.x + site.r * 0.6, p.y - site.r * 0.35);
    ctx.moveTo(p.x - site.r * 0.5, p.y + site.r * 0.3);
    ctx.quadraticCurveTo(p.x + site.r * 0.1, p.y + site.r * 0.6, p.x + site.r * 0.7, p.y + site.r * 0.15);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 140, 40, 0.95)';
    ctx.beginPath();
    ctx.arc(p.x + site.r * 0.25, p.y - site.r * 0.1, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.kind === 'ice') {
    const g = ctx.createRadialGradient(p.x - site.r * 0.35, p.y - site.r * 0.35, 12, p.x, p.y, site.r);
    g.addColorStop(0, '#dfeefc');
    g.addColorStop(0.6, '#a8c8e8');
    g.addColorStop(1, '#6a92c0');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, site.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x - site.r * 0.8, p.y + site.r * 0.1);
    ctx.lineTo(p.x - site.r * 0.1, p.y - site.r * 0.3);
    ctx.lineTo(p.x + site.r * 0.5, p.y + site.r * 0.2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - site.r * 0.82, site.r * 0.5, site.r * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.kind === 'jungle') {
    const g = ctx.createRadialGradient(p.x - site.r * 0.3, p.y - site.r * 0.3, 10, p.x, p.y, site.r);
    g.addColorStop(0, '#7ac74f');
    g.addColorStop(0.55, '#3f8f3a');
    g.addColorStop(1, '#1e5a28');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, site.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(20, 70, 30, 0.5)';
    ctx.beginPath();
    ctx.ellipse(p.x - site.r * 0.3, p.y + site.r * 0.25, site.r * 0.4, site.r * 0.22, 0.4, 0, Math.PI * 2);
    ctx.ellipse(p.x + site.r * 0.35, p.y - site.r * 0.2, site.r * 0.32, site.r * 0.2, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x - site.r * 0.1, p.y - site.r * 0.45, site.r * 0.55, site.r * 0.14, -0.2, 0, Math.PI * 2);
    ctx.ellipse(p.x + site.r * 0.3, p.y + site.r * 0.5, site.r * 0.45, site.r * 0.12, 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.kind === 'derelict') {
    ctx.fillStyle = '#2a2f38';
    ctx.beginPath();
    ctx.arc(p.x, p.y, site.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(site.spin + time * 0.05);
    ctx.fillStyle = '#4a5262';
    ctx.fillRect(-site.r * 0.7, -14, site.r * 1.4, 28);
    ctx.fillStyle = '#6a7284';
    ctx.fillRect(-20, -site.r * 0.6, 40, site.r * 1.2);
    ctx.fillStyle = '#1c2028';
    ctx.fillRect(site.r * 0.55, -4, site.r * 0.5, 8);
    ctx.restore();
    const blink = Math.sin(time * 4) > 0;
    ctx.fillStyle = blink ? '#ff4444' : '#661111';
    ctx.beginPath();
    ctx.arc(p.x + site.r * 0.55, p.y - site.r * 0.4, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.kind === 'base') {
    ctx.strokeStyle = '#8fd8ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, site.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#2c3a4a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, site.r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
    ctx.fill();
    const blink = Math.sin(time * 3) > 0;
    ctx.fillStyle = blink ? '#7dffb0' : '#1e5a34';
    ctx.beginPath();
    ctx.arc(p.x + site.r * 0.8, p.y - site.r * 0.4, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cfe8ff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KALA BASE', p.x, p.y + site.r + 22);
  } else {
    const g = ctx.createRadialGradient(p.x - site.r * 0.35, p.y - site.r * 0.35, 12, p.x, p.y, site.r);
    g.addColorStop(0, '#c8ccd2');
    g.addColorStop(0.6, '#8a8f98');
    g.addColorStop(1, '#565b64');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, site.r, 0, Math.PI * 2);
    ctx.fill();
    craters(ctx, p.x, p.y, site.r, 9, 1234 + site.x);
  }

  // Name + status ring: gold when its anomaly is found, cyan when scanned.
  ctx.fillStyle = '#e8f0ff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  if (site.kind !== 'base') ctx.fillText(site.name, p.x, p.y + site.r + 22);
  if (site.anomalyFound) {
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, site.r + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (site.scanned) {
    ctx.strokeStyle = 'rgba(127, 216, 255, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, site.r + 10, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (!site.scanned && site.kind !== 'base') {
    ctx.fillStyle = 'rgba(232, 240, 255, 0.75)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('? UNSCANNED', p.x, p.y + site.r + 40);
  }
}

function drawAsteroids(r, world, camera) {
  const ctx = r.ctx;
  for (const rock of world.asteroids) {
    const p = toScreen(camera, rock.x, rock.y);
    if (p.x < -40 || p.x > VIEW_W + 40 || p.y < -40 || p.y > VIEW_H + 40) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(rock.rot);
    ctx.fillStyle = `rgb(${Math.floor(120 * rock.shade)}, ${Math.floor(110 * rock.shade)}, ${Math.floor(100 * rock.shade)})`;
    ctx.beginPath();
    const n = 8;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      const rr = rock.r * (0.82 + 0.18 * Math.sin(i * 2.7 + rock.rot));
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawShip(r, ship, time) {
  const ctx = r.ctx;
  const p = toScreen(r.camera, ship.x, ship.y);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 16 + Math.random() * 10;
    const flame = ctx.createLinearGradient(-14, 0, -14 - flick - 12, 0);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 120, 40, 0.8)');
    flame.addColorStop(1, 'rgba(255, 60, 20, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(-14 - flick - 10, 0);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a swept survey dart with side pods.
  ctx.fillStyle = '#dfe6f2';
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(-6, -9);
  ctx.lineTo(-14, -14);
  ctx.lineTo(-11, -4);
  ctx.lineTo(-16, 0);
  ctx.lineTo(-11, 4);
  ctx.lineTo(-14, 14);
  ctx.lineTo(-6, 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a6ea8';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(2, -6);
  ctx.lineTo(2, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7de3ff';
  ctx.beginPath();
  ctx.ellipse(8, 0, 6, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff9a3c';
  ctx.fillRect(-15, -13, 4, 5);
  ctx.fillRect(-15, 8, 4, 5);
  ctx.restore();
}

function drawParticles(r, particles, camera) {
  const ctx = r.ctx;
  for (const pt of particles) {
    const p = toScreen(camera, pt.x, pt.y);
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawScanRing(r, scan, camera, time) {
  if (!scan || !scan.active) return;
  const ctx = r.ctx;
  const p = toScreen(camera, scan.x, scan.y);
  const progress = scan.elapsed / scan.duration;
  const radius = scan.radius * (0.4 + 0.6 * progress);
  ctx.strokeStyle = `rgba(125, 227, 255, ${0.9 - 0.5 * progress})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 210, 122, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, scan.radius + 6, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#e8f6ff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING… ${Math.floor(progress * 100)}%`, p.x, p.y - scan.radius - 14);
}

function drawNav(r, nav, ship, camera) {
  if (!nav) return;
  const ctx = r.ctx;
  const p = toScreen(camera, nav.x, nav.y);
  ctx.strokeStyle = '#7dffb0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 14 + 3 * Math.sin(performance.now() / 300), 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(p.x - 20, p.y);
  ctx.lineTo(p.x - 8, p.y);
  ctx.moveTo(p.x + 8, p.y);
  ctx.lineTo(p.x + 20, p.y);
  ctx.moveTo(p.x, p.y - 20);
  ctx.lineTo(p.x, p.y - 8);
  ctx.moveTo(p.x, p.y + 8);
  ctx.lineTo(p.x, p.y + 20);
  ctx.stroke();
  // Guide arrow from the ship toward the marker.
  const dx = nav.x - ship.x;
  const dy = nav.y - ship.y;
  const d = Math.hypot(dx, dy);
  if (d > 60) {
    const a = Math.atan2(dy, dx);
    const sp = toScreen(camera, ship.x, ship.y);
    ctx.strokeStyle = 'rgba(125, 255, 176, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sp.x + Math.cos(a) * 30, sp.y + Math.sin(a) * 30);
    ctx.lineTo(sp.x + Math.cos(a) * 48, sp.y + Math.sin(a) * 48);
    ctx.stroke();
    ctx.fillStyle = 'rgba(125, 255, 176, 0.9)';
    ctx.beginPath();
    ctx.arc(sp.x + Math.cos(a) * 52, sp.y + Math.sin(a) * 52, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// One full frame: nebula, stars, sun, worlds, rocks, ship, effects.
export function drawScene(r, game) {
  const ctx = r.ctx;
  r.camera = game.camera;
  ctx.drawImage(r.nebula, 0, 0);
  drawStarfield(r, game.world, game.camera, game.time);
  drawStar(r, game.camera, game.time);
  for (const site of game.world.sites) drawSite(r, site, game.camera, game.time);
  drawAsteroids(r, game.world, game.camera);
  drawParticles(r, game.particles, game.camera);
  drawNav(r, game.nav, game.ship, game.camera);
  drawShip(r, game.ship, game.time);
  drawScanRing(r, game.scan, game.camera, game.time);
  if (game.flash > 0) {
    ctx.fillStyle = `rgba(255, 240, 180, ${Math.min(0.35, game.flash * 0.5)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (game.ship.heat && game.state === 'playing') {
    ctx.fillStyle = 'rgba(255, 60, 20, 0.08)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}
