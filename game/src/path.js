// Grid movement rules and breadth-first pathfinding over the maze graph.
// Walls live in a per-cell bitmask; one-way gates and collapsed tiles are
// extra rules layered on top, shared by the player, enemies and validators.

export const DIR = {
  N: { dx: 0, dy: -1, bit: 1, opp: 'S' },
  E: { dx: 1, dy: 0, bit: 2, opp: 'W' },
  S: { dx: 0, dy: 1, bit: 4, opp: 'N' },
  W: { dx: -1, dy: 0, bit: 8, opp: 'E' },
};
export const DIR_NAMES = ['N', 'E', 'S', 'W'];

export function cellKey(x, y) { return x + ',' + y; }
export function edgeKey(x, y, dirName) { return x + ',' + y + '>' + dirName; }

export function canStep(maze, x, y, dirName, blocked) {
  const d = DIR[dirName];
  const nx = x + d.dx, ny = y + d.dy;
  if (nx < 0 || ny < 0 || nx >= maze.w || ny >= maze.h) return false;
  if (maze.walls[y * maze.w + x] & d.bit) return false;
  if (blocked && blocked.has(cellKey(nx, ny))) return false;
  // A one-way gate forbids travelling against its arrow.
  if (maze.oneways.has(edgeKey(nx, ny, d.opp))) return false;
  return true;
}

export function neighbours(maze, x, y, blocked) {
  const out = [];
  for (const name of DIR_NAMES) {
    if (canStep(maze, x, y, name, blocked)) out.push({ x: x + DIR[name].dx, y: y + DIR[name].dy, dir: name });
  }
  return out;
}

// Shortest path as a list of cells (excluding the start, including goal).
export function findPath(maze, sx, sy, gx, gy, blocked) {
  if (sx === gx && sy === gy) return [];
  const w = maze.w;
  const prev = new Int32Array(w * maze.h).fill(-2);
  const queue = [sy * w + sx];
  prev[sy * w + sx] = -1;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const cx = cur % w, cy = Math.floor(cur / w);
    for (const n of neighbours(maze, cx, cy, blocked)) {
      const ni = n.y * w + n.x;
      if (prev[ni] !== -2) continue;
      prev[ni] = cur;
      if (n.x === gx && n.y === gy) {
        const path = [];
        let at = ni;
        while (at !== -1) { path.push({ x: at % w, y: Math.floor(at / w) }); at = prev[at]; }
        path.reverse();
        path.shift();
        return path;
      }
      queue.push(ni);
    }
  }
  return null;
}

export function distanceField(maze, sx, sy, blocked) {
  const w = maze.w;
  const dist = new Int32Array(w * maze.h).fill(-1);
  const queue = [sy * w + sx];
  dist[sy * w + sx] = 0;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const cx = cur % w, cy = Math.floor(cur / w);
    for (const n of neighbours(maze, cx, cy, blocked)) {
      const ni = n.y * w + n.x;
      if (dist[ni] !== -1) continue;
      dist[ni] = dist[cur] + 1;
      queue.push(ni);
    }
  }
  return dist;
}

// Cells that can REACH (tx,ty) under the directed rules: reverse BFS.
export function canReachField(maze, tx, ty, blocked) {
  const w = maze.w;
  const seen = new Uint8Array(w * maze.h);
  const queue = [ty * w + tx];
  seen[ty * w + tx] = 1;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const cx = cur % w, cy = Math.floor(cur / w);
    for (const name of DIR_NAMES) {
      const d = DIR[name];
      const px = cx - d.dx, py = cy - d.dy;
      if (px < 0 || py < 0 || px >= w || py >= maze.h) continue;
      if (seen[py * w + px]) continue;
      if (canStep(maze, px, py, name, blocked)) { seen[py * w + px] = 1; queue.push(py * w + px); }
    }
  }
  return seen;
}

export function allCellsReach(maze, tx, ty, blocked) {
  const seen = canReachField(maze, tx, ty, blocked);
  for (let i = 0; i < seen.length; i++) if (!seen[i]) return false;
  return true;
}
