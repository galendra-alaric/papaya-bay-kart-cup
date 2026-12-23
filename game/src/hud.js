// Race HUD: lap counter, position, held item, speed, minimap and
// the live standings tower — everything readable at a glance.
import { ITEMS } from './items.js';

const W = 1280, H = 720;
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(26,12,46,0.72)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,160,0.55)'; ctx.lineWidth = 2; ctx.stroke();
}
const fmtTime = t => {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
};

export function drawHud(ctx, st) {
  const p = st.player;
  ctx.textBaseline = 'middle';
  // lap + position, top left
  panel(ctx, 22, 20, 252, 104);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd98a'; ctx.font = '800 19px Verdana';
  ctx.fillText('LAP', 42, 48);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 52px Verdana';
  ctx.fillText(`${Math.min(p.lap, 3)}/3`, 104, 52);
  ctx.fillStyle = '#ffd98a'; ctx.font = '800 19px Verdana';
  ctx.fillText('POS', 42, 98);
  ctx.fillStyle = '#7dffcb'; ctx.font = '900 40px Verdana';
  ctx.fillText(`${st.place}/8`, 104, 100);
  ctx.fillStyle = '#fff3d6'; ctx.font = '700 17px Verdana';
  ctx.fillText(fmtTime(st.raceTime), 188, 100);
  // held item, top right
  panel(ctx, W - 196, 20, 174, 104);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98a'; ctx.font = '800 16px Verdana';
  ctx.fillText('ITEM · SPACE', W - 109, 42);
  if (st.roulette > 0) {
    const icons = Object.values(ITEMS).map(i => i.icon);
    ctx.font = '52px serif';
    ctx.fillText(icons[Math.floor(st.time * 14) % icons.length], W - 109, 86);
  } else if (p.item) {
    ctx.font = '48px serif';
    ctx.fillText(ITEMS[p.item].icon, W - 140, 86);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 16px Verdana';
    ctx.fillText(ITEMS[p.item].label.split(' ')[0], W - 76, 78);
    ctx.fillText(ITEMS[p.item].label.split(' ')[1] || '', W - 76, 100);
  } else {
    ctx.fillStyle = 'rgba(255,243,214,0.5)'; ctx.font = '900 34px Verdana';
    ctx.fillText('—', W - 109, 84);
  }
  // standings tower, right side
  panel(ctx, W - 196, 140, 174, 8 * 27 + 18);
  ctx.textAlign = 'left'; ctx.font = '800 16px Verdana';
  st.standings.forEach((r, i) => {
    const y = 140 + 24 + i * 27;
    if (r.isPlayer) {
      ctx.fillStyle = 'rgba(255,207,63,0.28)';
      ctx.beginPath(); ctx.roundRect(W - 188, y - 12, 158, 24, 8); ctx.fill();
    }
    ctx.fillStyle = r.body;
    ctx.beginPath(); ctx.arc(W - 172, y, 8, 0, 7); ctx.fill();
    ctx.fillStyle = r.isPlayer ? '#ffe9a8' : '#fff3d6';
    ctx.fillText(`${i + 1} ${r.name}${r.finished ? ' 🏁' : ''}`, W - 156, y + 1);
  });
  // speedometer, bottom right
  const kmh = Math.round(p.speed / 3400 * 132);
  panel(ctx, W - 230, H - 118, 208, 96);
  ctx.textAlign = 'right';
  ctx.fillStyle = p.boost > 0 ? '#8cdcff' : '#ffffff';
  ctx.font = '900 54px Verdana';
  ctx.fillText(String(kmh), W - 96, H - 78);
  ctx.fillStyle = '#ffd98a'; ctx.font = '800 17px Verdana';
  ctx.fillText('km/h', W - 42, H - 62);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.roundRect(W - 210, H - 44, 168, 12, 6); ctx.fill();
  ctx.fillStyle = p.boost > 0 ? '#54c8ff' : '#ff9e3d';
  ctx.beginPath();
  ctx.roundRect(W - 210, H - 44, 168 * Math.min(1, p.speed / 4600), 12, 6); ctx.fill();
  if (p.drifting) {
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffd54f'; ctx.font = '900 24px Verdana';
    ctx.fillText('DRIFT!', W / 2, H - 262);
  }
  drawMinimap(ctx, st);
  if (st.toast && st.time < st.toastUntil) {
    ctx.textAlign = 'center';
    ctx.font = '900 30px Verdana';
    ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(30,12,50,0.9)';
    ctx.strokeText(st.toast, W / 2, 158);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(st.toast, W / 2, 158);
  }
}

