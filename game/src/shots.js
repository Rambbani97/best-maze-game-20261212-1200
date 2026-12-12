// Deterministic screenshot scenes (?shot=1..4). Each scene loads a real
// level, stages the player, shadows, keys and exploration at fixed cells,
// freezes the clock, and renders once — two renders are byte-identical.
// The four scenes show: a mid-run with the EXIT in frame, a locked gate
// with every hazard visible, a near-complete map at an open portal, and
// the win rating over the largest maze.

import { findPath, cellKey, distanceField, DIR, DIR_NAMES, canStep } from './path.js';
import { LEVELS } from './levels.js';

// Reveal by distance from the start until roughly `fraction` of the maze
// is charted, so the minimap shows honest mid-run progress.
function revealFraction(game, fraction) {
  const field = distanceField(game.maze, game.maze.start.x, game.maze.start.y, null);
  const total = game.maze.w * game.maze.h;
  let maxD = 0;
  for (let i = 0; i < field.length; i++) if (field[i] > maxD) maxD = field[i];
  let lo = 0, hi = maxD;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    let count = 0;
    for (let i = 0; i < field.length; i++) if (field[i] >= 0 && field[i] <= mid) count++;
    if (count / total < fraction) lo = mid + 1; else hi = mid;
  }
  for (let y = 0; y < game.maze.h; y++) for (let x = 0; x < game.maze.w; x++) {
    const d = field[y * game.maze.w + x];
    if (d >= 0 && d <= lo) game.explored.add(cellKey(x, y));
  }
}

function revealAlongPath(game, path, radius) {
  for (const cell of path) {
    const field = distanceField(game.maze, cell.x, cell.y, game.maze.collapsed);
    for (let y = 0; y < game.maze.h; y++) for (let x = 0; x < game.maze.w; x++) {
      const d = field[y * game.maze.w + x];
      if (d >= 0 && d <= radius) game.explored.add(cellKey(x, y));
    }
  }
}

function placePlayer(game, cell) {
  game.player.cx = cell.x; game.player.cy = cell.y;
  game.player.tx = cell.x; game.player.ty = cell.y;
  game.player.moving = false; game.player.prog = 0;
  game.player.dir = 'E';
}

function placeMover(mover, cell) {
  mover.cx = cell.x; mover.cy = cell.y; mover.tx = cell.x; mover.ty = cell.y;
  mover.moving = false; mover.prog = 0;
}

function solutionPath(game) {
  return findPath(game.maze, game.maze.start.x, game.maze.start.y, game.maze.exit.x, game.maze.exit.y, null) || [];
}

function pathCellAt(path, fraction) {
  const i = Math.max(0, Math.min(path.length - 1, Math.floor(path.length * fraction)));
  return path[i] || { x: 1, y: 1 };
}

function cellNear(game, from, minDist, maxDist) {
  const field = distanceField(game.maze, from.x, from.y, null);
  let best = null;
  for (let y = 0; y < game.maze.h; y++) for (let x = 0; x < game.maze.w; x++) {
    const d = field[y * game.maze.w + x];
    if (d >= minDist && d <= maxDist) { best = { x, y }; return best; }
  }
  return best || from;
}

