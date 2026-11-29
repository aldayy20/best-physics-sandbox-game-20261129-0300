// Crash Yard — boot and game loop. Builds the world, wires input, steps the
// physics at a fixed 60 Hz, draws every frame, and keeps the HUD honest.
// ?shot=<name> runs a scripted scene instead of the interactive game.

import { stepWorld } from './engine.js';
import { ARENA_W, ARENA_H, buildWorld } from './world.js';
import { drawScene } from './render.js';
import { bindInput, createUi, selectTool } from './input.js';
import { applyShot } from './shots.js';
import { playEvent, unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = ARENA_W;
canvas.height = ARENA_H;

const hudScore = document.getElementById('hud-score');
const hudParts = document.getElementById('hud-parts');
const hudShots = document.getElementById('hud-shots');
const hudToast = document.getElementById('toast');

const game = {
  world: buildWorld(),
  ui: createUi(),
  partsPlaced: 0,
  shotsFired: 0,
  reset() {
    this.world = buildWorld();
    this.partsPlaced = 0;
    this.shotsFired = 0;
    this.ui.rocketsOn = false;
    const rb = document.getElementById('btn-rockets');
    if (rb) rb.classList.remove('active');
  },
};

bindInput(game, canvas);
selectTool(game.ui, 'block');
window.addEventListener('pointerdown', unlockAudio, { once: true });

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
let shotMode = false;
if (shotName) {
  shotMode = applyShot(game, shotName);
  if (shotMode) {
    // No placement ghost in a scripted shot: the mouse is at (0, 0).
    game.ui.ghost = null;
    // One render right away: the scene is already stepped, so the first
    // paint is the screenshot.
    drawScene(ctx, game.world, game.ui);
    updateHud();
  }
}

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function updateHud() {
  const live = game.world.bodies.filter((b) => !b.isStatic && !b.dead).length;
  hudScore.textContent = `Score ${game.world.score}`;
  hudParts.textContent = `Parts ${live}`;
  hudShots.textContent = `Cannon ${game.shotsFired}`;
}

function showToast(text) {
  if (!hudToast) return;
  hudToast.textContent = text;
  hudToast.classList.add('show');
  setTimeout(() => hudToast.classList.remove('show'), 1600);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (game.ui.paused) {
    drawScene(ctx, game.world, game.ui);
    return;
  }
  acc += dt;
  while (acc >= STEP) {
    acc -= STEP;
    // Driving: motors on every wheel, rockets follow the toggle.
    for (const b of game.world.bodies) {
      if (b.kind === 'wheel') b.motor = game.ui.driving * 14;
      if (b.kind === 'rocket') b.thrust = game.ui.rocketsOn ? 1 : 0;
    }
    stepWorld(game.world, STEP);
  }
  // Drain world events into sounds and toasts.
  for (const ev of game.world.events) {
    playEvent(ev.type);
    if (ev.type === 'score') showToast('+100 — target knocked down!');
    if (ev.type === 'boom') showToast('BOOM!');
  }
  game.world.events.length = 0;
  drawScene(ctx, game.world, game.ui);
  updateHud();
}

if (!shotMode) {
  requestAnimationFrame(frame);
} else {
  // In shot mode keep rendering so clouds drift, but never step physics:
  // the frozen frame is the screenshot.
  requestAnimationFrame(function still(now) {
    requestAnimationFrame(still);
    drawScene(ctx, game.world, game.ui);
  });
}
