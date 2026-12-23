// Pseudo-3D renderer: sunset sky over the bay, a ribbon road built
// from projected segments, hand-drawn karts and roadside scenery.
import { SEG_LEN, RUMBLE } from './track.js';
import { drawKart, drawScenery, drawCrate } from './sprites.js';
import { drawHud, drawBanner } from './hud.js';

export const W = 1280, H = 720;
const ROAD_W = 2100, CAM_H = 1150, CAM_DEPTH = 0.84, DRAW = 95;
const COLORS = {
  skyTop: '#2b1055', skyMid: '#b83a5e', skyLow: '#ff9e57',
  sea: '#1d7a8c', sand: '#f2d492', grassA: '#3f9e4d', grassB: '#379146',
  roadA: '#5b5468', roadB: '#554e63', rumbleA: '#f6f0e6', rumbleB: '#e2492f',
  lane: '#ffe9b8', cliff: '#8a5a44', jungle: '#2c7a3f',
};

export function render(ctx, st) {
  drawSky(ctx, st);
  const segs = st.segs, len = segs.length * SEG_LEN;
  const player = st.player;
  const pz = ((player.z % len) + len) % len;
  const baseIdx = Math.floor(pz / SEG_LEN) % segs.length;
  const basePct = (pz % SEG_LEN) / SEG_LEN;
  const playerSeg = segs[Math.floor(((pz + 1200) % len) / SEG_LEN) % segs.length];
  const playerY = playerSeg.y1 + (playerSeg.y2 - playerSeg.y1) * ((pz + 1200) % SEG_LEN) / SEG_LEN;
  let x = 0, dx = -(segs[baseIdx].curve * basePct);
  let maxY = H;
  const projected = [];
  for (let n = 0; n < DRAW; n++) {
    const seg = segs[(baseIdx + n) % segs.length];
    const looped = baseIdx + n >= segs.length;
    const camZ = pz - (looped ? len : 0);
    const p1 = project(player.x * ROAD_W - x, playerY + CAM_H, camZ, seg.index * SEG_LEN, seg.y1);
    const p2 = project(player.x * ROAD_W - x - dx, playerY + CAM_H, camZ, (seg.index + 1) * SEG_LEN, seg.y2);
    x += dx; dx += seg.curve;
    seg.clip = maxY;
    if (p1.camZ <= CAM_DEPTH || p2.screenY >= p1.screenY || p2.screenY >= maxY) { projected.push(null); continue; }
    drawSegment(ctx, seg, p1, p2, st);
    projected.push({ seg, p1, p2 });
    maxY = p1.screenY;
  }
  // sprites, crates and karts back to front
  for (let n = DRAW - 1; n >= 0; n--) {
    const pr = projected[n];
    if (!pr) continue;
    const { seg, p1 } = pr;
    // camera sits ~1250 units behind the player kart, so sprite
    // sizes use that extra distance or near karts would dwarf it
    const eff = 0.84 / (0.84 / p1.scale + 1250);
    for (const sp of seg.sprites) {
      const sx = p1.screenX + p1.scale * sp.offset * ROAD_W * W / 2;
      drawScenery(ctx, sp.type, sx, p1.screenY, eff * 400000, seg.clip);
    }
    for (const box of seg.boxes) if (!box.taken || st.time > box.taken) {
      const sx = p1.screenX + p1.scale * box.x * ROAD_W * W / 2;
      drawCrate(ctx, sx, p1.screenY, eff * 140000, st.time + seg.index);
    }
    for (const peel of seg.peels) {
      const sx = p1.screenX + p1.scale * peel.x * ROAD_W * W / 2;
      ctx.font = `${Math.max(6, eff * 210000)}px serif`;
      ctx.textAlign = 'center';
      ctx.fillText('🥭', sx, p1.screenY);
    }
    for (const r of st.racers) {
      if (r.isPlayer) continue;
      const rz = ((r.z % len) + len) % len;
      if (Math.floor(rz / SEG_LEN) !== seg.index) continue;
      const pct = (rz % SEG_LEN) / SEG_LEN;
      const scale = p1.scale + (pr.p2.scale - p1.scale) * pct;
      const sx = (p1.screenX + (pr.p2.screenX - p1.screenX) * pct)
        + scale * r.x * ROAD_W * W / 2;
      const sy = p1.screenY + (pr.p2.screenY - p1.screenY) * pct;
      const kartEff = 0.84 / (0.84 / scale + 1250);
      drawKart(ctx, r, sx, sy, Math.min(330, kartEff * 430000), st.time);
    }
  }
  // the player's own kart, big at the bottom centre
  const bounce = Math.sin(st.time * 22) * Math.min(3, player.speed / 4000);
  drawKart(ctx, player, W / 2 + (st.steerVis || 0) * 26, H - 26 + bounce, 300, st.time, true);
  if (player.boost > 0) drawBoostFlames(ctx, st.time);
  drawHud(ctx, st);
  if (st.banner) drawBanner(ctx, st.banner, st.bannerSub);
}

