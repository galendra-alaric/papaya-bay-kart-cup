// The eight racers of the Papaya Bay Kart Cup: you plus seven AI rivals.
// A kart's progress is tracked as `dist`, a monotonic distance along the
// circuit (never wraps), which makes laps, ranking and rubber-banding easy.

import { SEG_LEN } from "./track.js";

export const MAX_SPEED = SEG_LEN * 62;   // world units per second, flat out
export const ACCEL = MAX_SPEED / 4.2;    // 0 -> top speed in ~4 seconds
export const BRAKE = -MAX_SPEED * 0.9;
export const DECEL = -MAX_SPEED / 6;     // coasting drag
export const OFFROAD_MAX = MAX_SPEED * 0.32;
export const OFFROAD_DECEL = -MAX_SPEED * 0.85;

const ROSTER = [
  { name: "You",    body: "#ff7847", trim: "#ffd166", helmet: "#fff3df", skill: 1.00, player: true },
  { name: "Mango",  body: "#ffb703", trim: "#fb8500", helmet: "#023047", skill: 0.985 },
  { name: "Coco",   body: "#8ac926", trim: "#386641", helmet: "#f2e8cf", skill: 0.975 },
  { name: "Breeze", body: "#4cc9f0", trim: "#4361ee", helmet: "#ffffff", skill: 0.965 },
  { name: "Pepper", body: "#ef476f", trim: "#7f1d3a", helmet: "#ffd166", skill: 0.955 },
  { name: "Sable",  body: "#9b5de5", trim: "#3a0ca3", helmet: "#f1fa8c", skill: 0.945 },
  { name: "Tide",   body: "#06d6a0", trim: "#046a4e", helmet: "#073b4c", skill: 0.935 },
  { name: "Ember",  body: "#f15bb5", trim: "#8e2a63", helmet: "#2b2d42", skill: 0.925 },
];

export function makeGrid(track) {
  // Two columns of four, staggered behind the start line. You start 5th so
  // there is a field to chase from the first corner.
  const order = [1, 2, 3, 4, 0, 5, 6, 7];
  return order.map((rosterIdx, slot) => {
    const r = ROSTER[rosterIdx];
    const row = Math.floor(slot / 2);
    const col = slot % 2 === 0 ? -0.45 : 0.45;
    const z = track.length - (row + 1) * SEG_LEN * 2.2;
    return {
      ...r,
      slot,
      x: col,                 // lateral offset, in road half-widths
      z,                      // position inside the current lap
      dist: z - track.length, // negative until the line is crossed
      speed: 0,
      steerVis: 0,            // visual lean for rendering
      spin: 0,                // seconds of spin-out remaining
      boost: 0,               // seconds of boost remaining
      shield: false,
      star: 0,                // seconds of bay-star invincibility
      item: null,
      finished: false,
      finishTime: 0,
      wander: Math.random() * Math.PI * 2,
      itemTimer: 4 + Math.random() * 8,
    };
  });
}

export function lapOf(kart, track) {
  return Math.max(1, Math.floor(kart.dist / track.length) + 1);
}

// Sort a copy of the field by progress; finished karts keep their order.
export function rankField(karts) {
  return [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.dist - a.dist;
  });
}

export function positionOf(karts, kart) {
  return rankField(karts).indexOf(kart) + 1;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// One AI step. Rivals aim for a racing line that leans into the curve,
// wander a little so the pack feels alive, lift off for sharp bends,
// sidestep karts directly ahead, and get a gentle rubber-band so the
// race stays close without ever feeling rigged.
export function updateAI(kart, dt, track, player, raceTime) {
  if (kart.finished) {
    kart.speed = Math.max(0, kart.speed + DECEL * dt);
  } else if (kart.spin > 0) {
    kart.spin -= dt;
    kart.speed = Math.max(0, kart.speed - MAX_SPEED * 1.4 * dt);
  } else {
    const seg = track.segAt(kart.z);
    const look = track.segAt(kart.z + SEG_LEN * 6);
    const bend = Math.max(Math.abs(seg.curve), Math.abs(look.curve));

    // Rubber band: trailing rivals find a little pace, leaders ease off.
    const gap = kart.dist - player.dist;
    const band = clamp(-gap / (SEG_LEN * 220), -0.035, 0.045);

    let target = MAX_SPEED * (kart.skill + band);
    if (bend > 2.6) target *= 1 - (bend - 2.6) * 0.075;   // respect hairpins
    if (kart.boost > 0) target = MAX_SPEED * 1.28;
    if (kart.star > 0) target = MAX_SPEED * 1.18;

    const rate = kart.speed < target ? ACCEL * 0.92 : BRAKE * 0.55;
    kart.speed = clamp(kart.speed + rate * dt, 0, MAX_SPEED * 1.3);
    if (Math.abs(kart.speed - target) < ACCEL * dt) kart.speed = target;

    // Racing line: drift toward the inside of the bend, plus wander.
    kart.wander += dt * (0.5 + kart.skill * 0.4);
    let wantX = clamp(-look.curve * 0.16, -0.62, 0.62) + Math.sin(kart.wander) * 0.22;

    kart.steerVis = clamp((wantX - kart.x) * 2.2, -1, 1);
    kart.x += clamp(wantX - kart.x, -dt * 1.5, dt * 1.5);
    kart.x = clamp(kart.x, -0.85, 0.85);
  }

  if (kart.boost > 0) kart.boost -= dt;
  if (kart.star > 0) kart.star -= dt;

  const dz = kart.speed * dt;
  kart.z += dz;
  kart.dist += dz;
  if (kart.z >= track.length) kart.z -= track.length;
  void raceTime;
}

// Keep rivals from driving through each other: a kart that catches the
// one ahead nudges sideways and matches speed briefly.
export function separateField(karts) {
  const sorted = rankField(karts);
  for (let i = 1; i < sorted.length; i++) {
    const ahead = sorted[i - 1], behind = sorted[i];
    const gap = ahead.dist - behind.dist;
    if (gap > 0 && gap < SEG_LEN * 0.9 && Math.abs(ahead.x - behind.x) < 0.34) {
      behind.x += (behind.x <= ahead.x ? -1 : 1) * 0.012;
      if (behind.speed > ahead.speed) behind.speed = ahead.speed;
    }
  }
}
