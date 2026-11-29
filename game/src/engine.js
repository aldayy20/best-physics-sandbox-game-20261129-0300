// Crash Yard — physics engine. Pure logic, no DOM: bodies are circles and
// boxes, gravity pulls them down, collisions push them apart with impulses,
// and distance joints hold beams and wheels together. Node can import this
// file directly for headless tests; the browser loads it as an ES module.

export const TAU = Math.PI * 2;

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let nextId = 1;

export function makeBody(opts) {
  const b = {
    id: nextId++,
    shape: opts.shape, // 'circle' | 'box'
    x: opts.x,
    y: opts.y,
    vx: 0,
    vy: 0,
    angle: opts.angle || 0,
    angVel: 0,
    r: opts.r || 0, // circle radius
    hw: opts.hw || 0, // box half width
    hh: opts.hh || 0, // box half height
    mass: opts.mass || 1,
    invMass: 0,
    inertia: 0,
    invInertia: 0,
    restitution: opts.restitution ?? 0.15,
    friction: opts.friction ?? 0.55,
    color: opts.color || '#c98f4e',
    kind: opts.kind || 'block', // block | beam | ball | wheel | rocket | bomb | target | static
    isStatic: !!opts.isStatic,
    dead: false,
    thrust: 0, // rocket thrust 0..1
    motor: 0, // wheel motor torque
    homeX: opts.x,
    homeY: opts.y,
    scored: false,
    sleep: 0,
  };
  if (b.isStatic) {
    b.invMass = 0;
    b.invInertia = 0;
  } else {
    b.invMass = 1 / b.mass;
    if (b.shape === 'circle') b.inertia = 0.5 * b.mass * b.r * b.r;
    else b.inertia = (b.mass * ((2 * b.hw) ** 2 + (2 * b.hh) ** 2)) / 12;
    b.invInertia = 1 / b.inertia;
  }
  return b;
}

export function makeJoint(a, b, ax, ay, bx, by) {
  // Distance joint between two local anchor points. restLength 0 pins them.
  const dx = b.x + bx - (a.x + ax);
  const dy = b.y + by - (a.y + ay);
  return { a, b, ax, ay, bx, by, rest: Math.hypot(dx, dy) };
}

export function createWorld(width, height) {
  return {
    width,
    height,
    gravity: 1000,
    bodies: [],
    joints: [],
    particles: [],
    time: 0,
    score: 0,
    events: [], // {type, x, y} for sound / effects
  };
}

function localToWorld(b, lx, ly) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  return { x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c };
}

function boxCorners(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  const pts = [];
  for (const [lx, ly] of [[-b.hw, -b.hh], [b.hw, -b.hh], [b.hw, b.hh], [-b.hw, b.hh]]) {
    pts.push({ x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c });
  }
  return pts;
}

function pointInBox(px, py, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = px - box.x;
  const dy = py - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  return Math.abs(lx) <= box.hw && Math.abs(ly) <= box.hh;
}

function closestPointOnBox(cx, cy, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = cx - box.x;
  const dy = cy - box.y;
  let lx = dx * c - dy * s;
  let ly = dx * s + dy * c;
  lx = clamp(lx, -box.hw, box.hw);
  ly = clamp(ly, -box.hh, box.hh);
  const wc = Math.cos(box.angle);
  const ws = Math.sin(box.angle);
  return { x: box.x + lx * wc - ly * ws, y: box.y + lx * ws + ly * wc };
}

function applyImpulse(b, ix, iy, px, py) {
  if (b.invMass === 0) return;
  b.vx += ix * b.invMass;
  b.vy += iy * b.invMass;
  const rx = px - b.x;
  const ry = py - b.y;
  b.angVel += b.invInertia * (rx * iy - ry * ix);
}