function project(camX, camY, camZ, worldZ, worldY) {
  const z = worldZ - camZ;
  const scale = CAM_DEPTH / Math.max(1, z);
  return {
    camZ: z, scale,
    screenX: Math.round(W / 2 + scale * (0 - camX) * W / 2),
    screenY: Math.round(H / 2 - scale * (worldY - camY) * H / 2),
    screenW: Math.round(scale * ROAD_W * W / 2),
  };
}

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function drawSegment(ctx, seg, p1, p2, st) {
  const alt = Math.floor(seg.index / RUMBLE) % 2;
  const ground = seg.kind === 'cliff' ? COLORS.cliff
    : seg.kind === 'jungle' ? COLORS.jungle
    : seg.kind === 'bay' ? COLORS.sand
    : alt ? COLORS.grassA : COLORS.grassB;
  ctx.fillStyle = ground;
  ctx.fillRect(0, p2.screenY, W, p1.screenY - p2.screenY);
  const r1 = p1.screenW / 7, r2 = p2.screenW / 7;
  poly(ctx, p1.screenX - p1.screenW - r1, p1.screenY, p1.screenX - p1.screenW, p1.screenY,
    p2.screenX - p2.screenW, p2.screenY, p2.screenX - p2.screenW - r2, p2.screenY,
    alt ? COLORS.rumbleA : COLORS.rumbleB);
  poly(ctx, p1.screenX + p1.screenW + r1, p1.screenY, p1.screenX + p1.screenW, p1.screenY,
    p2.screenX + p2.screenW, p2.screenY, p2.screenX + p2.screenW + r2, p2.screenY,
    alt ? COLORS.rumbleA : COLORS.rumbleB);
  poly(ctx, p1.screenX - p1.screenW, p1.screenY, p1.screenX + p1.screenW, p1.screenY,
    p2.screenX + p2.screenW, p2.screenY, p2.screenX - p2.screenW, p2.screenY,
    seg.shortcut ? '#e8cf9a' : alt ? COLORS.roadA : COLORS.roadB);
  if (seg.index === 0 || seg.index === 1) drawFinishLine(ctx, p1, p2);
  if (alt) {
    const lw1 = p1.screenW / 36, lw2 = p2.screenW / 36;
    for (const laneX of [-0.34, 0.34]) {
      poly(ctx, p1.screenX + laneX * p1.screenW - lw1, p1.screenY,
        p1.screenX + laneX * p1.screenW + lw1, p1.screenY,
        p2.screenX + laneX * p2.screenW + lw2, p2.screenY,
        p2.screenX + laneX * p2.screenW - lw2, p2.screenY, COLORS.lane);
    }
  }
  for (const pad of seg.pads) {
    const cx1 = p1.screenX + pad.x * p1.screenW, cx2 = p2.screenX + pad.x * p2.screenW;
    const w1 = p1.screenW * 0.22, w2 = p2.screenW * 0.22;
    poly(ctx, cx1 - w1, p1.screenY, cx1 + w1, p1.screenY, cx2 + w2, p2.screenY, cx2 - w2, p2.screenY, '#ff5722');
    poly(ctx, cx1 - w1 * 0.55, p1.screenY, cx1 + w1 * 0.55, p1.screenY,
      cx2 + w2 * 0.55, p2.screenY, cx2 - w2 * 0.55, p2.screenY, '#ffd54f');
  }
}

