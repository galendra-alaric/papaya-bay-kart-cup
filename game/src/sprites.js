// All artwork is drawn with canvas paths at runtime — chunky, readable
// shapes that stay crisp at any scale, from a distant rival to your own
// kart filling the bottom of the screen. Every sprite is anchored at its
// bottom-centre point (x, y) and sized by width w.

function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function shadow(ctx, x, y, w) {
  ctx.save();
  ctx.fillStyle = "rgba(43,16,64,0.35)";
  ellipse(ctx, x, y, w * 0.52, w * 0.10);
  ctx.restore();
}

// Rear view of a kart: fat rear tyres, spoiler, body shell, driver with a
// helmet, exhausts that spit flame under boost. `lean` tilts the kart
// into corners and drifts; `spin` rotates it during a spin-out.
export function drawKart(ctx, x, y, w, kart, opts = {}) {
  const { lean = 0, spin = 0, time = 0, ghost = false } = opts;
  const h = w * 0.78;
  shadow(ctx, x, y, w);

  ctx.save();
  ctx.translate(x, y - h * 0.06);
  if (spin) ctx.rotate(spin);
  ctx.rotate(lean * 0.10);
  ctx.translate(-w / 2, -h);
  if (ghost) ctx.globalAlpha = 0.55;

  const bob = Math.sin(time * 18 + (kart.slot || 0) * 2) * h * 0.008;
  ctx.translate(0, bob);

  // Boost flames behind the exhausts.
  if (kart.boost > 0 || kart.star > 0) {
    for (const fx of [0.30, 0.70]) {
      const fl = h * (0.34 + Math.random() * 0.22);
      const grad = ctx.createLinearGradient(0, h * 0.92, 0, h * 0.92 + fl);
      grad.addColorStop(0, "#fff3b0");
      grad.addColorStop(0.45, "#ff9e00");
      grad.addColorStop(1, "rgba(255,60,40,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(w * fx - w * 0.07, h * 0.90);
      ctx.lineTo(w * fx, h * 0.92 + fl);
      ctx.lineTo(w * fx + w * 0.07, h * 0.90);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Rear tyres with hub caps.
  for (const tx of [0.02, 0.76]) {
    ctx.fillStyle = "#23202b";
    rr(ctx, w * tx, h * 0.52, w * 0.22, h * 0.46, w * 0.07);
    ctx.fill();
    ctx.fillStyle = "#3b3648";
    rr(ctx, w * (tx + 0.035), h * 0.58, w * 0.15, h * 0.34, w * 0.05);
    ctx.fill();
    ctx.fillStyle = kart.trim;
    ellipse(ctx, w * (tx + 0.11), h * 0.75, w * 0.045, w * 0.045);
  }

  // Body shell.
  const bodyGrad = ctx.createLinearGradient(0, h * 0.3, 0, h * 0.95);
  bodyGrad.addColorStop(0, kart.body);
  bodyGrad.addColorStop(1, shade(kart.body, -38));
  ctx.fillStyle = bodyGrad;
  rr(ctx, w * 0.14, h * 0.42, w * 0.72, h * 0.52, w * 0.16);
  ctx.fill();
  // Racing stripe down the middle.
  ctx.fillStyle = kart.trim;
  rr(ctx, w * 0.44, h * 0.42, w * 0.12, h * 0.52, w * 0.05);
  ctx.fill();
  // Rear bumper + exhaust pipes.
  ctx.fillStyle = "#2b2d42";
  rr(ctx, w * 0.18, h * 0.84, w * 0.64, h * 0.10, w * 0.04);
  ctx.fill();
  ctx.fillStyle = "#8d99ae";
  for (const ex of [0.30, 0.70]) ellipse(ctx, w * ex, h * 0.89, w * 0.045, h * 0.035);

  // Spoiler on two struts.
  ctx.fillStyle = shade(kart.body, -22);
  ctx.fillRect(w * 0.26, h * 0.30, w * 0.05, h * 0.16);
  ctx.fillRect(w * 0.69, h * 0.30, w * 0.05, h * 0.16);
  ctx.fillStyle = kart.trim;
  rr(ctx, w * 0.08, h * 0.20, w * 0.84, h * 0.13, w * 0.06);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  rr(ctx, w * 0.08, h * 0.20, w * 0.84, h * 0.045, w * 0.02);
  ctx.fill();

  // Driver: suit shoulders, arms to the wheel, big round helmet.
  ctx.fillStyle = shade(kart.body, 18);
  ellipse(ctx, w * 0.5, h * 0.44, w * 0.20, h * 0.17);
  ctx.strokeStyle = shade(kart.body, 18);
  ctx.lineWidth = w * 0.075;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(w * 0.36, h * 0.42); ctx.lineTo(w * 0.30, h * 0.30);
  ctx.moveTo(w * 0.64, h * 0.42); ctx.lineTo(w * 0.70, h * 0.30);
  ctx.stroke();
  const helmGrad = ctx.createRadialGradient(w * 0.42, h * 0.10, w * 0.04, w * 0.5, h * 0.22, w * 0.24);
  helmGrad.addColorStop(0, "#ffffff");
  helmGrad.addColorStop(0.35, kart.helmet);
  helmGrad.addColorStop(1, shade(kart.helmet.startsWith("#") ? kart.helmet : "#cccccc", -30));
  ctx.fillStyle = helmGrad;
  ellipse(ctx, w * 0.5, h * 0.22, w * 0.185, h * 0.20);
  // Helmet stripe + visor hint at the back.
  ctx.fillStyle = kart.body;
  rr(ctx, w * 0.455, h * 0.025, w * 0.09, h * 0.30, w * 0.04);
  ctx.fill();
  ctx.fillStyle = "rgba(20,20,40,0.55)";
  rr(ctx, w * 0.36, h * 0.30, w * 0.28, h * 0.055, w * 0.03);
  ctx.fill();

  ctx.restore();

  // Coco shield bubble / bay-star sparkle ring, drawn unrotated.
  if (kart.shield) {
    ctx.save();
    ctx.strokeStyle = "rgba(140,240,255,0.9)";
    ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.fillStyle = "rgba(140,240,255,0.13)";
    ctx.beginPath();
    ctx.ellipse(x, y - h * 0.45, w * 0.62, h * 0.62, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  if (kart.star > 0) {
    ctx.save();
    ctx.fillStyle = "#ffe45e";
    for (let i = 0; i < 6; i++) {
      const a = time * 4 + (i / 6) * Math.PI * 2;
      const sx = x + Math.cos(a) * w * 0.62;
      const sy = y - h * 0.45 + Math.sin(a) * h * 0.55;
      star4(ctx, sx, sy, w * 0.055);
    }
    ctx.restore();
  }
}

function star4(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? r : r * 0.38;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

// Lighten/darken a #rrggbb colour by `amt` per channel.
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp((n >> 16) + amt), g = clamp(((n >> 8) & 0xff) + amt), b = clamp((n & 0xff) + amt);
  return `rgb(${r},${g},${b})`;
}

// --- Roadside scenery -------------------------------------------------------
export function drawScenery(ctx, type, x, y, w, time = 0) {
  switch (type) {
    case "palm": {
      const h = w * 1.9;
      shadow(ctx, x, y, w * 0.7);
      ctx.strokeStyle = "#8a5a33";
      ctx.lineWidth = w * 0.10;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + w * 0.10, y - h * 0.55, x + w * 0.30, y - h * 0.92);
      ctx.stroke();
      const topX = x + w * 0.30, topY = y - h * 0.92;
      const sway = Math.sin(time * 1.4 + x * 0.01) * w * 0.03;
      ctx.strokeStyle = "#2e9e5b";
      ctx.lineWidth = w * 0.075;
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.08 + i * 0.15);
        const ex = topX + Math.cos(a) * w * 0.85 + sway;
        const ey = topY - Math.sin(a) * w * 0.42 + w * 0.30;
        ctx.beginPath();
        ctx.moveTo(topX, topY);
        ctx.quadraticCurveTo(topX + Math.cos(a) * w * 0.55, topY - Math.sin(a) * w * 0.5, ex, ey);
        ctx.stroke();
      }
      ctx.fillStyle = "#6b4423";
      ellipse(ctx, topX - w * 0.08, topY + w * 0.06, w * 0.09, w * 0.09);
      ellipse(ctx, topX + w * 0.10, topY + w * 0.08, w * 0.08, w * 0.08);
      break;
    }
    case "hut": {
      const h = w * 0.95;
      shadow(ctx, x, y, w);
      ctx.fillStyle = "#c98d54";
      ctx.fillRect(x - w * 0.42, y - h * 0.62, w * 0.84, h * 0.62);
      ctx.fillStyle = "#7c4a21";
      ctx.beginPath();
      ctx.moveTo(x - w * 0.58, y - h * 0.60);
      ctx.lineTo(x, y - h);
      ctx.lineTo(x + w * 0.58, y - h * 0.60);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#4a2c14";
      ctx.fillRect(x - w * 0.13, y - h * 0.44, w * 0.26, h * 0.44);
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(x - w * 0.34, y - h * 0.48, w * 0.14, h * 0.16);
      ctx.fillRect(x + w * 0.20, y - h * 0.48, w * 0.14, h * 0.16);
      break;
    }
    case "sign": {
      const h = w * 1.15;
      shadow(ctx, x, y, w * 0.5);
      ctx.fillStyle = "#6b4423";
      ctx.fillRect(x - w * 0.045, y - h * 0.8, w * 0.09, h * 0.8);
      ctx.fillStyle = "#ff8c42";
      rr(ctx, x - w * 0.5, y - h, w, h * 0.34, w * 0.08);
      ctx.fill();
      ctx.strokeStyle = "#fff3df";
      ctx.lineWidth = w * 0.05;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.30, y - h * 0.83);
      ctx.lineTo(x + w * 0.18, y - h * 0.83);
      ctx.moveTo(x + w * 0.02, y - h * 0.93);
      ctx.lineTo(x + w * 0.30, y - h * 0.83);
      ctx.lineTo(x + w * 0.02, y - h * 0.73);
      ctx.stroke();
      break;
    }
    case "rock": {
      shadow(ctx, x, y, w);
      ctx.fillStyle = "#8d8fa3";
      ctx.beginPath();
      ctx.moveTo(x - w * 0.5, y);
      ctx.lineTo(x - w * 0.28, y - w * 0.55);
      ctx.lineTo(x + w * 0.12, y - w * 0.72);
      ctx.lineTo(x + w * 0.5, y - w * 0.28);
      ctx.lineTo(x + w * 0.5, y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#a9abc0";
      ctx.beginPath();
      ctx.moveTo(x - w * 0.28, y - w * 0.55);
      ctx.lineTo(x + w * 0.12, y - w * 0.72);
      ctx.lineTo(x + w * 0.2, y - w * 0.3);
      ctx.lineTo(x - w * 0.05, y - w * 0.25);
      ctx.closePath(); ctx.fill();
      break;
    }
    case "lamp": {
      const h = w * 1.7;
      shadow(ctx, x, y, w * 0.4);
      ctx.strokeStyle = "#3a2b4f";
      ctx.lineWidth = w * 0.07;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x, y - h);
      ctx.stroke();
      const glow = ctx.createRadialGradient(x, y - h, 1, x, y - h, w * 0.55);
      glow.addColorStop(0, "rgba(255,214,120,0.95)");
      glow.addColorStop(0.35, "rgba(255,170,80,0.45)");
      glow.addColorStop(1, "rgba(255,170,80,0)");
      ctx.fillStyle = glow;
      ellipse(ctx, x, y - h, w * 0.55, w * 0.55);
      ctx.fillStyle = "#ffe9b8";
      ellipse(ctx, x, y - h, w * 0.13, w * 0.13);
      break;
    }
    default: { // bush
      shadow(ctx, x, y, w);
      ctx.fillStyle = "#1f7a4d";
      ellipse(ctx, x - w * 0.26, y - w * 0.20, w * 0.30, w * 0.24);
      ellipse(ctx, x + w * 0.24, y - w * 0.18, w * 0.28, w * 0.22);
      ctx.fillStyle = "#2e9e5b";
      ellipse(ctx, x, y - w * 0.34, w * 0.34, w * 0.27);
      ctx.fillStyle = "#ff8fab";
      for (const [fx, fy] of [[-0.2, -0.4], [0.15, -0.5], [0.3, -0.25], [-0.05, -0.28]])
        ellipse(ctx, x + w * fx, y + w * fy, w * 0.045, w * 0.045);
    }
  }
}

// Floating item crate: a glowing papaya-orange cube with a "?" that bobs
// and spins slowly so it reads instantly at speed.
export function drawCrate(ctx, x, y, w, time = 0) {
  const bob = Math.sin(time * 3 + x * 0.02) * w * 0.10;
  const cy = y - w * 0.55 + bob;
  shadow(ctx, x, y, w * 0.8);
  const glow = ctx.createRadialGradient(x, cy, 1, x, cy, w * 0.95);
  glow.addColorStop(0, "rgba(255,190,90,0.55)");
  glow.addColorStop(1, "rgba(255,190,90,0)");
  ctx.fillStyle = glow;
  ellipse(ctx, x, cy, w * 0.95, w * 0.95);
  const squash = 0.82 + Math.abs(Math.sin(time * 2.2 + x * 0.01)) * 0.18;
  ctx.save();
  ctx.translate(x, cy);
  ctx.scale(squash, 1);
  const grad = ctx.createLinearGradient(0, -w / 2, 0, w / 2);
  grad.addColorStop(0, "#ffb703");
  grad.addColorStop(1, "#fb6f1d");
  ctx.fillStyle = grad;
  rr(ctx, -w / 2, -w / 2, w, w, w * 0.16);
  ctx.fill();
  ctx.strokeStyle = "#fff3df";
  ctx.lineWidth = w * 0.07;
  rr(ctx, -w / 2 + w * 0.07, -w / 2 + w * 0.07, w * 0.86, w * 0.86, w * 0.12);
  ctx.stroke();
  ctx.fillStyle = "#7c2d12";
  ctx.font = `900 ${w * 0.62}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("?", 0, w * 0.03);
  ctx.restore();
}

export function drawPeel(ctx, x, y, w) {
  shadow(ctx, x, y, w * 0.8);
  ctx.fillStyle = "#ffb703";
  for (const a of [-0.9, -0.3, 0.3, 0.9]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0, -w * 0.22, w * 0.13, w * 0.30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#fb8500";
  ellipse(ctx, x, y - w * 0.06, w * 0.16, w * 0.10);
}

export function drawRocket(ctx, x, y, w, time = 0) {
  const cy = y - w * 0.45 + Math.sin(time * 9) * w * 0.05;
  shadow(ctx, x, y, w * 0.7);
  // Flame trail.
  const fl = w * (0.7 + Math.random() * 0.4);
  const grad = ctx.createLinearGradient(0, cy, 0, cy + fl);
  grad.addColorStop(0, "#fff3b0");
  grad.addColorStop(0.5, "#ff9e00");
  grad.addColorStop(1, "rgba(255,60,40,0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.16, cy + w * 0.28);
  ctx.lineTo(x, cy + fl);
  ctx.lineTo(x + w * 0.16, cy + w * 0.28);
  ctx.closePath(); ctx.fill();
  // Papaya body, nose up (flying away from camera).
  const body = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  body.addColorStop(0, "#fb6f1d");
  body.addColorStop(0.5, "#ffb703");
  body.addColorStop(1, "#e85d04");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(x, cy - w * 0.62);
  ctx.quadraticCurveTo(x + w * 0.34, cy - w * 0.1, x + w * 0.26, cy + w * 0.34);
  ctx.lineTo(x - w * 0.26, cy + w * 0.34);
  ctx.quadraticCurveTo(x - w * 0.34, cy - w * 0.1, x, cy - w * 0.62);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#2e9e5b";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + s * w * 0.22, cy + w * 0.05);
    ctx.lineTo(x + s * w * 0.52, cy + w * 0.42);
    ctx.lineTo(x + s * w * 0.20, cy + w * 0.38);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#fff3df";
  ellipse(ctx, x, cy - w * 0.12, w * 0.11, w * 0.14);
}
