// Maze generation: three styles (perfect tree, braided loops, rooms with
// corridors), then fair placement of keys, stars, wells, cracked tiles,
// one-way gates and enemies. Every placement is validated so the level is
// always solvable and no gate or collapse can trap the player.

import { makeRng } from './rng.js';
import { DIR, DIR_NAMES, cellKey, edgeKey, canStep, distanceField, findPath, allCellsReach } from './path.js';

function blankWalls(w, h) { return new Uint8Array(w * h).fill(15); }

function carve(maze, x, y, dirName) {
  const d = DIR[dirName];
  maze.walls[y * maze.w + x] &= ~d.bit;
  maze.walls[(y + d.dy) * maze.w + (x + d.dx)] &= ~DIR[d.opp].bit;
}

function generatePerfect(maze, rng) {
  const { w, h } = maze;
  const seen = new Uint8Array(w * h);
  const stack = [{ x: 0, y: 0 }];
  seen[0] = 1;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIR_NAMES.filter((name) => {
      const nx = cur.x + DIR[name].dx, ny = cur.y + DIR[name].dy;
      return nx >= 0 && ny >= 0 && nx < w && ny < h && !seen[ny * w + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const name = rng.pick(options);
    carve(maze, cur.x, cur.y, name);
    const nx = cur.x + DIR[name].dx, ny = cur.y + DIR[name].dy;
    seen[ny * w + nx] = 1;
    stack.push({ x: nx, y: ny });
  }
}

function braid(maze, rng, fraction) {
  const { w, h } = maze;
  const deadEnds = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const bits = maze.walls[y * w + x];
    let open = 0;
    for (const name of DIR_NAMES) if (!(bits & DIR[name].bit)) open++;
    if (open === 1) deadEnds.push({ x, y });
  }
  rng.shuffle(deadEnds);
  const count = Math.floor(deadEnds.length * fraction);
  for (let i = 0; i < count; i++) {
    const { x, y } = deadEnds[i];
    const closed = DIR_NAMES.filter((name) => {
      const nx = x + DIR[name].dx, ny = y + DIR[name].dy;
      return nx >= 0 && ny >= 0 && nx < w && ny < h && (maze.walls[y * w + x] & DIR[name].bit);
    });
    if (closed.length) carve(maze, x, y, rng.pick(closed));
  }
}

function generateRooms(maze, rng) {
  const { w, h } = maze;
  const rooms = [];
  const tries = Math.floor(w * h / 14);
  for (let i = 0; i < tries; i++) {
    const rw = 2 + rng.int(3), rh = 2 + rng.int(3);
    const rx = rng.int(Math.max(1, w - rw)), ry = rng.int(Math.max(1, h - rh));
    const room = { x: rx, y: ry, w: rw, h: rh, cx: rx + (rw >> 1), cy: ry + (rh >> 1) };
    if (rooms.some((r) => Math.abs(r.cx - room.cx) + Math.abs(r.cy - room.cy) < 4)) continue;
    rooms.push(room);
    for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) {
      if (x + 1 < rx + rw) carve(maze, x, y, 'E');
      if (y + 1 < ry + rh) carve(maze, x, y, 'S');
    }
  }
  // Connect room centres in a chain with L corridors, then sprinkle loops.
  const order = rng.shuffle(rooms.slice());
  for (let i = 1; i < order.length; i++) {
    let { cx: x, cy: y } = order[i - 1];
    const tx = order[i].cx, ty = order[i].cy;
    while (x !== tx) { const dir = tx > x ? 'E' : 'W'; carve(maze, x, y, dir); x += DIR[dir].dx; }
    while (y !== ty) { const dir = ty > y ? 'S' : 'N'; carve(maze, x, y, dir); y += DIR[dir].dy; }
  }
  // Carve a spanning tree over leftover pockets so nothing is sealed off.
  const seen = new Uint8Array(w * h);
  const stack = [{ x: order[0].cx, y: order[0].cy }];
  seen[stack[0].y * w + stack[0].x] = 1;
  const reached = [];
  while (stack.length) {
    const cur = stack.pop();
    reached.push(cur);
    for (const name of DIR_NAMES) {
      if (!canStep(maze, cur.x, cur.y, name, null)) continue;
      const nx = cur.x + DIR[name].dx, ny = cur.y + DIR[name].dy;
      if (!seen[ny * w + nx]) { seen[ny * w + nx] = 1; stack.push({ x: nx, y: ny }); }
    }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (seen[y * w + x]) continue;
    let cx = x, cy = y, guard = 0;
    while (!seen[cy * w + cx] && guard++ < w * h) {
      const dirs = DIR_NAMES.filter((name) => {
        const nx = cx + DIR[name].dx, ny = cy + DIR[name].dy;
        return nx >= 0 && ny >= 0 && nx < w && ny < h;
      });
      const dir = rng.pick(dirs);
      carve(maze, cx, cy, dir);
      cx += DIR[dir].dx; cy += DIR[dir].dy;
    }
    seen[y * w + x] = 1;
  }
  braid(maze, rng, 0.25);
}

function deadEndsOf(maze) {
  const out = [];
  for (let y = 0; y < maze.h; y++) for (let x = 0; x < maze.w; x++) {
    let open = 0;
    for (const name of DIR_NAMES) if (!(maze.walls[y * maze.w + x] & DIR[name].bit)) open++;
    if (open === 1) out.push({ x, y });
  }
  return out;
}

