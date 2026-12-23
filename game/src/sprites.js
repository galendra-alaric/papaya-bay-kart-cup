// Hand-drawn canvas sprites: karts with drivers, palms, market
// stalls, lanterns and the floating item crates.
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

export function drawKart(ctx, r, cx, groundY, w, time, isPlayer = false) {
  if (w < 4) return;
  const h = w * 0.62;
  ctx.save();
  ctx.translate(cx, groundY);
  if (r.spin > 0) ctx.rotate(Math.sin((1.2 - r.spin) * 14) * 0.5);
  if (r.drifting) ctx.rotate((r.driftDir || 1) * 0.13);
  // shadow
  ctx.fillStyle = 'rgba(20,10,30,0.35)';
  ctx.beginPath(); ctx.ellipse(0, -h * 0.02, w * 0.52, h * 0.09, 0, 0, 7); ctx.fill();
  // rear wheels
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#1c1826';
    rr(ctx, s * w * 0.5 - w * 0.11, -h * 0.34, w * 0.22, h * 0.34, w * 0.07); ctx.fill();
    ctx.fillStyle = '#cfd6e4';
    ctx.beginPath(); ctx.arc(s * w * 0.5, -h * 0.17, w * 0.055, 0, 7); ctx.fill();
    ctx.fillStyle = r.trim;
    ctx.beginPath(); ctx.arc(s * w * 0.5, -h * 0.17, w * 0.028, 0, 7); ctx.fill();
  }
  // body shell
  const bg = ctx.createLinearGradient(0, -h * 0.62, 0, 0);
  bg.addColorStop(0, r.body); bg.addColorStop(1, r.trim);
  ctx.fillStyle = bg;
  rr(ctx, -w * 0.46, -h * 0.58, w * 0.92, h * 0.44, w * 0.16); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  rr(ctx, -w * 0.4, -h * 0.58, w * 0.8, h * 0.1, w * 0.05); ctx.fill();
  // spoiler on two struts
  ctx.fillStyle = r.trim;
  ctx.fillRect(-w * 0.3, -h * 0.82, w * 0.07, h * 0.3);
  ctx.fillRect(w * 0.23, -h * 0.82, w * 0.07, h * 0.3);
  rr(ctx, -w * 0.52, -h * 0.95, w * 1.04, h * 0.15, w * 0.06); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(-w * 0.52, -h * 0.95, w * 1.04, h * 0.04);
  // exhausts
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#8b93a7';
    rr(ctx, s * w * 0.29 - w * 0.045, -h * 0.3, w * 0.09, h * 0.14, w * 0.03); ctx.fill();
    if (r.boost > 0) {
      ctx.fillStyle = 'rgba(120,210,255,0.9)';
      ctx.beginPath();
      ctx.moveTo(s * w * 0.29 - w * 0.05, -h * 0.16);
      ctx.lineTo(s * w * 0.29 + w * 0.05, -h * 0.16);
      ctx.lineTo(s * w * 0.29, h * 0.12 + Math.sin(time * 34 + s) * h * 0.05);
      ctx.closePath(); ctx.fill();
    }
  }
  // driver: suit, arms on the wheel, helmet with visor stripe
  ctx.fillStyle = r.trim;
  rr(ctx, -w * 0.19, -h * 0.86, w * 0.38, h * 0.42, w * 0.12); ctx.fill();
  ctx.strokeStyle = r.skin; ctx.lineWidth = w * 0.07; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-w * 0.16, -h * 0.72); ctx.lineTo(-w * 0.3, -h * 0.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.16, -h * 0.72); ctx.lineTo(w * 0.3, -h * 0.5); ctx.stroke();
  ctx.fillStyle = r.skin;
  ctx.beginPath(); ctx.arc(0, -h * 1.02, w * 0.17, 0, 7); ctx.fill();
  ctx.fillStyle = r.body;
  ctx.beginPath(); ctx.arc(0, -h * 1.06, w * 0.185, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillRect(-w * 0.185, -h * 1.08, w * 0.37, h * 0.05);
  ctx.fillStyle = r.trim;
  ctx.fillRect(-w * 0.045, -h * 1.26, w * 0.09, h * 0.2);
  // number roundel
  ctx.fillStyle = '#fff8ea';
  ctx.beginPath(); ctx.arc(0, -h * 0.36, w * 0.11, 0, 7); ctx.fill();
  ctx.fillStyle = '#2b1a3e';
  ctx.font = `900 ${w * 0.15}px Verdana`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(r.id + 1), 0, -h * 0.35);
  if (r.shield > 0 || r.star > 0) {
    ctx.strokeStyle = r.star > 0 ? 'rgba(255,220,80,0.95)' : 'rgba(150,230,255,0.9)';
    ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.fillStyle = r.star > 0 ? 'rgba(255,220,80,0.16)' : 'rgba(150,230,255,0.14)';
    ctx.beginPath(); ctx.ellipse(0, -h * 0.55, w * 0.62, h * 0.78, 0, 0, 7);
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  if (!isPlayer && w > 46) {
    ctx.font = `800 ${Math.min(19, w * 0.13)}px Verdana`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(30,12,50,0.85)';
    const label = `${r.name} · ${r.lap}/3`;
    ctx.strokeText(label, cx, groundY - h * 1.42);
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(label, cx, groundY - h * 1.42);
  }
}

