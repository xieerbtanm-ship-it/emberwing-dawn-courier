// The Vale of Emberwing: a hand-shaped valley with a river, patchwork fields,
// pine woods, a village by the strip, and eight dawn rings to thread.
// Everything is deterministic — the same valley greets every pilot, every load.

export const WORLD = {
  bound: 3400,          // soft edge of the flyable valley, metres from centre
  runway: { halfWidth: 19, zNorth: -460, zSouth: 120, y: 3 },
  ceiling: 720,
};

function hash2(x, z) {
  let n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function smoothNoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi);
  const c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

// The river Sill bends down the east side of the valley; its centre line:
export function riverCentreX(z) {
  return 620 + Math.sin(z * 0.0016) * 260 + Math.sin(z * 0.00042 + 1.7) * 180;
}

// Height of the ground in metres. Rolling fields in the middle, a pine ridge
// to the west, snow-dusted peaks closing the north, and a flattened apron
// around the home strip so landings are fair.
export function terrainHeight(x, z) {
  let h = 14
    + smoothNoise(x * 0.0011 + 7, z * 0.0011 - 3) * 95
    + smoothNoise(x * 0.0042, z * 0.0042) * 26;
  const westRidge = clamp((-x - 650) / 900, 0, 1);
  h += westRidge * westRidge * 330;
  const northPeaks = clamp((-z - 1250) / 1100, 0, 1);
  h += northPeaks * northPeaks * (420 + smoothNoise(x * 0.0016, 4.4) * 260);
  const eastHills = clamp((x - 1500) / 1200, 0, 1);
  h += eastHills * eastHills * 240;
  const southRise = clamp((z - 1750) / 1200, 0, 1);
  h += southRise * southRise * 190;
  // Carve the river bed.
  const riverGap = Math.abs(x - riverCentreX(z));
  if (riverGap < 130) h = lerp(6, h, clamp(riverGap / 130, 0, 1) ** 1.5);
  // Flatten the airfield apron and the village shelf beside it.
  const apron = clamp(1 - Math.max(Math.abs(x + 40) / 340, Math.abs(z + 170) / 560), 0, 1);
  h = lerp(h, WORLD.runway.y, Math.min(1, apron * 1.7));
  return h;
}

export function onRunway(x, z) {
  const r = WORLD.runway;
  return Math.abs(x) <= r.halfWidth && z >= r.zNorth && z <= r.zSouth;
}

// Colour of one terrain cell, by height, slope-ish noise and field pattern.
// Dawn light: meadows gold-green, wheat amber, woods deep pine, rock grey.
export function terrainColour(x, z, h) {
  const field = hash2(Math.floor(x / 210), Math.floor(z / 210));
  const grain = smoothNoise(x * 0.01, z * 0.01) * 0.16;
  let rgb;
  if (h > 430) rgb = [232, 238, 245];                    // snow caps
  else if (h > 300) rgb = [128, 122, 116];               // bare rock
  else if (h > 205) rgb = [74, 96, 74];                  // high pine
  else if (field < 0.24) rgb = [196, 158, 74];           // wheat
  else if (field < 0.42) rgb = [112, 150, 72];           // young crop
  else if (field < 0.58) rgb = [64, 112, 62];            // woodlot
  else if (field < 0.76) rgb = [132, 172, 84];          // meadow
  else rgb = [158, 182, 96];                             // pale pasture
  const shade = 0.86 + grain;
  return `rgb(${Math.round(rgb[0] * shade)},${Math.round(rgb[1] * shade)},${Math.round(rgb[2] * shade)})`;
}

// The eight dawn rings: a tour that teaches the valley — south meadows first,
// over the river bend, up past the west ridge, home down the strip line.
// Each ring faces the way the tour flies through it.
export const RINGS = [
  { x: 0,    y: 150, z: 620,  heading: 0,            note: "over the home meadows" },
  { x: -260, y: 190, z: 120,  heading: -0.5,         note: "past the village roofs" },
  { x: -720, y: 285, z: -420, heading: -0.85,        note: "climbing to the pine ridge" },
  { x: -420, y: 340, z: -1080, heading: 0.55,        note: "under the snowy north wall" },
  { x: 380,  y: 300, z: -1150, heading: 1.25,        note: "east across the high fields" },
  { x: 900,  y: 215, z: -520, heading: 2.45,         note: "down to the river bend" },
  { x: 760,  y: 165, z: 260,  heading: 3.05,         note: "along the shining Sill" },
  { x: 230,  y: 130, z: 760,  heading: -2.75,        note: "the last gate, then land" },
].map((r, i) => ({ ...r, id: i, radius: 46 }));

// Village houses and hangars beside the strip: [x, z, w, d, h, roofHue]
export const BUILDINGS = [
  [-150, -330, 46, 34, 22, 0], [-215, -250, 38, 30, 18, 1], [-140, -180, 34, 28, 16, 2],
  [-230, -90, 42, 32, 20, 1], [-155, -10, 36, 28, 15, 0], [-250, 60, 40, 30, 17, 2],
  [120, -390, 52, 36, 24, 2], [185, -300, 36, 28, 16, 0], [130, -205, 34, 26, 15, 1],
  [205, -120, 44, 32, 19, 2], [140, -30, 38, 28, 16, 0], [-90, 150, 60, 40, 26, 1],
];

// Pine trees scattered by a seeded pattern, kept off the strip and river.
export function makeTrees(count = 900) {
  const trees = [];
  let seed = 1917;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  while (trees.length < count) {
    const x = (rand() - 0.5) * 5200;
    const z = (rand() - 0.5) * 5200;
    if (Math.abs(x) < 90 && z > -560 && z < 240) continue;         // keep the strip clear
    if (Math.abs(x - riverCentreX(z)) < 70) continue;              // not in the river
    const h = terrainHeight(x, z);
    if (h > 330) continue;                                          // above the treeline
    trees.push({ x, z, y: h, s: 0.75 + rand() * 0.9, tone: rand() });
  }
  return trees;
}

export function makeClouds(count = 42) {
  const clouds = [];
  let seed = 7331;
  const rand = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < count; i++) {
    clouds.push({
      x: (rand() - 0.5) * 5600, z: (rand() - 0.5) * 5600,
      y: 430 + rand() * 240, s: 90 + rand() * 190, drift: 1.5 + rand() * 2.5,
    });
  }
  return clouds;
}
