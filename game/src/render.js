// INKBOUND ATLAS — all drawing.
// One job: paint the parchment chart, the cartographer, the wraith,
// the HUD and every screen. Nothing here changes game state.

import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CELL_PIXELS,
  COLORS,
  PANEL_WIDTH,
  PANEL_X,
  PANEL_Y,
  VIEW_CELLS_X,
  VIEW_CELLS_Y,
  VIEW_HEIGHT,
  VIEW_WIDTH,
  VIEW_X,
  VIEW_Y,
} from './config.js';
import { cellAt, cellKey } from './mazegen.js';
import { keysHeld, starsHeld } from './world.js';
import { compassAngle, drawCompass, drawMinimap } from './minimap.js';
import { cellHash } from './random.js';

export const TITLE_START_BUTTON = { x: 249, y: 492, width: 400, height: 56 };
export const TITLE_LEVELS_BUTTON = { x: 249, y: 556, width: 400, height: 44 };
export const WIN_NEXT_BUTTON = { x: 440, y: 520, width: 400, height: 60 };
export const WIN_LEVELS_BUTTON = { x: 440, y: 592, width: 400, height: 48 };

export function levelCardRect(index) {
  return { x: 190 + index * 184, y: 300, width: 168, height: 210 };
}

export function computeCamera(game) {
  const cols = game.world.grid.cols;
  const rows = game.world.grid.rows;
  let camX = game.player.posX + 0.5 - VIEW_CELLS_X / 2;
  let camY = game.player.posY + 0.5 - VIEW_CELLS_Y / 2;
  camX = Math.max(0, Math.min(Math.max(0, cols - VIEW_CELLS_X), camX));
  camY = Math.max(0, Math.min(Math.max(0, rows - VIEW_CELLS_Y), camY));
  if (cols <= VIEW_CELLS_X) camX = (cols - VIEW_CELLS_X) / 2;
  if (rows <= VIEW_CELLS_Y) camY = (rows - VIEW_CELLS_Y) / 2;
  return { x: camX, y: camY };
}

export function canvasPointToCell(game, point) {
  const camera = computeCamera(game);
  const cellX = Math.floor(camera.x + (point.x - VIEW_X) / CELL_PIXELS);
  const cellY = Math.floor(camera.y + (point.y - VIEW_Y) / CELL_PIXELS);
  return { x: cellX, y: cellY };
}

function cellToPixel(camera, cellX, cellY) {
  return {
    x: VIEW_X + (cellX - camera.x) * CELL_PIXELS,
    y: VIEW_Y + (cellY - camera.y) * CELL_PIXELS,
  };
}

export function formatTime(seconds) {
  const whole = Math.max(0, seconds);
  const minutes = Math.floor(whole / 60);
  const secs = Math.floor(whole % 60);
  const tenths = Math.floor((whole * 10) % 10);
  const pad = (value) => String(value).padStart(2, '0');
  return pad(minutes) + ':' + pad(secs) + '.' + tenths;
}

function drawParchment(ctx) {
  ctx.fillStyle = COLORS.parchment;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  // Deterministic paper speckle so every frame paints the same sheet.
  ctx.fillStyle = 'rgba(122, 84, 40, 0.10)';
  for (let i = 0; i < 260; i++) {
    const x = cellHash(i, 7, 31) * CANVAS_WIDTH;
    const y = cellHash(i, 13, 47) * CANVAS_HEIGHT;
    ctx.fillRect(x, y, 3, 2);
  }
  ctx.strokeStyle = COLORS.wall;
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, CANVAS_WIDTH - 12, CANVAS_HEIGHT - 12);
}

