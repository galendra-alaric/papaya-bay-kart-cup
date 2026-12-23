// Papaya Bay circuit definition: a closed loop of short road segments.
// Each segment carries a curve value (how hard the road bends), the road
// height at both ends (hills), roadside decoration and gameplay flags
// (item crates, boost pads, the jungle shortcut).

export const SEG_LEN = 200;          // world units per segment
export const RUMBLE = 3;             // segments per colour band
export const ROAD_W = 2100;          // half-width of the asphalt
export const CAM_H = 1150;           // camera height above the road
export const CAM_DEPTH = 0.84;       // focal depth of the projection
export const PLAYER_Z = CAM_H * CAM_DEPTH;
export const DRAW_DIST = 130;        // segments drawn ahead
export const TOTAL_LAPS = 3;

// Small deterministic RNG so the bay looks the same every visit.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const easeIn = (a, b, t) => a + (b - a) * t * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);

export function buildTrack() {
  const segments = [];
  let lastY = 0;

  const addSegment = (curve, y) => {
    const i = segments.length;
    segments.push({
      i,
      curve,
      y1: lastY,
      y2: y,
      sprites: [],   // {type, offset} roadside decoration, offset in road widths
      crates: [],    // item-crate offsets on the asphalt
      boost: false,  // boost pad painted on this segment
      shortcut: false,
      alt: Math.floor(i / RUMBLE) % 2 === 0,
    });
    lastY = y;
  };

  // A stretch of road that eases into a curve, holds it, then eases out,
  // climbing or dropping to the given height along the way.
  const addRoad = (enter, hold, leave, curve, dy) => {
    const startY = lastY;
    const endY = startY + dy * SEG_LEN;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++)
      addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++)
      addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++)
      addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  };

  // --- The lap: beach straight, papaya grove bends, cliff climb, jungle ---
  addRoad(25, 25, 25, 0, 0);        // start/finish straight along the beach
  addRoad(30, 30, 30, 2, 6);        // gentle right, rising past the palms
  addRoad(30, 30, 30, -3, -4);      // left sweeper down to the cove
  addRoad(25, 25, 25, 0, 10);       // straight climb to the lookout
  addRoad(35, 35, 35, 4, 0);        // hairpin right around the headland
  addRoad(30, 30, 30, -2, -14);     // downhill left, sea on your shoulder
  addRoad(25, 25, 25, 0, 0);        // village straight
  addRoad(30, 40, 30, -4, 8);       // long jungle left (shortcut lives here)
  addRoad(30, 30, 30, 3, -6);       // right kink through the mango trees
  addRoad(25, 25, 25, 0, -2);       // final straight back to the beach
  addRoad(20, 20, 20, 1.5, 2);      // last bend onto the grid

  // Flatten the seam so the loop joins smoothly.
  const firstY = segments[0].y1;
  const last = segments[segments.length - 1];
  last.y2 = firstY;

  const rand = mulberry32(20261223);
  const kinds = ["palm", "palm", "palm", "sign", "rock", "hut", "bush", "lamp"];
  for (const seg of segments) {
    // Roadside dressing, denser where the road is calm.
    if (rand() < 0.82) {
      const side = rand() < 0.5 ? -1 : 1;
      seg.sprites.push({
        type: kinds[Math.floor(rand() * kinds.length)],
        offset: side * (1.7 + rand() * 2.6),
      });
    }
    if (rand() < 0.34) {
      const side = rand() < 0.5 ? -1 : 1;
      seg.sprites.push({ type: "palm", offset: side * (3.4 + rand() * 3.5) });
    }
  }

  // Item-crate rows: three crates across the road, a few times per lap.
  const crateRows = [0.10, 0.30, 0.52, 0.74, 0.92];
  for (const frac of crateRows) {
    const seg = segments[Math.floor(frac * segments.length)];
    seg.crates = [-0.55, 0, 0.55];
  }

  // Boost pads on the exits of the slow corners.
  for (const frac of [0.24, 0.47, 0.83]) {
    const at = Math.floor(frac * segments.length);
    for (let n = 0; n < 3; n++) segments[(at + n) % segments.length].boost = true;
  }

  // Jungle shortcut: a dirt ribbon on the right of the long left-hander.
  // Riding it skips the off-road slowdown (see main.js) — a riskier line
  // through the trees that rewards brave steering.
  const scStart = Math.floor(0.60 * segments.length);
  const scEnd = Math.floor(0.68 * segments.length);
  for (let i = scStart; i < scEnd; i++) segments[i].shortcut = true;

  return {
    segments,
    length: segments.length * SEG_LEN,
    count: segments.length,
    segAt(z) {
      const n = segments.length;
      return segments[((Math.floor(z / SEG_LEN) % n) + n) % n];
    },
  };
}

// Integrate segment curves into a 2D outline for the minimap. The raw
// curve values nearly cancel out (lefts balance rights), so a constant
// turning bias is added to close the loop into a readable circuit shape
// while keeping every bend where it really is on the lap.
export function minimapPoints(track) {
  const pts = [];
  const bendScale = 0.01;
  const totalBend = track.segments.reduce((sum, s) => sum + s.curve, 0) * bendScale;
  const bias = (Math.PI * 2 - totalBend) / track.count;
  let heading = -Math.PI / 2, x = 0, y = 0;
  for (const seg of track.segments) {
    heading += seg.curve * bendScale + bias;
    x += Math.cos(heading);
    y += Math.sin(heading);
    pts.push({ x, y });
  }
  // Normalise into a 0..1 box, keeping the aspect ratio.
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  return pts.map(p => ({
    x: 0.5 + (p.x - (minX + maxX) / 2) / span,
    y: 0.5 + (p.y - (minY + maxY) / 2) / span,
  }));
}
