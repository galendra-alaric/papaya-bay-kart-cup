// Papaya Bay Kart Cup — race orchestration.
// States: title -> countdown -> race -> results. The player kart is driven
// by keyboard/touch; seven AI rivals, item crates, hazards and projectiles
// share one world object so every system sees the same race.

import { buildTrack, minimapPoints, SEG_LEN, TOTAL_LAPS } from "./track.js";
import {
  makeGrid, updateAI, separateField, rankField, positionOf, lapOf,
  MAX_SPEED, ACCEL, BRAKE, DECEL, OFFROAD_MAX, OFFROAD_DECEL,
} from "./karts.js";
import { rollItem, useItem, updateWorld, hitKart } from "./items.js";
import { renderScene } from "./render.js";
import { drawHUD, drawTitle, drawResults, ordinal } from "./hud.js";
import { createInput } from "./input.js";
import { initAudio, engine, sfx, setMuted, isMuted } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width, H = canvas.height;
document.getElementById("fallback").remove();

const track = buildTrack();
const minimap = minimapPoints(track);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

let state = "title"; // title | countdown | race | results
let karts, player, world, particles, crateTaken;
let raceTime = 0, countdown = 0, lastCountBeep = 99;
let message = null, messageT = 0;
let skyOffset = 0, shake = 0, time = 0;
let drift = { active: false, dir: 0, charge: 0 };
let stagedDrift = false; // screenshot staging holds the drift pose
let playerSpinAngle = 0, bumpCooldown = 0, finishTimer = -1;
let paused = false;

function resetRace() {
  karts = makeGrid(track);
  player = karts.find(k => k.player);
  world = { karts, hazards: [], projectiles: [] };
  particles = [];
  crateTaken = new Set();
  raceTime = 0;
  message = null;
  drift = { active: false, dir: 0, charge: 0 };
  stagedDrift = false;
  playerSpinAngle = 0;
  finishTimer = -1;
  paused = false;
}

function setMessage(text) {
  message = text;
  messageT = 0;
}

