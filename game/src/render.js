// Canvas rendering: textured stone walls with gold trim, themed floors and
// decoration, big readable sprites, a warm lantern light, the filling
// minimap, a large HUD, and the title / pause / win overlays. Everything
// decorative comes from a per-cell hash, so a fixed scene renders the same
// bytes every time.

import { hash2 } from './rng.js';
import { DIR, cellKey } from './path.js';
import { LEVELS, COLOURBLIND } from './levels.js';

export const TILE = 44;
export const VIEW = { x: 16, y: 74, w: 860, h: 630 };
export const PANEL = { x: 892, y: 74, w: 372, h: 630 };

function themeOf(game) {
  const t = { ...game.config.theme };
  if (game.colourblind) Object.assign(t, COLOURBLIND);
  return t;
}

function moverPos(m) {
  return { x: m.cx + (m.tx - m.cx) * m.prog, y: m.cy + (m.ty - m.cy) * m.prog };
}

export function cameraFor(game) {
  const p = moverPos(game.player);
  const vw = VIEW.w / TILE, vh = VIEW.h / TILE;
  let camX = p.x + 0.5 - vw / 2, camY = p.y + 0.5 - vh / 2;
  camX = Math.max(0, Math.min(Math.max(0, game.maze.w - vw), camX));
  camY = Math.max(0, Math.min(Math.max(0, game.maze.h - vh), camY));
  if (game.maze.w < vw) camX = (game.maze.w - vw) / 2;
  if (game.maze.h < vh) camY = (game.maze.h - vh) / 2;
  return { x: camX, y: camY };
}

function toScreen(cam, cx, cy) {
  return { x: VIEW.x + (cx - cam.x) * TILE, y: VIEW.y + (cy - cam.y) * TILE };
}

