// KALA BELT — world data: the star, the six survey sites, the asteroid
// belt and the background stars. Everything here is plain data plus a
// small seeded random generator so every run starts from the same sky.

export const WORLD_HALF = 3000;
export const STAR = { x: 0, y: 0, r: 230 };

// The sites a pilot can refuel at: home base plus the two worlds that
// still hold usable tanks.
export const REFUEL_SITE_IDS = ['base', 'glacies', 'vesper'];

// A tiny seeded generator: same seed, same belt, every run.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The six places worth flying to, plus the home base. Each site carries
// what a scan reveals and what docking there gives the pilot.
export const SITE_DEFS = [
  {
    id: 'base', name: 'KALA BASE', kind: 'base',
    x: -1500, y: 1000, r: 92,
    crystals: 0, artifact: null, anomaly: null, fuel: 100,
    blurb: 'Home station. Full refuel and repairs here.',
    scan: 'KALA BASE — survey command. Dock to refuel to full.',
  },
  {
    id: 'tarn', name: 'TARN', kind: 'moon',
    x: -900, y: -1200, r: 118,
    crystals: 3, artifact: null, anomaly: null, fuel: 0,
    blurb: 'A cratered grey moon, pocked by old impacts.',
    scan: 'TARN — cratered moon. Rich crystal seams in the regolith.',
  },
  {
    id: 'pyra', name: 'PYRA', kind: 'lava',
    x: 1300, y: -900, r: 148,
    crystals: 1, artifact: 'Magma Core Shard', anomaly: 'Thermal Anomaly', fuel: 0,
    blurb: 'A lava world. Rivers of molten rock glow through the dark.',
    scan: 'PYRA — lava world. A thermal anomaly pulses under the crust.',
  },
  {
    id: 'glacies', name: 'GLACIES', kind: 'ice',
    x: 1600, y: 1100, r: 138,
    crystals: 2, artifact: null, anomaly: 'Subglacial Signal', fuel: 45,
    blurb: 'An ice world. Frozen seas hide a signal from below.',
    scan: 'GLACIES — ice world. A repeating signal under the frozen sea.',
  },
  {
    id: 'verdant', name: 'VERDANT', kind: 'jungle',
    x: -1700, y: -400, r: 158,
    crystals: 1, artifact: 'Verdant Spore Pod', anomaly: 'Bio-Signature', fuel: 0,
    blurb: 'A jungle world. Green canopies breathe under thick cloud.',
    scan: 'VERDANT — jungle world. A living bio-signature in the canopy.',
  },
  {
    id: 'halcyon', name: 'HALCYON', kind: 'gas',
    x: 900, y: 1900, r: 208,
    crystals: 0, artifact: null, anomaly: 'Ring Resonance', fuel: 0,
    blurb: 'A ringed gas giant. Its rings hum with a strange resonance.',
    scan: 'HALCYON — ringed gas giant. The rings resonate at one tone.',
  },
  {
    id: 'vesper', name: 'SS VESPER', kind: 'derelict',
    x: -300, y: 2100, r: 108,
    crystals: 1, artifact: 'Vesper Black Box', anomaly: 'Distress Beacon', fuel: 40,
    blurb: 'A derelict station, dark and tumbling, still broadcasting.',
    scan: 'SS VESPER — derelict station. A distress beacon loops forever.',
  },
];

export const ANOMALY_TOTAL = 5;
export const CRYSTAL_TOTAL = 8;

// Build a fresh world: sites with their runtime state, a belt of drifting
// rocks and three layers of background stars for parallax.
export function createWorld(seed) {
  const rng = mulberry32(seed);
  const sites = SITE_DEFS.map((d) => ({
    ...d,
    scanned: false,
    anomalyFound: false,
    crystalsLeft: d.crystals,
    artifactTaken: false,
    fuelUsed: false,
    spin: rng() * Math.PI * 2,
  }));
  const asteroids = [];
  for (let i = 0; i < 46; i += 1) {
    // Keep the lanes to the worlds clear: resample a rock that would
    // spawn on top of a site or the home base.
    let x = 0;
    let y = 0;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const angle = rng() * Math.PI * 2;
      const dist = 1050 + rng() * 1750;
      x = Math.cos(angle) * dist;
      y = Math.sin(angle) * dist;
      const clear = sites.every((s) => Math.hypot(s.x - x, s.y - y) > s.r + 90);
      if (clear) break;
    }
    const angle = Math.atan2(y, x);
    const size = 9 + rng() * 18;
    asteroids.push({
      x, y,
      r: size,
      vx: -Math.sin(angle) * (14 + rng() * 22),
      vy: Math.cos(angle) * (14 + rng() * 22),
      rot: rng() * Math.PI * 2,
      rotSpeed: (rng() - 0.5) * 0.6,
      shade: 0.55 + rng() * 0.4,
    });
  }
  const stars = [[], [], []];
  const layerCounts = [90, 70, 46];
  for (let layer = 0; layer < 3; layer += 1) {
    for (let i = 0; i < layerCounts[layer]; i += 1) {
      stars[layer].push({
        x: (rng() * 2 - 1) * WORLD_HALF,
        y: (rng() * 2 - 1) * WORLD_HALF,
        r: 0.6 + rng() * (layer === 2 ? 1.6 : 1.0),
        tw: rng() * Math.PI * 2,
      });
    }
  }
  return { seed, sites, asteroids, stars, discoveries: [] };
}

export function siteById(world, id) {
  return world.sites.find((s) => s.id === id) || null;
}

export function baseSite(world) {
  return siteById(world, 'base');
}

// Nearest site to a point, within maxDist of its surface (or null).
export function nearestSite(world, x, y, maxDist) {
  let best = null;
  let bestD = Infinity;
  for (const s of world.sites) {
    const d = Math.hypot(s.x - x, s.y - y) - s.r;
    if (d < maxDist && d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

export function unscannedSites(world) {
  return world.sites.filter((s) => s.kind !== 'base' && !s.scanned);
}
