// Keyboard, mouse and touch all feed one small key state.
export const keys = { left: false, right: false, up: false, down: false, drift: false, item: false };
let itemQueued = false;

const MAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ShiftLeft: 'drift', ShiftRight: 'drift', Space: 'item', KeyE: 'item',
};

export function bindInput(canvas, onFirstGesture) {
  addEventListener('keydown', e => {
    const k = MAP[e.code];
    if (k) { keys[k] = true; if (k === 'item') itemQueued = true; e.preventDefault(); }
    onFirstGesture();
  });
  addEventListener('keyup', e => { const k = MAP[e.code]; if (k) keys[k] = false; });
  // mouse: hold left/right half to steer, click centre for the item
  let mouseSteer = null;
  canvas.addEventListener('pointerdown', e => {
    onFirstGesture();
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    if (x < 0.42) { mouseSteer = 'left'; keys.left = true; }
    else if (x > 0.58) { mouseSteer = 'right'; keys.right = true; }
    else itemQueued = true;
    keys.up = true;
  });
  addEventListener('pointerup', () => {
    if (mouseSteer) keys[mouseSteer] = false;
    mouseSteer = null; keys.up = false;
  });
  for (const btn of document.querySelectorAll('#touch button')) {
    const k = btn.dataset.key;
    btn.addEventListener('pointerdown', e => {
      e.preventDefault(); onFirstGesture();
      if (k === 'item') itemQueued = true; else keys[k] = true;
    });
    btn.addEventListener('pointerup', () => { if (k !== 'item') keys[k] = false; });
  }
}

export function takeItemPress() {
  const was = itemQueued;
  itemQueued = false;
  return was;
}
