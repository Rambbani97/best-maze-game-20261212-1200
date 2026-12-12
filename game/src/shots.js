// INKBOUND ATLAS — deterministic screenshot scenes.
// One job: freeze the game at four designed moments (title, mid-run,
// locked gate, level won) so the maker can photograph real gameplay.
// Every position comes from the seeded world and breadth-first paths,
// so the same shot renders byte-identical every time.

import { CELL_PIXELS, REVEAL_RADIUS, VIEW_HEIGHT, VIEW_WIDTH, VIEW_X, VIEW_Y } from './config.js';
import { distanceMap, findPath } from './mazegen.js';
import { revealAround } from './minimap.js';
import { computeCamera } from './render.js';

// Screen position of a cell under the camera that follows the
// cartographer's current position.
function cellScreenPosition(game, cell) {
  const camera = computeCamera(game);
  return {
    x: VIEW_X + (cell.x - camera.x) * CELL_PIXELS,
    y: VIEW_Y + (cell.y - camera.y) * CELL_PIXELS,
  };
}

// True when a cell sits inside the maze viewport (flush with the
// border still counts: the camera clamps exactly to the chart edge).
function cellFullyVisible(game, cell) {
  const point = cellScreenPosition(game, cell);
  return point.x >= VIEW_X && point.y >= VIEW_Y &&
    point.x + CELL_PIXELS <= VIEW_X + VIEW_WIDTH &&
    point.y + CELL_PIXELS <= VIEW_Y + VIEW_HEIGHT;
}

const FROZEN_CLOCK = 2.35;

function placePlayer(game, cell) {
  game.player.cellX = cell.x;
  game.player.cellY = cell.y;
  game.player.posX = cell.x;
  game.player.posY = cell.y;
  game.player.targetX = cell.x;
  game.player.targetY = cell.y;
  game.player.moving = false;
  game.player.pathQueue = [];
  game.player.lastCell = { x: cell.x, y: cell.y };
}

function placeWraith(game, cell) {
  if (!game.wraith || !cell) return;
  game.wraith.cellX = cell.x;
  game.wraith.cellY = cell.y;
  game.wraith.posX = cell.x;
  game.wraith.posY = cell.y;
  game.wraith.targetX = cell.x;
  game.wraith.targetY = cell.y;
  game.wraith.moving = false;
  game.wraith.pathQueue = [];
  game.wraith.pulsePhase = 1.2;
}

function revealAlongPath(game, path, uptoIndex) {
  const cols = game.world.grid.cols;
  const rows = game.world.grid.rows;
  revealAround(game.explored, game.world.start.x, game.world.start.y, REVEAL_RADIUS, cols, rows);
  for (let i = 0; i <= uptoIndex && i < path.length; i++) {
    revealAround(game.explored, path[i].x, path[i].y, REVEAL_RADIUS, cols, rows);
  }
}

// Reveal a couple of side branches so the chart looks honestly explored.
function revealSideBranches(game, path, uptoIndex) {
  const cols = game.world.grid.cols;
  const rows = game.world.grid.rows;
  const distances = distanceMap(game.world.grid, game.world.gates, game.world.start, game.world.collapsed);
  const anchors = [path[Math.floor(uptoIndex * 0.35)], path[Math.floor(uptoIndex * 0.7)]];
  for (const anchor of anchors) {
    if (!anchor) continue;
    const branch = findPath(game.world.grid, game.world.gates, anchor, game.world.exit, game.world.collapsed);
    const detours = game.world.stars
      .filter((star) => !star.taken)
      .sort((a, b) => {
        const da = Math.abs(a.x - anchor.x) + Math.abs(a.y - anchor.y);
        const db = Math.abs(b.x - anchor.x) + Math.abs(b.y - anchor.y);
        return da - db;
      });
    if (detours.length > 0) {
      const detourPath = findPath(game.world.grid, game.world.gates, anchor, detours[0], game.world.collapsed);
      if (detourPath) {
        for (const step of detourPath) {
          revealAround(game.explored, step.x, step.y, REVEAL_RADIUS, cols, rows);
        }
      }
    }
    if (branch && branch.length > 4) {
      revealAround(game.explored, branch[2].x, branch[2].y, REVEAL_RADIUS, cols, rows);
    }
    void distances;
  }
}

