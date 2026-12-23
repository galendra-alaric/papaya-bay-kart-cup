// Papaya Bay Kart Cup — race logic: driving, drifting, items,
// rival AI, laps and the finish. Rendering lives in render.js.
import { buildTrack, SEG_LEN, segmentAt, trackLength } from './track.js';
import { makeRacers, rankRacers } from './karts.js';
import { rollItem, ITEMS } from './items.js';
import { keys, bindInput, takeItemPress } from './input.js';
import { unlockAudio, engineSound, sfx } from './audio.js';
import { render } from './render.js';
import { drawTitle, drawResults } from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const MAX_SPEED = 3400, BOOST_SPEED = 4600, LAPS = 3;

const st = {
  segs: buildTrack(), racers: makeRacers(), time: 0, raceTime: 0,
  mode: 'title', countdown: 0, banner: '', bannerSub: '',
  toast: '', toastUntil: 0, roulette: 0, place: 8, standings: [],
  skyShift: 0, steerVis: 0, bestLap: 0, rockets: [], frozen: false,
};
st.player = st.racers[0];
const LEN = trackLength(st.segs);
st.standings = rankRacers(st.racers, LEN);

function toast(text, secs = 2.2) {
  st.toast = text;
  st.toastUntil = st.time + secs;
}

function resetRace() {
  st.segs = buildTrack();
  st.racers = makeRacers();
  st.player = st.racers[0];
  st.raceTime = 0; st.roulette = 0; st.bestLap = 0; st.rockets = [];
  st.banner = ''; st.toast = '';
  for (const r of st.racers) { r.total = r.z; r.star = 0; r.drifting = false; }
  st.standings = rankRacers(st.racers, LEN);
  st.place = st.standings.indexOf(st.player) + 1;
}
resetRace();

function startCountdown() {
  resetRace();
  st.mode = 'countdown';
  st.countdown = 3.6;
  st.banner = 'READY?';
  st.bannerSub = 'Papaya Bay · 3 laps · finish first!';
}

bindInput(canvas, unlockAudio);
addEventListener('keydown', e => {
  if (e.code === 'Enter' && (st.mode === 'title' || st.mode === 'results')) startCountdown();
});
canvas.addEventListener('pointerdown', () => {
  if (st.mode === 'title' || st.mode === 'results') startCountdown();
});

function useItem(r) {
  if (!r.item || r.spin > 0) return;
  const item = r.item;
  r.item = null;
  if (item === 'chili') {
    r.boost = Math.max(r.boost, 2.4);
    if (r.isPlayer) { sfx.boost(); toast('🌶 CHILI BOOST!'); }
  } else if (item === 'peel') {
    const seg = segmentAt(st.segs, r.z - SEG_LEN * 2);
    seg.peels.push({ x: r.x, owner: r.id, born: st.time });
    if (r.isPlayer) toast('🥭 Mango peel dropped!');
  } else if (item === 'shield') {
    r.shield = 9;
    if (r.isPlayer) { sfx.shield(); toast('🥥 Coco shield up!'); }
  } else if (item === 'star') {
    r.star = 6; r.boost = Math.max(r.boost, 6);
    if (r.isPlayer) { sfx.boost(); toast('⭐ BAY STAR! Invincible!'); }
  } else if (item === 'rocket') {
    const ahead = st.standings[st.standings.indexOf(r) - 1];
    st.rockets.push({ from: r, target: ahead || null, t: 0.85 });
    if (r.isPlayer) { sfx.rocket(); toast(ahead ? `🚀 Rocket away — hunting ${ahead.name}!` : '🚀 Rocket away!'); }
  }
}

function hitRacer(r, cause) {
  if (r.star > 0) return;
  if (r.shield > 0) {
    r.shield = 0;
    if (r.isPlayer) { sfx.shield(); toast('🥥 Shield ate the hit!'); }
    return;
  }
  r.spin = 1.2;
  r.speed *= 0.25;
  if (r.isPlayer) { sfx.spin(); toast(`💫 ${cause} — you spun out!`); }
}

