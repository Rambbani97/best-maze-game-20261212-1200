// INKBOUND ATLAS — game loop and state machine.
// One job: own the screens, feed input to the cartographer and the
// wraith, resolve what happens when a cell is entered, and expose a
// small snapshot hook so headless playtests can verify real mechanics.

import { LEVEL_DEFS, REVEAL_RADIUS, VIEW_HEIGHT, VIEW_WIDTH, VIEW_X, VIEW_Y, WRAITH_TIME_PENALTY } from './config.js';
import { createInput } from './input.js';
import { createSoundBank } from './audio.js';
import { buildLevel, keyAt, keysHeld, starAt, starsHeld, tryCollapseCrackedTile, wellAt } from './world.js';
import { createPlayer, queuePath, refillInk, resetPlayerToStart, updatePlayer } from './player.js';
import { createWraith, resetWraith, updateWraith, wraithDistanceToPlayer } from './wraith.js';
import { canTraverseDirected, findPath } from './mazegen.js';
import { revealAround } from './minimap.js';
import {
  TITLE_LEVELS_BUTTON,
  TITLE_START_BUTTON,
  WIN_LEVELS_BUTTON,
  WIN_NEXT_BUTTON,
  canvasPointToCell,
  computeCamera,
  drawGame,
  levelCardRect,
} from './render.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const sound = createSoundBank();

const game = {
  screen: 'title',
  levels: LEVEL_DEFS,
  levelIndex: 0,
  world: null,
  player: null,
  wraith: null,
  explored: new Set(),
  chalkMarks: new Set(),
  elapsed: 0,
  clock: 0,
  compassFound: false,
  message: '',
  messageTimer: 0,
  clickMarker: null,
  unlockedLevel: 0,
  ratings: {},
  lastResult: null,
  completedAll: false,
  catches: 0,
  frozen: false,
  sound,
};

function showMessage(text, seconds) {
  game.message = text;
  game.messageTimer = seconds || 2.6;
}

function loadLevel(index) {
  game.levelIndex = index;
  game.world = buildLevel(LEVEL_DEFS[index]);
  game.player = createPlayer(game.world.start);
  game.wraith = createWraith(game.world.wraithSpawn);
  game.explored = new Set();
  game.chalkMarks = new Set();
  game.elapsed = 0;
  game.catches = 0;
  game.compassFound = false;
  game.clickMarker = null;
  revealAround(game.explored, game.player.cellX, game.player.cellY, REVEAL_RADIUS, game.world.grid.cols, game.world.grid.rows);
  const needed = LEVEL_DEFS[index].keysNeeded;
  showMessage(
    needed > 0
      ? 'Find ' + needed + ' gold key' + (needed > 1 ? 's' : '') + ', then reach the golden gate'
      : 'Reach the golden gate',
    3.4,
  );
}

function startRun(index) {
  loadLevel(index);
  game.screen = 'playing';
  sound.playClick();
}

function restartLevel() {
  loadLevel(game.levelIndex);
  game.screen = 'playing';
  sound.playClick();
}

function computeRating() {
  const definition = game.world.definition;
  const timeRatio = game.elapsed / definition.parSeconds;
  const stepRatio = game.player.steps / definition.parSteps;
  if (timeRatio <= 1 && stepRatio <= 1.25) return 3;
  if (timeRatio <= 1.6 && stepRatio <= 1.8) return 2;
  return 1;
}

function winLevel() {
  const definition = game.world.definition;
  const totalCells = game.world.grid.cols * game.world.grid.rows;
  game.lastResult = {
    levelName: definition.name,
    seconds: game.elapsed,
    steps: game.player.steps,
    stars: starsHeld(game.world),
    starsTotal: game.world.stars.length,
    rating: computeRating(),
    exploredPercent: Math.round((game.explored.size / totalCells) * 100),
    catches: game.catches,
  };
  const previous = game.ratings[game.levelIndex] || 0;
  game.ratings[game.levelIndex] = Math.max(previous, game.lastResult.rating);
  game.unlockedLevel = Math.min(LEVEL_DEFS.length - 1, Math.max(game.unlockedLevel, game.levelIndex + 1));
  game.completedAll = game.levelIndex === LEVEL_DEFS.length - 1;
  game.screen = game.completedAll ? 'complete' : 'win';
  sound.playWin();
}

function onPlayerCaught() {
  game.catches++;
  game.elapsed += WRAITH_TIME_PENALTY;
  sound.playCaught();
  showMessage('The Ink Wraith caught you! Back to the start (+' + WRAITH_TIME_PENALTY + 's)', 3.2);
  resetPlayerToStart(game.player, game.world.start);
  resetWraith(game.wraith);
  revealAround(game.explored, game.player.cellX, game.player.cellY, REVEAL_RADIUS, game.world.grid.cols, game.world.grid.rows);
}