export function buildShotScene(game, n) {
  game.reduceMotion = false;
  game.colourblind = false;
  if (n === 1) {
    // Mid-run on the Lantern Tower: EXIT in frame, a chaser closing in,
    // map about 70% charted, both keys found, toast up.
    game.startLevel(4, false);
    const path = solutionPath(game);
    const spot = path[Math.max(0, path.length - 5)];
    placePlayer(game, spot);
    revealFraction(game, 0.62);
    revealAlongPath(game, path.slice(Math.floor(path.length * 0.7)), 3);
    game.maze.keys.forEach((k) => game.maze.collectedKeys.add(cellKey(k.x, k.y)));
    game.maze.stars.slice(0, 5).forEach((s) => game.maze.collectedStars.add(cellKey(s.x, s.y)));
    game.hasCompass = true;
    if (game.chasers[0]) placeMover(game.chasers[0].mover, path[Math.max(0, path.length - 9)]);
    if (game.patrols[0]) placeMover(game.patrols[0].mover, cellNear(game, spot, 5, 7));
    game.elapsed = 96; game.steps = 141; game.stamina = 72;
    game.burst(spot.x, spot.y, '#ffcf7a', 10);
    game.showToast('The EXIT portal is open — the shadow is close!', 99);
  } else if (n === 2) {
    // Old Library: locked EXIT with chains, a gold key, a cracked tile, a
    // one-way arrow and both shadow kinds in one frame.
    game.startLevel(2, false);
    const path = solutionPath(game);
    const spot = path[Math.max(0, path.length - 4)];
    placePlayer(game, spot);
    revealFraction(game, 0.45);
    revealAlongPath(game, path.slice(Math.floor(path.length * 0.6)), 3);
    // Stage a key on a visible dead end near the player.
    const field = distanceField(game.maze, spot.x, spot.y, null);
    let keyCell = null;
    for (let y = 0; y < game.maze.h && !keyCell; y++) for (let x = 0; x < game.maze.w; x++) {
      const d = field[y * game.maze.w + x];
      if (d >= 3 && d <= 5 && !(x === game.maze.exit.x && y === game.maze.exit.y)) { keyCell = { x, y }; break; }
    }
    if (keyCell && game.maze.keys[0]) { game.maze.keys[0] = keyCell; game.explored.add(cellKey(keyCell.x, keyCell.y)); }
    // Ensure a cracked tile and a one-way arrow sit inside the frame.
    const crackCell = path[Math.max(0, path.length - 7)];
    if (crackCell) game.maze.cracked.add(cellKey(crackCell.x, crackCell.y));
    const gateCell = path[Math.max(0, path.length - 6)];
    if (gateCell) {
      const dirName = DIR_NAMES.find((name) => canStep(game.maze, gateCell.x, gateCell.y, name, null));
      if (dirName) game.maze.oneways.add(gateCell.x + ',' + gateCell.y + '>' + dirName);
    }
    if (game.chasers[0]) placeMover(game.chasers[0].mover, path[Math.max(0, path.length - 8)]);
    if (game.patrols[0]) placeMover(game.patrols[0].mover, cellNear(game, spot, 4, 6));
    game.elapsed = 64; game.steps = 88; game.stamina = 58;
    game.showToast('Locked! A gold key glints nearby…', 99);
  } else if (n === 3) {
    // Underground River: player beside the open portal, stars and
    // particles around, map nearly complete.
    game.startLevel(3, false);
    const path = solutionPath(game);
    const spot = path[Math.max(0, path.length - 2)];
    placePlayer(game, spot);
    revealAlongPath(game, path, 4);
    for (let y = 0; y < game.maze.h; y++) for (let x = 0; x < game.maze.w; x++) {
      if ((x * 7 + y * 13) % 11 !== 0) game.explored.add(cellKey(x, y));
    }
    game.maze.keys.forEach((k) => game.maze.collectedKeys.add(cellKey(k.x, k.y)));
    game.maze.stars.slice(0, 6).forEach((s) => game.maze.collectedStars.add(cellKey(s.x, s.y)));
    game.hasCompass = true;
    game.burst(game.maze.exit.x, game.maze.exit.y, '#ffe066', 16);
    game.burst(spot.x, spot.y, '#ffcf7a', 8);
    if (game.chasers[0]) placeMover(game.chasers[0].mover, cellNear(game, spot, 6, 8));
    game.elapsed = 121; game.steps = 176; game.stamina = 84;
    game.showToast('One step from the portal — 6 stars charted!', 99);
  } else {
    // Final Atlas win screen over the largest maze, 3-star rating.
    game.startLevel(5, false);
    const path = solutionPath(game);
    const spot = path[path.length - 1] || game.maze.exit;
    placePlayer(game, spot);
    revealAlongPath(game, path, 4);
    for (let y = 0; y < game.maze.h; y++) for (let x = 0; x < game.maze.w; x++) {
      if ((x * 5 + y * 11) % 13 !== 0) game.explored.add(cellKey(x, y));
    }
    game.maze.keys.forEach((k) => game.maze.collectedKeys.add(cellKey(k.x, k.y)));
    game.maze.stars.slice(0, 9).forEach((s) => game.maze.collectedStars.add(cellKey(s.x, s.y)));
    game.hasCompass = true;
    game.elapsed = 187; game.steps = 264; game.stamina = 63; game.caughtCount = 1;
    game.lastRating = 3;
    game.toast = '';
    game.screen = 'complete';
    game.burst(game.maze.exit.x, game.maze.exit.y, '#ffe066', 18);
  }
  game.time = 12.5; // frozen clock: identical renders
  game.toastUntil = game.time + 99;
  return game;
}

export const SHOT_LEVELS = LEVELS.map((l) => l.name);
