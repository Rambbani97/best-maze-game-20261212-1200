// INKBOUND ATLAS — the cartographer.
// One job: smooth cell-to-cell movement, sprinting on an ink meter,
// and the step counter every arrival feeds.

import { DIRECTIONS, INK_MAX, INK_REGEN, INK_SPRINT_DRAIN, SPRINT_SPEED, WALK_SPEED } from './config.js';
import { canTraverseDirected, cellKey } from './mazegen.js';

export function createPlayer(start) {
  return {
    cellX: start.x,
    cellY: start.y,
    // Render position in cell units; the cartographer glides between centres.
    posX: start.x,
    posY: start.y,
    targetX: start.x,
    targetY: start.y,
    moving: false,
    facing: 'east',
    walkPhase: 0,
    steps: 0,
    ink: INK_MAX,
    sprinting: false,
    pathQueue: [],
    lastCell: { x: start.x, y: start.y },
  };
}

export function resetPlayerToStart(player, start) {
  player.cellX = start.x;
  player.cellY = start.y;
  player.posX = start.x;
  player.posY = start.y;
  player.targetX = start.x;
  player.targetY = start.y;
  player.moving = false;
  player.pathQueue = [];
  player.lastCell = { x: start.x, y: start.y };
  player.ink = INK_MAX;
}

export function queuePath(player, path) {
  player.pathQueue = path ? path.slice() : [];
}

function directionToward(fromX, fromY, toX, toY) {
  for (const dir of DIRECTIONS) {
    if (fromX + dir.dx === toX && fromY + dir.dy === toY) return dir;
  }
  return null;
}

// Advance the cartographer. `heldDirection` is the keyboard direction
// name or null; `wantSprint` is the Shift state; `blocked` holds the
// cells the cartographer may not enter (collapsed tiles, a locked
// gate). Returns the list of cells entered, oldest first.
export function updatePlayer(player, world, dt, heldDirection, wantSprint, blocked) {
  const blockedSet = blocked || world.collapsed;
  const entered = [];
  const canSprint = wantSprint && player.ink > 0;
  player.sprinting = canSprint && player.moving;

  if (!player.moving) {
    let next = null;
    if (heldDirection) {
      player.pathQueue = [];
      const dir = DIRECTIONS.find((entry) => entry.name === heldDirection);
      if (dir) {
        const nx = player.cellX + dir.dx;
        const ny = player.cellY + dir.dy;
        if (canTraverseDirected(world.grid, world.gates, player.cellX, player.cellY, nx, ny, blockedSet)) {
          next = { x: nx, y: ny };
          player.facing = dir.name;
        }
      }
    }
    if (!next && player.pathQueue.length > 0) {
      const candidate = player.pathQueue[0];
      if (
        canTraverseDirected(world.grid, world.gates, player.cellX, player.cellY, candidate.x, candidate.y, blockedSet)
      ) {
        next = candidate;
        player.pathQueue.shift();
        const dir = directionToward(player.cellX, player.cellY, next.x, next.y);
        if (dir) player.facing = dir.name;
      } else {
        // The chart changed under the route (a tile collapsed): stop.
        player.pathQueue = [];
      }
    }
    if (next) {
      player.lastCell = { x: player.cellX, y: player.cellY };
      player.targetX = next.x;
      player.targetY = next.y;
      player.moving = true;
    }
  }

  if (player.moving) {
    const speed = canSprint ? SPRINT_SPEED : WALK_SPEED;
    const dx = player.targetX - player.posX;
    const dy = player.targetY - player.posY;
    const distance = Math.hypot(dx, dy);
    const travel = speed * dt;
    player.walkPhase += dt * (canSprint ? 14 : 9);
    if (canSprint) {
      player.ink = Math.max(0, player.ink - INK_SPRINT_DRAIN * dt);
    }
    if (travel >= distance) {
      player.posX = player.targetX;
      player.posY = player.targetY;
      player.cellX = player.targetX;
      player.cellY = player.targetY;
      player.moving = false;
      player.steps++;
      entered.push({ x: player.cellX, y: player.cellY, left: { ...player.lastCell } });
    } else {
      player.posX += (dx / distance) * travel;
      player.posY += (dy / distance) * travel;
    }
  }

  if (!canSprint) {
    player.ink = Math.min(INK_MAX, player.ink + INK_REGEN * dt);
  }
  return entered;
}

export function refillInk(player) {
  player.ink = INK_MAX;
}

export function playerCellKey(player) {
  return cellKey(player.cellX, player.cellY);
}