export function generateLevel(config) {
  const rng = makeRng(config.seed);
  const maze = {
    w: config.w, h: config.h, walls: blankWalls(config.w, config.h),
    oneways: new Set(), cracked: new Set(), collapsed: new Set(),
    start: { x: 0, y: config.h - 1 }, exit: { x: config.w - 1, y: 0 },
    keys: [], stars: [], wells: [], compassStone: null,
    chaserSpawns: [], patrolRoutes: [], config,
  };
  if (config.style === 'rooms') generateRooms(maze, rng);
  else { generatePerfect(maze, rng); if (config.style === 'braided') braid(maze, rng, 0.55); }

  const fromStart = distanceField(maze, maze.start.x, maze.start.y, null);
  const solution = findPath(maze, maze.start.x, maze.start.y, maze.exit.x, maze.exit.y, null) || [];
  const onSolution = new Set(solution.map((c) => cellKey(c.x, c.y)));
  onSolution.add(cellKey(maze.start.x, maze.start.y));

  const used = new Set([cellKey(maze.start.x, maze.start.y), cellKey(maze.exit.x, maze.exit.y)]);
  const take = (cell) => { used.add(cellKey(cell.x, cell.y)); return cell; };

  // Keys: far dead ends off the solution path, so detours matter.
  const farEnds = rng.shuffle(deadEndsOf(maze).filter((c) => !used.has(cellKey(c.x, c.y)) && fromStart[c.y * maze.w + c.x] > 6));
  farEnds.sort((a, b) => fromStart[b.y * maze.w + b.x] - fromStart[a.y * maze.w + a.x]);
  for (let i = 0; i < config.keys && i < farEnds.length; i++) maze.keys.push(take(farEnds[i]));

  // Stars: spread over mid-distance cells, some on the solution route.
  const starCells = [];
  for (let y = 0; y < maze.h; y++) for (let x = 0; x < maze.w; x++) {
    if (!used.has(cellKey(x, y)) && fromStart[y * maze.w + x] > 3) starCells.push({ x, y });
  }
  rng.shuffle(starCells);
  for (let i = 0; i < config.stars && i < starCells.length; i++) maze.stars.push(take(starCells[i]));

  // Light wells near the solution path so sprinting stays fair.
  const wellCells = rng.shuffle(solution.filter((c) => !used.has(cellKey(c.x, c.y))));
  for (let i = 0; i < config.wells && i < wellCells.length; i++) maze.wells.push(take(wellCells[i]));

  // Compass stone: a mid-map dead end or quiet corner.
  const compassCells = rng.shuffle(deadEndsOf(maze).filter((c) => !used.has(cellKey(c.x, c.y))));
  if (compassCells.length) maze.compassStone = take(compassCells[0]);

  // Cracked tiles: on corridors, never on start/exit/key cells, and only
  // where losing the tile still leaves a fair route (checked again live).
  const crackCells = rng.shuffle(solution.filter((c) => !used.has(cellKey(c.x, c.y)) && fromStart[c.y * maze.w + c.x] > 4));
  for (let i = 0; i < config.cracked && i < crackCells.length; i++) {
    const c = crackCells[i];
    const blocked = new Set([cellKey(c.x, c.y)]);
    if (findPath(maze, maze.start.x, maze.start.y, maze.exit.x, maze.exit.y, blocked)) maze.cracked.add(cellKey(c.x, c.y));
  }

  // One-way gates: candidate edges on loops; a gate is kept only when every
  // cell can still reach the exit and every key (anti-trap validation).
  let placedGates = 0, gateTries = 0;
  while (placedGates < config.oneways && gateTries++ < 220) {
    const x = rng.int(maze.w), y = rng.int(maze.h);
    const dirName = rng.pick(DIR_NAMES);
    if (!canStep(maze, x, y, dirName, null)) continue;
    const nx = x + DIR[dirName].dx, ny = y + DIR[dirName].dy;
    if (onSolution.has(cellKey(x, y)) && onSolution.has(cellKey(nx, ny))) continue;
    const key = edgeKey(x, y, dirName);
    if (maze.oneways.has(key) || maze.oneways.has(edgeKey(nx, ny, DIR[dirName].opp))) continue;
    maze.oneways.add(key);
    const fair = allCellsReach(maze, maze.exit.x, maze.exit.y, null)
      && maze.keys.every((k) => allCellsReach(maze, k.x, k.y, null));
    if (fair) placedGates++; else maze.oneways.delete(key);
  }

  // Enemies spawn far from the start; patrols get a short fixed route.
  const spawnCells = rng.shuffle(starCells.filter((c) => fromStart[c.y * maze.w + c.x] > 10));
  for (let i = 0; i < config.chasers && i < spawnCells.length; i++) maze.chaserSpawns.push(spawnCells[i]);
  for (let i = 0; i < config.patrols; i++) {
    const anchor = spawnCells[config.chasers + i] || { x: maze.w - 2, y: maze.h - 2 };
    const route = [anchor];
    let cur = anchor;
    for (let step = 0; step < 5; step++) {
      const options = DIR_NAMES.filter((name) => canStep(maze, cur.x, cur.y, name, null));
      if (!options.length) break;
      const dir = rng.pick(options);
      cur = { x: cur.x + DIR[dir].dx, y: cur.y + DIR[dir].dy };
      route.push(cur);
    }
    maze.patrolRoutes.push(route);
  }
  return maze;
}

// A cracked tile may collapse only if a fair route survives without it.
export function collapseIsFair(maze, px, py, crackKey) {
  const blocked = new Set(maze.collapsed);
  blocked.add(crackKey);
  if (!findPath(maze, px, py, maze.exit.x, maze.exit.y, blocked)) return false;
  return maze.keys.every((k) => maze.collectedKeys.has(cellKey(k.x, k.y)) || findPath(maze, px, py, k.x, k.y, blocked));
}
