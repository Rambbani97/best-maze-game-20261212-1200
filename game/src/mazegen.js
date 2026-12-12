// INKBOUND ATLAS — maze generation and grid search.
// One job: build the walls for each level kind and answer path questions.

import { DIRECTIONS } from './config.js';

export function cellKey(x, y) {
  return x + ',' + y;
}

export function createCellGrid(cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({
        x, y,
        north: true, east: true, south: true, west: true,
        visited: false,
      });
    }
  }
  return { cols, rows, cells };
}

export function cellAt(grid, x, y) {
  if (x < 0 || y < 0 || x >= grid.cols || y >= grid.rows) return null;
  return grid.cells[y * grid.cols + x];
}

function removeWallBetween(grid, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  for (const dir of DIRECTIONS) {
    if (dir.dx === dx && dir.dy === dy) {
      a[dir.wall] = false;
      b[dir.opposite] = false;
      return;
    }
  }
}

function openDegree(grid, cell) {
  let degree = 0;
  for (const dir of DIRECTIONS) {
    if (!cell[dir.wall]) degree++;
  }
  return degree;
}

// A pure tree maze: exactly one route between any two cells.
export function carvePerfectMaze(grid, rng) {
  const start = cellAt(grid, 0, 0);
  const stack = [start];
  start.visited = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRECTIONS) {
      const next = cellAt(grid, current.x + dir.dx, current.y + dir.dy);
      if (next && !next.visited) options.push(next);
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const chosen = rng.pick(options);
    removeWallBetween(grid, current, chosen);
    chosen.visited = true;
    stack.push(chosen);
  }
  for (const cell of grid.cells) cell.visited = false;
}

// Braiding knocks extra walls down at dead ends, so wrong turns can loop
// back instead of forcing a full retreat — and cracked tiles can collapse
// without sealing the only route.
export function braidMaze(grid, rng, braidRatio) {
  const deadEnds = grid.cells.filter((cell) => openDegree(grid, cell) === 1);
  for (const cell of rng.shuffle(deadEnds)) {
    if (rng.next() > braidRatio) continue;
    const walled = [];
    for (const dir of DIRECTIONS) {
      const next = cellAt(grid, cell.x + dir.dx, cell.y + dir.dy);
      if (next && cell[dir.wall]) walled.push(next);
    }
    if (walled.length > 0) removeWallBetween(grid, cell, rng.pick(walled));
  }
}

// Rooms and corridors: open halls joined by carved passages, then any
// leftover pocket is connected so the whole chart stays reachable.
export function carveRoomsAndCorridors(grid, rng) {
  const rooms = [];
  const roomCount = Math.max(4, Math.floor((grid.cols * grid.rows) / 55));
  for (let i = 0; i < roomCount; i++) {
    const w = 2 + rng.nextInt(3);
    const h = 2 + rng.nextInt(3);
    const x = rng.nextInt(Math.max(1, grid.cols - w));
    const y = rng.nextInt(Math.max(1, grid.rows - h));
    rooms.push({ x, y, w, h, cx: x + Math.floor(w / 2), cy: y + Math.floor(h / 2) });
    for (let ry = y; ry < y + h; ry++) {
      for (let rx = x; rx < x + w; rx++) {
        const cell = cellAt(grid, rx, ry);
        const right = cellAt(grid, rx + 1, ry);
        const below = cellAt(grid, rx, ry + 1);
        if (right && rx + 1 < x + w) removeWallBetween(grid, cell, right);
        if (below && ry + 1 < y + h) removeWallBetween(grid, cell, below);
      }
    }
  }
  for (let i = 1; i < rooms.length; i++) {
    carveCorridor(grid, rooms[i - 1].cx, rooms[i - 1].cy, rooms[i].cx, rooms[i].cy, rng);
  }
  connectEveryPocket(grid, rng);
  return rooms;
}

function carveCorridor(grid, x1, y1, x2, y2, rng) {
  let x = x1;
  let y = y1;
  const horizontalFirst = rng.next() < 0.5;
  const stepX = () => {
    if (x === x2) return;
    const from = cellAt(grid, x, y);
    x += x2 > x ? 1 : -1;
    removeWallBetween(grid, from, cellAt(grid, x, y));
  };
  const stepY = () => {
    if (y === y2) return;
    const from = cellAt(grid, x, y);
    y += y2 > y ? 1 : -1;
    removeWallBetween(grid, from, cellAt(grid, x, y));
  };
  if (horizontalFirst) {
    while (x !== x2) stepX();
    while (y !== y2) stepY();
  } else {
    while (y !== y2) stepY();
    while (x !== x2) stepX();
  }
}

// Flood from the first cell; any cell the flood cannot reach gets a
// corridor carved to the nearest reached cell. Repeats until one region.
function connectEveryPocket(grid, rng) {
  for (let guard = 0; guard < grid.cells.length; guard++) {
    const reached = floodReachable(grid, 0, 0, new Set());
    if (reached.size === grid.cells.length) return;
    const stranded = grid.cells.find((cell) => !reached.has(cellKey(cell.x, cell.y)));
    let best = null;
    let bestDistance = Infinity;
    for (const key of reached) {
      const parts = key.split(',');
      const rx = Number(parts[0]);
      const ry = Number(parts[1]);
      const distance = Math.abs(rx - stranded.x) + Math.abs(ry - stranded.y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = { x: rx, y: ry };
      }
    }
    carveCorridor(grid, stranded.x, stranded.y, best.x, best.y, rng);
  }
}

