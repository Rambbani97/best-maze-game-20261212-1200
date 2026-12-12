// INKBOUND ATLAS — shared constants, palette and the five level definitions.
// One job: every number the other modules agree on lives here.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// Main maze viewport and the side panel that holds the filling map.
export const VIEW_X = 24;
export const VIEW_Y = 92;
export const VIEW_WIDTH = 850;
export const VIEW_HEIGHT = 550;
export const CELL_PIXELS = 50;
export const VIEW_CELLS_X = 17;
export const VIEW_CELLS_Y = 11;

export const PANEL_X = 894;
export const PANEL_Y = 92;
export const PANEL_WIDTH = 362;
export const MAP_X = 910;
export const MAP_Y = 140;
export const MAP_WIDTH = 330;
export const MAP_HEIGHT = 250;

// Parchment, sepia ink and teal — the exit stays gold so it is always findable.
export const COLORS = {
  parchment: '#f3e5c3',
  parchmentLight: '#f9efd2',
  parchmentDark: '#e3cd9c',
  floorA: '#f6e8c8',
  floorB: '#efdcb2',
  ink: '#3a2415',
  inkSoft: '#5a3d24',
  wall: '#4a2e1a',
  wallTop: '#6b4527',
  teal: '#0f7a6d',
  tealDark: '#0a554c',
  tealBright: '#17b3a0',
  gold: '#f5b81e',
  goldBright: '#ffd94d',
  exitGreen: '#2fae4e',
  danger: '#b5341f',
  wraith: '#241428',
  wraithEye: '#ff5a3c',
  chalk: '#ffffff',
  panel: '#2e1f13',
  panelEdge: '#6b4527',
  hudText: '#fdf3d8',
  hudDim: '#d8c49a',
  mapDark: '#241708',
  mapFloor: '#e9d5a4',
};

// Movement speeds are in maze cells per second.
export const WALK_SPEED = 5.6;
export const SPRINT_SPEED = 9.2;
export const WRAITH_SPEED = 5.95;
export const INK_MAX = 100;
export const INK_SPRINT_DRAIN = 30;
export const INK_REGEN = 3;
export const WRAITH_TIME_PENALTY = 10;
export const REVEAL_RADIUS = 2;

// Directions in a fixed order so every search is deterministic.
export const DIRECTIONS = [
  { name: 'north', dx: 0, dy: -1, wall: 'north', opposite: 'south' },
  { name: 'east', dx: 1, dy: 0, wall: 'east', opposite: 'west' },
  { name: 'south', dx: 0, dy: 1, wall: 'south', opposite: 'north' },
  { name: 'west', dx: -1, dy: 0, wall: 'west', opposite: 'east' },
];

// Five levels: each one is larger and changes character for a stated reason.
// kind: perfect = pure tree maze, braided = loops, rooms = halls and corridors,
// gates = one-way ink gates, atlas = everything at once.
export const LEVEL_DEFS = [
  {
    name: 'Level 1 · First Ink',
    subtitle: 'A pure tree maze. Learn the map.',
    cols: 15, rows: 11, kind: 'perfect', seed: 1101,
    keysNeeded: 0, crackedTiles: 0, stars: 3, wells: 1,
    wraith: false, parSeconds: 75, parSteps: 90,
  },
  {
    name: 'Level 2 · Looping Margins',
    subtitle: 'Loops open shortcuts. The gate is locked.',
    cols: 19, rows: 13, kind: 'braided', seed: 2202,
    keysNeeded: 1, crackedTiles: 4, stars: 4, wells: 2,
    wraith: false, parSeconds: 110, parSteps: 140,
  },
  {
    name: 'Level 3 · Hall of Charts',
    subtitle: 'Rooms and corridors. The Ink Wraith wakes.',
    cols: 23, rows: 15, kind: 'rooms', seed: 3303,
    keysNeeded: 1, crackedTiles: 6, stars: 5, wells: 2,
    wraith: true, parSeconds: 150, parSteps: 190,
  },
  {
    name: 'Level 4 · One-Way Rivers',
    subtitle: 'Ink gates flow one way only. Plan the route.',
    cols: 25, rows: 17, kind: 'gates', seed: 4404,
    keysNeeded: 2, crackedTiles: 8, stars: 6, wells: 3,
    wraith: true, parSeconds: 190, parSteps: 240,
  },
  {
    name: 'Level 5 · The Compass Tower',
    subtitle: 'The largest atlas. Every danger at once.',
    cols: 29, rows: 19, kind: 'atlas', seed: 5505,
    keysNeeded: 2, crackedTiles: 12, stars: 8, wells: 3,
    wraith: true, parSeconds: 240, parSteps: 320,
  },
];
