// Pseudo-3D renderer: the road is a ribbon of projected quads, scenery
// and karts are sprites scaled by the same projection, painted far to
// near so nearer objects naturally overlap farther ones.

import { SEG_LEN, ROAD_W, CAM_H, CAM_DEPTH, PLAYER_Z, DRAW_DIST } from "./track.js";
import { drawKart, drawScenery, drawCrate, drawPeel, drawRocket } from "./sprites.js";

const SKY = ["#2b1055", "#6d2a6e", "#c94b6d", "#ff8c42", "#ffd166"];
const GRASS = ["#2e8b57", "#359e63"];
const RUMBLE_COL = ["#fff3df", "#ef476f"];
const ROAD = ["#4a4458", "#554e66"];
const DIRT = ["#a9713f", "#b97f4a"];

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function project(p, camX, camY, camZ, W, H) {
  p.camZ = p.worldZ - camZ;
  p.scale = CAM_DEPTH / Math.max(1, p.camZ);
  p.screenX = W / 2 + (p.scale * (0 - camX) * W) / 2;
  p.screenY = H / 2 - (p.scale * (p.worldY - camY) * H) / 2;
  p.screenW = (p.scale * ROAD_W * W) / 2;
}

// Project a point inside a segment properly (frac 0..1 along it, lateral
// offset in road half-widths). Linear screen-space interpolation would
// balloon karts near the camera, so this re-runs the perspective divide
// at the point's true depth.
let viewW = 960, viewH = 540;
function pointInSegment(seg, frac, lateral) {
  const camZ = Math.max(40, seg.p1.camZ + frac * SEG_LEN);
  const scale = CAM_DEPTH / camZ;
  const worldY = seg.y1 + (seg.y2 - seg.y1) * frac;
  const camX = seg.camXBase - seg.dxOff * frac;
  return {
    x: viewW / 2 + (scale * (lateral * ROAD_W - camX) * viewW) / 2,
    y: viewH / 2 - (scale * (worldY - seg.camY) * viewH) / 2,
    w: (scale * ROAD_W * viewW) / 2,
  };
}

function drawSky(ctx, W, H, skyOffset, time) {
  const horizon = H * 0.52;
  const grad = ctx.createLinearGradient(0, 0, 0, horizon);
  SKY.forEach((c, i) => grad.addColorStop(i / (SKY.length - 1), c));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, horizon + 2);

  // The big low sun, drifting sideways as the road bends (parallax).
  const sunX = W * 0.68 - (skyOffset % (W * 1.6));
  const sunY = horizon - H * 0.10;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, H * 0.42);
  glow.addColorStop(0, "rgba(255,225,150,0.95)");
  glow.addColorStop(0.25, "rgba(255,170,90,0.55)");
  glow.addColorStop(1, "rgba(255,140,66,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, horizon + 2);
  ctx.fillStyle = "#ffe9b8";
  ctx.beginPath();
  ctx.arc(sunX, sunY, H * 0.085, 0, Math.PI * 2);
  ctx.fill();

  // Streaky sunset clouds.
  ctx.fillStyle = "rgba(255,183,165,0.5)";
  const clouds = [[0.12, 0.10, 0.30], [0.45, 0.06, 0.22], [0.78, 0.16, 0.36], [0.28, 0.22, 0.18], [0.92, 0.05, 0.2]];
  for (const [cx, cy, cw] of clouds) {
    let x = (cx * W - skyOffset * 0.35) % (W * 1.3);
    if (x < -W * 0.3) x += W * 1.3;
    const y = cy * H, w = cw * W;
    for (const [ox, oy, s] of [[0, 0, 1], [0.3, -0.012, 0.7], [-0.28, 0.008, 0.62]]) {
      ctx.beginPath();
      ctx.ellipse(x + ox * w, y + oy * H, (w / 2) * s, H * 0.018 * s + 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Distant headland silhouettes, two parallax layers.
  ridge(ctx, W, horizon, skyOffset * 0.55, H * 0.085, "rgba(94,44,102,0.75)", 0.9);
  ridge(ctx, W, horizon, skyOffset * 0.9, H * 0.05, "rgba(58,26,80,0.9)", 1.7);

  // Sea glinting at the horizon line.
  const sea = ctx.createLinearGradient(0, horizon - 3, 0, horizon + H * 0.05);
  sea.addColorStop(0, "rgba(255,190,110,0.85)");
  sea.addColorStop(1, "rgba(255,140,90,0)");
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizon - 3, W, H * 0.05);
  void time;
}

function ridge(ctx, W, horizon, offset, amp, color, freq) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, horizon + 2);
  for (let x = 0; x <= W; x += 16) {
    const t = (x + offset) / W;
    const y = horizon - Math.abs(Math.sin(t * Math.PI * freq)) * amp
      - Math.abs(Math.sin(t * Math.PI * freq * 2.7 + 1.3)) * amp * 0.45;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, horizon + 2);
  ctx.closePath();
  ctx.fill();
}