function resolveContact(a, b, nx, ny, pen, px, py) {
  // Positional correction, then an impulse with restitution and friction.
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return;
  const corr = pen / totalInv;
  a.x -= nx * corr * a.invMass * 0.8;
  a.y -= ny * corr * a.invMass * 0.8;
  b.x += nx * corr * b.invMass * 0.8;
  b.y += ny * corr * b.invMass * 0.8;

  const rax = px - a.x;
  const ray = py - a.y;
  const rbx = px - b.x;
  const rby = py - b.y;
  const rvx = b.vx + -b.angVel * rby - (a.vx + -a.angVel * ray);
  const rvy = b.vy + b.angVel * rbx - (a.vy + a.angVel * rax);
  const vn = rvx * nx + rvy * ny;
  if (vn >= 0) return;
  const rnA = rax * ny - ray * nx;
  const rnB = rbx * ny - rby * nx;
  const kn = totalInv + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
  // Restitution only for real impacts; resting contacts are inelastic, or
  // stacks jitter forever on micro-bounces.
  const rest = vn < -60 ? Math.max(a.restitution, b.restitution) : 0;
  const jn = (-(1 + rest) * vn) / kn;
  applyImpulse(a, -jn * nx, -jn * ny, px, py);
  applyImpulse(b, jn * nx, jn * ny, px, py);

  // Friction along the tangent.
  const tx = -ny;
  const ty = nx;
  const vt = rvx * tx + rvy * ty;
  const rtA = rax * ty - ray * tx;
  const rtB = rbx * ty - rby * tx;
  const kt = totalInv + a.invInertia * rtA * rtA + b.invInertia * rtB * rtB;
  const mu = Math.sqrt(a.friction * b.friction);
  let jt = (-vt / kt);
  jt = clamp(jt, -jn * mu, jn * mu);
  applyImpulse(a, -jt * tx, -jt * ty, px, py);
  applyImpulse(b, jt * tx, jt * ty, px, py);

  const impact = -vn;
  if (impact > 260) {
    a.sleep = 0;
    b.sleep = 0;
  }
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const pen = a.r + b.r - dist;
  if (pen <= 0) return;
  const nx = dist > 0.001 ? dx / dist : 1;
  const ny = dist > 0.001 ? dy / dist : 0;
  resolveContact(a, b, nx, ny, pen, a.x + nx * a.r, a.y + ny * a.r);
}

function collideCircleBox(circle, box) {
  const closest = closestPointOnBox(circle.x, circle.y, box);
  let dx = circle.x - closest.x;
  let dy = circle.y - closest.y;
  let dist = Math.hypot(dx, dy);
  if (dist > circle.r) return;
  let nx;
  let ny;
  let pen;
  if (dist > 0.001) {
    nx = dx / dist;
    ny = dy / dist;
    pen = circle.r - dist;
  } else {
    // Centre inside the box: push out along the smallest axis.
    const c = Math.cos(-box.angle);
    const s = Math.sin(-box.angle);
    const lx = (circle.x - box.x) * c - (circle.y - box.y) * s;
    const ly = (circle.x - box.x) * s + (circle.y - box.y) * c;
    const px = box.hw - Math.abs(lx);
    const py = box.hh - Math.abs(ly);
    const wc = Math.cos(box.angle);
    const ws = Math.sin(box.angle);
    if (px < py) {
      nx = (lx >= 0 ? 1 : -1) * wc;
      ny = (lx >= 0 ? 1 : -1) * ws;
      pen = px + circle.r;
    } else {
      nx = (ly >= 0 ? 1 : -1) * -ws;
      ny = (ly >= 0 ? 1 : -1) * wc;
      pen = py + circle.r;
    }
  }
  resolveContact(box, circle, nx, ny, pen, closest.x, closest.y);
}

function collideBoxBox(a, b) {
  const axes = [];
  for (const box of [a, b]) {
    const c = Math.cos(box.angle);
    const s = Math.sin(box.angle);
    axes.push({ x: c, y: s });
    axes.push({ x: -s, y: c });
  }
  const ca = boxCorners(a);
  const cb = boxCorners(b);
  let minPen = Infinity;
  let bestAxis = null;
  for (const ax of axes) {
    let minA = Infinity;
    let maxA = -Infinity;
    let minB = Infinity;
    let maxB = -Infinity;
    for (const p of ca) {
      const d = p.x * ax.x + p.y * ax.y;
      if (d < minA) minA = d;
      if (d > maxA) maxA = d;
    }
    for (const p of cb) {
      const d = p.x * ax.x + p.y * ax.y;
      if (d < minB) minB = d;
      if (d > maxB) maxB = d;
    }
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= 0) return;
    if (overlap < minPen) {
      minPen = overlap;
      bestAxis = ax;
    }
  }
  // Normal must point from a to b.
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Contact point: average the corners of each box inside the other.
  const pts = [];
  for (const p of ca) if (pointInBox(p.x, p.y, b)) pts.push(p);
  for (const p of cb) if (pointInBox(p.x, p.y, a)) pts.push(p);
  let px;
  let py;
  if (pts.length > 0) {
    px = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    py = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  } else {
    px = (a.x + b.x) / 2;
    py = (a.y + b.y) / 2;
  }
  resolveContact(a, b, nx, ny, minPen, px, py);
}

function solveJoints(world) {
  for (let iter = 0; iter < 5; iter++) {
    for (const j of world.joints) {
      const a = j.a;
      const b = j.b;
      if (a.dead || b.dead) continue;
      const pa = localToWorld(a, j.ax, j.ay);
      const pb = localToWorld(b, j.bx, j.by);
      let dx = pb.x - pa.x;
      let dy = pb.y - pa.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.001) continue;
      const err = dist - j.rest;
      if (Math.abs(err) < 0.01) continue;
      dx /= dist;
      dy /= dist;
      const totalInv = a.invMass + b.invMass;
      if (totalInv === 0) continue;
      const corr = err / totalInv;
      a.x += dx * corr * a.invMass;
      a.y += dy * corr * a.invMass;
      b.x -= dx * corr * b.invMass;
      b.y -= dy * corr * b.invMass;
    }
  }
}