function collectPickups(r) {
  const seg = segmentAt(st.segs, r.z + 300);
  for (const box of seg.boxes) {
    if (Math.abs(r.x - box.x) < 0.34 && (!box.taken || st.time > box.taken)) {
      if (r.isPlayer && (r.item || st.roulette > 0)) continue;
      if (!r.isPlayer && r.item) continue;
      box.taken = st.time + 6;
      const place = st.standings.indexOf(r) + 1;
      if (r.isPlayer) {
        st.roulette = 0.9;
        st.pendingItem = rollItem(place);
        sfx.pickup();
      } else {
        r.item = rollItem(place);
        r.itemTimer = 1 + Math.random() * 3;
      }
    }
  }
  for (const pad of seg.pads) {
    if (Math.abs(r.x - pad.x) < 0.3 && r.boost < 0.4) {
      r.boost = 1.3;
      if (r.isPlayer) { sfx.boost(); toast('🔥 Chili pad boost!'); }
    }
  }
  for (let i = seg.peels.length - 1; i >= 0; i--) {
    const peel = seg.peels[i];
    if (peel.owner !== r.id && st.time - peel.born > 0.6 && Math.abs(r.x - peel.x) < 0.3) {
      seg.peels.splice(i, 1);
      hitRacer(r, 'Mango peel');
    }
  }
}

function updatePlayer(dt) {
  const p = st.player;
  const seg = segmentAt(st.segs, p.z + 1200);
  const speedRatio = p.speed / MAX_SPEED;
  const steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  st.steerVis += (steer - st.steerVis) * Math.min(1, dt * 10);
  const offroad = Math.abs(p.x) > 1.02 && !seg.shortcut;
  const onShortcut = seg.shortcut && p.x < -0.55 && p.x > -1.7;
  let top = p.boost > 0 || p.star > 0 ? BOOST_SPEED : MAX_SPEED;
  if (offroad && !onShortcut) top = Math.min(top, 1450);
  if (onShortcut) top = Math.max(top, BOOST_SPEED * 0.92);
  if (p.spin > 0) {
    p.speed = Math.max(0, p.speed - 2600 * dt);
  } else if (keys.up) {
    p.speed += (p.boost > 0 ? 2600 : 1500) * dt;
  } else if (keys.down) {
    p.speed -= 3200 * dt;
  } else {
    p.speed -= 500 * dt;
  }
  p.speed = Math.max(0, Math.min(top, p.speed));
  // steering and drift: hold SHIFT into a corner to charge a mini-boost
  const wantDrift = keys.drift && steer !== 0 && p.speed > MAX_SPEED * 0.55 && p.spin <= 0;
  if (wantDrift && !p.drifting) { p.drifting = true; p.driftDir = steer; p.driftCharge = 0; }
  if (p.drifting) {
    if (!keys.drift || p.speed < MAX_SPEED * 0.4) {
      if (p.driftCharge > 0.75) {
        p.boost = Math.max(p.boost, 1.1);
        sfx.boost(); toast('💨 Drift mini-boost!');
      }
      p.drifting = false;
    } else {
      p.driftCharge = (p.driftCharge || 0) + dt;
      p.x += p.driftDir * dt * 1.5 * speedRatio;
    }
  } else {
    p.x += steer * dt * 2.15 * (0.35 + speedRatio);
  }
  // centrifugal push in corners; the shortcut line rewards bravery
  p.x -= seg.curve * speedRatio * dt * 0.42;
  p.x = Math.max(-2.1, Math.min(2.1, p.x));
  st.skyShift += seg.curve * speedRatio * dt * 130;
  if (takeItemPress()) useItem(p);
  // gentle bumps with rivals
  for (const r of st.racers) {
    if (r.isPlayer) continue;
    let dz = ((r.z - p.z) % LEN + LEN) % LEN;
    if (dz > LEN / 2) dz -= LEN;
    if (Math.abs(dz) < 420 && Math.abs(r.x - p.x) < 0.34) {
      if (p.star > 0) hitRacer(r, 'Bay Star');
      else if (dz > 0 && p.speed > r.speed) { p.speed = r.speed * 0.94; p.x += (p.x < r.x ? -1 : 1) * dt * 1.4; }
    }
  }
}