function drawSegment(ctx, W, seg) {
  const a = seg.p1, b = seg.p2;
  const band = seg.alt ? 0 : 1;
  // Ground, rumble strips, asphalt.
  ctx.fillStyle = GRASS[band];
  ctx.fillRect(0, b.screenY, W, a.screenY - b.screenY);
  if (seg.shortcut) {
    poly(ctx, a.screenX + a.screenW * 1.02, a.screenY, a.screenX + a.screenW * 2.25, a.screenY,
      b.screenX + b.screenW * 2.25, b.screenY, b.screenX + b.screenW * 1.02, b.screenY, DIRT[band]);
  }
  poly(ctx, a.screenX - a.screenW * 1.16, a.screenY, a.screenX + a.screenW * 1.16, a.screenY,
    b.screenX + b.screenW * 1.16, b.screenY, b.screenX - b.screenW * 1.16, b.screenY, RUMBLE_COL[band]);
  poly(ctx, a.screenX - a.screenW, a.screenY, a.screenX + a.screenW, a.screenY,
    b.screenX + b.screenW, b.screenY, b.screenX - b.screenW, b.screenY, ROAD[band]);

  if (seg.i === 0) {
    // Chequered start/finish line.
    const cols = 8;
    for (let c = 0; c < cols; c++) {
      const x1 = -1 + (c / cols) * 2, x2 = -1 + ((c + 1) / cols) * 2;
      poly(ctx, a.screenX + a.screenW * x1, a.screenY, a.screenX + a.screenW * x2, a.screenY,
        b.screenX + b.screenW * x2, b.screenY, b.screenX + b.screenW * x1, b.screenY,
        c % 2 ? "#1d1d2b" : "#fff8ec");
    }
  } else if (band === 0) {
    // Dashed lane lines.
    for (const lx of [-0.34, 0.34]) {
      poly(ctx, a.screenX + a.screenW * (lx - 0.018), a.screenY, a.screenX + a.screenW * (lx + 0.018), a.screenY,
        b.screenX + b.screenW * (lx + 0.018), b.screenY, b.screenX + b.screenW * (lx - 0.018), b.screenY,
        "rgba(255,209,102,0.85)");
    }
  }

  if (seg.boost) {
    // Glowing chevron boost pad.
    const midY = (a.screenY + b.screenY) / 2;
    const midX = (a.screenX + b.screenX) / 2;
    const w = (a.screenW + b.screenW) / 2;
    ctx.fillStyle = "rgba(76,201,240,0.30)";
    poly(ctx, a.screenX - a.screenW * 0.62, a.screenY, a.screenX + a.screenW * 0.62, a.screenY,
      b.screenX + b.screenW * 0.62, b.screenY, b.screenX - b.screenW * 0.62, b.screenY, "rgba(76,201,240,0.28)");
    ctx.strokeStyle = "rgba(160,240,255,0.95)";
    ctx.lineWidth = Math.max(1.5, w * 0.035);
    ctx.beginPath();
    ctx.moveTo(midX - w * 0.42, midY + (a.screenY - b.screenY) * 0.22);
    ctx.lineTo(midX, midY - (a.screenY - b.screenY) * 0.22);
    ctx.lineTo(midX + w * 0.42, midY + (a.screenY - b.screenY) * 0.22);
    ctx.stroke();
  }
}

