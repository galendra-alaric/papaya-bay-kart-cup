// The eight racers of Papaya Bay: you plus seven rivals with
// distinct colours, names and driving temperaments.
export const RACERS = [
  { name: 'YOU',    body: '#ffcf3f', trim: '#e2492f', skin: '#8a5a3b', skill: 1.0 },
  { name: 'MANGO',  body: '#ff8a3d', trim: '#7a2d12', skin: '#6e452a', skill: 0.985 },
  { name: 'KIWI',   body: '#7ed957', trim: '#1e6b34', skin: '#c98d64', skill: 0.975 },
  { name: 'PLUM',   body: '#b388ff', trim: '#4a2a85', skin: '#5a3a26', skill: 0.99 },
  { name: 'COCO',   body: '#f4ead8', trim: '#8a6a45', skin: '#7a4a2e', skill: 0.965 },
  { name: 'LIME',   body: '#d8f34e', trim: '#4d7c0f', skin: '#a06a42', skill: 0.955 },
  { name: 'BERRY',  body: '#ff5d8f', trim: '#8e1e4a', skin: '#d9a077', skill: 0.98 },
  { name: 'MELON',  body: '#3fd0c9', trim: '#0f5e63', skin: '#66402a', skill: 0.945 },
];

export function makeRacers() {
  return RACERS.map((r, i) => ({
    ...r, id: i, isPlayer: i === 0,
    x: (i % 2 ? 0.45 : -0.45),           // two-wide starting grid
    z: -Math.floor(i / 2) * 900,          // rows behind the line
    speed: 0, lap: 1, finished: 0, spin: 0, shield: 0, boost: 0,
    item: null, wobble: i * 1.7, lane: (i % 2 ? 0.45 : -0.45),
    bestLap: 0, lapStart: 0,
  }));
}

// Race order: finished first (by time), then lap, then track progress.
export function rankRacers(racers, len) {
  const progress = r => (r.lap - 1) * len + ((r.z % len) + len) % len;
  return [...racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finished - b.finished;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return progress(b) - progress(a);
  });
}
