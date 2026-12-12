// INKBOUND ATLAS — level construction.
// One job: turn a level definition into a playable chart — walls, the
// golden exit gate, keys, cracked tiles, ink wells, compass stars,
// the compass stone and the wraith's haunt.

import { SeededRandom } from './random.js';
import {
  addOneWayGates,
  braidMaze,
  carvePerfectMaze,
  carveRoomsAndCorridors,
  cellKey,
  corridorCells,
  createCellGrid,
  deadEndCells,
  distanceMap,
  farthestCell,
  findPath,
} from './mazegen.js';

export function buildLevel(definition) {
  const rng = new SeededRandom(definition.seed);
  const grid = createCellGrid(definition.cols, definition.rows);

  if (definition.kind === 'rooms' || definition.kind === 'atlas') {
    carveRoomsAndCorridors(grid, rng);
    braidMaze(grid, rng, definition.kind === 'atlas' ? 0.5 : 0.35);
  } else {
    carvePerfectMaze(grid, rng);
    if (definition.kind === 'braided') braidMaze(grid, rng, 0.65);
    if (definition.kind === 'gates') braidMaze(grid, rng, 0.45);
  }

  const start = { x: 0, y: definition.rows - 1 };
  const emptyBlocked = new Set();
  const exitInfo = farthestCell(grid, null, start, emptyBlocked);
  const exit = exitInfo.cell;
  const solution = findPath(grid, null, start, exit, emptyBlocked) || [];

  const distances = distanceMap(grid, null, start, emptyBlocked);
  const taken = new Set([cellKey(start.x, start.y), cellKey(exit.x, exit.y)]);
  const claim = (cell) => {
    taken.add(cellKey(cell.x, cell.y));
    return { x: cell.x, y: cell.y };
  };
  const freeDeadEnds = () =>
    rng.shuffle(deadEndCells(grid).filter((cell) => !taken.has(cellKey(cell.x, cell.y))));
  const freeCellsByDistance = (lowRatio, highRatio) => {
    const maxDistance = Math.max(1, exitInfo.distance);
    return rng.shuffle(
      grid.cells.filter((cell) => {
        if (taken.has(cellKey(cell.x, cell.y))) return false;
        const distance = distances.get(cellKey(cell.x, cell.y));
        if (distance === undefined) return false;
        const ratio = distance / maxDistance;
        return ratio >= lowRatio && ratio <= highRatio;
      }),
    );
  };

  // Keys hide at dead ends, far from the start, so finding one is a detour.
  const keys = [];
  const keyCandidates = freeDeadEnds().sort(
    (a, b) =>
      (distances.get(cellKey(b.x, b.y)) || 0) - (distances.get(cellKey(a.x, a.y)) || 0),
  );
  for (let i = 0; i < definition.keysNeeded && i < keyCandidates.length; i++) {
    const spot = claim(keyCandidates[i]);
    keys.push({ x: spot.x, y: spot.y, taken: false });
  }
  while (keys.length < definition.keysNeeded) {
    const fallback = freeCellsByDistance(0.5, 1)[0];
    if (!fallback) break;
    const spot = claim(fallback);
    keys.push({ x: spot.x, y: spot.y, taken: false });
  }

  // One-way gates come after keys exist, and each gate must keep the
  // exit and every key reachable.
  let gates = new Set();
  if (definition.kind === 'gates' || definition.kind === 'atlas') {
    const mustReach = [exit, ...keys.map((key) => ({ x: key.x, y: key.y }))];
    gates = addOneWayGates(grid, rng, definition.kind === 'atlas' ? 7 : 5, start, mustReach);
  }

  // Compass stars reward exploring dead ends that hold nothing else.
  const stars = [];
  for (const cell of freeDeadEnds()) {
    if (stars.length >= definition.stars) break;
    const spot = claim(cell);
    stars.push({ x: spot.x, y: spot.y, taken: false });
  }
  while (stars.length < definition.stars) {
    const fallback = freeCellsByDistance(0.3, 1)[0];
    if (!fallback) break;
    const spot = claim(fallback);
    stars.push({ x: spot.x, y: spot.y, taken: false });
  }

  // Ink wells sit mid-chart so a sprinting cartographer can refill.
  const wells = [];
  for (const cell of freeCellsByDistance(0.25, 0.8)) {
    if (wells.length >= definition.wells) break;
    wells.push(claim(cell));
  }

  // The compass stone: until it is found, the needle spins wild.
  let compassStone = null;
  const stoneCandidates = freeCellsByDistance(0.2, 0.55);
  if (stoneCandidates.length > 0) {
    const spot = claim(stoneCandidates[0]);
    compassStone = { x: spot.x, y: spot.y, taken: false };
  }

  // Cracked tiles sit on corridors. One only collapses while another
  // route to the exit and to every remaining key still exists.
  const cracked = new Map();
  const crackCandidates = rng.shuffle(
    corridorCells(grid).filter((cell) => !taken.has(cellKey(cell.x, cell.y))),
  );
  for (const cell of crackCandidates) {
    if (cracked.size >= definition.crackedTiles) break;
    cracked.set(cellKey(cell.x, cell.y), { x: cell.x, y: cell.y, collapsed: false, held: false });
  }

  // The wraith haunts the far side of the chart.
  let wraithSpawn = null;
  if (definition.wraith) {
    const farCells = freeCellsByDistance(0.6, 1);
    const spot = farCells.length > 0 ? farCells[0] : exit;
    wraithSpawn = { x: spot.x, y: spot.y };
  }

  return {
    definition,
    grid,
    gates,
    start,
    exit,
    solutionLength: solution.length,
    keys,
    stars,
    wells,
    compassStone,
    cracked,
    collapsed: new Set(),
    wraithSpawn,
    exitUnlocked: definition.keysNeeded === 0,
  };
}

// True while a route exists from `from` to the exit and to every key
// that has not been collected yet, treating `extraBlocked` as sealed.
export function routeStillFair(world, from, extraBlocked) {
  const blocked = new Set(world.collapsed);
  if (extraBlocked) blocked.add(extraBlocked);
  if (!findPath(world.grid, world.gates, from, world.exit, blocked)) return false;
  for (const key of world.keys) {
    if (key.taken) continue;
    if (!findPath(world.grid, world.gates, from, { x: key.x, y: key.y }, blocked)) return false;
  }
  return true;
}

// Collapse the cracked tile the player just left, when doing so keeps
// the chart fair. Returns 'collapsed', 'held' or null.
export function tryCollapseCrackedTile(world, cell, playerCell) {
  const key = cellKey(cell.x, cell.y);
  const tile = world.cracked.get(key);
  if (!tile || tile.collapsed) return null;
  if (routeStillFair(world, playerCell, key)) {
    tile.collapsed = true;
    world.collapsed.add(key);
    return 'collapsed';
  }
  tile.held = true;
  return 'held';
}

export function keyAt(world, x, y) {
  return world.keys.find((key) => !key.taken && key.x === x && key.y === y) || null;
}

export function starAt(world, x, y) {
  return world.stars.find((star) => !star.taken && star.x === x && star.y === y) || null;
}

export function wellAt(world, x, y) {
  return world.wells.some((well) => well.x === x && well.y === y);
}

export function keysHeld(world) {
  return world.keys.filter((key) => key.taken).length;
}

export function starsHeld(world) {
  return world.stars.filter((star) => star.taken).length;
}