function setupPlayShot(game, helpers) {
  helpers.loadLevel(2); // Level 3: rooms, a key, and the wraith.
  const world = game.world;
  const path = findPath(world.grid, world.gates, world.start, world.exit, world.collapsed);
  // Search along the solution for a framing where the golden gate and
  // the wraith are both fully in view — the cover must show the way out.
  let playerIndex = Math.max(0, path.length - 7);
  let wraithIndex = Math.max(0, playerIndex - 5);
  let framed = false;
  for (let index = path.length - 3; index >= Math.max(0, path.length - 16) && !framed; index--) {
    placePlayer(game, path[index]);
    if (!cellFullyVisible(game, world.exit)) continue;
    for (let offset = 3; offset <= 9; offset++) {
      const candidate = index - offset;
      if (candidate < 0) continue;
      if (cellFullyVisible(game, path[candidate])) {
        playerIndex = index;
        wraithIndex = candidate;
        framed = true;
        break;
      }
    }
  }
  const playerCell = path[playerIndex];
  placePlayer(game, playerCell);
  game.player.facing = 'east';
  game.player.steps = 87;
  game.player.ink = 64;
  game.elapsed = 83.4;
  game.compassFound = true;
  if (world.compassStone) world.compassStone.taken = true;
  for (const key of world.keys) key.taken = true;
  world.exitUnlocked = true;
  world.stars.forEach((star, index) => {
    star.taken = index < 2;
  });
  revealAlongPath(game, path, playerIndex);
  revealSideBranches(game, path, playerIndex);
  placeWraith(game, path[wraithIndex]);
  game.chalkMarks.add(path[Math.max(0, playerIndex - 3)].x + ',' + path[Math.max(0, playerIndex - 3)].y);
  game.screen = 'playing';
  helpers.showMessage('The gate is open — run for the light!', 99);
}