// --- Particles (screen space) ----------------------------------------------
function spawn(p) { particles.push({ life: p.maxLife, ...p }); }
function smoke(x, y, n = 2, color = "rgba(240,235,255,0.8)") {
  for (let i = 0; i < n; i++) spawn({
    x: x + (Math.random() - 0.5) * 70, y: y + (Math.random() - 0.5) * 10,
    vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 50,
    size: 7 + Math.random() * 9, color, maxLife: 0.55 + Math.random() * 0.4,
    grav: -40, grow: true, alpha: 0.55,
  });
}
function sparks(x, y, n = 10, color = "#ffd166") {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 90 + Math.random() * 240;
    spawn({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
      size: 2.5 + Math.random() * 3, color, maxLife: 0.4 + Math.random() * 0.35, grav: 320 });
  }
}
function confetti(n = 90) {
  const colors = ["#ffd166", "#ff8c42", "#ef476f", "#4cc9f0", "#8affc1", "#f15bb5"];
  for (let i = 0; i < n; i++) spawn({
    x: Math.random() * W, y: -20 - Math.random() * H * 0.4,
    vx: (Math.random() - 0.5) * 70, vy: 90 + Math.random() * 130,
    size: 3.5 + Math.random() * 4, color: colors[i % colors.length],
    maxLife: 2.6 + Math.random() * 1.4, grav: 55,
  });
}
function updateParticles(dt) {
  for (const p of particles) {
    p.life -= dt;
    p.vy += (p.grav || 0) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  particles = particles.filter(p => p.life > 0);
}

// --- Item / hazard events ----------------------------------------------------
function onWorldEvent(kind, kart, result) {
  const px = W / 2, py = H * 0.86;
  if (kind === "rocket-hit" || kind === "peel-hit") {
    if (kart === player) {
      if (result === "spun") { shake = 0.45; sfx.hit(); setMessage("Spun out!"); sparks(px, py, 16, "#ff8c42"); }
      else if (result === "blocked") { sfx.blocked(); setMessage("Coco Shield saved you!"); }
      else if (result === "immune") { setMessage("Bay Star power!"); }
    } else if (result === "spun") {
      setMessage(kind === "rocket-hit" ? `Rocket hits ${kart.name}!` : `${kart.name} slipped!`);
      sfx.hit();
    } else if (result === "blocked") {
      setMessage(`${kart.name}'s shield blocked it!`);
    }
  }
}

function fireItem(kart) {
  const event = useItem(kart, world);
  if (!event) return;
  if (kart === player) {
    if (event === "boost") { sfx.boost(); setMessage("Chili Boost!"); }
    if (event === "shield") { sfx.shield(); setMessage("Coco Shield up!"); }
    if (event === "star") { sfx.star(); setMessage("BAY STAR!"); }
    if (event === "drop") { sfx.drop(); setMessage("Mango Peel dropped!"); }
    if (event === "rocket") { sfx.rocket(); setMessage("Papaya Rocket away!"); }
  } else if (event === "rocket") {
    sfx.rocket();
  }
}

// --- Player driving ------------------------------------------------------------
function updatePlayer(dt) {
  const seg = track.segAt(player.z);
  const speedPct = player.speed / MAX_SPEED;
  const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);

  if (player.spin > 0) {
    player.spin -= dt;
    playerSpinAngle += dt * 11;
    player.speed = Math.max(0, player.speed - MAX_SPEED * 1.5 * dt);
    if (player.spin <= 0) playerSpinAngle = 0;
  } else if (player.finished) {
    // Victory lap autopilot: cruise and wave at the crowd.
    player.speed = clamp(player.speed + (MAX_SPEED * 0.55 - player.speed) * dt, 0, MAX_SPEED);
    player.x += clamp(-seg.curve * 0.12 - player.x, -dt, dt);
  } else {
    // Steering authority grows with speed, then settles at the top end.
    const authority = dt * 1.72 * Math.min(1, speedPct * 2.4);
    player.x += steer * authority;
    // Centrifugal push flings you wide in fast bends.
    player.x -= dt * seg.curve * speedPct * 0.30;

    // Drift: hold Shift into a steer to charge, release for a mini-boost.
    const wantDrift = (input.drift && steer !== 0 && speedPct > 0.42) || stagedDrift;
    if (wantDrift) {
      if (!drift.active) { drift.active = true; drift.dir = steer || 1; drift.charge = 0; }
      if (steer !== 0) drift.dir = steer;
      drift.charge = Math.min(1, drift.charge + dt / 1.05);
      player.x += steer * dt * 0.55;
      smoke(W / 2 - steer * 46, H * 0.965, 2);
      if (drift.charge > 0.55) sparks(W / 2 - steer * 58, H * 0.95, 2, drift.charge > 0.9 ? "#ff6b35" : "#4cc9f0");
      if (Math.random() < dt * 6) sfx.drift();
    } else if (drift.active) {
      if (drift.charge > 0.32) {
        player.boost = Math.max(player.boost, 0.55 + drift.charge * 0.95);
        sfx.boost();
        setMessage(drift.charge > 0.9 ? "MAX DRIFT BOOST!" : "Drift boost!");
        sparks(W / 2, H * 0.94, 14, "#ffd166");
      }
      drift.active = false;
      drift.charge = 0;
    }

    // Throttle / brake / coast.
    if (input.gas) player.speed += ACCEL * dt;
    else if (input.brake) player.speed += BRAKE * dt;
    else player.speed += DECEL * dt;

    // Off-road: sand and grass drag you down — unless you found the
    // jungle shortcut ribbon on the right of the long left-hander.
    const onShortcut = seg.shortcut && player.x > 1.02 && player.x < 2.3;
    if (Math.abs(player.x) > 1 && !onShortcut && player.boost <= 0 && player.star <= 0) {
      if (player.speed > OFFROAD_MAX) player.speed += OFFROAD_DECEL * dt;
      if (player.speed > MAX_SPEED * 0.2) smoke(W / 2, H * 0.97, 1, "rgba(214,178,128,0.85)");
    }
    if (onShortcut && player.speed > MAX_SPEED * 0.5 && Math.random() < dt * 2)
      setMessage("Jungle shortcut!");

    const top = player.boost > 0 ? MAX_SPEED * 1.3 : player.star > 0 ? MAX_SPEED * 1.18 : MAX_SPEED;
    player.speed = clamp(player.speed, 0, top);
    if (player.boost > 0) {
      player.boost -= dt;
      if (player.speed < MAX_SPEED * 1.22) player.speed += ACCEL * 1.5 * dt;
    }
    if (player.star > 0) {
      player.star -= dt;
      sparks(W / 2 + (Math.random() - 0.5) * 130, H * 0.88, 1, "#ffe45e");
    }
  }

  player.x = clamp(player.x, -2.7, 2.7);
  player.steerVis = drift.active ? drift.dir * 1.7 : steer;

  const prevLap = lapOf(player, track);
  const prevSeg = track.segAt(player.z);
  const dz = player.speed * dt;
  player.z += dz;
  player.dist += dz;
  if (player.z >= track.length) player.z -= track.length;
  const segNow = track.segAt(player.z);

  // Boost pads.
  if (segNow.boost && Math.abs(player.x) < 0.62 && player.speed > MAX_SPEED * 0.25
      && player.boost < 0.35) {
    player.boost = 0.95;
    sfx.boost();
    sparks(W / 2, H * 0.95, 10, "#4cc9f0");
  }

  // Item crates: grab one when you cross its row on its line.
  if (segNow !== prevSeg && segNow.crates.length && !player.item && !player.finished) {
    for (const offset of segNow.crates) {
      const key = `${prevLap}:${segNow.i}:${offset}`;
      if (Math.abs(player.x - offset) < 0.36 && !crateTaken.has(key)) {
        crateTaken.add(key);
        player.item = rollItem(positionOf(karts, player));
        sfx.pickup();
        setMessage(`${player.item.icon} ${player.item.name}!`);
        sparks(W / 2, H * 0.8, 12, "#ffb703");
        break;
      }
    }
  }

  // Lap / finish bookkeeping.
  const lap = lapOf(player, track);
  if (lap > prevLap && !player.finished) {
    if (lap === TOTAL_LAPS) { setMessage("FINAL LAP!"); sfx.lap(); }
    else if (lap < TOTAL_LAPS) { setMessage(`Lap ${lap}`); sfx.lap(); }
  }
  if (!player.finished && player.dist >= TOTAL_LAPS * track.length) {
    player.finished = true;
    player.finishTime = raceTime;
    finishTimer = 2.4;
    confetti(110);
    sfx.fanfare();
    setMessage(`FINISH — ${ordinal(positionOf(karts, player))}!`);
  }
}

