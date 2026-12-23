// Papaya Bay circuit: a closed loop of short road segments.
// Each segment knows its curve, hill, scenery and pickups so the
// renderer and the racers can share one simple source of truth.
export const SEG_LEN = 200;
export const RUMBLE = 3;

const SCENERY = ['palm', 'papaya', 'lantern', 'stall', 'rock', 'sign', 'flower', 'umbrella'];

export function buildTrack() {
  const segs = [];
  const add = (n, curve, y, kind) => {
    const startY = segs.length ? segs[segs.length - 1].y2 : 0;
    for (let i = 0; i < n; i++) {
      const t = (i + 1) / n;
      const ease = t * t * (3 - 2 * t);
      segs.push({
        index: segs.length, curve, kind,
        y1: startY + (y - startY) * (i / n * i / n * (3 - 2 * i / n)),
        y2: startY + (y - startY) * ease,
        sprites: [], boxes: [], pads: [], peels: [],
      });
    }
  };
  // start straight past the market stalls, then the bay sweeps
  add(28, 0, 0, 'start');
  add(36, 1.6, 900, 'bay');
  add(30, 0, 1500, 'cliff');
  add(40, -2.4, 500, 'jungle');
  add(26, -1.0, 0, 'market');
  add(44, 3.0, 1200, 'bay');       // the long Papaya Hairpin
  add(30, 0.8, 2600, 'cliff');     // lantern climb
  add(38, -3.2, 700, 'jungle');    // shortcut hides on the inside here
  add(34, 0, 0, 'market');
  add(40, 2.0, 800, 'bay');
  add(30, -1.8, 0, 'start');
  // close the loop back to the start height
  const lastY = segs[segs.length - 1].y2;
  add(24, 0, 0, 'start');
  for (let i = segs.length - 24; i < segs.length; i++) {
    const t = (i - (segs.length - 24) + 1) / 24;
    segs[i].y2 = lastY * (1 - t);
    segs[i].y1 = lastY * (1 - (t - 1 / 24));
  }
  decorate(segs);
  return segs;
}

function decorate(segs) {
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    // roadside dressing, denser where the road is calm
    if (i % 4 === 0) s.sprites.push({ type: SCENERY[(i / 4) % SCENERY.length | 0], offset: -2.6 - (i % 3) * 0.5 });
    if (i % 5 === 2) s.sprites.push({ type: SCENERY[(i / 5 + 3) % SCENERY.length | 0], offset: 2.7 + (i % 4) * 0.4 });
    if (s.kind === 'start' && i % 6 === 0) {
      s.sprites.push({ type: 'banner', offset: -2.2 }, { type: 'banner', offset: 2.2 });
    }
    // item crates in rows of three, first row right after the grid
    if (i % 52 === 34 || i === 14) for (const x of [-0.62, 0, 0.62]) s.boxes.push({ x, taken: 0 });
    // chili boost pads on the racing line of fast corners
    if ((i % 88 === 60) || i === 196) s.pads.push({ x: i % 2 ? -0.35 : 0.35 });
  }
  // the jungle shortcut: a sandy inside line, signed but easy to miss
  for (let i = 238; i < 268; i++) if (segs[i]) segs[i].shortcut = true;
  if (segs[234]) segs[234].sprites.push({ type: 'shortcut-sign', offset: -2.1 });
}

export const trackLength = segs => segs.length * SEG_LEN;
export const segmentAt = (segs, z) =>
  segs[((Math.floor(z / SEG_LEN) % segs.length) + segs.length) % segs.length];
export const wrapZ = (z, len) => ((z % len) + len) % len;