function setupDoorShot(game, helpers) {
  helpers.loadLevel(3); // Level 4: one-way gates, two keys, cracked tiles.
  const world = game.world;
  const path = findPath(world.grid, world.gates, world.start, world.exit, world.collapsed);
  // Frame the locked gate, the cartographer and the wraith together,
  // keeping the cartographer clear of the message banner at the top.
  let playerIndex = Math.max(0, path.length - 6);
  let wraithIndex = Math.max(0, playerIndex - 4);
  let framed = false;
  for (let index = path.length - 3; index >= Math.max(0, path.length - 16) && !framed; index--) {
    placePlayer(game, path[index]);
    if (!cellFullyVisible(game, world.exit)) continue;
    if (cellScreenPosition(game, path[index]).y < VIEW_Y + 100) continue;
    for (let offset = 3; offset <= 9; offset++) {
      const candidate = index - offset;
      if (candidate < 0) continue;
      if (cellFullyVisible(game, path[candidate]) &&
          cellScreenPosition(game, path[candidate]).y >= VIEW_Y + 60) {
        playerIndex = index;
        wraithIndex = candidate;
        framed = true;
        break;
      }
    }
  }
  const playerCell = path[playerIndex];
  placePlayer(game, playerCell);
  game.player.facing = 'north';
  game.player.steps = 41;
  game.player.ink = 78;
  game.elapsed = 47.2;
  game.compassFound = false;

  // Stage a gold key in plain sight, a short walk from the gate.
  const distances = distanceMap(world.grid, world.gates, playerCell, world.collapsed);
  let keySpot = null;
  let bestScore = Infinity;
  for (const cell of world.grid.cells) {
    const distance = distances.get(cell.x + ',' + cell.y);
    if (distance === undefined || distance < 3 || distance > 6) continue;
    if (cell.x === world.exit.x && cell.y === world.exit.y) continue;
    if (!cellFullyVisible(game, cell)) continue;
    const score = Math.abs(cell.x - playerCell.x) + Math.abs(cell.y - playerCell.y) + distance * 0.1;
    if (score < bestScore) {
      bestScore = score;
      keySpot = { x: cell.x, y: cell.y };
    }
  }
  if (keySpot && world.keys.length > 0) {
    world.keys[0].x = keySpot.x;
    world.keys[0].y = keySpot.y;
    world.keys[0].taken = false;
  }

  // Stage one cracked tile under the player's route and one collapsed.
  const crackCell = path[Math.max(0, playerIndex - 1)];
  world.cracked.set(crackCell.x + ',' + crackCell.y, {
    x: crackCell.x, y: crackCell.y, collapsed: false, held: false,
  });
  const collapseIndex = playerIndex - 7 >= 0 && playerIndex - 7 !== wraithIndex
    ? playerIndex - 7
    : Math.max(0, playerIndex - 2);
  const collapseCell = path[collapseIndex];
  world.cracked.set(collapseCell.x + ',' + collapseCell.y, {
    x: collapseCell.x, y: collapseCell.y, collapsed: true, held: false,
  });
  world.collapsed.add(collapseCell.x + ',' + collapseCell.y);

  revealAlongPath(game, path, playerIndex);
  revealAround(game.explored, world.exit.x, world.exit.y, REVEAL_RADIUS, world.grid.cols, world.grid.rows);
  if (keySpot) {
    revealAround(game.explored, keySpot.x, keySpot.y, REVEAL_RADIUS, world.grid.cols, world.grid.rows);
  }
  placeWraith(game, path[wraithIndex]);
  game.screen = 'playing';
  helpers.showMessage('GATE LOCKED — find 2 gold keys', 99);
}

function setupWinShot(game, helpers) {
  helpers.loadLevel(1);
  const world = game.world;
  const path = findPath(world.grid, world.gates, world.start, world.exit, world.collapsed);
  revealAlongPath(game, path, path.length - 1);
  placePlayer(game, world.exit);
  game.player.steps = 132;
  game.elapsed = 167.2;
  game.catches = 1;
  game.compassFound = true;
  if (world.compassStone) world.compassStone.taken = true;
  for (const key of world.keys) key.taken = true;
  world.exitUnlocked = true;
  world.stars.forEach((star, index) => {
    star.taken = index < 3;
  });
  game.message = '';
  game.messageTimer = 0;
  game.ratings = { 0: 3, 1: 3 };
  game.unlockedLevel = 2;
  game.completedAll = false;
  game.lastResult = {
    levelName: world.definition.name,
    seconds: 167.2,
    steps: 132,
    stars: 3,
    starsTotal: world.stars.length,
    rating: 3,
    exploredPercent: 71,
    catches: 1,
  };
  game.screen = 'win';
}

function setupTitleShot(game, helpers) {
  helpers.loadLevel(2);
  const world = game.world;
  const path = findPath(world.grid, world.gates, world.start, world.exit, world.collapsed);
  const playerIndex = Math.floor(path.length * 0.45);
  placePlayer(game, path[playerIndex]);
  revealAlongPath(game, path, playerIndex);
  revealSideBranches(game, path, playerIndex);
  placeWraith(game, path[Math.max(0, playerIndex - 6)]);
  game.elapsed = 54.6;
  game.player.steps = 52;
  game.screen = 'title';
}

export function setupShot(game, name, helpers) {
  game.clock = FROZEN_CLOCK;
  if (name === 'play') setupPlayShot(game, helpers);
  else if (name === 'door') setupDoorShot(game, helpers);
  else if (name === 'win') setupWinShot(game, helpers);
  else setupTitleShot(game, helpers);
  game.clock = FROZEN_CLOCK;
  game.messageTimer = Math.max(game.messageTimer, 99);
}
