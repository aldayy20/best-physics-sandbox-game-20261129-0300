// Crash Yard — rendering. Draws the sky, the ground, every body, the joints
// between them, the particles and the placement ghost on one canvas.

import { ARENA_W, ARENA_H, GROUND_Y } from './world.js';

let clouds = null;

function initClouds() {
  if (clouds) return;
  clouds = [
    { x: 140, y: 90, s: 1.2 },
    { x: 480, y: 60, s: 0.9 },
    { x: 820, y: 110, s: 1.4 },
    { x: 1120, y: 70, s: 1.0 },
  ];
}

export function drawScene(ctx, world, ui) {
  initClouds();
  const t = world.time;
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, ARENA_H);
  sky.addColorStop(0, '#7ec8f7');
  sky.addColorStop(0.6, '#bfe6fb');
  sky.addColorStop(1, '#e8f7ff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, ARENA_W, ARENA_H);
  // Sun.
  ctx.fillStyle = '#ffd93b';
  ctx.beginPath();
  ctx.arc(1120, 90, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 217, 59, 0.25)';
  ctx.beginPath();
  ctx.arc(1120, 90, 62, 0, Math.PI * 2);
  ctx.fill();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (const c of clouds) {
    const cx = ((c.x + t * 6) % (ARENA_W + 200)) - 100;
    ctx.beginPath();
    ctx.ellipse(cx, c.y, 46 * c.s, 18 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34 * c.s, c.y + 6, 34 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 34 * c.s, c.y + 6, 30 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#9ed08a';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(320, 520, 640, GROUND_Y);
  ctx.quadraticCurveTo(960, 540, 1280, GROUND_Y);
  ctx.lineTo(1280, GROUND_Y + 80);
  ctx.lineTo(0, GROUND_Y + 80);
  ctx.fill();
  // Ground.
  ctx.fillStyle = '#5b8c3e';
  ctx.fillRect(0, GROUND_Y, ARENA_W, ARENA_H - GROUND_Y);
  ctx.fillStyle = '#6fae4a';
  ctx.fillRect(0, GROUND_Y, ARENA_W, 10);
  ctx.fillStyle = '#4a7433';
  for (let x = 20; x < ARENA_W; x += 90) {
    ctx.fillRect(x, GROUND_Y + 34, 26, 4);
    ctx.fillRect(x + 44, GROUND_Y + 56, 20, 4);
  }
  // Cannon on the left.
  drawCannon(ctx, world);
  // Joints as steel links.
  ctx.strokeStyle = '#5d5d5d';
  ctx.lineWidth = 4;
  for (const j of world.joints) {
    ctx.beginPath();
    ctx.moveTo(j.a.x, j.a.y);
    ctx.lineTo(j.b.x, j.b.y);
    ctx.stroke();
  }
  // Bodies.
  for (const b of world.bodies) {
    if (b.dead) continue;
    drawBody(ctx, b, t);
  }
  // Particles.
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Placement ghost.
  if (ui.ghost && ui.tool !== 'select' && ui.tool !== 'erase') {
    drawGhost(ctx, ui);
  }
  // Drag line while moving a body.
  if (ui.dragBody && ui.dragFrom) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(ui.dragBody.x, ui.dragBody.y);
    ctx.lineTo(ui.mouse.x, ui.mouse.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawCannon(ctx, world) {
  const c = world.cannon;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.fillStyle = '#4a4a4a';
  ctx.fillRect(-26, -8, 52, 26);
  ctx.rotate(c.angle);
  ctx.fillStyle = '#333';
  ctx.fillRect(0, -11, 52, 22);
  ctx.fillStyle = '#666';
  ctx.fillRect(38, -13, 12, 26);
  ctx.restore();
  ctx.fillStyle = '#222';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CANNON', c.x, c.y + 40);
}

function drawBody(ctx, b, t) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  if (b.shape === 'circle') {
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.stroke();
    if (b.kind === 'wheel') {
      // Hub and spokes so spinning is visible.
      ctx.fillStyle = '#dfe3e6';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#dfe3e6';
      ctx.lineWidth = 4;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
        ctx.lineTo(Math.cos(a) * (b.r - 3), Math.sin(a) * (b.r - 3));
        ctx.stroke();
      }
    } else if (b.kind === 'bomb') {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -b.r);
      ctx.quadraticCurveTo(8, -b.r - 12, 14, -b.r - 8);
      ctx.stroke();
      ctx.fillStyle = Math.sin(t * 18) > 0 ? '#ffdf3d' : '#ff9f1c';
      ctx.beginPath();
      ctx.arc(14, -b.r - 8, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.kind === 'target') {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', 0, 1);
    }
  } else {
    ctx.fillStyle = b.color;
    ctx.fillRect(-b.hw, -b.hh, b.hw * 2, b.hh * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.strokeRect(-b.hw, -b.hh, b.hw * 2, b.hh * 2);
    if (b.kind === 'block' || b.kind === 'target') {
      // Wood grain / bolts.
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-b.hw + 6, 0);
      ctx.lineTo(b.hw - 6, 0);
      ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      for (const [bx, by] of [[-b.hw + 8, -b.hh + 8], [b.hw - 8, -b.hh + 8], [-b.hw + 8, b.hh - 8], [b.hw - 8, b.hh - 8]]) {
        ctx.beginPath();
        ctx.arc(bx, by, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      if (b.kind === 'target') {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 22px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', 0, 1);
      }
    } else if (b.kind === 'rocket') {
      // Nose cone and window.
      ctx.fillStyle = '#f1faee';
      ctx.beginPath();
      ctx.moveTo(0, -b.hh - 10);
      ctx.lineTo(-b.hw, -b.hh + 6);
      ctx.lineTo(b.hw, -b.hh + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a8dadc';
      ctx.beginPath();
      ctx.arc(0, -2, 7, 0, Math.PI * 2);
      ctx.fill();
      if (b.thrust > 0) {
        const fl = 18 + Math.sin(t * 40) * 8;
        ctx.fillStyle = '#ff9f1c';
        ctx.beginPath();
        ctx.moveTo(-8, b.hh);
        ctx.lineTo(0, b.hh + fl);
        ctx.lineTo(8, b.hh);
        ctx.closePath();
        ctx.fill();
      }
    } else if (b.kind === 'beam') {
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-b.hw + 8, 0);
      ctx.lineTo(b.hw - 8, 0);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawGhost(ctx, ui) {
  const def = ui.ghost;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.translate(ui.mouse.x, ui.mouse.y);
  ctx.rotate(def.angle || 0);
  ctx.fillStyle = def.color;
  if (def.shape === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, def.r, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(-def.hw, -def.hh, def.hw * 2, def.hh * 2);
  }
  ctx.restore();
}
