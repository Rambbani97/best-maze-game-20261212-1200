// INKBOUND ATLAS — the filling map and the compass.
// One job: draw only what the cartographer has seen. Explored cells
// appear in ink; the rest of the chart stays dark.

import { COLORS, MAP_HEIGHT, MAP_WIDTH, MAP_X, MAP_Y } from './config.js';
import { cellAt, cellKey } from './mazegen.js';

export function revealAround(explored, centerX, centerY, radius, cols, rows) {
  let added = 0;
  for (let y = centerY - radius; y <= centerY + radius; y++) {
    for (let x = centerX - radius; x <= centerX + radius; x++) {
      if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
      const key = cellKey(x, y);
      if (!explored.has(key)) {
        explored.add(key);
        added++;
      }
    }
  }
  return added;
}

export function drawMinimap(ctx, world, explored, player, wraith) {
  const cols = world.grid.cols;
  const rows = world.grid.rows;
  const cellW = MAP_WIDTH / cols;
  const cellH = MAP_HEIGHT / rows;
  const cellSize = Math.min(cellW, cellH);
  const originX = MAP_X + (MAP_WIDTH - cellSize * cols) / 2;
  const originY = MAP_Y + (MAP_HEIGHT - cellSize * rows) / 2;

  ctx.save();
  ctx.fillStyle = COLORS.mapDark;
  ctx.fillRect(MAP_X - 6, MAP_Y - 6, MAP_WIDTH + 12, MAP_HEIGHT + 12);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(MAP_X - 6, MAP_Y - 6, MAP_WIDTH + 12, MAP_HEIGHT + 12);

  // Explored floor first, then the walls the cartographer has traced.
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!explored.has(cellKey(x, y))) continue;
      ctx.fillStyle = COLORS.mapFloor;
      ctx.fillRect(originX + x * cellSize, originY + y * cellSize, cellSize, cellSize);
    }
  }
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = Math.max(1.4, cellSize * 0.18);
  ctx.beginPath();
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!explored.has(cellKey(x, y))) continue;
      const cell = cellAt(world.grid, x, y);
      const px = originX + x * cellSize;
      const py = originY + y * cellSize;
      if (cell.north) { ctx.moveTo(px, py); ctx.lineTo(px + cellSize, py); }
      if (cell.south) { ctx.moveTo(px, py + cellSize); ctx.lineTo(px + cellSize, py + cellSize); }
      if (cell.west) { ctx.moveTo(px, py); ctx.lineTo(px, py + cellSize); }
      if (cell.east) { ctx.moveTo(px + cellSize, py); ctx.lineTo(px + cellSize, py + cellSize); }
    }
  }
  ctx.stroke();

  const dot = (x, y, radius, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(originX + (x + 0.5) * cellSize, originY + (y + 0.5) * cellSize, radius, 0, Math.PI * 2);
    ctx.fill();
  };

  for (const star of world.stars) {
    if (!star.taken && explored.has(cellKey(star.x, star.y))) {
      dot(star.x, star.y, Math.max(1.6, cellSize * 0.16), COLORS.tealBright);
    }
  }
  for (const key of world.keys) {
    if (!key.taken && explored.has(cellKey(key.x, key.y))) {
      dot(key.x, key.y, Math.max(2, cellSize * 0.2), COLORS.gold);
    }
  }
  if (world.compassStone && !world.compassStone.taken &&
      explored.has(cellKey(world.compassStone.x, world.compassStone.y))) {
    dot(world.compassStone.x, world.compassStone.y, Math.max(2, cellSize * 0.2), '#7ec8e3');
  }
  if (explored.has(cellKey(world.exit.x, world.exit.y))) {
    const ex = originX + (world.exit.x + 0.5) * cellSize;
    const ey = originY + (world.exit.y + 0.5) * cellSize;
    ctx.fillStyle = COLORS.goldBright;
    ctx.beginPath();
    ctx.arc(ex, ey, Math.max(3, cellSize * 0.3), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.exitGreen;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  if (wraith && explored.has(cellKey(wraith.cellX, wraith.cellY))) {
    dot(wraith.cellX, wraith.cellY, Math.max(2.2, cellSize * 0.22), COLORS.wraithEye);
  }

  // The cartographer: a teal dot with a white ring, impossible to lose.
  const px = originX + (player.posX + 0.5) * cellSize;
  const py = originY + (player.posY + 0.5) * cellSize;
  ctx.fillStyle = COLORS.teal;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(3, cellSize * 0.3), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.restore();
}

// The compass needle spins wild until the compass stone is found;
// after that it points at the golden gate.
export function compassAngle(game) {
  if (!game.compassFound) {
    return game.clock * 2.4;
  }
  const dx = game.world.exit.x - game.player.posX;
  const dy = game.world.exit.y - game.player.posY;
  return Math.atan2(dy, dx);
}

export function drawCompass(ctx, centerX, centerY, radius, angle, found) {
  ctx.save();
  ctx.fillStyle = COLORS.parchment;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.wall;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', centerX, centerY - radius + 10);
  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate(angle + Math.PI / 2);
  ctx.fillStyle = found ? COLORS.danger : COLORS.inkSoft;
  ctx.beginPath();
  ctx.moveTo(0, -radius + 12);
  ctx.lineTo(6, 6);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.inkSoft;
  ctx.beginPath();
  ctx.moveTo(0, radius - 12);
  ctx.lineTo(6, -6);
  ctx.lineTo(-6, -6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.arc(centerX, centerY, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
