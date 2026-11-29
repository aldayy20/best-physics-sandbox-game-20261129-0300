// Crash Yard — input: mouse and keyboard, the toolbar, dragging bodies and
// placing parts. The toolbar lives in the DOM (index.html); this file wires
// its buttons and the canvas pointer events to the game state.

import { bodyAt, explode } from './engine.js';
import { PARTS, buildCar, fireCannon, spawnPart, wreckingBall } from './world.js';

export function createUi() {
  return {
    tool: 'block',
    mouse: { x: 640, y: 320, down: false },
    ghost: null,
    dragBody: null,
    dragFrom: null,
    paused: false,
    driving: 0, // -1 left, 0 none, 1 right
    gravityLow: false,
    rocketsOn: false,
  };
}

function ghostFor(tool) {
  const def = PARTS[tool];
  if (!def) return null;
  if (def.r) return { shape: 'circle', r: def.r, color: def.color, angle: 0 };
  return { shape: 'box', hw: def.w / 2, hh: def.h / 2, color: def.color, angle: 0 };
}

export function selectTool(ui, tool) {
  ui.tool = tool;
  ui.ghost = ghostFor(tool);
  for (const btn of document.querySelectorAll('[data-tool]')) {
    btn.classList.toggle('active', btn.dataset.tool === tool);
  }
}

export function bindInput(game, canvas) {
  const { world, ui } = game;

  function canvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  canvas.addEventListener('pointermove', (e) => {
    ui.mouse = { ...canvasPos(e), down: ui.mouse.down };
    if (ui.dragBody) {
      const dx = ui.mouse.x - ui.dragFrom.x;
      const dy = ui.mouse.y - ui.dragFrom.y;
      ui.dragBody.vx = dx * 8;
      ui.dragBody.vy = dy * 8;
      ui.dragBody.sleep = 0;
    }
  });

  canvas.addEventListener('pointerdown', (e) => {
    const p = canvasPos(e);
    ui.mouse = { ...p, down: true };
    if (ui.tool === 'erase') {
      const b = bodyAt(world, p.x, p.y);
      if (b) removeBody(game, b);
      return;
    }
    if (ui.tool === 'select') {
      const b = bodyAt(world, p.x, p.y);
      if (b) {
        ui.dragBody = b;
        ui.dragFrom = p;
      }
      return;
    }
    if (PARTS[ui.tool]) {
      const body = spawnPart(world, ui.tool, p.x, p.y, 0);
      if (body) game.partsPlaced++;
      return;
    }
    if (ui.tool === 'wreck') {
      wreckingBall(world, ui.mouse.x, ui.mouse.y);
      return;
    }
  });

  window.addEventListener('pointerup', () => {
    ui.mouse.down = false;
    ui.dragBody = null;
    ui.dragFrom = null;
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    const toolByKey = Object.entries(PARTS).find(([, d]) => d.key === k);
    if (toolByKey) {
      selectTool(ui, toolByKey[0]);
      return;
    }
    if (k === '7') selectTool(ui, 'select');
    if (k === '8') selectTool(ui, 'erase');
    if (k === '9') selectTool(ui, 'wreck');
    if (k === ' ') {
      e.preventDefault();
      doFire(game);
    }
    if (k === 'b') doBoom(game);
    if (k === 'r') doReset(game);
    if (k === 'c') doClear(game);
    if (k === 'p') togglePause(game);
    if (k === 'g') toggleGravity(game);
    if (k === 'arrowleft' || k === 'a') ui.driving = -1;
    if (k === 'arrowright' || k === 'd') ui.driving = 1;
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    if ((k === 'arrowleft' || k === 'a') && ui.driving === -1) ui.driving = 0;
    if ((k === 'arrowright' || k === 'd') && ui.driving === 1) ui.driving = 0;
  });

  for (const btn of document.querySelectorAll('[data-tool]')) {
    btn.addEventListener('click', () => selectTool(ui, btn.dataset.tool));
  }
  const on = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', fn);
  };
  on('btn-fire', () => doFire(game));
  on('btn-boom', () => doBoom(game));
  on('btn-wreck', () => wreckingBall(world, ui.mouse.x || 640, ui.mouse.y || 300));
  on('btn-car', () => {
    buildCar(world, 300, 520, false);
    game.partsPlaced += 3;
  });
  on('btn-reset', () => doReset(game));
  on('btn-clear', () => doClear(game));
  on('btn-pause', () => togglePause(game));
  on('btn-gravity', () => toggleGravity(game));
  on('btn-rockets', () => {
    ui.rocketsOn = !ui.rocketsOn;
    for (const b of world.bodies) {
      if (b.kind === 'rocket') b.thrust = ui.rocketsOn ? 1 : 0;
    }
    const el = document.getElementById('btn-rockets');
    if (el) el.classList.toggle('active', ui.rocketsOn);
  });
  on('btn-drive-left', () => { ui.driving = -1; });
  on('btn-drive-right', () => { ui.driving = 1; });
  for (const id of ['btn-drive-left', 'btn-drive-right']) {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('pointerup', () => { ui.driving = 0; });
      el.addEventListener('pointerleave', () => { ui.driving = 0; });
    }
  }
}

export function doFire(game) {
  fireCannon(game.world);
  game.shotsFired++;
}

export function doBoom(game) {
  const { world } = game;
  const bombs = world.bodies.filter((b) => b.kind === 'bomb' && !b.dead);
  if (bombs.length === 0) {
    explode(world, 1020, 420, 260, 900);
    return;
  }
  for (const b of bombs) {
    explode(world, b.x, b.y, 240, 900);
    b.dead = true;
  }
  world.bodies = world.bodies.filter((b) => !b.dead);
}

export function removeBody(game, body) {
  const { world } = game;
  body.dead = true;
  world.joints = world.joints.filter((j) => j.a !== body && j.b !== body);
  world.bodies = world.bodies.filter((b) => !b.dead);
}

export function doReset(game) {
  game.reset();
}

export function doClear(game) {
  const { world } = game;
  world.bodies = world.bodies.filter((b) => b.isStatic || b.kind === 'target' || b.kind === 'static');
  world.joints = [];
  world.particles = [];
  world.score = 0;
}

export function togglePause(game) {
  game.ui.paused = !game.ui.paused;
  const el = document.getElementById('btn-pause');
  if (el) el.textContent = game.ui.paused ? '▶ Resume' : '⏸ Pause';
}

export function toggleGravity(game) {
  const { world, ui } = game;
  ui.gravityLow = !ui.gravityLow;
  world.gravity = ui.gravityLow ? 260 : 1000;
  const el = document.getElementById('btn-gravity');
  if (el) el.textContent = ui.gravityLow ? '🌙 Low gravity' : '🌍 Gravity';
}