export function screenToCell(game, sx, sy) {
  const cam = cameraFor(game);
  const cx = Math.floor(cam.x + (sx - VIEW.x) / TILE);
  const cy = Math.floor(cam.y + (sy - VIEW.y) / TILE);
  if (cx < 0 || cy < 0 || cx >= game.maze.w || cy >= game.maze.h) return null;
  return { x: cx, y: cy };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStarShape(ctx, x, y, r, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,0,0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawKeyIcon(ctx, x, y, s, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = colour;
  ctx.lineWidth = 3.4 * s;
  ctx.beginPath(); ctx.arc(-5 * s, 0, 5.4 * s, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(11 * s, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(7 * s, 0); ctx.lineTo(7 * s, 5 * s); ctx.moveTo(11 * s, 0); ctx.lineTo(11 * s, 6 * s); ctx.stroke();
  ctx.restore();
}

function drawFloorAndDecor(ctx, game, cam, theme) {
  const maze = game.maze;
  const x0 = Math.max(0, Math.floor(cam.x)), y0 = Math.max(0, Math.floor(cam.y));
  const x1 = Math.min(maze.w - 1, Math.ceil(cam.x + VIEW.w / TILE)), y1 = Math.min(maze.h - 1, Math.ceil(cam.y + VIEW.h / TILE));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const s = toScreen(cam, x, y);
    const h = hash2(x, y, maze.config.seed);
    ctx.fillStyle = (x + y) % 2 === 0 ? theme.floorA : theme.floorB;
    ctx.fillRect(s.x, s.y, TILE, TILE);
    // Carpet runner patches and floor runes keep corridors from looking bare.
    if (h < 0.16) {
      ctx.fillStyle = theme.rug;
      ctx.globalAlpha = 0.55;
      ctx.fillRect(s.x + 5, s.y + 5, TILE - 10, TILE - 10);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = theme.trim; ctx.lineWidth = 1.4;
      ctx.strokeRect(s.x + 8.5, s.y + 8.5, TILE - 17, TILE - 17);
    } else if (h > 0.86) {
      ctx.strokeStyle = 'rgba(255,240,200,0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(s.x + TILE / 2, s.y + TILE / 2, 9, 0, Math.PI * 2);
      ctx.moveTo(s.x + TILE / 2 - 6, s.y + TILE / 2); ctx.lineTo(s.x + TILE / 2 + 6, s.y + TILE / 2);
      ctx.stroke();
    }
    if (theme.decor === 'vines' && h > 0.7 && h < 0.8) {
      ctx.strokeStyle = 'rgba(90,200,120,0.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(s.x + 6, s.y + TILE - 4);
      ctx.quadraticCurveTo(s.x + TILE / 2, s.y + TILE / 3, s.x + TILE - 8, s.y + 8); ctx.stroke();
    }
    if (theme.decor === 'water' && h > 0.74 && h < 0.84) {
      ctx.strokeStyle = 'rgba(120,220,255,0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(s.x + 5, s.y + TILE / 2);
      ctx.quadraticCurveTo(s.x + TILE / 2, s.y + TILE / 2 - 7, s.x + TILE - 5, s.y + TILE / 2); ctx.stroke();
    }
    if (theme.decor === 'crystals' && h > 0.76 && h < 0.84) {
      ctx.fillStyle = 'rgba(190,140,255,0.75)';
      ctx.beginPath();
      ctx.moveTo(s.x + TILE / 2, s.y + 8); ctx.lineTo(s.x + TILE / 2 + 6, s.y + 24); ctx.lineTo(s.x + TILE / 2 - 6, s.y + 24);
      ctx.closePath(); ctx.fill();
    }
    if (game.chalk.has(cellKey(x, y))) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(s.x + 10, s.y + 10); ctx.lineTo(s.x + TILE - 10, s.y + TILE - 10);
      ctx.moveTo(s.x + TILE - 10, s.y + 10); ctx.lineTo(s.x + 10, s.y + TILE - 10);
      ctx.stroke();
    }
  }
}

function drawWalls(ctx, game, cam, theme) {
  const maze = game.maze;
  const x0 = Math.max(0, Math.floor(cam.x) - 1), y0 = Math.max(0, Math.floor(cam.y) - 1);
  const x1 = Math.min(maze.w - 1, Math.ceil(cam.x + VIEW.w / TILE) + 1), y1 = Math.min(maze.h - 1, Math.ceil(cam.y + VIEW.h / TILE) + 1);
  const thick = 11;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const s = toScreen(cam, x, y);
    const bits = maze.walls[y * maze.w + x];
    const segs = [];
    if (bits & DIR.N.bit) segs.push({ x: s.x, y: s.y - thick / 2, w: TILE, h: thick, horiz: true });
    if (bits & DIR.W.bit) segs.push({ x: s.x - thick / 2, y: s.y, w: thick, h: TILE, horiz: false });
    if (x === maze.w - 1 && (bits & DIR.E.bit)) segs.push({ x: s.x + TILE - thick / 2, y: s.y, w: thick, h: TILE, horiz: false });
    if (y === maze.h - 1 && (bits & DIR.S.bit)) segs.push({ x: s.x, y: s.y + TILE - thick / 2, w: TILE, h: thick, horiz: true });
    for (const seg of segs) {
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.fillRect(seg.x + 2.5, seg.y + 3, seg.w, seg.h);
      ctx.fillStyle = theme.wall;
      ctx.fillRect(seg.x, seg.y, seg.w, seg.h);
      ctx.fillStyle = theme.wallTop;
      if (seg.horiz) ctx.fillRect(seg.x, seg.y, seg.w, 4); else ctx.fillRect(seg.x, seg.y, 4, seg.h);
      ctx.fillStyle = theme.trim;
      if (seg.horiz) ctx.fillRect(seg.x, seg.y + seg.h - 2.4, seg.w, 2.4); else ctx.fillRect(seg.x + seg.w - 2.4, seg.y, 2.4, seg.h);
      ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 1;
      ctx.strokeRect(seg.x + 0.5, seg.y + 0.5, seg.w - 1, seg.h - 1);
      // Wall torches on a hashed subset of segments.
      const h = hash2(x * 3 + (seg.horiz ? 1 : 2), y * 3, maze.config.seed ^ 0x9e37);
      if (h > 0.82) {
        const fx = seg.x + seg.w / 2, fy = seg.y + seg.h / 2;
        const flicker = game.reduceMotion ? 0 : Math.sin(game.time * 9 + x * 2.1 + y) * 1.6;
        ctx.fillStyle = '#ff9d3c';
        ctx.beginPath(); ctx.ellipse(fx, fy - 2, 4.4, 7 + flicker, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffe9a8';
        ctx.beginPath(); ctx.ellipse(fx, fy, 2.2, 3.6 + flicker * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function drawFeatures(ctx, game, cam, theme) {
  const maze = game.maze;
  const t = game.time;
  // One-way gates: bold arrows on the floor edge.
  for (const gate of maze.oneways) {
    const [cellPart, dirName] = gate.split('>');
    const [gx, gy] = cellPart.split(',').map(Number);
    const s = toScreen(cam, gx, gy);
    if (s.x < VIEW.x - TILE || s.y < VIEW.y - TILE || s.x > VIEW.x + VIEW.w || s.y > VIEW.y + VIEW.h) continue;
    const d = DIR[dirName];
    const cx = s.x + TILE / 2 + d.dx * 12, cy = s.y + TILE / 2 + d.dy * 12;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.atan2(d.dy, d.dx));
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.moveTo(13, 0); ctx.lineTo(-4, -9); ctx.lineTo(-4, -3.4); ctx.lineTo(-13, -3.4); ctx.lineTo(-13, 3.4); ctx.lineTo(-4, 3.4); ctx.lineTo(-4, 9);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.restore();
  }
  // Cracked and collapsed tiles.
  for (const key of maze.cracked) {
    const [x, y] = key.split(',').map(Number);
    const s = toScreen(cam, x, y);
    if (maze.collapsed.has(key)) {
      ctx.fillStyle = '#05050f';
      ctx.fillRect(s.x + 3, s.y + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 2;
      ctx.strokeRect(s.x + 3.5, s.y + 3.5, TILE - 7, TILE - 7);
    } else {
      ctx.strokeStyle = '#1c1408'; ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(s.x + 8, s.y + 12); ctx.lineTo(s.x + 20, s.y + 20); ctx.lineTo(s.x + 14, s.y + 32);
      ctx.moveTo(s.x + 20, s.y + 20); ctx.lineTo(s.x + 32, s.y + 16); ctx.lineTo(s.x + 34, s.y + 30);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,220,150,0.16)';
      ctx.fillRect(s.x + 3, s.y + 3, TILE - 6, TILE - 6);
    }
  }
  // Light wells.
  for (const w of maze.wells) {
    const s = toScreen(cam, w.x, w.y);
    const cx = s.x + TILE / 2, cy = s.y + TILE / 2;
    const pulse = game.reduceMotion ? 0 : Math.sin(t * 2.4 + w.x) * 2;
    ctx.fillStyle = 'rgba(255,233,168,0.28)';
    ctx.beginPath(); ctx.arc(cx, cy, 17 + pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = theme.trim; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(cx, cy, 12.5, 0, Math.PI * 2); ctx.stroke();
  }
  // Stars.
  for (const st of maze.stars) {
    if (maze.collectedStars.has(cellKey(st.x, st.y))) continue;
    const s = toScreen(cam, st.x, st.y);
    const bob = game.reduceMotion ? 0 : Math.sin(t * 3 + st.x * 1.7 + st.y) * 2.4;
    drawStarShape(ctx, s.x + TILE / 2, s.y + TILE / 2 + bob, 11, '#ffe066');
  }
  // Gold keys.
  for (const k of maze.keys) {
    if (maze.collectedKeys.has(cellKey(k.x, k.y))) continue;
    const s = toScreen(cam, k.x, k.y);
    const bob = game.reduceMotion ? 0 : Math.sin(t * 2.6 + k.x) * 2;
    ctx.fillStyle = 'rgba(255,215,106,0.3)';
    ctx.beginPath(); ctx.arc(s.x + TILE / 2, s.y + TILE / 2 + bob, 16, 0, Math.PI * 2); ctx.fill();
    drawKeyIcon(ctx, s.x + TILE / 2 - 3, s.y + TILE / 2 + bob, 1.25, '#ffd76a');
  }
  // Compass stone.
  if (maze.compassStone && !game.hasCompass) {
    const s = toScreen(cam, maze.compassStone.x, maze.compassStone.y);
    const cx = s.x + TILE / 2, cy = s.y + TILE / 2;
    ctx.fillStyle = '#7ad7ff';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 13); ctx.lineTo(cx + 9, cy); ctx.lineTo(cx, cy + 13); ctx.lineTo(cx - 9, cy);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e8fbff'; ctx.lineWidth = 2; ctx.stroke();
  }
  // Exit portal: gold ring, light beam, EXIT label; chained while locked.
  {
    const s = toScreen(cam, maze.exit.x, maze.exit.y);
    const cx = s.x + TILE / 2, cy = s.y + TILE / 2;
    const pulse = game.reduceMotion ? 0 : Math.sin(t * 3) * 2.2;
    const beamGrad = ctx.createLinearGradient(cx, s.y - 130, cx, cy);
    beamGrad.addColorStop(0, 'rgba(255,224,102,0)');
    beamGrad.addColorStop(1, game.exitOpen ? 'rgba(255,224,102,0.5)' : 'rgba(255,224,102,0.18)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(cx - 13, s.y - 130, 26, 130 + TILE / 2);
    // Halo so the portal reads even in a corner cell.
    const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, 46);
    halo.addColorStop(0, game.exitOpen ? 'rgba(84,255,224,0.5)' : 'rgba(255,224,102,0.3)');
    halo.addColorStop(1, 'rgba(84,255,224,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(cx, cy, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = game.exitOpen ? '#37e0c8' : '#5a6b7a';
    ctx.beginPath(); ctx.ellipse(cx, cy, 15 + pulse * 0.4, 19 + pulse * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(cx, cy, 15 + pulse * 0.4, 19 + pulse * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff7d6';
    ctx.beginPath(); ctx.ellipse(cx, cy, 6.5, 10, 0, 0, Math.PI * 2); ctx.fill();
    if (!game.exitOpen) {
      ctx.strokeStyle = '#d8d8e8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - 13, cy - 8); ctx.lineTo(cx + 13, cy + 8); ctx.moveTo(cx + 13, cy - 8); ctx.lineTo(cx - 13, cy + 8); ctx.stroke();
      ctx.fillStyle = '#ffd76a';
      ctx.fillRect(cx - 5, cy - 4, 10, 9);
    }
    // The EXIT label itself is drawn after the walls (drawExitLabel).
  }
  // Start gate marker.
  {
    const s = toScreen(cam, maze.start.x, maze.start.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
    ctx.strokeRect(s.x + 8.5, s.y + 8.5, TILE - 17, TILE - 17);
  }
}

// EXIT label on its own pass so walls never cover it.
function drawExitLabel(ctx, game, cam) {
  const s = toScreen(cam, game.maze.exit.x, game.maze.exit.y);
  if (s.x < VIEW.x - TILE || s.y < VIEW.y - TILE || s.x > VIEW.x + VIEW.w || s.y > VIEW.y + VIEW.h) return;
  const cx = s.x + TILE / 2;
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'center';
  const labelY = s.y - 10 < VIEW.y + 18 ? s.y + TILE + 17 : s.y - 10;
  const labelX = Math.max(VIEW.x + 30, Math.min(VIEW.x + VIEW.w - 30, cx));
  ctx.fillStyle = 'rgba(8,10,28,0.9)';
  roundRect(ctx, labelX - 27, labelY - 15, 54, 21, 6); ctx.fill();
  ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 1.4;
  roundRect(ctx, labelX - 27, labelY - 15, 54, 21, 6); ctx.stroke();
  ctx.fillStyle = '#ffe066';
  ctx.fillText('EXIT', labelX, labelY);
}

function drawPlayer(ctx, game, cam) {
  const pos = moverPos(game.player);
  const s = toScreen(cam, pos.x, pos.y);
  const cx = s.x + TILE / 2, cy = s.y + TILE / 2;
  const bob = game.player.moving && !game.reduceMotion ? Math.sin(game.time * 14) * 1.8 : 0;
  // Cloak body.
  ctx.fillStyle = '#c93a55';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 17 + bob);
  ctx.quadraticCurveTo(cx + 15, cy - 5 + bob, cx + 13, cy + 16);
  ctx.lineTo(cx - 13, cy + 16);
  ctx.quadraticCurveTo(cx - 15, cy - 5 + bob, cx, cy - 17 + bob);
  ctx.fill();
  ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2.2; ctx.stroke();
  // Hooded head.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(cx, cy - 8 + bob, 8.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7a1f30'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(cx, cy - 8 + bob, 8.6, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
  // Lantern in hand, swung toward facing.
  const d = DIR[game.player.dir];
  const lx = cx + d.dx * 14 + 6, ly = cy + 4 + d.dy * 10 + bob;
  ctx.strokeStyle = '#5a3d14'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx + 6, cy + 2 + bob); ctx.lineTo(lx, ly - 6); ctx.stroke();
  ctx.fillStyle = '#3a2a10';
  ctx.fillRect(lx - 5, ly - 6, 10, 12);
  ctx.fillStyle = '#ffcf5e';
  ctx.fillRect(lx - 3.4, ly - 4, 6.8, 8);
  ctx.fillStyle = 'rgba(255,207,94,0.35)';
  ctx.beginPath(); ctx.arc(lx, ly, 11, 0, Math.PI * 2); ctx.fill();
}

function drawEnemy(ctx, game, cam, mover, kind) {
  const pos = moverPos(mover);
  const s = toScreen(cam, pos.x, pos.y);
  const cx = s.x + TILE / 2, cy = s.y + TILE / 2;
  const sway = game.reduceMotion ? 0 : Math.sin(game.time * 5 + mover.cx * 2) * 2;
  ctx.fillStyle = kind === 'chaser' ? '#17102b' : '#241733';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 18);
  ctx.quadraticCurveTo(cx + 16, cy - 7, cx + 14 + sway, cy + 15);
  ctx.lineTo(cx + 6, cy + 10); ctx.lineTo(cx, cy + 16); ctx.lineTo(cx - 6, cy + 10); ctx.lineTo(cx - 14 + sway, cy + 15);
  ctx.quadraticCurveTo(cx - 16, cy - 7, cx, cy - 18);
  ctx.fill();
  ctx.strokeStyle = kind === 'chaser' ? '#a06bff' : '#6a5da8'; ctx.lineWidth = 2.2; ctx.stroke();
  // Glowing eyes.
  const eyeColour = game.colourblind ? '#ffffff' : '#ff3b30';
  ctx.fillStyle = eyeColour;
  ctx.beginPath(); ctx.arc(cx - 5.2, cy - 6, 3.2, 0, Math.PI * 2); ctx.arc(cx + 5.2, cy - 6, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,59,48,0.3)';
  ctx.beginPath(); ctx.arc(cx, cy - 5, 9, 0, Math.PI * 2); ctx.fill();
  if (kind === 'patrol') {
    ctx.fillStyle = '#cfc4ff';
    ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('PATROL', cx, cy + 24);
  }
}

function drawParticles(ctx, game, cam) {
  for (const p of game.particles) {
    const s = toScreen(cam, p.x, p.y);
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(s.x, s.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawLanternLight(ctx, game, cam) {
  const pos = moverPos(game.player);
  const s = toScreen(cam, pos.x + 0.5, pos.y + 0.5);
  const radius = (2.4 + (game.stamina / 100) * 1.7) * TILE;
  const grad = ctx.createRadialGradient(s.x, s.y, radius * 0.35, s.x, s.y, radius * 2.1);
  grad.addColorStop(0, 'rgba(255,196,92,0.20)');
  grad.addColorStop(0.45, 'rgba(10,8,30,0.06)');
  grad.addColorStop(1, 'rgba(4,4,18,0.62)');
  ctx.fillStyle = grad;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return m + ':' + String(s).padStart(2, '0');
}

function drawHud(ctx, game, theme) {
  ctx.fillStyle = '#101736';
  ctx.fillRect(0, 0, 1280, 60);
  ctx.strokeStyle = theme.trim; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 60); ctx.lineTo(1280, 60); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText('EMBERWICK ATLAS', 16, 27);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = '#cdbf9e';
  ctx.fillText(game.config.name + (game.daily ? ' (daily seed)' : ''), 16, 50);
  // Time and steps: the run is timed and counted, big.
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('⏱ ' + formatTime(game.elapsed), 330, 38);
  ctx.fillText('Steps ' + game.steps, 500, 38);
  // Keys and stars.
  for (let i = 0; i < game.config.keys; i++) {
    drawKeyIcon(ctx, 665 + i * 34, 30, 1.05, i < game.keysHeld ? '#ffd76a' : 'rgba(255,215,106,0.3)');
  }
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillStyle = '#ffe066';
  ctx.fillText('★ ' + game.starsHeld + '/' + game.config.stars, 665 + game.config.keys * 34 + 16, 38);
  // Stamina / lantern meter.
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = '#cdbf9e';
  ctx.fillText('Lantern', 920, 24);
  ctx.fillStyle = '#26305e';
  ctx.fillRect(920, 30, 170, 14);
  ctx.fillStyle = game.stamina > 25 ? '#ffcf5e' : '#ff7a5e';
  ctx.fillRect(920, 30, 170 * (game.stamina / 100), 14);
  ctx.strokeStyle = '#c9a24b'; ctx.lineWidth = 1.4;
  ctx.strokeRect(920.5, 30.5, 170, 14);
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Mapped ' + game.mappedPercent + '%', 1115, 38);
}

function drawMinimap(ctx, game, theme) {
  const maze = game.maze;
  ctx.fillStyle = '#101736';
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 10); ctx.fill();
  ctx.strokeStyle = theme.trim; ctx.lineWidth = 2;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 10); ctx.stroke();
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 18px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('Atlas map — ' + game.mappedPercent + '% charted', PANEL.x + 14, PANEL.y + 26);

  const mapBox = { x: PANEL.x + 14, y: PANEL.y + 38, w: PANEL.w - 28, h: 300 };
  const scale = Math.min(mapBox.w / maze.w, mapBox.h / maze.h);
  const ox = mapBox.x + (mapBox.w - maze.w * scale) / 2;
  const oy = mapBox.y + (mapBox.h - maze.h * scale) / 2;
  ctx.fillStyle = '#070a1c';
  ctx.fillRect(mapBox.x, mapBox.y, mapBox.w, mapBox.h);
  for (let y = 0; y < maze.h; y++) for (let x = 0; x < maze.w; x++) {
    if (!game.explored.has(cellKey(x, y))) continue;
    ctx.fillStyle = theme.floorB;
    ctx.fillRect(ox + x * scale, oy + y * scale, scale, scale);
    ctx.strokeStyle = theme.wallTop; ctx.lineWidth = Math.max(1, scale * 0.14);
    const bits = maze.walls[y * maze.w + x];
    ctx.beginPath();
    if (bits & DIR.N.bit) { ctx.moveTo(ox + x * scale, oy + y * scale); ctx.lineTo(ox + (x + 1) * scale, oy + y * scale); }
    if (bits & DIR.W.bit) { ctx.moveTo(ox + x * scale, oy + y * scale); ctx.lineTo(ox + x * scale, oy + (y + 1) * scale); }
    if (bits & DIR.E.bit) { ctx.moveTo(ox + (x + 1) * scale, oy + y * scale); ctx.lineTo(ox + (x + 1) * scale, oy + (y + 1) * scale); }
    if (bits & DIR.S.bit) { ctx.moveTo(ox + x * scale, oy + (y + 1) * scale); ctx.lineTo(ox + (x + 1) * scale, oy + (y + 1) * scale); }
    ctx.stroke();
  }
  const dot = (cx, cy, r, colour) => {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(ox + (cx + 0.5) * scale, oy + (cy + 0.5) * scale, r, 0, Math.PI * 2); ctx.fill();
  };
  for (const w of maze.wells) if (game.explored.has(cellKey(w.x, w.y))) dot(w.x, w.y, 3.4, '#ffe9a8');
  for (const st of maze.stars) if (!maze.collectedStars.has(cellKey(st.x, st.y)) && game.explored.has(cellKey(st.x, st.y))) dot(st.x, st.y, 3.2, '#ffe066');
  for (const k of maze.keys) if (!maze.collectedKeys.has(cellKey(k.x, k.y)) && game.explored.has(cellKey(k.x, k.y))) dot(k.x, k.y, 4.2, '#ffd76a');
  if (game.explored.has(cellKey(maze.exit.x, maze.exit.y))) {
    dot(maze.exit.x, maze.exit.y, 5.4, theme.accent);
    ctx.fillStyle = '#ffe066'; ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center';
    const exLabelX = Math.max(mapBox.x + 16, Math.min(mapBox.x + mapBox.w - 16, ox + (maze.exit.x + 0.5) * scale));
    ctx.fillText('EXIT', exLabelX, Math.max(mapBox.y + 11, oy + maze.exit.y * scale - 3));
  }
  const p = game.player;
  const enemies = [...game.chasers.map((c) => c.mover), ...game.patrols.map((q) => q.mover)];
  for (const m of enemies) {
    if (Math.abs(m.cx - p.cx) + Math.abs(m.cy - p.cy) <= 6 && game.explored.has(cellKey(m.cx, m.cy))) dot(m.cx, m.cy, 4, '#ff3b30');
  }
  dot(p.cx, p.cy, 4.6, '#ffffff');
  ctx.strokeStyle = '#ffcf5e'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ox + (p.cx + 0.5) * scale, oy + (p.cy + 0.5) * scale, 7, 0, Math.PI * 2); ctx.stroke();

  // Compass.
  const compX = PANEL.x + 58, compY = PANEL.y + 402;
  ctx.fillStyle = '#1d2650';
  ctx.beginPath(); ctx.arc(compX, compY, 42, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = theme.trim; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = '#cdbf9e'; ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('N', compX, compY - 30); ctx.fillText('S', compX, compY + 40);
  ctx.fillText('W', compX - 32, compY + 4); ctx.fillText('E', compX + 32, compY + 4);
  const angle = game.compassAngle();
  ctx.save();
  ctx.translate(compX, compY);
  ctx.rotate(angle);
  ctx.fillStyle = game.hasCompass ? theme.accent : '#8a7a5a';
  ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(-8, -6); ctx.lineTo(-8, 6); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffe9b8'; ctx.font = '13.5px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText(game.hasCompass ? 'Compass → EXIT' : 'Compass spins wild…', PANEL.x + 112, compY - 8);
  ctx.fillStyle = '#cdbf9e';
  ctx.fillText(game.hasCompass ? 'The stone steadies it.' : 'Find the compass stone.', PANEL.x + 112, compY + 12);

  // Legend + run stats.
  const ly = PANEL.y + 472;
  ctx.font = '15px Georgia, serif'; ctx.fillStyle = '#ffe9b8';
  ctx.fillText('Legend', PANEL.x + 14, ly);
  ctx.font = '14px Georgia, serif'; ctx.fillStyle = '#e8dcc0';
  const rows = [
    ['#ffffff', 'You (lantern explorer)'], ['#ff3b30', 'Shadow — caught = +' + 10 + 's'],
    ['#ffd76a', 'Gold key — opens the EXIT'], ['#ffe066', 'Star — raises your rating'],
    [theme.accent, 'One-way gate arrow / EXIT'], ['#ffe9a8', 'Light well — refills lantern'],
  ];
  rows.forEach(([colour, label], i) => {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(PANEL.x + 22, ly + 18 + i * 21, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8dcc0';
    ctx.fillText(label, PANEL.x + 36, ly + 23 + i * 21);
  });
}

function drawToast(ctx, game) {
  if (!game.toast || game.time > game.toastUntil) return;
  ctx.font = 'bold 19px Georgia, serif';
  const w = ctx.measureText(game.toast).width + 36;
  const x = VIEW.x + (VIEW.w - w) / 2, y = VIEW.y + VIEW.h - 52;
  ctx.fillStyle = 'rgba(10,12,34,0.88)';
  roundRect(ctx, x, y, w, 38, 9); ctx.fill();
  ctx.strokeStyle = '#c9a24b'; ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, 38, 9); ctx.stroke();
  ctx.fillStyle = '#ffe9b8'; ctx.textAlign = 'center';
  ctx.fillText(game.toast, VIEW.x + VIEW.w / 2, y + 25);
}

function overlayPanel(ctx, w, h) {
  const x = (1280 - w) / 2, y = (720 - h) / 2;
  ctx.fillStyle = 'rgba(6,8,24,0.52)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#141b3d';
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = '#c9a24b'; ctx.lineWidth = 2.6;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
  return { x, y };
}

function drawButton(ctx, game, id, x, y, w, h, label, enabled) {
  game.uiButtons.push({ id, x, y, w, h, enabled });
  ctx.fillStyle = enabled ? '#2a3770' : '#1a2040';
  roundRect(ctx, x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = enabled ? '#ffd76a' : '#4a5070'; ctx.lineWidth = 1.8;
  roundRect(ctx, x, y, w, h, 8); ctx.stroke();
  ctx.fillStyle = enabled ? '#ffe9b8' : '#7a7f96';
  ctx.font = 'bold 16px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 6);
}

function drawTitle(ctx, game) {
  const { x, y } = overlayPanel(ctx, 640, 520);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('EMBERWICK ATLAS', 640, y + 66);
  ctx.font = '17px Georgia, serif'; ctx.fillStyle = '#e8dcc0';
  ctx.fillText('Chart six living night-mazes by lantern light.', 640, y + 96);
  ctx.fillText('Find the gold keys, dodge the shadows, reach the EXIT.', 640, y + 120);
  ctx.font = 'bold 16px Georgia, serif'; ctx.fillStyle = '#ffe9b8';
  ctx.fillText('Choose a page of the atlas:', 640, y + 156);
  LEVELS.forEach((lvl, i) => {
    const bx = x + 40 + (i % 2) * 290, by = y + 172 + Math.floor(i / 2) * 58;
    drawButton(ctx, game, 'level-' + i, bx, by, 270, 46, lvl.name + (i < game.unlocked ? '' : ' 🔒'), i < game.unlocked);
  });
  drawButton(ctx, game, 'daily', x + 40, y + 356, 270, 46, 'Daily Atlas (today’s seed)', true);
  drawButton(ctx, game, 'how', x + 330, y + 356, 270, 46, game.showHow ? 'Hide help' : 'How to play', true);
  ctx.font = '14.5px Georgia, serif'; ctx.fillStyle = '#cdbf9e'; ctx.textAlign = 'center';
  if (game.showHow) {
    ctx.fillText('WASD / arrows move · click a corridor to walk there · Shift sprints (lantern drains).', 640, y + 436);
    ctx.fillText('E drops a chalk mark · P pause · R restart · M mute. Light wells refill the lantern.', 640, y + 458);
    ctx.fillText('Cracked tiles may collapse behind you; arrows are one-way. Shadows cost +10s.', 640, y + 480);
  } else {
    ctx.fillText('Keyboard + mouse · six themed mazes · timed & counted runs · 1–3 star ratings', 640, y + 446);
  }
}

function drawWin(ctx, game, complete) {
  const { x, y } = overlayPanel(ctx, 560, 420);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 36px Georgia, serif';
  ctx.fillText(complete ? 'ATLAS COMPLETE!' : 'PAGE CHARTED!', 640, y + 62);
  ctx.font = '17px Georgia, serif'; ctx.fillStyle = '#e8dcc0';
  ctx.fillText(game.config.name, 640, y + 92);
  for (let i = 0; i < 3; i++) {
    drawStarShape(ctx, 640 + (i - 1) * 74, y + 140, 26, i < game.lastRating ? '#ffe066' : 'rgba(255,224,102,0.25)');
  }
  ctx.font = 'bold 21px Georgia, serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText('Time ' + formatTime(game.elapsed) + '   ·   Steps ' + game.steps, 640, y + 198);
  ctx.font = '17px Georgia, serif'; ctx.fillStyle = '#e8dcc0';
  ctx.fillText('Stars ' + game.starsHeld + '/' + game.config.stars + '   ·   Mapped ' + game.mappedPercent + '%   ·   Caught ' + game.caughtCount + '×', 640, y + 228);
  ctx.fillText(complete ? 'Every page of the Emberwick Atlas is yours.' : 'The next page is unlocked.', 640, y + 258);
  if (!complete && !game.daily) drawButton(ctx, game, 'next', x + 40, y + 290, 230, 48, 'Next page →', true);
  drawButton(ctx, game, 'replay', x + (complete || game.daily ? 40 : 290), y + 290, 230, 48, 'Replay', true);
  drawButton(ctx, game, 'menu', x + 165, y + 352, 230, 44, 'Atlas menu', true);
}

function drawPause(ctx, game) {
  const { x, y } = overlayPanel(ctx, 440, 300);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe066'; ctx.font = 'bold 32px Georgia, serif';
  ctx.fillText('PAUSED', 640, y + 64);
  ctx.font = '16px Georgia, serif'; ctx.fillStyle = '#e8dcc0';
  ctx.fillText(game.config.name + ' · ' + formatTime(game.elapsed) + ' · ' + game.steps + ' steps', 640, y + 96);
  drawButton(ctx, game, 'resume', x + 40, y + 124, 170, 46, 'Resume', true);
  drawButton(ctx, game, 'restart', x + 230, y + 124, 170, 46, 'Restart', true);
  drawButton(ctx, game, 'menu', x + 135, y + 188, 170, 46, 'Atlas menu', true);
}

export function drawGame(ctx, game) {
  game.uiButtons = [];
  const theme = themeOf(game);
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, 1280, 720);
  if (!game.maze) { drawTitle(ctx, game); return; }
  const cam = cameraFor(game);
  ctx.save();
  ctx.beginPath(); ctx.rect(VIEW.x, VIEW.y, VIEW.w, VIEW.h); ctx.clip();
  ctx.fillStyle = theme.bg;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  if (game.shake > 0 && !game.reduceMotion) {
    const s = game.shake * 5;
    ctx.translate(Math.sin(game.time * 61) * s, Math.cos(game.time * 53) * s);
  }
  drawFloorAndDecor(ctx, game, cam, theme);
  drawFeatures(ctx, game, cam, theme);
  drawWalls(ctx, game, cam, theme);
  drawExitLabel(ctx, game, cam);
  for (const p of game.patrols) drawEnemy(ctx, game, cam, p.mover, 'patrol');
  for (const c of game.chasers) drawEnemy(ctx, game, cam, c.mover, 'chaser');
  drawPlayer(ctx, game, cam);
  drawParticles(ctx, game, cam);
  drawLanternLight(ctx, game, cam);
  ctx.restore();
  ctx.strokeStyle = theme.trim; ctx.lineWidth = 2.4;
  ctx.strokeRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  drawHud(ctx, game, theme);
  drawMinimap(ctx, game, theme);
  drawToast(ctx, game);
  if (game.screen === 'title') drawTitle(ctx, game);
  else if (game.screen === 'pause') drawPause(ctx, game);
  else if (game.screen === 'win') drawWin(ctx, game, false);
  else if (game.screen === 'complete') drawWin(ctx, game, true);
}
