// Game state and rules: smooth cell-to-cell movement, click pathfinding,
// sprint stamina, keys and the locked exit, two shadow behaviours, cracked
// tiles, chalk marks, exploration for the minimap, scoring and ratings.

import { generateLevel, collapseIsFair } from './maze.js';
import { DIR, DIR_NAMES, cellKey, canStep, findPath, distanceField } from './path.js';
import { LEVELS, dailyLevel } from './levels.js';
import { seedFromDate } from './rng.js';

export const SPEED = { walk: 3.4, sprint: 5.6, chaser: 4.1, patrol: 2.5, patrolChase: 4.7 };
export const CATCH_PENALTY = 10;

function makeMover(x, y) {
  return { cx: x, cy: y, tx: x, ty: y, prog: 0, dir: 'E', moving: false };
}

export class Game {
  constructor(sound) {
    this.sound = sound;
    this.screen = 'title'; // title | play | pause | win | complete
    this.unlocked = 1;
    this.levelIndex = 0;
    this.daily = false;
    this.colourblind = false;
    this.reduceMotion = false;
    this.time = 0;
    this.shake = 0;
    this.toast = '';
    this.toastUntil = 0;
    this.particles = [];
    this.held = new Set();
    this.sprintHeld = false;
  }

  startLevel(index, daily) {
    this.daily = !!daily;
    this.levelIndex = index;
    const config = daily ? dailyLevel(seedFromDate(new Date())) : LEVELS[index];
    this.config = config;
    this.maze = generateLevel(config);
    this.maze.collectedKeys = new Set();
    this.maze.collectedStars = new Set();
    this.player = makeMover(this.maze.start.x, this.maze.start.y);
    this.pathQueue = [];
    this.chalk = new Set();
    this.stamina = 100;
    this.elapsed = 0;
    this.steps = 0;
    this.caughtCount = 0;
    this.hasCompass = false;
    this.explored = new Set();
    this.pendingCollapse = [];
    this.chasers = this.maze.chaserSpawns.map((s) => ({ mover: makeMover(s.x, s.y), path: [], repath: 0 }));
    this.patrols = this.maze.patrolRoutes.map((route) => ({ mover: makeMover(route[0].x, route[0].y), route, at: 0, dir: 1, chasing: false, path: [] }));
    this.revealAround(this.player.cx, this.player.cy);
    this.screen = 'play';
    this.showToast(config.name + ' — find ' + config.keys + ' gold key' + (config.keys > 1 ? 's' : '') + ', then the EXIT', 3.2);
  }

  showToast(text, seconds) {
    this.toast = text;
    this.toastUntil = this.time + (seconds || 2.4);
  }

  get keysHeld() { return this.maze.collectedKeys.size; }
  get exitOpen() { return this.keysHeld >= this.config.keys; }
  get starsHeld() { return this.maze.collectedStars.size; }
  get mappedPercent() { return Math.round((this.explored.size / (this.maze.w * this.maze.h)) * 100); }

  revealAround(cx, cy) {
    const field = distanceField(this.maze, cx, cy, this.maze.collapsed);
    const radius = 4;
    for (let y = 0; y < this.maze.h; y++) for (let x = 0; x < this.maze.w; x++) {
      const d = field[y * this.maze.w + x];
      if (d >= 0 && d <= radius) this.explored.add(cellKey(x, y));
    }
  }

  blockedSet() { return this.maze.collapsed; }

  tryMove(dirName) {
    const p = this.player;
    if (p.moving) return false;
    if (!canStep(this.maze, p.cx, p.cy, dirName, this.blockedSet())) { this.sound.bump(); return false; }
    this.beginStep(p, dirName);
    return true;
  }

  beginStep(mover, dirName) {
    mover.dir = dirName;
    mover.tx = mover.cx + DIR[dirName].dx;
    mover.ty = mover.cy + DIR[dirName].dy;
    mover.prog = 0;
    mover.moving = true;
    if (mover === this.player) this.onLeaveCell(mover.cx, mover.cy);
  }

  onLeaveCell(x, y) {
    const key = cellKey(x, y);
    if (this.maze.cracked.has(key) && !this.maze.collapsed.has(key)) {
      this.pendingCollapse.push({ key, x, y, at: this.time + 0.45 });
    }
  }

  clickTo(x, y) {
    if (this.screen !== 'play') return;
    const p = this.player;
    const from = p.moving ? { x: p.tx, y: p.ty } : { x: p.cx, y: p.cy };
    const path = findPath(this.maze, from.x, from.y, x, y, this.blockedSet());
    if (path) { this.pathQueue = path; this.showToast('Walking the lantern path…', 1.1); }
    else this.showToast('No route there from here.', 1.4);
  }

  toggleChalk() {
    const key = cellKey(this.player.cx, this.player.cy);
    if (this.chalk.has(key)) this.chalk.delete(key); else this.chalk.add(key);
    this.sound.chalk();
  }