function updateRival(r, dt) {
  const seg = segmentAt(st.segs, r.z + 1400);
  const place = st.standings.indexOf(r) + 1;
  // rubber-banding keeps the pack honest but beatable
  const gap = (st.player.total - r.total) / LEN;
  let top = MAX_SPEED * r.skill * (1 + Math.max(-0.035, Math.min(0.05, gap * 0.12)));
  top *= 1 - Math.min(0.34, Math.abs(seg.curve) * 0.085);
  if (r.boost > 0 || r.star > 0) top = BOOST_SPEED * 0.96;
  if (r.spin > 0) top = 0;
  r.speed += Math.sign(top - r.speed) * Math.min(Math.abs(top - r.speed), 1250 * dt);
  r.wobble += dt * (0.5 + r.skill * 0.4);
  r.lane = Math.sin(r.wobble) * 0.55 - seg.curve * 0.09;
  r.x += (r.lane - r.x) * Math.min(1, dt * 1.6);
  if (r.item) {
    r.itemTimer -= dt;
    if (r.itemTimer <= 0) useItem(r);
  }
  void place;
}

function advance(r, dt) {
  const dz = r.speed * dt;
  r.z += dz;
  r.total += dz;
  r.boost = Math.max(0, r.boost - dt);
  r.shield = Math.max(0, r.shield - dt);
  r.star = Math.max(0, (r.star || 0) - dt);
  r.spin = Math.max(0, r.spin - dt);
  const newLap = r.total < 0 ? 1 : Math.floor(r.total / LEN) + 1;
  if (newLap > r.lap && !r.finished) {
    r.lap = newLap;
    if (r.isPlayer && r.lap <= LAPS) {
      const lapTime = st.raceTime - r.lapStart;
      if (r.lapStart > 0 && (!st.bestLap || lapTime < st.bestLap)) st.bestLap = lapTime;
      r.lapStart = st.raceTime;
      sfx.lap();
      toast(r.lap === LAPS ? '🏁 FINAL LAP!' : `Lap ${r.lap} of ${LAPS} — keep pushing!`);
    }
  }
  if (!r.finished && r.total >= LAPS * LEN) {
    r.finished = st.raceTime;
    r.lap = LAPS;
    if (r.isPlayer) finishRace();
    else toast(`🏁 ${r.name} finished!`);
  }
  collectPickups(r);
}

function finishRace() {
  st.mode = 'results';
  st.banner = '';
  sfx.finish();
  st.standings = rankRacers(st.racers, LEN);
  st.place = st.standings.indexOf(st.player) + 1;
}

function update(dt) {
  st.time += dt;
  if (st.mode === 'countdown') {
    const before = Math.ceil(st.countdown);
    st.countdown -= dt;
    const now = Math.ceil(st.countdown);
    if (now !== before && now >= 1 && now <= 3) sfx.count(false);
    st.banner = st.countdown > 0.6 ? String(Math.min(3, Math.ceil(st.countdown - 0.6))) : 'GO!';
    st.bannerSub = st.countdown > 0.6 ? 'On the grid — Papaya Bay Kart Cup' : 'Cross the finish first!';
    if (keys.up) st.player.speed = Math.min(600, st.player.speed + 900 * dt);
    if (st.countdown <= 0) {
      st.mode = 'race';
      st.banner = 'GO!';
      setTimeout(() => { if (st.banner === 'GO!') st.banner = ''; }, 900);
      sfx.count(true);
      for (const r of st.racers) r.lapStart = 0;
    }
    return;
  }
  if (st.mode !== 'race') return;
  st.raceTime += dt;
  if (st.roulette > 0) {
    st.roulette -= dt;
    if (st.roulette <= 0) {
      st.player.item = st.pendingItem;
      toast(`${ITEMS[st.player.item].icon} ${ITEMS[st.player.item].label} — ${ITEMS[st.player.item].blurb}`);
    }
  }
  updatePlayer(dt);
  for (const r of st.racers) if (!r.isPlayer) updateRival(r, dt);
  for (const r of st.racers) advance(r, dt);
  for (let i = st.rockets.length - 1; i >= 0; i--) {
    const rocket = st.rockets[i];
    rocket.t -= dt;
    if (rocket.t <= 0) {
      if (rocket.target && !rocket.target.finished) {
        hitRacer(rocket.target, 'Papaya rocket');
        if (rocket.from.isPlayer) toast(`🚀 Rocket hit ${rocket.target.name}!`);
      }
      st.rockets.splice(i, 1);
    }
  }
  st.standings = rankRacers(st.racers, LEN);
  st.place = st.standings.indexOf(st.player) + 1;
  engineSound(st.player.speed / BOOST_SPEED, st.player.boost > 0);
}

