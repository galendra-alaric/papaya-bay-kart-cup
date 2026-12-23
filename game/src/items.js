// Items of the Bay: every crate rolls one, weighted by race position
// so a kart at the back gets the comeback tools.
export const ITEMS = {
  chili:  { label: 'CHILI BOOST', icon: '🌶', blurb: 'A mouthful of fire. Hold on!' },
  peel:   { label: 'MANGO PEEL',  icon: '🥭', blurb: 'Dropped behind you. Slippery!' },
  shield: { label: 'COCO SHIELD', icon: '🥥', blurb: 'One hit bounces off.' },
  rocket: { label: 'PAPAYA ROCKET', icon: '🚀', blurb: 'Homes on the kart ahead.' },
  star:   { label: 'BAY STAR',    icon: '⭐', blurb: 'Invincible, and fast.' },
};

export function rollItem(place, rand = Math.random) {
  const table = place <= 2
    ? ['peel', 'peel', 'shield', 'chili']
    : place <= 5
      ? ['chili', 'peel', 'shield', 'rocket']
      : ['chili', 'rocket', 'star', 'chili'];
  return table[Math.floor(rand() * table.length)];
}