function updateRivals(dt) {
  for (const kart of karts) {
    if (kart === player) continue;
    updateAI(kart, dt, track, player, raceTime);
    if (!kart.finished && kart.dist >= TOTAL_LAPS * track.length) {
      kart.finished = true;
      kart.finishTime = raceTime;
    }
    // Rivals pick up and use items on their own rhythm.
    kart.itemTimer -= dt;
    if (kart.itemTimer <= 0 && !kart.finished && kart.spin <= 0) {
      kart.itemTimer = 6 + Math.random() * 9;
      if (!kart.item) kart.item = rollItem(positionOf(karts, kart));
      fireItem(kart);
    }
  }
  separateField(karts);

  // Player vs rival contact.
  bumpCooldown -= dt;
  for (const kart of karts) {
    if (kart === player || kart.finished) continue;
    if (kart.dist - player.dist > -SEG_LEN * 0.2
        && kart.dist - player.dist < SEG_LEN * 0.85
        && Math.abs(kart.x - player.x) < 0.37 && player.speed > MAX_SPEED * 0.1) {
      if (player.star > 0) {
        if (hitKart(kart, "star") === "spun") { setMessage(`Star power flattens ${kart.name}!`); sfx.hit(); }
      } else if (bumpCooldown <= 0 && player.spin <= 0) {
        bumpCooldown = 0.5;
        player.speed = Math.min(player.speed, Math.max(kart.speed * 0.9, MAX_SPEED * 0.3));
        player.x += player.x <= kart.x ? -0.16 : 0.16;
        shake = Math.max(shake, 0.18);
        sfx.bump();
        sparks(W / 2, H * 0.9, 6, "#fff3df");
      }
    }
  }
}

// --- Input wiring --------------------------------------------------------------
const input = createInput((name) => {
  initAudio();
  if (name === "confirm") {
    if (state === "title" || state === "results") startCountdown();
  } else if (name === "item") {
    if (state === "race") fireItem(player);
  } else if (name === "pause") {
    if (state === "race" || state === "countdown") paused = !paused;
  } else if (name === "mute") {
    setMuted(!isMuted());
  }
});
canvas.addEventListener("pointerdown", () => {
  initAudio();
  if (state === "title" || state === "results") startCountdown();
});

function startCountdown() {
  resetRace();
  state = "countdown";
  countdown = 3.2;
  lastCountBeep = 99;
}