function drawFinishLine(ctx, p1, p2) {
  const cols = 10;
  for (let i = 0; i < cols; i++) {
    const t1 = -1 + 2 * i / cols, t2 = -1 + 2 * (i + 1) / cols;
    poly(ctx, p1.screenX + t1 * p1.screenW, p1.screenY, p1.screenX + t2 * p1.screenW, p1.screenY,
      p2.screenX + t2 * p2.screenW, p2.screenY, p2.screenX + t1 * p2.screenW, p2.screenY,
      i % 2 ? '#16121f' : '#ffffff');
  }
}

function drawSky(ctx, st) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, COLORS.skyTop); g.addColorStop(0.55, COLORS.skyMid); g.addColorStop(1, COLORS.skyLow);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const shift = -(st.skyShift || 0) % W;
  // sun low over the bay
  const sunX = W * 0.72 + shift * 0.2, sunY = H * 0.34;
  const sg = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  sg.addColorStop(0, 'rgba(255,236,170,0.95)'); sg.addColorStop(0.35, 'rgba(255,170,80,0.55)');
  sg.addColorStop(1, 'rgba(255,140,80,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sunX, sunY, 150, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(sunX, sunY, 44, 0, 7); ctx.fill();
  // sea band and distant headlands
  ctx.fillStyle = COLORS.sea; ctx.fillRect(0, H * 0.44, W, H * 0.1);
  ctx.fillStyle = 'rgba(255,190,110,0.5)';
  for (let i = 0; i < 26; i++) {
    const y = H * 0.45 + (i % 5) * 13;
    ctx.fillRect(((i * 173 + shift * 0.5) % (W + 120)) - 60, y, 42, 3);
  }
  ctx.fillStyle = '#4a2456';
  for (const [bx, bw, bh] of [[-80, 520, 150], [300, 420, 105], [820, 560, 165]]) {
    const x0 = bx + shift * 0.35;
    ctx.beginPath();
    ctx.moveTo(x0, H * 0.46); ctx.lineTo(x0 + bw * 0.4, H * 0.46 - bh);
    ctx.lineTo(x0 + bw * 0.72, H * 0.46 - bh * 0.55); ctx.lineTo(x0 + bw, H * 0.46);
    ctx.closePath(); ctx.fill();
  }
  // drifting clouds
  ctx.fillStyle = 'rgba(255,205,180,0.75)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 260 + shift * 0.6 + st.time * 4) % (W + 260)) - 130;
    const cy = 46 + (i % 3) * 44;
    for (const [ox, oy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [8, -14, 24]]) {
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy, r, 0, 7); ctx.fill();
    }
  }
}

function drawBoostFlames(ctx, time) {
  for (const dx of [-86, 86]) {
    const len = 70 + Math.sin(time * 40 + dx) * 26;
    const g = ctx.createLinearGradient(W / 2 + dx, H - 60, W / 2 + dx, H - 60 + len);
    g.addColorStop(0, 'rgba(140,220,255,0.95)');
    g.addColorStop(0.5, 'rgba(255,150,40,0.8)');
    g.addColorStop(1, 'rgba(255,60,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(W / 2 + dx - 17, H - 62); ctx.lineTo(W / 2 + dx + 17, H - 62);
    ctx.lineTo(W / 2 + dx, H - 62 + len); ctx.closePath(); ctx.fill();
  }
}