function onCellEntered(cell, leftCell) {
  const world = game.world;
  sound.playStep(game.player.sprinting);
  revealAround(game.explored, cell.x, cell.y, REVEAL_RADIUS, world.grid.cols, world.grid.rows);

  const collapse = tryCollapseCrackedTile(world, leftCell, cell);
  if (collapse === 'collapsed') {
    sound.playCollapse();
    showMessage('A cracked tile collapsed behind you!', 2.4);
  }

  const key = keyAt(world, cell.x, cell.y);
  if (key) {
    key.taken = true;
    sound.playKey();
    const held = keysHeld(world);
    if (held >= world.definition.keysNeeded && !world.exitUnlocked) {
      world.exitUnlocked = true;
      sound.playGateOpen();
      showMessage('The golden gate is open — run for the light!', 3);
    } else {
      showMessage('Gold key! ' + held + ' of ' + world.definition.keysNeeded, 2.4);
    }
  }

  const star = starAt(world, cell.x, cell.y);
  if (star) {
    star.taken = true;
    sound.playStar();
    showMessage('Compass star collected! ' + starsHeld(world) + ' of ' + world.stars.length, 2.2);
  }

  if (world.compassStone && !world.compassStone.taken &&
      world.compassStone.x === cell.x && world.compassStone.y === cell.y) {
    world.compassStone.taken = true;
    game.compassFound = true;
    sound.playCompass();
    showMessage('Compass stone! The needle now points to the gate', 3);
  }

  if (wellAt(world, cell.x, cell.y) && game.player.ink < 99) {
    refillInk(game.player);
    sound.playWell();
    showMessage('Ink well — sprint meter refilled', 1.8);
  }

  if (cell.x === world.exit.x && cell.y === world.exit.y && world.exitUnlocked) {
    winLevel();
  }
}

function playerBlockedSet() {
  const blocked = new Set(game.world.collapsed);
  if (!game.world.exitUnlocked) {
    blocked.add(game.world.exit.x + ',' + game.world.exit.y);
  }
  return blocked;
}

function handleViewportClick(point) {
  const cell = canvasPointToCell(game, point);
  const grid = game.world.grid;
  if (cell.x < 0 || cell.y < 0 || cell.x >= grid.cols || cell.y >= grid.rows) return;
  const path = findPath(
    grid,
    game.world.gates,
    { x: game.player.cellX, y: game.player.cellY },
    cell,
    playerBlockedSet(),
  );
  if (path && path.length > 0) {
    queuePath(game.player, path);
    game.clickMarker = { x: cell.x, y: cell.y, timer: 1 };
    sound.playClick();
  } else if (cell.x === game.world.exit.x && cell.y === game.world.exit.y && !game.world.exitUnlocked) {
    sound.playGateLocked();
    showMessage('The gate is locked — find the gold key first', 2.4);
  }
}

function pointInRect(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.width &&
    point.y >= rect.y && point.y <= rect.y + rect.height;
}

function handleClicks(clicks) {
  for (const click of clicks) {
    if (game.screen === 'title') {
      if (pointInRect(click, TITLE_START_BUTTON)) startRun(0);
      else if (pointInRect(click, TITLE_LEVELS_BUTTON)) game.screen = 'levels';
    } else if (game.screen === 'levels') {
      for (let i = 0; i < LEVEL_DEFS.length; i++) {
        if (i <= game.unlockedLevel && pointInRect(click, levelCardRect(i))) {
          startRun(i);
          break;
        }
      }
    } else if (game.screen === 'playing') {
      if (click.x >= VIEW_X && click.x <= VIEW_X + VIEW_WIDTH &&
          click.y >= VIEW_Y && click.y <= VIEW_Y + VIEW_HEIGHT) {
        handleViewportClick(click);
      }
    } else if (game.screen === 'win' || game.screen === 'complete') {
      if (pointInRect(click, WIN_NEXT_BUTTON)) {
        startRun(game.completedAll ? 0 : game.levelIndex + 1);
      } else if (pointInRect(click, WIN_LEVELS_BUTTON)) {
        game.screen = 'levels';
      }
    }
  }
}

function handlePresses(presses) {
  for (const code of presses) {
    if (code === 'KeyM') {
      sound.setMuted(!sound.isMuted());
      continue;
    }
    if (game.screen === 'title') {
      if (code === 'Enter' || code === 'Space') startRun(0);
      if (code === 'KeyL') game.screen = 'levels';
    } else if (game.screen === 'levels') {
      if (code === 'Escape') game.screen = 'title';
      const digit = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(code);
      if (digit >= 0 && digit <= game.unlockedLevel) startRun(digit);
    } else if (game.screen === 'playing') {
      if (code === 'KeyP') game.screen = 'paused';
      else if (code === 'KeyR') restartLevel();
      else if (code === 'Escape') game.screen = 'levels';
      else if (code === 'KeyE') {
        const key = game.player.cellX + ',' + game.player.cellY;
        if (game.chalkMarks.has(key)) game.chalkMarks.delete(key);
        else game.chalkMarks.add(key);
        sound.playChalk();
      }
    } else if (game.screen === 'paused') {
      if (code === 'KeyP' || code === 'Enter') game.screen = 'playing';
      else if (code === 'KeyR') restartLevel();
      else if (code === 'Escape') game.screen = 'levels';
    } else if (game.screen === 'win' || game.screen === 'complete') {
      if (code === 'Enter' || code === 'Space') {
        startRun(game.completedAll ? 0 : game.levelIndex + 1);
      } else if (code === 'Escape') game.screen = 'levels';
      else if (code === 'KeyR') restartLevel();
    }
  }
}

