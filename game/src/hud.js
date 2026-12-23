// Heads-up display, title screen and results — everything the player
// reads at a glance: position, lap, held item, standings, minimap, speed.

import { TOTAL_LAPS } from "./track.js";
import { drawKart } from "./sprites.js";

export const ordinal = (n) => n + (["th", "st", "nd", "rd"][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || "th");

export function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, "0")}`;
}

function panel(ctx, x, y, w, h, r = 12) {
  ctx.save();
  ctx.fillStyle = "rgba(29,12,54,0.62)";
  ctx.strokeStyle = "rgba(255,209,102,0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function text(ctx, str, x, y, size, color = "#fff3df", align = "left", weight = 800) {
  ctx.save();
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.lineWidth = Math.max(2, size / 9);
  ctx.strokeStyle = "rgba(43,16,64,0.75)";
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

// state: {player, position, lap, raceTime, standings, minimap, karts,
//         trackLength, message, countdown, driftCharge, paused, muted}
export function drawHUD(ctx, W, H, s) {
  const u = H / 540; // scale unit so the HUD fits any canvas size

  // Position + lap, top-left.
  panel(ctx, 14 * u, 12 * u, 150 * u, 86 * u);
  text(ctx, ordinal(s.position), 30 * u, 44 * u, 44 * u, s.position === 1 ? "#ffd166" : "#fff3df");
  text(ctx, "/ 8", 104 * u, 52 * u, 22 * u, "#ffc9a3");
  text(ctx, `LAP ${Math.min(s.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 30 * u, 82 * u, 19 * u, "#a0f0ff");

  // Race clock, top-centre.
  panel(ctx, W / 2 - 62 * u, 12 * u, 124 * u, 36 * u, 10 * u);
  text(ctx, formatTime(s.raceTime), W / 2, 31 * u, 21 * u, "#fff3df", "center");

  // Live standings, top-right.
  const sw = 132 * u, rowH = 21 * u;
  panel(ctx, W - sw - 14 * u, 12 * u, sw, rowH * 8 + 14 * u);
  s.standings.forEach((kart, i) => {
    const y = 12 * u + 16 * u + i * rowH;
    ctx.fillStyle = kart.body;
    ctx.beginPath();
    ctx.arc(W - sw + 6 * u, y, 6 * u, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `${i + 1}. ${kart.name}`, W - sw + 18 * u, y, 15 * u,
      kart.player ? "#ffd166" : "#fff3df", "left", kart.player ? 900 : 700);
  });

  // Held item, bottom-left. Pulses when ready to fire.
  const item = s.player.item;
  const pulse = item ? 1 + Math.sin(performance.now() / 180) * 0.04 : 1;
  ctx.save();
  ctx.translate(58 * u, H - 58 * u);
  ctx.scale(pulse, pulse);
  panel(ctx, -44 * u, -44 * u, 88 * u, 88 * u, 16 * u);
  if (item) {
    text(ctx, item.icon, 0, -10 * u, 42 * u, "#fff", "center");
    text(ctx, item.name.split(" ")[0].toUpperCase(), 0, 28 * u, 14 * u, "#ffd166", "center", 900);
  } else {
    text(ctx, "—", 0, -6 * u, 34 * u, "rgba(255,243,223,0.4)", "center");
    text(ctx, "NO ITEM", 0, 28 * u, 12 * u, "rgba(255,243,223,0.5)", "center", 700);
  }
  ctx.restore();
  if (item) text(ctx, "SPACE", 58 * u, H - 8 * u, 12 * u, "#ffc9a3", "center", 700);

  // Drift charge meter under the item box area, centre-bottom.
  if (s.driftCharge > 0.02) {
    const bw = 180 * u, bx = W / 2 - bw / 2, by = H - 26 * u;
    panel(ctx, bx - 6 * u, by - 9 * u, bw + 12 * u, 18 * u, 9 * u);
    const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    grad.addColorStop(0, "#4cc9f0");
    grad.addColorStop(0.6, "#ffd166");
    grad.addColorStop(1, "#ff6b35");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(bx, by - 4 * u, bw * Math.min(1, s.driftCharge), 8 * u, 4 * u);
    ctx.fill();
    text(ctx, "DRIFT", W / 2, by - 18 * u, 12 * u, "#a0f0ff", "center", 900);
  }

  // Minimap + speed, bottom-right.
  const mm = 118 * u, mmX = W - mm - 16 * u, mmY = H - mm - 64 * u;
  panel(ctx, mmX - 8 * u, mmY - 8 * u, mm + 16 * u, mm + 16 * u, 14 * u);
  ctx.save();
  ctx.strokeStyle = "rgba(255,243,223,0.85)";
  ctx.lineWidth = 5 * u;
  ctx.lineJoin = "round";
  ctx.beginPath();
  s.minimap.forEach((p, i) => {
    const x = mmX + p.x * mm, y = mmY + p.y * mm;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  for (const kart of s.karts) {
    const frac = ((kart.dist % s.trackLength) + s.trackLength) % s.trackLength / s.trackLength;
    const p = s.minimap[Math.floor(frac * s.minimap.length) % s.minimap.length];
    ctx.fillStyle = kart.body;
    ctx.strokeStyle = kart.player ? "#ffffff" : "rgba(29,12,54,0.8)";
    ctx.lineWidth = kart.player ? 2.4 * u : 1.2 * u;
    ctx.beginPath();
    ctx.arc(mmX + p.x * mm, mmY + p.y * mm, (kart.player ? 6 : 4.4) * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  const kmh = Math.round((s.player.speed / (200 * 62)) * 148);
  text(ctx, `${kmh}`, W - 92 * u, H - 34 * u, 40 * u, "#fff3df", "right", 900);
  text(ctx, "km/h", W - 82 * u, H - 26 * u, 16 * u, "#ffc9a3", "left", 700);

  // Centre message banner ("Final lap!", "Rocket away!" ...).
  if (s.message) {
    const a = Math.min(1, s.messageT / 0.12, (2.6 - s.messageT) / 0.4 + 1);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    text(ctx, s.message, W / 2, H * 0.30, 40 * u, "#ffd166", "center", 900);
    ctx.restore();
  }

  // Countdown numerals.
  if (s.countdown !== null && s.countdown !== undefined) {
    const label = s.countdown > 0 ? String(Math.ceil(s.countdown)) : "GO!";
    const frac = s.countdown > 0 ? 1 - (s.countdown % 1) : 1;
    ctx.save();
    ctx.translate(W / 2, H * 0.38);
    const scale = 1 + frac * 0.25;
    ctx.scale(scale, scale);
    text(ctx, label, 0, 0, s.countdown > 0 ? 110 * u : 96 * u,
      s.countdown > 0 ? "#fff3df" : "#8affc1", "center", 900);
    ctx.restore();
  }

  if (s.paused) {
    ctx.fillStyle = "rgba(20,8,40,0.55)";
    ctx.fillRect(0, 0, W, H);
    text(ctx, "PAUSED", W / 2, H * 0.42, 54 * u, "#ffd166", "center", 900);
    text(ctx, "Press P to resume · M to mute", W / 2, H * 0.42 + 46 * u, 19 * u, "#fff3df", "center", 700);
  }
  if (s.muted) text(ctx, "MUTED (M)", W - 16 * u, H - 8 * u, 12 * u, "#ffc9a3", "right", 700);
}

export function drawTitle(ctx, W, H, time, playerKart) {
  const u = H / 540;
  // Soft darkening at the top so the logo pops over the sunset.
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, "rgba(29,12,54,0.55)");
  grad.addColorStop(1, "rgba(29,12,54,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H * 0.62);

  text(ctx, "PAPAYA BAY", W / 2, H * 0.16, 76 * u, "#ffd166", "center", 900);
  text(ctx, "KART CUP", W / 2, H * 0.16 + 66 * u, 58 * u, "#ff8c42", "center", 900);
  text(ctx, "8 racers · 3 laps · one golden sunset", W / 2, H * 0.16 + 116 * u, 20 * u, "#fff3df", "center", 700);

  // Hero kart bouncing gently under the logo.
  const bounce = Math.abs(Math.sin(time * 2.4)) * 8 * u;
  drawKart(ctx, W / 2, H * 0.72 - bounce, W * 0.19, playerKart, { lean: Math.sin(time * 1.8) * 0.35, time });

  const blink = 0.65 + Math.sin(time * 4) * 0.35;
  ctx.save();
  ctx.globalAlpha = blink;
  text(ctx, "PRESS ENTER TO RACE", W / 2, H * 0.82, 30 * u, "#8affc1", "center", 900);
  ctx.restore();

  panel(ctx, W / 2 - 300 * u, H * 0.875, 600 * u, 52 * u, 12 * u);
  text(ctx, "↑ gas · ↓ brake · ←/→ steer · SHIFT drift · SPACE item · P pause",
    W / 2, H * 0.875 + 17 * u, 16.5 * u, "#fff3df", "center", 700);
  text(ctx, "Grab crates, ride boost pads, brave the jungle shortcut!",
    W / 2, H * 0.875 + 38 * u, 15 * u, "#ffc9a3", "center", 700);
}

export function drawResults(ctx, W, H, standings, player, raceTime, time) {
  const u = H / 540;
  ctx.fillStyle = "rgba(24,10,46,0.62)";
  ctx.fillRect(0, 0, W, H);

  const place = standings.indexOf(player) + 1;
  const headline = place === 1 ? "🏆 CUP CHAMPION!" : place <= 3 ? "PODIUM FINISH!" : `${ordinal(place).toUpperCase()} PLACE`;
  text(ctx, headline, W / 2, H * 0.13, 52 * u, place === 1 ? "#ffd166" : "#fff3df", "center", 900);
  text(ctx, `Your time ${formatTime(player.finishTime || raceTime)}`, W / 2, H * 0.13 + 44 * u, 20 * u, "#a0f0ff", "center", 700);

  const bw = 430 * u, bx = W / 2 - bw / 2, by = H * 0.27, rowH = 40 * u;
  panel(ctx, bx, by, bw, rowH * 8 + 18 * u, 16 * u);
  standings.forEach((kart, i) => {
    const y = by + 28 * u + i * rowH;
    if (kart.player) {
      ctx.fillStyle = "rgba(255,209,102,0.20)";
      ctx.beginPath();
      ctx.roundRect(bx + 8 * u, y - rowH / 2 + 3 * u, bw - 16 * u, rowH - 6 * u, 9 * u);
      ctx.fill();
    }
    text(ctx, ordinal(i + 1), bx + 52 * u, y, 21 * u, i === 0 ? "#ffd166" : "#fff3df", "right", 900);
    ctx.fillStyle = kart.body;
    ctx.beginPath();
    ctx.arc(bx + 82 * u, y, 10 * u, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, kart.name, bx + 104 * u, y, 21 * u, kart.player ? "#ffd166" : "#fff3df", "left", kart.player ? 900 : 700);
    const t = kart.finished ? formatTime(kart.finishTime) : "—";
    text(ctx, t, bx + bw - 26 * u, y, 19 * u, "#ffc9a3", "right", 700);
  });

  const blink = 0.65 + Math.sin(time * 4) * 0.35;
  ctx.save();
  ctx.globalAlpha = blink;
  text(ctx, "PRESS ENTER TO RACE AGAIN", W / 2, by + rowH * 8 + 52 * u, 24 * u, "#8affc1", "center", 900);
  ctx.restore();
}
