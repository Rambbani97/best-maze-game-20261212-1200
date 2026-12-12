// Keyboard and mouse input: WASD/arrows held-direction movement, Shift to
// sprint, E for chalk, P/R/M shortcuts, canvas clicks for pathfinding and
// for the on-canvas menu buttons, plus the page's HTML control buttons.

import { screenToCell } from './render.js';

const KEY_DIRS = {
  KeyW: 'N', ArrowUp: 'N', KeyS: 'S', ArrowDown: 'S',
  KeyA: 'W', ArrowLeft: 'W', KeyD: 'E', ArrowRight: 'E',
};

export function bindInput(game, canvas, sound, hooks) {
  window.addEventListener('keydown', (ev) => {
    sound.ensure();
    if (KEY_DIRS[ev.code]) { game.held.add(KEY_DIRS[ev.code]); ev.preventDefault(); }
    if (ev.code === 'ShiftLeft' || ev.code === 'ShiftRight') game.sprintHeld = true;
    if (ev.code === 'KeyE' && game.screen === 'play') game.toggleChalk();
    if (ev.code === 'KeyP') hooks.togglePause();
    if (ev.code === 'KeyR' && game.maze) hooks.restart();
    if (ev.code === 'KeyM') hooks.toggleMute();
    if (ev.code === 'Escape' && game.screen === 'play') hooks.togglePause();
  });
  window.addEventListener('keyup', (ev) => {
    if (KEY_DIRS[ev.code]) game.held.delete(KEY_DIRS[ev.code]);
    if (ev.code === 'ShiftLeft' || ev.code === 'ShiftRight') game.sprintHeld = false;
  });

  canvas.addEventListener('pointerdown', (ev) => {
    sound.ensure();
    const rect = canvas.getBoundingClientRect();
    const sx = (ev.clientX - rect.left) * (1280 / rect.width);
    const sy = (ev.clientY - rect.top) * (720 / rect.height);
    for (const btn of game.uiButtons || []) {
      if (btn.enabled && sx >= btn.x && sx <= btn.x + btn.w && sy >= btn.y && sy <= btn.y + btn.h) {
        hooks.onButton(btn.id);
        return;
      }
    }
    if (game.screen === 'play') {
      const cell = screenToCell(game, sx, sy);
      if (cell) game.clickTo(cell.x, cell.y);
    }
  });

  const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', () => { sound.ensure(); fn(); }); };
  bind('btn-pause', () => hooks.togglePause());
  bind('btn-restart', () => { if (game.maze) hooks.restart(); });
  bind('btn-mute', () => hooks.toggleMute());
  bind('btn-menu', () => hooks.toMenu());
  bind('btn-palette', () => { game.colourblind = !game.colourblind; hooks.refreshButtons(); });
  bind('btn-motion', () => { game.reduceMotion = !game.reduceMotion; hooks.refreshButtons(); });
}
