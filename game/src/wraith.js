// INKBOUND ATLAS — the Ink Wraith.
// One job: hunt the cartographer through the corridors. It is faster
// than a walk and slower than a sprint, so ink management is survival.

import { WRAITH_SPEED } from './config.js';
import { findPath } from './mazegen.js';

export function createWraith(spawn) {
  if (!spawn) return null;
  return {
    cellX: spawn.x,
    cellY: spawn.y,
    posX: spawn.x,
    posY: spawn.y,
    targetX: spawn.x,
    targetY: spawn.y,
    moving: false,
    spawn: { x: spawn.x, y: spawn.y },
    pathQueue: [],
    repathTimer: 0,
    pulsePhase: 0,
  };
}

export function resetWraith(wraith) {
  if (!wraith) return;
  wraith.cellX = wraith.spawn.x;
  wraith.cellY = wraith.spawn.y;
  wraith.posX = wraith.spawn.x;
  wraith.posY = wraith.spawn.y;
  wraith.targetX = wraith.spawn.x;
  wraith.targetY = wraith.spawn.y;
  wraith.moving = false;
  wraith.pathQueue = [];
  wraith.repathTimer = 0;
}

// Move the wraith one update. Returns true when it has caught the player.
export function updateWraith(wraith, world, player, dt) {
  if (!wraith) return false;
  wraith.pulsePhase += dt * 6;
  wraith.repathTimer -= dt;

  if (!wraith.moving) {
    if (wraith.repathTimer <= 0 || wraith.pathQueue.length === 0) {
      const path = findPath(
        world.grid,
        world.gates,
        { x: wraith.cellX, y: wraith.cellY },
        { x: player.cellX, y: player.cellY },
        world.collapsed,
      );
      wraith.pathQueue = path || [];
      wraith.repathTimer = 0.35;
    }
    if (wraith.pathQueue.length > 0) {
      const next = wraith.pathQueue.shift();
      wraith.targetX = next.x;
      wraith.targetY = next.y;
      wraith.moving = true;
    }
  }

  if (wraith.moving) {
    const dx = wraith.targetX - wraith.posX;
    const dy = wraith.targetY - wraith.posY;
    const distance = Math.hypot(dx, dy);
    const travel = WRAITH_SPEED * dt;
    if (travel >= distance) {
      wraith.posX = wraith.targetX;
      wraith.posY = wraith.targetY;
      wraith.cellX = wraith.targetX;
      wraith.cellY = wraith.targetY;
      wraith.moving = false;
    } else {
      wraith.posX += (dx / distance) * travel;
      wraith.posY += (dy / distance) * travel;
    }
  }

  const gap = Math.hypot(wraith.posX - player.posX, wraith.posY - player.posY);
  return gap < 0.42;
}

export function wraithDistanceToPlayer(wraith, player) {
  if (!wraith) return Infinity;
  return Math.hypot(wraith.posX - player.posX, wraith.posY - player.posY);
}