// view: {track, player, karts, hazards, projectiles, particles, time,
//        skyOffset, playerLean, playerSpin, crateVisible(seg, offset)}
export function renderScene(ctx, W, H, view) {
  viewW = W; viewH = H;
  const { track, player, time } = view;
  const segs = track.segments;
  const N = track.count;

  drawSky(ctx, W, H, view.skyOffset, time);
  ctx.fillStyle = GRASS[0];
  ctx.fillRect(0, H * 0.52, W, H * 0.48);

  const position = ((player.z - PLAYER_Z) % track.length + track.length) % track.length;
  const base = track.segAt(position);
  const basePercent = (position % SEG_LEN) / SEG_LEN;
  const playerSeg = track.segAt(player.z);
  const playerPercent = (player.z % SEG_LEN) / SEG_LEN;
  const playerY = playerSeg.y1 + (playerSeg.y2 - playerSeg.y1) * playerPercent;

  let maxY = H;
  let x = 0;
  let dx = -(base.curve * basePercent);

  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = segs[(base.i + n) % N];
    seg.looped = seg.i < base.i;
    seg.fog = Math.pow(n / DRAW_DIST, 2) * 0.6;
    seg.clip = maxY;
    const camZ = position - (seg.looped ? track.length : 0);
    seg.p1 = seg.p1 || {};
    seg.p2 = seg.p2 || {};
    seg.p1.worldY = seg.y1; seg.p1.worldZ = seg.i * SEG_LEN;
    seg.p2.worldY = seg.y2; seg.p2.worldZ = (seg.i + 1) * SEG_LEN;
    seg.camXBase = player.x * ROAD_W - x;
    seg.dxOff = dx;
    seg.camY = CAM_H + playerY;
    project(seg.p1, seg.camXBase, seg.camY, camZ, W, H);
    project(seg.p2, seg.camXBase - dx, seg.camY, camZ, W, H);
    x += dx;
    dx += seg.curve;

    seg.drawn = false;
    if (seg.p1.camZ <= CAM_DEPTH) continue;
    if (seg.p2.screenY >= seg.p1.screenY) continue;  // behind a crest
    if (seg.p2.screenY >= maxY) continue;            // hidden by nearer road
    drawSegment(ctx, W, seg);
    seg.drawn = true;
    if (seg.fog > 0.02) {
      ctx.fillStyle = `rgba(255,166,110,${seg.fog.toFixed(3)})`;
      ctx.fillRect(0, seg.p2.screenY, W, seg.p1.screenY - seg.p2.screenY);
    }
    maxY = seg.p1.screenY;
  }

  // --- Sprites, far to near ---
  const placeOnTrack = (dist, lateral) => {
    const rel = dist - player.dist;
    if (rel < -SEG_LEN * 1.5 || rel > DRAW_DIST * SEG_LEN) return null;
    const z = ((dist % track.length) + track.length) % track.length;
    const seg = track.segAt(z);
    const n = (seg.i - base.i + N) % N;
    if (n >= DRAW_DIST || !seg.p1 || seg.p1.camZ <= CAM_DEPTH) return null;
    const frac = (z % SEG_LEN) / SEG_LEN;
    const pt = pointInSegment(seg, frac, lateral);
    return { ...pt, clip: seg.clip, seg };
  };

  const SCENERY_SCALE = { palm: 0.44, hut: 0.38, sign: 0.22, rock: 0.30, lamp: 0.20, bush: 0.28 };
  const drawables = [];
  for (let n = DRAW_DIST - 1; n >= 0; n--) {
    const seg = segs[(base.i + n) % N];
    // Skip dressing right beside the camera — it would fill the screen.
    if (!seg.p1 || seg.p1.camZ < SEG_LEN * 1.1) continue;
    for (const spr of seg.sprites) {
      const pt = pointInSegment(seg, 0, spr.offset);
      drawables.push({
        depth: seg.p1.camZ, clip: seg.clip,
        draw: () => drawScenery(ctx, spr.type, pt.x, pt.y, pt.w * (SCENERY_SCALE[spr.type] || 0.5), time),
      });
    }
    for (const offset of seg.crates) {
      if (!view.crateVisible(seg, offset)) continue;
      const pt = pointInSegment(seg, 0.5, offset);
      drawables.push({
        depth: seg.p1.camZ, clip: seg.clip,
        draw: () => drawCrate(ctx, pt.x, pt.y, Math.max(6, pt.w * 0.22), time),
      });
    }
  }
  for (const hz of view.hazards) {
    const pt = placeOnTrack(hz.dist, hz.x);
    if (pt) drawables.push({ depth: pt.seg.p1.camZ, clip: pt.clip, draw: () => drawPeel(ctx, pt.x, pt.y, Math.max(6, pt.w * 0.24)) });
  }
  for (const pr of view.projectiles) {
    const pt = placeOnTrack(pr.dist, pr.x);
    if (pt) drawables.push({ depth: pt.seg.p1.camZ, clip: pt.clip, draw: () => drawRocket(ctx, pt.x, pt.y, Math.max(8, pt.w * 0.27), time) });
  }
  for (const kart of view.karts) {
    if (kart === player || view.hidePlayer) continue; // title: hero kart only
    // Karts behind your shoulder are out of frame, not giant blockers.
    if (kart.dist - player.dist < -SEG_LEN * 0.35) continue;
    const pt = placeOnTrack(kart.dist, kart.x);
    if (!pt) continue;
    const spin = kart.spin > 0 ? (1.6 - kart.spin) * 9 : 0;
    drawables.push({
      depth: pt.seg.p1.camZ, clip: pt.clip,
      draw: () => drawKart(ctx, pt.x, pt.y, Math.max(10, pt.w * 0.25), kart,
        { lean: kart.steerVis, spin, time }),
    });
  }

  drawables.sort((a, b) => b.depth - a.depth);
  for (const d of drawables) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, d.clip);
    ctx.clip();
    d.draw();
    ctx.restore();
  }

  // Screen-space particles (drift smoke, sparks, confetti, splash).
  for (const p of view.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = a * (p.alpha ?? 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.grow ? 1 + (1 - a) * 1.6 : 1), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Your kart, big and proud at the bottom centre, leaning with steering.
  // (Hidden on the title screen, where the logo hero kart takes its place.)
  if (view.hidePlayer) return;
  const kartW = W * 0.205;
  const kartX = W / 2 + view.playerLean * W * 0.012;
  const kartY = H * 0.985;
  drawKart(ctx, kartX, kartY, kartW, player, {
    lean: view.playerLean,
    spin: view.playerSpin,
    time,
  });

  // Warm vignette to seat the sunset mood.
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, "rgba(30,8,50,0)");
  vig.addColorStop(1, "rgba(30,8,50,0.34)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}
