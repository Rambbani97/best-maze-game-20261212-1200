// The six atlas pages: size, generator style, hazards and a visual theme
// each. Themes differ in palette and in the decoration the renderer draws.

export const LEVELS = [
  {
    name: '1 · The Stone Gate', w: 15, h: 11, style: 'perfect', seed: 1201,
    keys: 1, stars: 5, chasers: 0, patrols: 0, wells: 2, cracked: 0, oneways: 0, par: 55,
    theme: { bg: '#141b3d', floorA: '#3d4a7a', floorB: '#46538a', rug: '#7a2e4d', wall: '#5b6690', wallTop: '#8d99c4', trim: '#e8b64c', accent: '#37e0c8', decor: 'torches' },
  },
  {
    name: '2 · Night Garden', w: 19, h: 13, style: 'braided', seed: 2202,
    keys: 1, stars: 6, chasers: 1, patrols: 1, wells: 2, cracked: 4, oneways: 0, par: 80,
    theme: { bg: '#0d2030', floorA: '#27503c', floorB: '#2e5c46', rug: '#8a6d1f', wall: '#3f6b52', wallTop: '#6fae86', trim: '#ffd76a', accent: '#4df0d2', decor: 'vines' },
  },
  {
    name: '3 · The Old Library', w: 23, h: 15, style: 'rooms', seed: 3303,
    keys: 2, stars: 7, chasers: 1, patrols: 1, wells: 3, cracked: 5, oneways: 2, par: 110,
    theme: { bg: '#241332', floorA: '#5a3d2e', floorB: '#684734', rug: '#274a7a', wall: '#7a5a3a', wallTop: '#b08a54', trim: '#f2c14e', accent: '#5ee8ff', decor: 'runes' },
  },
  {
    name: '4 · Underground River', w: 25, h: 17, style: 'braided', seed: 4404,
    keys: 2, stars: 8, chasers: 2, patrols: 1, wells: 3, cracked: 7, oneways: 3, par: 140,
    theme: { bg: '#0a1e38', floorA: '#274b6e', floorB: '#2f5980', rug: '#0f7a6e', wall: '#3d6b96', wallTop: '#6ea3cc', trim: '#ffd76a', accent: '#59f2ff', decor: 'water' },
  },
  {
    name: '5 · The Lantern Tower', w: 29, h: 19, style: 'rooms', seed: 5505,
    keys: 2, stars: 9, chasers: 2, patrols: 2, wells: 3, cracked: 9, oneways: 4, par: 175,
    theme: { bg: '#2b1030', floorA: '#5c2e52', floorB: '#6a3860', rug: '#b8860b', wall: '#7d4a72', wallTop: '#b57fa8', trim: '#ffc94d', accent: '#6ef2d8', decor: 'crystals' },
  },
  {
    name: '6 · The Final Atlas', w: 33, h: 21, style: 'braided', seed: 6606,
    keys: 2, stars: 10, chasers: 3, patrols: 2, wells: 4, cracked: 12, oneways: 5, par: 220,
    theme: { bg: '#101038', floorA: '#33336e', floorB: '#3d3d80', rug: '#8a2e5a', wall: '#5656a0', wallTop: '#8f8fd0', trim: '#ffe066', accent: '#54ffe0', decor: 'stars' },
  },
];

export function dailyLevel(seed) {
  return {
    name: 'Daily Atlas', w: 25, h: 17, style: 'braided', seed,
    keys: 2, stars: 8, chasers: 2, patrols: 1, wells: 3, cracked: 6, oneways: 3, par: 150,
    theme: LEVELS[3].theme,
  };
}

// Colourblind-friendly overrides: blue/orange separation plus shape cues.
export const COLOURBLIND = {
  trim: '#ffb000', accent: '#56b4e9', rug: '#0072b2', enemyEye: '#ffffff', key: '#ffb000',
};