export function floodReachable(grid, startX, startY, blocked) {
  const seen = new Set();
  const queue = [{ x: startX, y: startY }];
  seen.add(cellKey(startX, startY));
  while (queue.length > 0) {
    const current = queue.shift();
    for (const dir of DIRECTIONS) {
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      const key = cellKey(nx, ny);
      if (seen.has(key) || blocked.has(key)) continue;
      if (!canTraverse(grid, current.x, current.y, nx, ny, blocked)) continue;
      seen.add(key);
      queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

// Every cell that can still reach `target` under the directed gates,
// found by walking the passages backwards from the target.
export function cellsThatCanReach(grid, gates, target, blocked) {
  const seen = new Set();
  const queue = [{ x: target.x, y: target.y }];
  seen.add(cellKey(target.x, target.y));
  while (queue.length > 0) {
    const current = queue.shift();
    for (const dir of DIRECTIONS) {
      const px = current.x - dir.dx;
      const py = current.y - dir.dy;
      const key = cellKey(px, py);
      if (seen.has(key)) continue;
      if (!canTraverseDirected(grid, gates, px, py, current.x, current.y, blocked)) continue;
      seen.add(key);
      queue.push({ x: px, y: py });
    }
  }
  return seen;
}

// One-way ink gates: an open passage that only flows in the arrow's
// direction. A gate is kept only while every cell can still reach
// the exit and every key, so a gate can never trap the cartographer
// in a region with no way onward.
export function addOneWayGates(grid, rng, gateCount, start, mustReach) {
  const gates = new Set();
  const edges = [];
  for (const cell of grid.cells) {
    for (const dir of DIRECTIONS) {
      if (cell[dir.wall]) continue;
      const nx = cell.x + dir.dx;
      const ny = cell.y + dir.dy;
      if (cellAt(grid, nx, ny)) edges.push({ x: cell.x, y: cell.y, nx, ny });
    }
  }
  let placed = 0;
  for (const edge of rng.shuffle(edges)) {
    if (placed >= gateCount) break;
    const forward = edge.x + ',' + edge.y + '>' + edge.nx + ',' + edge.ny;
    const backward = edge.nx + ',' + edge.ny + '>' + edge.x + ',' + edge.y;
    if (gates.has(forward) || gates.has(backward)) continue;
    gates.add(backward); // only the forward direction stays open
    const stillFair = mustReach.every(
      (target) => cellsThatCanReach(grid, gates, target, new Set()).size === grid.cells.length,
    );
    if (stillFair) {
      placed++;
    } else {
      gates.delete(backward);
    }
  }
  return gates;
}

export function canTraverse(grid, fromX, fromY, toX, toY, blocked) {
  const from = cellAt(grid, fromX, fromY);
  const to = cellAt(grid, toX, toY);
  if (!from || !to) return false;
  if (blocked && blocked.has(cellKey(toX, toY))) return false;
  for (const dir of DIRECTIONS) {
    if (fromX + dir.dx === toX && fromY + dir.dy === toY) {
      return !from[dir.wall] && !to[dir.opposite];
    }
  }
  return false;
}

export function canTraverseDirected(grid, gates, fromX, fromY, toX, toY, blocked) {
  if (!canTraverse(grid, fromX, fromY, toX, toY, blocked)) return false;
  const blockedDirection = fromX + ',' + fromY + '>' + toX + ',' + toY;
  return !(gates && gates.has(blockedDirection));
}

// Breadth-first shortest path. Returns the list of cells after the start,
// ending at the goal, or null when no route exists.
export function findPath(grid, gates, start, goal, blocked) {
  if (start.x === goal.x && start.y === goal.y) return [];
  const cameFrom = new Map();
  const queue = [{ x: start.x, y: start.y }];
  cameFrom.set(cellKey(start.x, start.y), null);
  while (queue.length > 0) {
    const current = queue.shift();
    for (const dir of DIRECTIONS) {
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      const key = cellKey(nx, ny);
      if (cameFrom.has(key)) continue;
      if (!canTraverseDirected(grid, gates, current.x, current.y, nx, ny, blocked)) continue;
      cameFrom.set(key, current);
      if (nx === goal.x && ny === goal.y) {
        const path = [];
        let cursor = { x: nx, y: ny };
        while (cursor && !(cursor.x === start.x && cursor.y === start.y)) {
          path.unshift(cursor);
          cursor = cameFrom.get(cellKey(cursor.x, cursor.y));
        }
        return path;
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

export function distanceMap(grid, gates, start, blocked) {
  const distances = new Map();
  const queue = [{ x: start.x, y: start.y }];
  distances.set(cellKey(start.x, start.y), 0);
  while (queue.length > 0) {
    const current = queue.shift();
    const here = distances.get(cellKey(current.x, current.y));
    for (const dir of DIRECTIONS) {
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      const key = cellKey(nx, ny);
      if (distances.has(key)) continue;
      if (!canTraverseDirected(grid, gates, current.x, current.y, nx, ny, blocked)) continue;
      distances.set(key, here + 1);
      queue.push({ x: nx, y: ny });
    }
  }
  return distances;
}

export function farthestCell(grid, gates, start, blocked) {
  const distances = distanceMap(grid, gates, start, blocked);
  let best = { x: start.x, y: start.y };
  let bestDistance = -1;
  for (const cell of grid.cells) {
    const distance = distances.get(cellKey(cell.x, cell.y));
    if (distance !== undefined && distance > bestDistance) {
      bestDistance = distance;
      best = { x: cell.x, y: cell.y };
    }
  }
  return { cell: best, distance: bestDistance };
}

export function deadEndCells(grid) {
  return grid.cells.filter((cell) => openDegree(grid, cell) === 1);
}

export function corridorCells(grid) {
  return grid.cells.filter((cell) => openDegree(grid, cell) === 2);
}