// --- staged scenes for screenshots: real game state, posed ---
function stageShot(name) {
  resetRace();
  st.mode = 'race';
  st.frozen = true;
  const P = st.player, R = st.racers;
  const put = (r, z, x, lap, speed) => {
    r.z = z; r.total = (lap - 1) * LEN + z; r.x = x; r.lap = lap; r.speed = speed;
  };
  if (name === 'grid') {
    st.banner = 'GO!'; st.bannerSub = '8 karts on the grid — Papaya Bay Kart Cup';
    st.raceTime = 0.4;
    put(P, -2750, 0, 1, 900);
    const rows = [[-1900, -0.45], [-1900, 0.45], [-1050, -0.45], [-1050, 0.45], [-200, -0.45], [-200, 0.45], [650, 0]];
    R.slice(1).forEach((r, i) => put(r, rows[i][0], rows[i][1], 1, 1500));
    P.item = 'chili';
  } else if (name === 'drift') {
    st.raceTime = 41.27; st.bestLap = 38.4;
    put(P, 186 * SEG_LEN, 0.25, 2, 3300);
    P.drifting = true; P.driftDir = 1; P.boost = 1.4; P.item = 'rocket';
    put(R[1], 189 * SEG_LEN, 0.62, 2, 3100);
    put(R[3], 192 * SEG_LEN, -0.52, 2, 3150);
    put(R[2], 182 * SEG_LEN, -0.6, 2, 3000);
    put(R[6], 178 * SEG_LEN, 0.6, 2, 2950);
    put(R[4], 172 * SEG_LEN, 0, 2, 2900);
    put(R[5], 168 * SEG_LEN, -0.3, 2, 2850);
    put(R[7], 164 * SEG_LEN, 0.3, 2, 2800);
    toast('💨 Drift mini-boost — Papaya Hairpin!', 99);
  } else if (name === 'item') {
    st.raceTime = 63.85; st.bestLap = 37.9;
    put(P, 96 * SEG_LEN, -0.15, 2, 3250);
    P.shield = 6; P.item = 'peel';
    put(R[3], 101 * SEG_LEN, 0.2, 2, 700); R[3].spin = 0.9;
    put(R[1], 106 * SEG_LEN, -0.55, 2, 3180);
    put(R[2], 92 * SEG_LEN, 0.55, 2, 3050);
    put(R[6], 88 * SEG_LEN, -0.5, 2, 2980);
    put(R[4], 84 * SEG_LEN, 0.2, 2, 2920);
    put(R[5], 80 * SEG_LEN, -0.2, 2, 2860);
    put(R[7], 76 * SEG_LEN, 0.45, 2, 2790);
    st.segs[99].peels.push({ x: -0.45, owner: 0, born: -9 });
    toast('🚀 Rocket hit PLUM — coco shield up!', 99);
  } else if (name === 'finish') {
    st.raceTime = 112.46; st.bestLap = 36.82;
    put(P, 400, 0, 3, 3300); P.total = 3 * LEN + 400; P.finished = 112.46; P.boost = 1;
    const gaps = [1.84, 3.27, 4.9, 6.4, 8.1, 10.3, 13.6];
    R.slice(1).forEach((r, i) => {
      put(r, LEN - (i + 2) * 1400, (i % 2 ? 0.45 : -0.45), 3, 3000);
      r.total = 3 * LEN - (i + 2) * 1400;
      if (i < 3) r.finished = 112.46 + gaps[i];
    });
    st.mode = 'results';
  }
  st.standings = rankRacers(st.racers, LEN);
  st.place = st.standings.indexOf(st.player) + 1;
  if (name === 'drift') st.place = 3;
  st.time = 12.34;
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!st.frozen) update(dt);
  render(ctx, st);
  if (st.mode === 'title') drawTitle(ctx, st);
  if (st.mode === 'results') drawResults(ctx, st);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