function update(dt) {
  game.clock += dt;
  if (game.messageTimer > 0) game.messageTimer -= dt;
  if (game.clickMarker && game.clickMarker.timer > 0) game.clickMarker.timer -= dt * 1.6;
  if (input.sawGesture()) sound.unlock();

  handlePresses(input.consumePresses());
  handleClicks(input.consumeClicks());

  if (game.screen !== 'playing') return;
  game.elapsed += dt;

  const blocked = playerBlockedSet();
  const entered = updatePlayer(
    game.player,
    game.world,
    dt,
    input.heldDirection(),
    input.sprintHeld(),
    blocked,
  );
  for (const entry of entered) {
    onCellEntered({ x: entry.x, y: entry.y }, entry.left);
    if (game.screen !== 'playing') return;
  }

  if (game.wraith) {
    const caught = updateWraith(game.wraith, game.world, game.player, dt);
    if (caught) {
      onPlayerCaught();
      return;
    }
    const gap = wraithDistanceToPlayer(game.wraith, game.player);
    if (gap < 5) sound.playWraithPulse(1 - gap / 5);
  }
}

// Snapshot for headless playtests: the same state the HUD shows.
function getSnapshot() {
  const world = game.world;
  return {
    screen: game.screen,
    levelIndex: game.levelIndex,
    levelName: world.definition.name,
    cols: world.grid.cols,
    rows: world.grid.rows,
    playerCell: { x: game.player.cellX, y: game.player.cellY },
    playerPos: { x: game.player.posX, y: game.player.posY },
    steps: game.player.steps,
    elapsed: game.elapsed,
    ink: game.player.ink,
    sprinting: game.player.sprinting,
    moving: game.player.moving,
    pathLength: game.player.pathQueue.length,
    keysHeld: keysHeld(world),
    keysNeeded: world.definition.keysNeeded,
    exitUnlocked: world.exitUnlocked,
    starsHeld: starsHeld(world),
    starsTotal: world.stars.length,
    exploredCount: game.explored.size,
    compassFound: game.compassFound,
    catches: game.catches,
    chalkCount: game.chalkMarks.size,
    unlockedLevel: game.unlockedLevel,
    ratings: { ...game.ratings },
    lastResult: game.lastResult,
    message: game.message,
    wraithCell: game.wraith ? { x: game.wraith.cellX, y: game.wraith.cellY } : null,
    wraithPos: game.wraith ? { x: game.wraith.posX, y: game.wraith.posY } : null,
    start: { ...world.start },
    exit: { ...world.exit },
    keys: world.keys.map((key) => ({ x: key.x, y: key.y, taken: key.taken })),
    stars: world.stars.map((star) => ({ x: star.x, y: star.y, taken: star.taken })),
    wells: world.wells.map((well) => ({ ...well })),
    compassStone: world.compassStone ? { ...world.compassStone } : null,
    cracked: [...world.cracked.values()].map((tile) => ({ x: tile.x, y: tile.y, collapsed: tile.collapsed })),
    collapsed: [...world.collapsed],
    gatesCount: world.gates.size,
    gates: [...world.gates],
  };
}

function pathTo(x, y) {
  return findPath(
    game.world.grid,
    game.world.gates,
    { x: game.player.cellX, y: game.player.cellY },
    { x, y },
    playerBlockedSet(),
  );
}

loadLevel(0);

const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName) {
  setupShot(game, shotName, { loadLevel, showMessage });
  game.frozen = true;
}

window.__inkbound = {
  game,
  getSnapshot,
  startLevel(index) {
    startRun(index);
  },
  pathTo,
  cellToCanvas(x, y) {
    const camera = computeCamera(game);
    return {
      x: VIEW_X + (x - camera.x) * 50 + 25,
      y: VIEW_Y + (y - camera.y) * 50 + 25,
    };
  },
  canMove(fromX, fromY, toX, toY) {
    return canTraverseDirected(game.world.grid, game.world.gates, fromX, fromY, toX, toY, playerBlockedSet());
  },
  chartRouteTo(x, y) {
    // Route existence in the chart itself, ignoring the gate lock.
    return findPath(game.world.grid, game.world.gates, { x: game.player.cellX, y: game.player.cellY }, { x, y }, game.world.collapsed);
  },
  shotReady: false,
};

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (!game.frozen) update(dt);
  drawGame(ctx, game);
  if (shotName) window.__inkbound.shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