function collideAll(world) {
  const list = world.bodies;
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a.dead) continue;
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      if (b.dead) continue;
      if (a.isStatic && b.isStatic) continue;
      if (a.shape === 'circle' && b.shape === 'circle') collideCircleCircle(a, b);
      else if (a.shape === 'circle') collideCircleBox(a, b);
      else if (b.shape === 'circle') collideCircleBox(b, a);
      else collideBoxBox(a, b);
    }
  }
}

export function explode(world, x, y, radius, power) {
  world.events.push({ type: 'boom', x, y });
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * TAU;
    const sp = 60 + Math.random() * 420;
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 120,
      life: 0.5 + Math.random() * 0.5,
      maxLife: 1,
      size: 3 + Math.random() * 6,
      color: ['#ff9f1c', '#ff5714', '#ffd166', '#8a8d93'][i % 4],
    });
  }
  for (const b of world.bodies) {
    if (b.isStatic || b.dead) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    const d = Math.hypot(dx, dy);
    if (d > radius + 40) continue;
    const f = (1 - d / (radius + 40)) * power;
    const nx = d > 1 ? dx / d : 0;
    const ny = d > 1 ? dy / d : -1;
    b.vx += nx * f * b.invMass * 60;
    b.vy += (ny * f - 200) * b.invMass * 60;
    b.angVel += (Math.random() - 0.5) * 6;
    b.sleep = 0;
  }
}

export function stepWorld(world, dt) {
  world.time += dt;
  const sub = 2;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const b of world.bodies) {
      if (b.isStatic || b.dead) continue;
      b.vy += world.gravity * h;
      if (b.kind === 'rocket' && b.thrust > 0) {
        const c = Math.cos(b.angle);
        const sn = Math.sin(b.angle);
        // Thrust points out of the rocket's nose (local -y).
        const tx = sn * 1600 * b.thrust;
        const ty = -c * 1600 * b.thrust;
        b.vx += tx * h * b.invMass;
        b.vy += ty * h * b.invMass;
        if (Math.random() < 0.7) {
          world.particles.push({
            x: b.x - sn * 22,
            y: b.y + c * 22,
            vx: -tx * 0.12 + (Math.random() - 0.5) * 60,
            vy: -ty * 0.12 + (Math.random() - 0.5) * 60,
            life: 0.35,
            maxLife: 0.35,
            size: 3 + Math.random() * 4,
            color: Math.random() < 0.5 ? '#ff9f1c' : '#ffd166',
          });
        }
      }
      if (b.kind === 'wheel' && b.motor !== 0) {
        b.angVel += b.motor * h;
      }
      b.vx *= 0.999;
      b.vy *= 0.999;
      b.angVel *= 0.995;
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.angle += b.angVel * h;
      // Keep bodies inside the arena walls.
      if (b.shape === 'circle') {
        if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.4; }
        if (b.x > world.width - b.r) { b.x = world.width - b.r; b.vx = -Math.abs(b.vx) * 0.4; }
      }
    }
    // Contacts are solved several times per substep: one pass lets a stack
    // sag, because a lower contact is resolved before the upper one pushes
    // down on it again. Iterating converges the whole stack.
    for (let iter = 0; iter < 6; iter++) {
      solveJoints(world);
      collideAll(world);
    }
    // Quiet bodies settle: zero tiny motion so towers stop jittering.
    for (const b of world.bodies) {
      if (b.isStatic || b.dead) continue;
      const speed = Math.hypot(b.vx, b.vy);
      if (speed < 4 && Math.abs(b.angVel) < 0.05) {
        b.sleep += h;
        if (b.sleep > 0.4) {
          b.vx = 0;
          b.vy = 0;
          b.angVel = 0;
        }
      } else {
        b.sleep = 0;
      }
    }
  }
  // Particles fade.
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 500 * dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  // Score: target blocks knocked off their perch.
  for (const b of world.bodies) {
    if (b.kind === 'target' && !b.scored) {
      const moved = Math.hypot(b.x - b.homeX, b.y - b.homeY);
      if (moved > 130 || b.y > world.height - 90) {
        b.scored = true;
        world.score += 100;
        world.events.push({ type: 'score', x: b.x, y: b.y });
      }
    }
  }
}

export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (b.dead || b.isStatic) continue;
    if (b.shape === 'circle') {
      if (Math.hypot(x - b.x, y - b.y) <= b.r + 4) return b;
    } else if (pointInBox(x, y, b)) {
      return b;
    }
  }
  return null;
}