  update(dt) {
    this.time += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.2);
    this.updateParticles(dt);
    if (this.screen !== 'play') return;
    this.elapsed += dt;

    // Collapses that came due.
    this.pendingCollapse = this.pendingCollapse.filter((c) => {
      if (this.time < c.at) return true;
      if (collapseIsFair(this.maze, this.player.cx, this.player.cy, c.key)) {
        this.maze.collapsed.add(c.key);
        this.sound.collapse();
        if (!this.reduceMotion) this.shake = Math.max(this.shake, 0.5);
        this.burst(c.x, c.y, '#b8a888', 12);
        this.showToast('A cracked tile gave way!', 1.6);
        this.pathQueue = [];
      } else {
        this.showToast('The cracked tile holds — for now.', 1.4);
      }
      return false;
    });

    this.updatePlayer(dt);
    for (const c of this.chasers) this.updateChaser(c, dt);
    for (const p of this.patrols) this.updatePatrol(p, dt);
    this.checkCatch();

    const near = this.nearestEnemyDistance();
    this.sound.setDanger(near === Infinity ? 0 : Math.max(0, 1 - near / 7));
  }

  updatePlayer(dt) {
    const p = this.player;
    const sprinting = this.sprintHeld && this.stamina > 1 && (p.moving || this.held.size > 0 || this.pathQueue.length > 0);
    if (p.moving) {
      const speed = sprinting ? SPEED.sprint : SPEED.walk;
      if (sprinting) this.stamina = Math.max(0, this.stamina - 26 * dt);
      p.prog += speed * dt;
      if (p.prog >= 1) {
        p.cx = p.tx; p.cy = p.ty; p.moving = false; p.prog = 0;
        this.steps++;
        this.sound.step(sprinting);
        this.onEnterCell(p.cx, p.cy);
        if (this.screen !== 'play') return;
      }
    }
    if (!p.moving) {
      let moved = false;
      for (const dirName of DIR_NAMES) {
        if (this.held.has(dirName)) { this.pathQueue = []; moved = this.tryMove(dirName); break; }
      }
      if (!moved && this.pathQueue.length) {
        const next = this.pathQueue[0];
        const dirName = DIR_NAMES.find((n) => p.cx + DIR[n].dx === next.x && p.cy + DIR[n].dy === next.y);
        if (dirName && canStep(this.maze, p.cx, p.cy, dirName, this.blockedSet())) {
          this.beginStep(p, dirName);
          this.pathQueue.shift();
        } else this.pathQueue = [];
      }
    }
    // Stamina: slow recovery, full refill at a light well.
    this.stamina = Math.min(100, this.stamina + 5 * dt);
    if (this.maze.wells.some((w) => w.x === p.cx && w.y === p.cy) && this.stamina < 100) {
      this.stamina = 100;
      this.sound.well();
      this.burst(p.cx, p.cy, '#ffe9a8', 8);
      this.showToast('The light well refills your lantern.', 1.6);
    }
  }

  onEnterCell(x, y) {
    this.revealAround(x, y);
    const key = cellKey(x, y);
    const goldKey = this.maze.keys.find((k) => k.x === x && k.y === y);
    if (goldKey && !this.maze.collectedKeys.has(key)) {
      this.maze.collectedKeys.add(key);
      this.sound.key();
      this.burst(x, y, '#ffd76a', 14);
      if (this.exitOpen) { this.sound.unlock(); this.showToast('The EXIT portal is open!', 2.6); }
      else this.showToast('Gold key found! (' + this.keysHeld + '/' + this.config.keys + ')', 2.2);
    }
    if (this.maze.stars.some((s) => s.x === x && s.y === y) && !this.maze.collectedStars.has(key)) {
      this.maze.collectedStars.add(key);
      this.sound.star();
      this.burst(x, y, '#fff3b0', 10);
      this.showToast('Star charted! (' + this.starsHeld + '/' + this.config.stars + ')', 1.6);
    }
    if (this.maze.compassStone && this.maze.compassStone.x === x && this.maze.compassStone.y === y && !this.hasCompass) {
      this.hasCompass = true;
      this.sound.unlock();
      this.showToast('Compass stone! The needle now points to the EXIT.', 2.6);
    }
    if (x === this.maze.exit.x && y === this.maze.exit.y) {
      if (this.exitOpen) this.winLevel();
      else { this.sound.gate(); this.showToast('Locked. Find ' + (this.config.keys - this.keysHeld) + ' more gold key(s).', 2.2); }
    }
  }

  moveAlong(mover, path, speed, dt) {
    if (!mover.moving && path.length) {
      const next = path[0];
      const dirName = DIR_NAMES.find((n) => mover.cx + DIR[n].dx === next.x && mover.cy + DIR[n].dy === next.y);
      if (dirName && canStep(this.maze, mover.cx, mover.cy, dirName, this.blockedSet())) {
        mover.dir = dirName; mover.tx = next.x; mover.ty = next.y; mover.prog = 0; mover.moving = true;
        path.shift();
      } else path.length = 0;
    }
    if (mover.moving) {
      mover.prog += speed * dt;
      if (mover.prog >= 1) { mover.cx = mover.tx; mover.cy = mover.ty; mover.moving = false; mover.prog = 0; }
    }
  }

  updateChaser(chaser, dt) {
    chaser.repath -= dt;
    if (chaser.repath <= 0) {
      chaser.repath = 0.5;
      const path = findPath(this.maze, chaser.mover.cx, chaser.mover.cy, this.player.cx, this.player.cy, this.blockedSet());
      if (path) chaser.path = path;
    }
    this.moveAlong(chaser.mover, chaser.path, SPEED.chaser, dt);
  }

  updatePatrol(patrol, dt) {
    const m = patrol.mover;
    const dist = Math.abs(m.cx - this.player.cx) + Math.abs(m.cy - this.player.cy);
    patrol.chasing = dist <= 4;
    if (patrol.chasing) {
      const path = findPath(this.maze, m.cx, m.cy, this.player.cx, this.player.cy, this.blockedSet());
      if (path) patrol.path = path;
      this.moveAlong(m, patrol.path, SPEED.patrolChase, dt);
    } else {
      if (!m.moving) {
        let next = patrol.route[patrol.at + patrol.dir];
        if (!next) { patrol.dir *= -1; next = patrol.route[patrol.at + patrol.dir]; }
        if (next) {
          const path = findPath(this.maze, m.cx, m.cy, next.x, next.y, this.blockedSet());
          if (path && path.length) { patrol.path = path; patrol.at += patrol.dir; }
        }
      }
      this.moveAlong(m, patrol.path, SPEED.patrol, dt);
    }
  }

  nearestEnemyDistance() {
    let best = Infinity;
    const all = [...this.chasers.map((c) => c.mover), ...this.patrols.map((p) => p.mover)];
    for (const m of all) best = Math.min(best, Math.abs(m.cx - this.player.cx) + Math.abs(m.cy - this.player.cy));
    return best;
  }

  checkCatch() {
    const p = this.player;
    const all = [...this.chasers.map((c) => c.mover), ...this.patrols.map((q) => q.mover)];
    for (const m of all) {
      const sameCell = m.cx === p.cx && m.cy === p.cy;
      const crossed = m.moving && p.moving && m.tx === p.cx && m.ty === p.cy && p.tx === m.cx && p.ty === m.cy;
      if (sameCell || crossed) {
        this.caughtCount++;
        this.elapsed += CATCH_PENALTY;
        this.sound.caught();
        if (!this.reduceMotion) this.shake = 1;
        this.player = makeMover(this.maze.start.x, this.maze.start.y);
        this.pathQueue = [];
        this.revealAround(this.player.cx, this.player.cy);
        this.showToast('Caught by a shadow! +' + CATCH_PENALTY + 's — back to the gate.', 2.6);
        return;
      }
    }
  }

  winLevel() {
    this.sound.fanfare();
    this.burst(this.maze.exit.x, this.maze.exit.y, '#ffe066', 26);
    const starRatio = this.config.stars ? this.starsHeld / this.config.stars : 1;
    let rating = 1;
    if (starRatio >= 0.5) rating = 2;
    if (starRatio >= 0.8 && this.elapsed <= this.config.par * 1.4) rating = 3;
    this.lastRating = rating;
    if (!this.daily) this.unlocked = Math.max(this.unlocked, Math.min(LEVELS.length, this.levelIndex + 2));
    this.screen = (!this.daily && this.levelIndex === LEVELS.length - 1) ? 'complete' : 'win';
  }

  burst(cx, cy, colour, count) {
    if (this.reduceMotion) count = Math.min(count, 3);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (cx * 7 + cy * 13) * 0.01;
      this.particles.push({
        x: cx + 0.5, y: cy + 0.5, vx: Math.cos(a) * (0.8 + (i % 5) * 0.22), vy: Math.sin(a) * (0.8 + (i % 3) * 0.25) - 0.4,
        life: 0.7, age: 0, colour, size: 2 + (i % 3),
      });
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 1.4 * dt; }
    this.particles = this.particles.filter((p) => p.age < p.life);
    // Lantern sparks drift from the player while playing.
    if (this.screen === 'play' && !this.reduceMotion && this.particles.length < 90) {
      const p = this.player;
      const px = p.cx + (p.tx - p.cx) * p.prog + 0.5, py = p.cy + (p.ty - p.cy) * p.prog + 0.5;
      this.particles.push({ x: px, y: py - 0.2, vx: 0.06 * Math.sin(this.time * 3.1), vy: -0.35, life: 0.9, age: 0, colour: '#ffcf7a', size: 2 });
    }
  }

  compassAngle() {
    if (!this.hasCompass) return this.time * 2.7 + Math.sin(this.time * 5.3) * 1.2; // wild spin
    const p = this.player;
    return Math.atan2(this.maze.exit.y - p.cy, this.maze.exit.x - p.cx);
  }
}
