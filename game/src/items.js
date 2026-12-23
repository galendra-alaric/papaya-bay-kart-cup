// Item crates and the five tropical tricks inside them.
// What you pull depends on where you are running: leaders get defensive
// gear, the back of the pack gets the fireworks. That keeps every place
// in the field worth fighting for.

export const ITEMS = {
  chili:  { id: "chili",  name: "Chili Boost",  icon: "🌶", blurb: "A fiery burst of speed" },
  peel:   { id: "peel",   name: "Mango Peel",   icon: "🥭", blurb: "Drop it and watch them slip" },
  shield: { id: "shield", name: "Coco Shield",  icon: "🥥", blurb: "Blocks one hit" },
  rocket: { id: "rocket", name: "Papaya Rocket", icon: "🚀", blurb: "Homes in on the kart ahead" },
  star:   { id: "star",   name: "Bay Star",     icon: "⭐", blurb: "Invincible, and quick" },
};

// Weights per position band: [1st-2nd, 3rd-5th, 6th-8th]
const TABLE = {
  chili:  [34, 30, 22],
  peel:   [30, 22, 10],
  shield: [26, 22, 12],
  rocket: [10, 22, 32],
  star:   [0,   4, 24],
};

export function rollItem(position) {
  const band = position <= 2 ? 0 : position <= 5 ? 1 : 2;
  let total = 0;
  for (const id of Object.keys(TABLE)) total += TABLE[id][band];
  let roll = Math.random() * total;
  for (const id of Object.keys(TABLE)) {
    roll -= TABLE[id][band];
    if (roll <= 0) return ITEMS[id];
  }
  return ITEMS.chili;
}

// Apply a hit to a kart. Returns "blocked" | "spun" | "immune" so the
// caller can play the right sound and message.
export function hitKart(kart, source) {
  if (kart.star > 0) return "immune";
  if (kart.shield) {
    kart.shield = false;
    return "blocked";
  }
  if (kart.spin <= 0) {
    kart.spin = 1.6;
    kart.boost = 0;
  }
  void source;
  return "spun";
}

// Use the held item. `world` carries the shared race state: hazards
// (dropped peels), projectiles (rockets) and a message callback.
// Returns a short event tag for sound/HUD feedback.
export function useItem(kart, world) {
  if (!kart.item || kart.spin > 0) return null;
  const item = kart.item;
  kart.item = null;

  switch (item.id) {
    case "chili":
      kart.boost = Math.max(kart.boost, 1.8);
      return "boost";
    case "shield":
      kart.shield = true;
      return "shield";
    case "star":
      kart.star = 6;
      kart.boost = Math.max(kart.boost, 2.2);
      return "star";
    case "peel":
      world.hazards.push({
        type: "peel",
        dist: kart.dist - 260,
        x: kart.x,
        owner: kart,
        life: 25,
      });
      return "drop";
    case "rocket": {
      // Lock onto the nearest kart still ahead of the shooter.
      let target = null, best = Infinity;
      for (const other of world.karts) {
        if (other === kart || other.finished) continue;
        const gap = other.dist - kart.dist;
        if (gap > 0 && gap < best) { best = gap; target = other; }
      }
      world.projectiles.push({
        type: "rocket",
        dist: kart.dist + 200,
        x: kart.x,
        speed: 0, // filled by caller with MAX_SPEED-relative pace
        owner: kart,
        target,
        life: 6,
      });
      return "rocket";
    }
    default:
      return null;
  }
}

// Advance hazards and projectiles; resolve contacts with karts.
// `onEvent(kind, kart)` lets main.js play sounds and show messages.
export function updateWorld(world, dt, maxSpeed, onEvent) {
  for (const hz of world.hazards) hz.life -= dt;
  world.hazards = world.hazards.filter(hz => hz.life > 0);

  for (const hz of world.hazards) {
    for (const kart of world.karts) {
      if (kart === hz.owner && kart.dist - hz.dist < 900) continue; // grace
      if (Math.abs(kart.dist - hz.dist) < 130 && Math.abs(kart.x - hz.x) < 0.30
          && kart.speed > maxSpeed * 0.15) {
        hz.life = 0;
        onEvent("peel-hit", kart, hitKart(kart, "peel"));
        break;
      }
    }
  }
  world.hazards = world.hazards.filter(hz => hz.life > 0);

  for (const pr of world.projectiles) {
    pr.life -= dt;
    pr.speed = maxSpeed * 1.55;
    pr.dist += pr.speed * dt;
    if (pr.target && !pr.target.finished) {
      // Steer toward the target's line as it closes in.
      pr.x += Math.max(-dt * 2.4, Math.min(dt * 2.4, pr.target.x - pr.x));
      if (pr.dist >= pr.target.dist - 120) {
        pr.life = 0;
        onEvent("rocket-hit", pr.target, hitKart(pr.target, "rocket"));
      }
    } else if (pr.life <= 0) {
      onEvent("rocket-fizzle", pr.owner, null);
    }
  }
  world.projectiles = world.projectiles.filter(pr => pr.life > 0);
}