function drawFloorCell(ctx, camera, cell) {
  const point = cellToPixel(camera, cell.x, cell.y);
  ctx.fillStyle = (cell.x + cell.y) % 2 === 0 ? COLORS.floorA : COLORS.floorB;
  ctx.fillRect(point.x, point.y, CELL_PIXELS, CELL_PIXELS);
  ctx.fillStyle = 'rgba(90, 61, 36, 0.16)';
  for (let i = 0; i < 3; i++) {
    const sx = point.x + 6 + cellHash(cell.x, cell.y, i + 1) * (CELL_PIXELS - 12);
    const sy = point.y + 6 + cellHash(cell.x, cell.y, i + 11) * (CELL_PIXELS - 12);
    ctx.beginPath();
    ctx.arc(sx, sy, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCrackedTile(ctx, camera, tile) {
  const point = cellToPixel(camera, tile.x, tile.y);
  const cx = point.x + CELL_PIXELS / 2;
  const cy = point.y + CELL_PIXELS / 2;
  if (tile.collapsed) {
    ctx.fillStyle = '#1c0f06';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 21, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a3421';
    ctx.beginPath();
    ctx.arc(cx - 10, cy + 8, 4, 0, Math.PI * 2);
    ctx.arc(cx + 12, cy + 6, 3, 0, Math.PI * 2);
    ctx.arc(cx + 2, cy - 10, 3.4, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.strokeStyle = tile.held ? 'rgba(58,36,21,0.45)' : '#2c1a0d';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - 18, cy - 4);
  ctx.lineTo(cx - 6, cy + 2);
  ctx.lineTo(cx + 4, cy - 8);
  ctx.lineTo(cx + 16, cy + 3);
  ctx.moveTo(cx - 6, cy + 2);
  ctx.lineTo(cx - 2, cy + 14);
  ctx.moveTo(cx + 4, cy - 8);
  ctx.lineTo(cx + 10, cy - 16);
  ctx.stroke();
  ctx.fillStyle = 'rgba(58,36,21,0.10)';
  ctx.fillRect(point.x + 3, point.y + 3, CELL_PIXELS - 6, CELL_PIXELS - 6);
}

function drawInkWell(ctx, camera, well, clock) {
  const point = cellToPixel(camera, well.x, well.y);
  const cx = point.x + CELL_PIXELS / 2;
  const cy = point.y + CELL_PIXELS / 2;
  const bob = Math.sin(clock * 2.2 + well.x) * 1.5;
  ctx.fillStyle = '#5a3d24';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 8, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#123a4d';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2 + bob * 0.3, 12, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7ec8e3';
  ctx.beginPath();
  ctx.ellipse(cx - 4, cy - 1 + bob * 0.3, 4.5, 2.6, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#123a4d';
  ctx.beginPath();
  ctx.arc(cx + 8, cy - 9 + bob, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawKey(ctx, camera, key, clock) {
  const point = cellToPixel(camera, key.x, key.y);
  const cx = point.x + CELL_PIXELS / 2;
  const cy = point.y + CELL_PIXELS / 2 + Math.sin(clock * 3 + key.x * 2) * 2.5;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.5);
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(-8, 0, 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(16, 0);
  ctx.moveTo(11, 0);
  ctx.lineTo(11, 7);
  ctx.moveTo(16, 0);
  ctx.lineTo(16, 9);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(245, 184, 30, 0.22)';
  ctx.beginPath();
  ctx.arc(cx, cy, 19, 0, Math.PI * 2);
  ctx.fill();
}

function drawCompassStar(ctx, camera, star, clock) {
  const point = cellToPixel(camera, star.x, star.y);
  const cx = point.x + CELL_PIXELS / 2;
  const cy = point.y + CELL_PIXELS / 2;
  const pulse = 1 + Math.sin(clock * 3.4 + star.y * 3) * 0.12;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = COLORS.tealBright;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const radius = i % 2 === 0 ? 14 : 6;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8fff9';
  ctx.beginPath();
  ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCompassStone(ctx, camera, stone, clock) {
  const point = cellToPixel(camera, stone.x, stone.y);
  const cx = point.x + CELL_PIXELS / 2;
  const cy = point.y + CELL_PIXELS / 2;
  ctx.fillStyle = '#8d9aa5';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 15, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#aebac2';
  ctx.beginPath();
  ctx.ellipse(cx - 3, cy, 11, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  const angle = clock * 2.4;
  ctx.strokeStyle = COLORS.danger;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(angle) * 9, cy + Math.sin(angle) * 9);
  ctx.stroke();
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawExitGate(ctx, camera, game) {
  const exit = game.world.exit;
  const point = cellToPixel(camera, exit.x, exit.y);
  const cx = point.x + CELL_PIXELS / 2;
  const cy = point.y + CELL_PIXELS / 2;
  const pulse = 0.5 + 0.5 * Math.sin(game.clock * 3.2);
  const unlocked = game.world.exitUnlocked;

  // A beam of light so the way out reads from across the chart.
  const beam = ctx.createLinearGradient(cx, point.y - 130, cx, point.y + CELL_PIXELS);
  beam.addColorStop(0, 'rgba(255, 217, 77, 0)');
  beam.addColorStop(1, 'rgba(255, 217, 77,' + (0.35 + pulse * 0.3) + ')');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(cx - 9, point.y - 130);
  ctx.lineTo(cx + 9, point.y - 130);
  ctx.lineTo(cx + 24, point.y + CELL_PIXELS);
  ctx.lineTo(cx - 24, point.y + CELL_PIXELS);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 217, 77,' + (0.25 + pulse * 0.25) + ')';
  ctx.beginPath();
  ctx.arc(cx, cy, 24 + pulse * 5, 0, Math.PI * 2);
  ctx.fill();

  // The gate arch.
  ctx.fillStyle = unlocked ? COLORS.exitGreen : '#8a6d1f';
  ctx.fillRect(point.x + 5, point.y + 10, 7, CELL_PIXELS - 12);
  ctx.fillRect(point.x + CELL_PIXELS - 12, point.y + 10, 7, CELL_PIXELS - 12);
  ctx.beginPath();
  ctx.arc(cx, point.y + 14, 19, Math.PI, 0);
  ctx.lineWidth = 7;
  ctx.strokeStyle = unlocked ? COLORS.exitGreen : '#8a6d1f';
  ctx.stroke();

  if (unlocked) {
    ctx.fillStyle = 'rgba(47, 174, 78, 0.30)';
    ctx.fillRect(point.x + 12, point.y + 12, CELL_PIXELS - 24, CELL_PIXELS - 14);
    ctx.fillStyle = COLORS.goldBright;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', cx, point.y + CELL_PIXELS - 6);
  } else {
    ctx.strokeStyle = '#3a2c10';
    ctx.lineWidth = 3.4;
    for (let i = 0; i < 3; i++) {
      const bx = point.x + 17 + i * 8;
      ctx.beginPath();
      ctx.moveTo(bx, point.y + 12);
      ctx.lineTo(bx, point.y + CELL_PIXELS - 4);
      ctx.stroke();
    }
    ctx.fillStyle = COLORS.gold;
    ctx.fillRect(cx - 7, cy - 3, 14, 12);
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy - 3, 6, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#3a2c10';
    ctx.beginPath();
    ctx.arc(cx, cy + 3, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWalls(ctx, camera, game) {
  const grid = game.world.grid;
  ctx.lineCap = 'square';
  for (let y = 0; y < grid.rows; y++) {
    for (let x = 0; x < grid.cols; x++) {
      const cell = cellAt(grid, x, y);
      const point = cellToPixel(camera, x, y);
      if (point.x + CELL_PIXELS < VIEW_X || point.x > VIEW_X + VIEW_WIDTH) continue;
      if (point.y + CELL_PIXELS < VIEW_Y || point.y > VIEW_Y + VIEW_HEIGHT) continue;
      ctx.strokeStyle = COLORS.wall;
      ctx.lineWidth = 8;
      ctx.beginPath();
      if (cell.north) { ctx.moveTo(point.x, point.y); ctx.lineTo(point.x + CELL_PIXELS, point.y); }
      if (cell.south) { ctx.moveTo(point.x, point.y + CELL_PIXELS); ctx.lineTo(point.x + CELL_PIXELS, point.y + CELL_PIXELS); }
      if (cell.west) { ctx.moveTo(point.x, point.y); ctx.lineTo(point.x, point.y + CELL_PIXELS); }
      if (cell.east) { ctx.moveTo(point.x + CELL_PIXELS, point.y); ctx.lineTo(point.x + CELL_PIXELS, point.y + CELL_PIXELS); }
      ctx.stroke();
      ctx.strokeStyle = COLORS.wallTop;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      if (cell.north) { ctx.moveTo(point.x, point.y - 2); ctx.lineTo(point.x + CELL_PIXELS, point.y - 2); }
      if (cell.west) { ctx.moveTo(point.x - 2, point.y); ctx.lineTo(point.x - 2, point.y + CELL_PIXELS); }
      ctx.stroke();
    }
  }
  // Ink posts where walls meet.
  ctx.fillStyle = COLORS.ink;
  for (let y = 0; y <= grid.rows; y++) {
    for (let x = 0; x <= grid.cols; x++) {
      const point = cellToPixel(camera, x, y);
      if (point.x < VIEW_X - 4 || point.x > VIEW_X + VIEW_WIDTH + 4) continue;
      if (point.y < VIEW_Y - 4 || point.y > VIEW_Y + VIEW_HEIGHT + 4) continue;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawOneWayArrows(ctx, camera, game) {
  ctx.fillStyle = COLORS.teal;
  for (const gate of game.world.gates) {
    const parts = gate.split('>');
    const from = parts[0].split(',');
    const to = parts[1].split(',');
    const fx = Number(from[0]);
    const fy = Number(from[1]);
    const tx = Number(to[0]);
    const ty = Number(to[1]);
    // The stored direction is the blocked one; the arrow shows the flow.
    const midX = (fx + tx) / 2;
    const midY = (fy + ty) / 2;
    const point = cellToPixel(camera, midX, midY);
    const cx = point.x + CELL_PIXELS / 2;
    const cy = point.y + CELL_PIXELS / 2;
    const angle = Math.atan2(fy - ty, fx - tx);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-7, -7);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawChalkMarks(ctx, camera, game) {
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  for (const key of game.chalkMarks) {
    const parts = key.split(',');
    const point = cellToPixel(camera, Number(parts[0]), Number(parts[1]));
    const cx = point.x + CELL_PIXELS / 2;
    const cy = point.y + CELL_PIXELS / 2;
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy - 9);
    ctx.lineTo(cx + 9, cy + 9);
    ctx.moveTo(cx + 9, cy - 9);
    ctx.lineTo(cx - 9, cy + 9);
    ctx.stroke();
  }
}

function drawPathDots(ctx, camera, game) {
  ctx.fillStyle = 'rgba(15, 122, 109, 0.55)';
  for (const step of game.player.pathQueue) {
    const point = cellToPixel(camera, step.x, step.y);
    ctx.beginPath();
    ctx.arc(point.x + CELL_PIXELS / 2, point.y + CELL_PIXELS / 2, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (game.clickMarker && game.clickMarker.timer > 0) {
    const point = cellToPixel(camera, game.clickMarker.x, game.clickMarker.y);
    const cx = point.x + CELL_PIXELS / 2;
    const cy = point.y + CELL_PIXELS / 2;
    const ring = 8 + (1 - game.clickMarker.timer) * 14;
    ctx.strokeStyle = COLORS.teal;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, ring, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawCartographer(ctx, camera, game) {
  const player = game.player;
  const point = cellToPixel(camera, player.posX, player.posY);
  const cx = point.x + CELL_PIXELS / 2;
  const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * 3 : 0;
  const cy = point.y + CELL_PIXELS / 2 - bob;

  ctx.fillStyle = 'rgba(58, 36, 21, 0.25)';
  ctx.beginPath();
  ctx.ellipse(cx, point.y + CELL_PIXELS - 7, 13, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (player.sprinting) {
    ctx.strokeStyle = 'rgba(15, 122, 109, 0.6)';
    ctx.lineWidth = 2.6;
    const backX = player.facing === 'east' ? -1 : player.facing === 'west' ? 1 : 0;
    const backY = player.facing === 'south' ? -1 : player.facing === 'north' ? 1 : 0;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + backX * 14 + i * 5, cy + backY * 14 + i * 4);
      ctx.lineTo(cx + backX * 26 + i * 5, cy + backY * 26 + i * 4);
      ctx.stroke();
    }
  }

  // Teal cloak, parchment face, a brass compass in hand.
  ctx.fillStyle = COLORS.teal;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 12);
  ctx.lineTo(cx + 13, cy + 14);
  ctx.lineTo(cx - 13, cy + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.tealDark;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 12);
  ctx.lineTo(cx + 13, cy + 14);
  ctx.lineTo(cx + 4, cy + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath();
  ctx.arc(cx, cy - 13, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.ink;
  ctx.beginPath();
  ctx.arc(cx, cy - 17, 8, Math.PI, 0);
  ctx.fill();
  const lookX = player.facing === 'east' ? 2.4 : player.facing === 'west' ? -2.4 : 0;
  const lookY = player.facing === 'south' ? 1.6 : player.facing === 'north' ? -1.2 : 0;
  ctx.fillStyle = COLORS.ink;
  ctx.beginPath();
  ctx.arc(cx - 3 + lookX, cy - 13 + lookY, 1.4, 0, Math.PI * 2);
  ctx.arc(cx + 3 + lookX, cy - 13 + lookY, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.arc(cx + 11, cy + 3, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function drawWraith(ctx, camera, game) {
  const wraith = game.wraith;
  if (!wraith) return;
  const point = cellToPixel(camera, wraith.posX, wraith.posY);
  const cx = point.x + CELL_PIXELS / 2;
  const cy = point.y + CELL_PIXELS / 2;
  const swell = 1 + Math.sin(wraith.pulsePhase) * 0.09;

  ctx.fillStyle = 'rgba(36, 20, 40, 0.30)';
  ctx.beginPath();
  ctx.ellipse(cx, point.y + CELL_PIXELS - 6, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COLORS.wraith;
  ctx.beginPath();
  const wobble = wraith.pulsePhase;
  for (let i = 0; i <= 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const radius = 17 * swell + Math.sin(angle * 3 + wobble) * 2.6;
    const px = cx + Math.cos(angle) * radius;
    const py = cy - 3 + Math.sin(angle) * radius * 1.08;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = COLORS.wraithEye;
  ctx.beginPath();
  ctx.arc(cx - 6, cy - 6, 3, 0, Math.PI * 2);
  ctx.arc(cx + 6, cy - 6, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 90, 60, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy + 3, 6, 0.25 * Math.PI, 0.75 * Math.PI);
  ctx.stroke();

  ctx.fillStyle = 'rgba(36, 20, 40, 0.55)';
  for (let i = 0; i < 3; i++) {
    const drift = Math.sin(wobble * 1.3 + i * 2.1) * 5;
    ctx.beginPath();
    ctx.arc(cx - 12 + i * 12 + drift, cy + 16 + i * 2, 3.4 - i * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMazeViewport(ctx, game) {
  const camera = computeCamera(game);
  ctx.save();
  ctx.beginPath();
  ctx.rect(VIEW_X, VIEW_Y, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.clip();
  ctx.fillStyle = COLORS.parchmentDark;
  ctx.fillRect(VIEW_X, VIEW_Y, VIEW_WIDTH, VIEW_HEIGHT);

  const grid = game.world.grid;
  const minCellX = Math.max(0, Math.floor(camera.x));
  const maxCellX = Math.min(grid.cols - 1, Math.ceil(camera.x + VIEW_CELLS_X));
  const minCellY = Math.max(0, Math.floor(camera.y));
  const maxCellY = Math.min(grid.rows - 1, Math.ceil(camera.y + VIEW_CELLS_Y));

  for (let y = minCellY; y <= maxCellY; y++) {
    for (let x = minCellX; x <= maxCellX; x++) {
      drawFloorCell(ctx, camera, cellAt(grid, x, y));
    }
  }
  for (const tile of game.world.cracked.values()) drawCrackedTile(ctx, camera, tile);
  for (const well of game.world.wells) drawInkWell(ctx, camera, well, game.clock);
  drawChalkMarks(ctx, camera, game);
  drawPathDots(ctx, camera, game);
  drawExitGate(ctx, camera, game);
  for (const key of game.world.keys) {
    if (!key.taken) drawKey(ctx, camera, key, game.clock);
  }
  for (const star of game.world.stars) {
    if (!star.taken) drawCompassStar(ctx, camera, star, game.clock);
  }
  if (game.world.compassStone && !game.world.compassStone.taken) {
    drawCompassStone(ctx, camera, game.world.compassStone, game.clock);
  }
  drawOneWayArrows(ctx, camera, game);
  drawWalls(ctx, camera, game);
  drawWraith(ctx, camera, game);
  drawCartographer(ctx, camera, game);

  // Wraith warning vignette when it closes in.
  if (game.wraith && game.screen === 'playing') {
    const gap = Math.hypot(game.wraith.posX - game.player.posX, game.wraith.posY - game.player.posY);
    if (gap < 4) {
      const strength = (4 - gap) / 4;
      ctx.strokeStyle = 'rgba(181, 52, 31,' + (0.25 + strength * 0.45) + ')';
      ctx.lineWidth = 10;
      ctx.strokeRect(VIEW_X + 5, VIEW_Y + 5, VIEW_WIDTH - 10, VIEW_HEIGHT - 10);
    }
  }
  ctx.restore();

  ctx.strokeStyle = COLORS.wall;
  ctx.lineWidth = 4;
  ctx.strokeRect(VIEW_X, VIEW_Y, VIEW_WIDTH, VIEW_HEIGHT);
}

function hudStat(ctx, label, value, x, y) {
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 27px Georgia, serif';
  ctx.fillText(value, x, y + 30);
}

function drawHudBar(ctx, game) {
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(12, 12, CANVAS_WIDTH - 24, 66);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, CANVAS_WIDTH - 24, 66);

  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.goldBright;
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('INKBOUND ATLAS', 28, 42);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(game.world.definition.name, 28, 66);

  hudStat(ctx, 'TIME', formatTime(game.elapsed), 330, 34);
  hudStat(ctx, 'STEPS', String(game.player.steps), 500, 34);
  hudStat(ctx, 'KEYS', keysHeld(game.world) + '/' + game.world.definition.keysNeeded, 640, 34);
  hudStat(ctx, 'STARS', starsHeld(game.world) + '/' + game.world.stars.length, 760, 34);

  // Ink meter: sprinting spends it, wells refill it.
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText('INK — hold SHIFT to sprint', 890, 34);
  ctx.fillStyle = '#17100a';
  ctx.fillRect(890, 42, 250, 18);
  const inkWidth = (game.player.ink / 100) * 250;
  ctx.fillStyle = game.player.ink > 25 ? COLORS.tealBright : COLORS.danger;
  ctx.fillRect(890, 42, inkWidth, 18);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(890, 42, 250, 18);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(Math.round(game.player.ink) + '', 1150, 57);

  if (game.sound.isMuted()) {
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText('MUTED (M)', CANVAS_WIDTH - 28, 70);
    ctx.textAlign = 'left';
  }
}

function drawSidePanel(ctx, game) {
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(PANEL_X, PANEL_Y, PANEL_WIDTH, 550);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 3;
  ctx.strokeRect(PANEL_X, PANEL_Y, PANEL_WIDTH, 550);

  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('CHART — fills as you explore', PANEL_X + 16, PANEL_Y + 30);

  drawMinimap(ctx, game.world, game.explored, game.player, game.wraith);

  const totalCells = game.world.grid.cols * game.world.grid.rows;
  const exploredPercent = Math.round((game.explored.size / totalCells) * 100);
  ctx.fillStyle = COLORS.goldBright;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText(exploredPercent + '% of the chart inked', PANEL_X + 16, PANEL_Y + 326);

  drawCompass(ctx, PANEL_X + 62, PANEL_Y + 392, 46, compassAngle(game), game.compassFound);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText(game.compassFound ? 'Compass points to the gate' : 'Compass spins wild…', PANEL_X + 122, PANEL_Y + 384);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '15px Georgia, serif';
  ctx.fillText(game.compassFound ? 'Follow the red needle.' : 'Find the compass stone.', PANEL_X + 122, PANEL_Y + 406);

  // Legend: every mark on the chart, named.
  const legendY = PANEL_Y + 452;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.arc(PANEL_X + 24, legendY - 5, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.hudText;
  ctx.fillText('gold key opens the gate', PANEL_X + 40, legendY);
  ctx.fillStyle = COLORS.tealBright;
  ctx.beginPath();
  ctx.arc(PANEL_X + 24, legendY + 19, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.hudText;
  ctx.fillText('compass star = score', PANEL_X + 40, legendY + 24);
  ctx.fillStyle = COLORS.wraithEye;
  ctx.beginPath();
  ctx.arc(PANEL_X + 24, legendY + 43, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.hudText;
  ctx.fillText('red = Ink Wraith — run!', PANEL_X + 40, legendY + 48);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '14px Georgia, serif';
  ctx.fillText('Cracked tiles collapse behind you.', PANEL_X + 16, legendY + 74);
  ctx.fillText('Teal arrows flow one way only.', PANEL_X + 16, legendY + 94);
}

function drawHintBar(ctx, game) {
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(12, 656, CANVAS_WIDTH - 24, 52);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 656, CANVAS_WIDTH - 24, 52);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD / arrows move · CLICK a cell to walk there · SHIFT sprint · E chalk mark · P pause · R restart · M mute', 28, 689);
}

function drawMessageToast(ctx, game) {
  if (!game.message || game.messageTimer <= 0) return;
  const alpha = Math.min(1, game.messageTimer / 0.4);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = 'bold 23px Georgia, serif';
  const width = ctx.measureText(game.message).width + 44;
  const x = VIEW_X + (VIEW_WIDTH - width) / 2;
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(x, VIEW_Y + 14, width, 46);
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, VIEW_Y + 14, width, 46);
  ctx.fillStyle = COLORS.hudText;
  ctx.textAlign = 'center';
  ctx.fillText(game.message, VIEW_X + VIEW_WIDTH / 2, VIEW_Y + 45);
  ctx.restore();
}

function drawButton(ctx, rect, label, highlighted) {
  ctx.fillStyle = highlighted ? COLORS.teal : COLORS.panel;
  ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 3;
  ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, rect.x + rect.width / 2, rect.y + rect.height / 2 + 9);
}

function drawTitleScreen(ctx, game) {
  drawMazeViewport(ctx, game);
  ctx.fillStyle = 'rgba(30, 19, 10, 0.62)';
  ctx.fillRect(VIEW_X, VIEW_Y, VIEW_WIDTH, VIEW_HEIGHT);

  const centerX = VIEW_X + VIEW_WIDTH / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.goldBright;
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText('INKBOUND ATLAS', centerX, 192);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText('You are the cartographer trapped in a living ink maze.', centerX, 230);
  ctx.fillText('Chart every level. Reach the Compass Tower.', centerX, 258);

  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillStyle = COLORS.hudText;
  const lines = [
    'WASD / arrows move — or CLICK a cell to walk there',
    'SHIFT sprints on ink · wells refill · E drops chalk',
    'Find gold keys, open the glowing gate, beat the clock',
    'Cracked tiles collapse behind you — wrong turns cost',
    'From level 3 the Ink Wraith hunts you. Sprint!',
  ];
  lines.forEach((line, index) => {
    ctx.fillText(line, centerX, 312 + index * 32);
  });

  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '15px Georgia, serif';
  ctx.fillText('The chart fills as you explore · every run is timed and counted', centerX, 474);

  drawButton(ctx, TITLE_START_BUTTON, 'START — LEVEL 1', true);
  drawButton(ctx, TITLE_LEVELS_BUTTON, 'CHOOSE LEVEL', false);
}

function drawLevelSelect(ctx, game) {
  ctx.fillStyle = 'rgba(30, 19, 10, 0.88)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.goldBright;
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('CHOOSE YOUR CHART', CANVAS_WIDTH / 2, 140);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '21px Georgia, serif';
  ctx.fillText('Finish a level to unlock the next. Click a card or press 1–5.', CANVAS_WIDTH / 2, 182);

  game.levels.forEach((level, index) => {
    const rect = levelCardRect(index);
    const unlocked = index <= game.unlockedLevel;
    ctx.fillStyle = unlocked ? COLORS.parchment : '#4a3a28';
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
    ctx.strokeStyle = unlocked ? COLORS.gold : COLORS.panelEdge;
    ctx.lineWidth = 3;
    ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
    ctx.fillStyle = unlocked ? COLORS.ink : COLORS.hudDim;
    ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText(String(index + 1), rect.x + rect.width / 2, rect.y + 56);
    ctx.font = 'bold 16px Georgia, serif';
    const shortName = level.name.split('·')[1] ? level.name.split('·')[1].trim() : level.name;
    ctx.fillText(shortName, rect.x + rect.width / 2, rect.y + 92);
    ctx.font = '15px Georgia, serif';
    ctx.fillText(level.cols + ' × ' + level.rows + ' maze', rect.x + rect.width / 2, rect.y + 118);
    ctx.fillText(level.keysNeeded > 0 ? level.keysNeeded + ' key' + (level.keysNeeded > 1 ? 's' : '') : 'open gate', rect.x + rect.width / 2, rect.y + 140);
    ctx.fillText(level.wraith ? 'Wraith haunts it' : 'No wraith', rect.x + rect.width / 2, rect.y + 162);
    const rating = game.ratings[index] || 0;
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillStyle = unlocked ? COLORS.gold : COLORS.hudDim;
    ctx.fillText('★'.repeat(rating) + '☆'.repeat(3 - rating), rect.x + rect.width / 2, rect.y + 194);
    if (!unlocked) {
      ctx.fillStyle = COLORS.hudText;
      ctx.font = 'bold 17px Georgia, serif';
      ctx.fillText('LOCKED', rect.x + rect.width / 2, rect.y + 56 + 44);
    }
  });

  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '17px Georgia, serif';
  ctx.fillText('ESC returns to the title', CANVAS_WIDTH / 2, 580);
}

function drawPauseOverlay(ctx) {
  ctx.fillStyle = 'rgba(30, 19, 10, 0.66)';
  ctx.fillRect(VIEW_X, VIEW_Y, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.goldBright;
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText('PAUSED', VIEW_X + VIEW_WIDTH / 2, VIEW_Y + 240);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('P resume · R restart level · ESC choose level', VIEW_X + VIEW_WIDTH / 2, VIEW_Y + 292);
}

function drawWinScreen(ctx, game) {
  const result = game.lastResult;
  ctx.fillStyle = 'rgba(30, 19, 10, 0.78)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.fillStyle = COLORS.parchment;
  ctx.fillRect(340, 110, 600, 500);
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 5;
  ctx.strokeRect(340, 110, 600, 500);

  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.tealDark;
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText(game.completedAll ? 'THE COMPASS TOWER IS YOURS!' : 'LEVEL COMPLETE!', CANVAS_WIDTH / 2, 186);
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText(result.levelName, CANVAS_WIDTH / 2, 226);

  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('★'.repeat(result.rating) + '☆'.repeat(3 - result.rating), CANVAS_WIDTH / 2, 300);

  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 28px Georgia, serif';
  ctx.fillText('TIME   ' + formatTime(result.seconds), CANVAS_WIDTH / 2, 364);
  ctx.fillText('STEPS   ' + result.steps, CANVAS_WIDTH / 2, 404);
  ctx.fillText('COMPASS STARS   ' + result.stars + ' / ' + result.starsTotal, CANVAS_WIDTH / 2, 444);
  ctx.font = '19px Georgia, serif';
  ctx.fillStyle = COLORS.inkSoft;
  ctx.fillText('Chart inked: ' + result.exploredPercent + '% · Wraith catches: ' + result.catches, CANVAS_WIDTH / 2, 480);

  if (!game.completedAll) {
    drawButton(ctx, WIN_NEXT_BUTTON, 'NEXT LEVEL (ENTER)', true);
  } else {
    drawButton(ctx, WIN_NEXT_BUTTON, 'PLAY AGAIN (ENTER)', true);
  }
  drawButton(ctx, WIN_LEVELS_BUTTON, 'CHOOSE LEVEL (ESC)', false);
}

export function drawGame(ctx, game) {
  drawParchment(ctx);
  drawHudBar(ctx, game);
  if (game.screen === 'title') {
    drawTitleScreen(ctx, game);
    drawSidePanel(ctx, game);
    drawHintBar(ctx, game);
    return;
  }
  if (game.screen === 'levels') {
    drawMazeViewport(ctx, game);
    drawSidePanel(ctx, game);
    drawHintBar(ctx, game);
    drawLevelSelect(ctx, game);
    return;
  }
  drawMazeViewport(ctx, game);
  drawSidePanel(ctx, game);
  drawHintBar(ctx, game);
  drawMessageToast(ctx, game);
  if (game.screen === 'paused') drawPauseOverlay(ctx);
  if (game.screen === 'win' || game.screen === 'complete') drawWinScreen(ctx, game);
}

export function exploredCellCount(game) {
  return game.explored.size;
}

export function cellKeyForRender(x, y) {
  return cellKey(x, y);
}
