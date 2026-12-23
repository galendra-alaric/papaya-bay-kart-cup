// Keyboard + touch input, normalised into one small state object.
//   Steer:  Arrow Left/Right or A/D
//   Gas:    Arrow Up or W        Brake/reverse: Arrow Down or S
//   Drift:  hold Shift while steering, release for a mini-boost
//   Item:   Space or X           Start/confirm: Enter
//   Pause:  P                    Mute: M

const KEYMAP = {
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  ArrowUp: "gas", KeyW: "gas",
  ArrowDown: "brake", KeyS: "brake",
  ShiftLeft: "drift", ShiftRight: "drift",
  Space: "item", KeyX: "item",
  Enter: "confirm",
  KeyP: "pause",
  KeyM: "mute",
};

export function createInput(onPress) {
  const state = {
    left: false, right: false, gas: false, brake: false,
    drift: false, item: false, confirm: false,
  };

  const set = (name, down) => {
    if (!(name in state)) {
      if (down) onPress(name); // pause / mute are edge-triggered
      return;
    }
    if (down && !state[name]) onPress(name);
    state[name] = down;
  };

  window.addEventListener("keydown", (e) => {
    const name = KEYMAP[e.code];
    if (!name) return;
    e.preventDefault();
    if (!e.repeat) set(name, true);
  });
  window.addEventListener("keyup", (e) => {
    const name = KEYMAP[e.code];
    if (!name) return;
    e.preventDefault();
    set(name, false);
  });
  window.addEventListener("blur", () => {
    for (const k of Object.keys(state)) state[k] = false;
  });

  // On-screen buttons (shown only on touch devices via CSS).
  document.querySelectorAll("#touch .tbtn").forEach((btn) => {
    const name = btn.dataset.key;
    const down = (e) => { e.preventDefault(); set(name, true); };
    const up = (e) => { e.preventDefault(); set(name, false); };
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointerleave", up);
    btn.addEventListener("pointercancel", up);
  });

  return state;
}