function drawMinimap(ctx, st) {
  const cx = 112, cy = H - 112, rx = 82, ry = 66;
  panel(ctx, 18, H - 196, 188, 174);
  ctx.strokeStyle = 'rgba(255,243,214,0.85)'; ctx.lineWidth = 7;
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const t = i / 60 * Math.PI * 2;
    const wob = 1 + 0.16 * Math.sin(t * 3 + 1);
    const x = cx + Math.cos(t) * rx * wob * 0.92;
    const y = cy + Math.sin(t) * ry * wob;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath(); ctx.stroke();
  const len = st.segs.length * 200;
  for (const r of st.racers) {
    const t = (((r.z % len) + len) % len) / len * Math.PI * 2 - Math.PI / 2;
    const wob = 1 + 0.16 * Math.sin((t + Math.PI / 2) * 3 + 1);
    const x = cx + Math.cos(t) * rx * wob * 0.92;
    const y = cy + Math.sin(t) * ry * wob;
    ctx.fillStyle = r.body;
    ctx.strokeStyle = r.isPlayer ? '#ffffff' : 'rgba(30,12,50,0.8)';
    ctx.lineWidth = r.isPlayer ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(x, y, r.isPlayer ? 8 : 6, 0, 7); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#ffd98a'; ctx.font = '800 14px Verdana'; ctx.textAlign = 'center';
  ctx.fillText('PAPAYA BAY', cx, H - 36);
}

export function drawBanner(ctx, text, sub) {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 92px Verdana';
  ctx.lineWidth = 16; ctx.strokeStyle = 'rgba(30,12,50,0.92)';
  ctx.strokeText(text, W / 2, H * 0.36);
  const g = ctx.createLinearGradient(0, H * 0.36 - 50, 0, H * 0.36 + 50);
  g.addColorStop(0, '#fff3b0'); g.addColorStop(0.55, '#ffb03a'); g.addColorStop(1, '#e2492f');
  ctx.fillStyle = g;
  ctx.fillText(text, W / 2, H * 0.36);
  if (sub) {
    ctx.font = '800 27px Verdana';
    ctx.lineWidth = 8; ctx.strokeText(sub, W / 2, H * 0.36 + 72);
    ctx.fillStyle = '#fff3d6'; ctx.fillText(sub, W / 2, H * 0.36 + 72);
  }
}

export function drawTitle(ctx, st) {
  ctx.fillStyle = 'rgba(24,8,44,0.42)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 96px Verdana';
  ctx.lineWidth = 18; ctx.strokeStyle = 'rgba(30,12,50,0.95)';
  ctx.strokeText('PAPAYA BAY', W / 2, 150);
  const g = ctx.createLinearGradient(0, 100, 0, 200);
  g.addColorStop(0, '#fff3b0'); g.addColorStop(0.55, '#ffb03a'); g.addColorStop(1, '#e2492f');
  ctx.fillStyle = g; ctx.fillText('PAPAYA BAY', W / 2, 150);
  ctx.font = '900 54px Verdana';
  ctx.lineWidth = 12; ctx.strokeText('KART CUP', W / 2, 228);
  ctx.fillStyle = '#7dffcb'; ctx.fillText('KART CUP', W / 2, 228);
  ctx.font = '800 25px Verdana'; ctx.fillStyle = '#fff3d6';
  ctx.fillText('8 karts · 3 laps · chili boosts, mango peels & one hidden shortcut', W / 2, 292);
  const pulse = 0.75 + Math.sin(st.time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.font = '900 36px Verdana'; ctx.fillStyle = '#ffe9a8';
  ctx.fillText('PRESS ENTER OR CLICK TO RACE', W / 2, 560);
  ctx.globalAlpha = 1;
  ctx.font = '700 21px Verdana'; ctx.fillStyle = 'rgba(255,243,214,0.9)';
  ctx.fillText('↑ / W gas · ← → steer · SHIFT drift for a mini-boost · SPACE use item', W / 2, 612);
  ctx.fillText('Mouse: hold a side to steer, click the middle for your item', W / 2, 646);
}

export function drawResults(ctx, st) {
  ctx.fillStyle = 'rgba(24,8,44,0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 300, 92, 600, 500);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 58px Verdana'; ctx.fillStyle = '#ffe9a8';
  const place = st.place;
  ctx.fillText(place === 1 ? '🏆 YOU WIN!' : `FINISHED ${place}${['st','nd','rd'][place - 1] || 'th'}`, W / 2, 152);
  ctx.font = '800 24px Verdana'; ctx.fillStyle = '#fff3d6';
  ctx.fillText(`Your time ${fmtTime(st.raceTime)} · best lap ${st.bestLap ? fmtTime(st.bestLap) : '—'}`, W / 2, 202);
  ctx.textAlign = 'left'; ctx.font = '800 24px Verdana';
  st.standings.forEach((r, i) => {
    const y = 252 + i * 38;
    if (r.isPlayer) {
      ctx.fillStyle = 'rgba(255,207,63,0.3)';
      ctx.beginPath(); ctx.roundRect(W / 2 - 262, y - 17, 524, 34, 10); ctx.fill();
    }
    ctx.fillStyle = r.body;
    ctx.beginPath(); ctx.arc(W / 2 - 228, y, 11, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(`${i + 1}.  ${r.name}`, W / 2 - 204, y);
    ctx.textAlign = 'right';
    ctx.fillText(r.finished ? fmtTime(r.finished) : `lap ${Math.min(r.lap, 3)}/3`, W / 2 + 238, y);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center'; ctx.font = '900 27px Verdana'; ctx.fillStyle = '#7dffcb';
  ctx.fillText('PRESS ENTER TO RACE AGAIN', W / 2, 566);
}
