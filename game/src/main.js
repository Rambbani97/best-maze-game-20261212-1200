// Boot: wires the game, renderer, input and sound together, runs the
// animation loop, handles menu buttons, and renders the deterministic
// screenshot scenes when ?shot=1..4 is present.

import { Game } from './game.js';
import { SoundBank } from './audio.js';
import { drawGame } from './render.js';
import { bindInput } from './input.js';
import { buildShotScene } from './shots.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const sound = new SoundBank();
const game = new Game(sound);
game.showHow = false;

// Start on a live maze behind the title so the menu already shows the game.
game.startLevel(0, false);
game.screen = 'title';

const hooks = {
  togglePause() {
    if (game.screen === 'play') game.screen = 'pause';
    else if (game.screen === 'pause') game.screen = 'play';
  },
  restart() { game.startLevel(game.levelIndex, game.daily); },
  toggleMute() {
    sound.ensure();
    sound.setMuted(!sound.muted);
    hooks.refreshButtons();
  },
  toMenu() { game.screen = 'title'; },
  refreshButtons() {
    const mute = document.getElementById('btn-mute');
    if (mute) mute.textContent = sound.muted ? 'Sound: off (M)' : 'Sound: on (M)';
    const pal = document.getElementById('btn-palette');
    if (pal) pal.textContent = game.colourblind ? 'Standard palette' : 'Colourblind palette';
    const mot = document.getElementById('btn-motion');
    if (mot) mot.textContent = game.reduceMotion ? 'Full motion' : 'Reduce motion';
  },
  onButton(id) {
    if (id.startsWith('level-')) game.startLevel(Number(id.slice(6)), false);
    else if (id === 'daily') game.startLevel(0, true);
    else if (id === 'how') game.showHow = !game.showHow;
    else if (id === 'next') game.startLevel(Math.min(5, game.levelIndex + 1), false);
    else if (id === 'replay') game.startLevel(game.levelIndex, game.daily);
    else if (id === 'resume') game.screen = 'play';
    else if (id === 'restart') game.startLevel(game.levelIndex, game.daily);
    else if (id === 'menu') game.screen = 'title';
  },
};

bindInput(game, canvas, sound, hooks);
hooks.refreshButtons();

// Test and screenshot hooks (read-only state for the maker's own checks).
import { findPath } from './path.js';
window.EMBERWICK = { game, sound, hooks, findPath };

const params = new URLSearchParams(location.search);
const shot = Number(params.get('shot') || 0);
if (shot >= 1 && shot <= 4) {
  buildShotScene(game, shot);
  drawGame(ctx, game);
  document.title = 'Emberwick Atlas — shot ' + shot;
  window.EMBERWICK.shotReady = true;
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.update(dt);
    drawGame(ctx, game);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