// --- Staged scenes for screenshots (?shot=grid|drift|item|finish) -------------
function place(kart, dist, x, speedPct) {
  kart.dist = dist;
  kart.z = ((dist % track.length) + track.length) % track.length;
  kart.x = x;
  kart.speed = MAX_SPEED * speedPct;
}
function stageShot(shot) {
  resetRace();
  const L = track.length;
  const rivals = karts.filter(k => !k.player);
  if (shot === "grid") {
    state = "countdown";
    countdown = 0; // GO!
    for (const k of karts) k.speed = MAX_SPEED * 0.34;
    player.item = rollItem(5);
  } else if (shot === "drift") {
    state = "race";
    raceTime = 74.2;
    const base = L + L * 0.44;
    place(player, base, 0.35, 0.94);
    player.item = { id: "shield", name: "Coco Shield", icon: "🥥" };
    drift = { active: true, dir: 1, charge: 0.82 };
    stagedDrift = true;
    player.steerVis = 1.7;
    const offsets = [11, 7.5, 4.2, -3, -6, -9.5, -13];
    rivals.forEach((k, i) => place(k, base + offsets[i] * SEG_LEN, [-0.4, 0.5, -0.15, 0.55, -0.5, 0.2, -0.3][i], 0.9));
    for (let i = 0; i < 26; i++) smoke(W / 2 - 60 + Math.random() * 40, H * 0.96, 1);
    sparks(W / 2 - 70, H * 0.94, 12, "#ff6b35");
    setMessage("Drift boost charging!");
  } else if (shot === "item") {
    state = "race";
    raceTime = 151.6;
    const base = L * 2 + L * 0.30;
    place(player, base, -0.1, 0.92);
    const offsets = [16, 10, 5.5, -3.5, -7, -11, -15];
    rivals.forEach((k, i) => place(k, base + offsets[i] * SEG_LEN, [0.3, -0.35, 0.45, -0.55, 0.4, -0.2, 0.5][i], 0.9));
    const target = rivals[1];
    world.projectiles.push({
      type: "rocket", dist: base + 4.6 * SEG_LEN, x: -0.25,
      speed: MAX_SPEED * 1.55, owner: player, target, life: 6,
    });
    setMessage("Papaya Rocket away!");
  } else if (shot === "finish") {
    state = "results";
    raceTime = 212.44;
    const base = TOTAL_LAPS * L + SEG_LEN * 6;
    place(player, base, 0, 0.5);
    player.finished = true;
    player.finishTime = 212.44;
    rivals.forEach((k, i) => {
      place(k, base - (i + 2) * SEG_LEN * 2.4, (i % 2 ? 0.45 : -0.45), 0.45);
      k.finished = true;
      k.finishTime = 214.1 + i * 2.37;
    });
    confetti(120);
  }
}

// --- Main loop -------------------------------------------------------------------
resetRace();
const shot = new URLSearchParams(location.search).get("shot");
if (shot) stageShot(shot);
// Staged screenshot scenes run in slow motion so the composed moment
// (grid launch, mid-drift, rocket in flight) holds still for the camera.
const timeScale = shot ? 0.14 : 1;

let lastTs = performance.now();
function frame(ts) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (ts - lastTs) / 1000) * timeScale;
  lastTs = ts;
  time += dt;
  if (paused) dt = 0;

  if (dt > 0) {
    if (message) {
      messageT += dt;
      if (messageT > 2.6) message = null;
    }
    if (state === "countdown") {
      countdown -= dt;
      const beepAt = Math.ceil(countdown);
      if (beepAt !== lastCountBeep && beepAt >= 1 && beepAt <= 3) {
        lastCountBeep = beepAt;
        sfx.countBeep();
      }
      if (countdown <= 0) {
        state = "race";
        sfx.goBeep();
        setMessage("GO!");
      }
      // Karts creep forward as the lights drop if the player is on the gas.
      if (input.gas) player.speed = Math.min(MAX_SPEED * 0.2, player.speed + ACCEL * 0.4 * dt);
    } else if (state === "race" || state === "results") {
      raceTime += dt;
      updatePlayer(dt);
      updateRivals(dt);
      updateWorld(world, dt, MAX_SPEED, onWorldEvent);
      if (finishTimer > 0) {
        finishTimer -= dt;
        if (finishTimer <= 0 && state === "race") state = "results";
      }
    } else if (state === "title") {
      skyOffset += dt * 6; // slow sunset pan behind the logo
    }

    const seg = track.segAt(player.z);
    skyOffset += seg.curve * (player.speed / MAX_SPEED) * dt * 46;
    updateParticles(dt);
    shake = Math.max(0, shake - dt);
    engine(player.speed / MAX_SPEED, state === "race" || state === "countdown");
  }

  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 22, (Math.random() - 0.5) * shake * 16);
  renderScene(ctx, W, H, {
    track, player, karts,
    hazards: world.hazards, projectiles: world.projectiles,
    particles, time, skyOffset,
    playerLean: player.steerVis || 0,
    playerSpin: player.spin > 0 ? playerSpinAngle : 0,
    hidePlayer: state === "title",
    crateVisible: (seg, offset) => !crateTaken.has(`${lapOf(player, track)}:${seg.i}:${offset}`),
  });
  ctx.restore();

  if (state === "title") {
    drawTitle(ctx, W, H, time, player);
  } else if (state === "results") {
    drawResults(ctx, W, H, rankField(karts), player, raceTime, time);
  } else {
    drawHUD(ctx, W, H, {
      player,
      position: positionOf(karts, player),
      lap: lapOf(player, track),
      raceTime,
      standings: rankField(karts),
      minimap, karts, trackLength: track.length,
      message, messageT,
      countdown: state === "countdown" ? Math.max(0, countdown) : null,
      driftCharge: drift.active ? drift.charge : 0,
      paused, muted: isMuted(),
    });
  }
}
requestAnimationFrame(frame);