export function drawCrate(ctx, cx, groundY, size, time) {
  if (size < 5) return;
  const bob = Math.sin(time * 3.2) * size * 0.08;
  const y = groundY - size * 0.75 + bob;
  ctx.save();
  ctx.translate(cx, y);
  ctx.rotate(Math.sin(time * 2.1) * 0.16);
  const g = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
  g.addColorStop(0, '#ffe082'); g.addColorStop(0.5, '#ff9e57'); g.addColorStop(1, '#e2492f');
  ctx.fillStyle = g;
  rr(ctx, -size / 2, -size / 2, size, size, size * 0.18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(1.5, size * 0.05);
  rr(ctx, -size / 2, -size / 2, size, size, size * 0.18); ctx.stroke();
  ctx.fillStyle = '#fff8ea';
  ctx.font = `900 ${size * 0.72}px Verdana`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, size * 0.03);
  ctx.restore();
  ctx.fillStyle = 'rgba(20,10,30,0.3)';
  ctx.beginPath(); ctx.ellipse(cx, groundY, size * 0.42, size * 0.1, 0, 0, 7); ctx.fill();
}

export function drawScenery(ctx, type, cx, groundY, size, clipY) {
  const s = size;
  if (s < 4 || groundY - s > clipY + s) return;
  ctx.save();
  ctx.translate(cx, groundY);
  const u = s / 100;
  if (type === 'palm' || type === 'papaya') {
    ctx.strokeStyle = '#7a4a2e'; ctx.lineWidth = 7 * u; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(10 * u, -55 * u, 22 * u, -105 * u); ctx.stroke();
    ctx.strokeStyle = type === 'palm' ? '#2e9e57' : '#57b93e';
    ctx.lineWidth = 6 * u;
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.08 + i * 0.14);
      ctx.beginPath(); ctx.moveTo(22 * u, -105 * u);
      ctx.quadraticCurveTo(22 * u + Math.cos(a) * 46 * u, -105 * u - Math.sin(a) * 34 * u,
        22 * u + Math.cos(a) * 72 * u, -105 * u - Math.sin(a) * 30 * u + 26 * u);
      ctx.stroke();
    }
    ctx.fillStyle = type === 'palm' ? '#8a5a3b' : '#ffb03a';
    for (const [ox, oy] of [[14, -96], [28, -92], [21, -86]]) {
      ctx.beginPath(); ctx.arc(ox * u, oy * u, 7 * u, 0, 7); ctx.fill();
    }
  } else if (type === 'lantern') {
    ctx.fillStyle = '#4a2c20'; ctx.fillRect(-2.5 * u, -95 * u, 5 * u, 95 * u);
    ctx.fillRect(-2.5 * u, -98 * u, 26 * u, 5 * u);
    const g = ctx.createRadialGradient(20 * u, -78 * u, 2, 20 * u, -78 * u, 30 * u);
    g.addColorStop(0, 'rgba(255,220,140,0.95)'); g.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(20 * u, -78 * u, 30 * u, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd98a'; rr(ctx, 12 * u, -92 * u, 16 * u, 26 * u, 6 * u); ctx.fill();
    ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = 2 * u; ctx.stroke();
  } else if (type === 'stall') {
    ctx.fillStyle = '#9c6642'; ctx.fillRect(-42 * u, -48 * u, 84 * u, 48 * u);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#f6f0e6' : '#e2492f';
      ctx.beginPath();
      ctx.moveTo((-48 + i * 16) * u, -48 * u); ctx.lineTo((-40 + i * 16) * u, -78 * u);
      ctx.lineTo((-24 + i * 16) * u, -78 * u); ctx.lineTo((-32 + i * 16) * u, -48 * u);
      ctx.closePath(); ctx.fill();
    }
    const fruits = ['#ff9e3d', '#7ed957', '#ff5d8f', '#ffd54f', '#b388ff'];
    fruits.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc((-30 + i * 15) * u, -40 * u, 7 * u, 0, 7); ctx.fill();
    });
  } else if (type === 'banner') {
    ctx.fillStyle = '#5a3a26'; ctx.fillRect(-3 * u, -120 * u, 6 * u, 120 * u);
    const cols = ['#ffcf3f', '#ff5d8f', '#3fd0c9', '#7ed957'];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = cols[i];
      ctx.beginPath();
      ctx.moveTo(3 * u, (-118 + i * 20) * u); ctx.lineTo(38 * u, (-108 + i * 20) * u);
      ctx.lineTo(3 * u, (-98 + i * 20) * u); ctx.closePath(); ctx.fill();
    }
  } else if (type === 'sign' || type === 'shortcut-sign') {
    ctx.fillStyle = '#6e4a2f'; ctx.fillRect(-3 * u, -62 * u, 6 * u, 62 * u);
    ctx.fillStyle = type === 'shortcut-sign' ? '#ffcf3f' : '#2e7d6b';
    rr(ctx, -34 * u, -96 * u, 68 * u, 36 * u, 6 * u); ctx.fill();
    ctx.strokeStyle = '#fff8ea'; ctx.lineWidth = 3 * u; ctx.stroke();
    ctx.fillStyle = type === 'shortcut-sign' ? '#7a2d12' : '#fff8ea';
    ctx.font = `900 ${type === 'shortcut-sign' ? 17 : 15}px Verdana`;
    ctx.save(); ctx.scale(u, u);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(type === 'shortcut-sign' ? 'SHORTCUT →' : 'PAPAYA BAY', 0, -78);
    ctx.restore();
  } else if (type === 'umbrella') {
    ctx.strokeStyle = '#f6f0e6'; ctx.lineWidth = 4 * u;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(6 * u, -70 * u); ctx.stroke();
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#ff8a3d' : '#fff3d6';
      ctx.beginPath(); ctx.moveTo(6 * u, -96 * u);
      ctx.arc(6 * u, -70 * u, 52 * u, Math.PI + i * Math.PI / 5, Math.PI + (i + 1) * Math.PI / 5);
      ctx.closePath(); ctx.fill();
    }
  } else if (type === 'flower') {
    for (let i = 0; i < 9; i++) {
      const fx = ((i * 37) % 70 - 35) * u, fy = -((i * 23) % 26) * u;
      ctx.fillStyle = ['#ff5d8f', '#ffd54f', '#ffffff'][i % 3];
      ctx.beginPath(); ctx.arc(fx, fy, 5 * u, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff9e3d';
      ctx.beginPath(); ctx.arc(fx, fy, 2 * u, 0, 7); ctx.fill();
    }
  } else { // rock
    ctx.fillStyle = '#8d8496';
    ctx.beginPath();
    ctx.moveTo(-38 * u, 0); ctx.lineTo(-22 * u, -42 * u); ctx.lineTo(8 * u, -56 * u);
    ctx.lineTo(36 * u, -26 * u); ctx.lineTo(42 * u, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(-22 * u, -42 * u); ctx.lineTo(8 * u, -56 * u); ctx.lineTo(16 * u, -30 * u);
    ctx.lineTo(-8 * u, -22 * u); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
