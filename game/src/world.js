// Crash Yard — world setup: the arena, the target tower, the cannon, and the
// parts the player can place. All coordinates are canvas pixels; the arena
// is 1280 x 720 with the ground at y = 640.

import { createWorld, makeBody, makeJoint, mulberry32 } from './engine.js';

export const ARENA_W = 1280;
export const ARENA_H = 720;
export const GROUND_Y = 640;

export const PARTS = {
  block: { name: 'Block', w: 64, h: 64, color: '#d98e32', key: '1' },
  beam: { name: 'Beam', w: 120, h: 18, color: '#8a5a2b', key: '2' },
  ball: { name: 'Ball', r: 24, color: '#2e86de', key: '3' },
  wheel: { name: 'Wheel', r: 26, color: '#222831', key: '4' },
  rocket: { name: 'Rocket', w: 30, h: 58, color: '#e63946', key: '5' },
  bomb: { name: 'Bomb', r: 20, color: '#1b1b1e', key: '6' },
};

export function buildWorld() {
  const world = createWorld(ARENA_W, ARENA_H);
  // Ground and side walls as static bodies.
  world.bodies.push(makeBody({ shape: 'box', x: ARENA_W / 2, y: GROUND_Y + 40, hw: ARENA_W / 2 + 80, hh: 40, isStatic: true, color: '#5b8c3e', kind: 'static' }));
  world.bodies.push(makeBody({ shape: 'box', x: -30, y: ARENA_H / 2, hw: 30, hh: ARENA_H, isStatic: true, color: '#333', kind: 'static' }));
  world.bodies.push(makeBody({ shape: 'box', x: ARENA_W + 30, y: ARENA_H / 2, hw: 30, hh: ARENA_H, isStatic: true, color: '#333', kind: 'static' }));
  // A wooden platform on the right where the target tower stands.
  world.bodies.push(makeBody({ shape: 'box', x: 1020, y: 560, hw: 150, hh: 16, isStatic: true, color: '#7a4a21', kind: 'static' }));
  // A low ramp right of the cannon's firing lane for launching vehicles (slopes down to the right).
  world.bodies.push(makeBody({ shape: 'box', x: 380, y: 600, hw: 130, hh: 14, angle: 0.22, isStatic: true, color: '#7a4a21', kind: 'static' }));
  buildTower(world);
  world.cannon = { x: 70, y: GROUND_Y - 26, angle: -0.5 };
  return world;
}

export function buildTower(world) {
  // A wobbly tower of blocks and beams on the platform, topped with red
  // target blocks worth 100 points each when knocked off.
  const baseX = 1020;
  const baseY = 560 - 16; // platform top: row 1 rests on it directly.
  const rows = [
    { y: baseY - 32, xs: [-64, 0, 64] },
    { y: baseY - 114, xs: [-32, 32] },
    { y: baseY - 196, xs: [-64, 0, 64] },
  ];
  for (const row of rows) {
    for (const dx of row.xs) {
      world.bodies.push(makeBody({
        shape: 'box', x: baseX + dx, y: row.y, hw: 32, hh: 32,
        mass: 1.2, color: '#d98e32', kind: 'block',
      }));
    }
  }
  // One wide beam per gap, centred, exactly touching the rows above/below.
  for (const y of [baseY - 73, baseY - 155]) {
    world.bodies.push(makeBody({
      shape: 'box', x: baseX, y, hw: 95, hh: 9,
      mass: 1.2, color: '#8a5a2b', kind: 'beam',
    }));
  }
  // Red target blocks on top (spaced so neighbours never overlap).
  for (const dx of [-52, 0, 52]) {
    world.bodies.push(makeBody({
      shape: 'box', x: baseX + dx, y: baseY - 254, hw: 24, hh: 26,
      mass: 1, color: '#e63946', kind: 'target', restitution: 0.2,
    }));
  }
}

export function spawnPart(world, kind, x, y, angle = 0) {
  const def = PARTS[kind];
  if (!def) return null;
  let body;
  if (kind === 'ball' || kind === 'bomb') {
    body = makeBody({
      shape: 'circle', x, y, r: def.r, mass: kind === 'bomb' ? 1.4 : 1,
      color: def.color, kind, restitution: kind === 'ball' ? 0.6 : 0.2,
    });
  } else if (kind === 'wheel') {
    body = makeBody({
      shape: 'circle', x, y, r: def.r, mass: 1.2,
      color: def.color, kind, friction: 0.9, restitution: 0.2,
    });
  } else {
    body = makeBody({
      shape: 'box', x, y, hw: def.w / 2, hh: def.h / 2, angle,
      mass: kind === 'beam' ? 0.8 : kind === 'rocket' ? 1.1 : 1.2,
      color: def.color, kind, restitution: 0.1,
    });
  }
  world.bodies.push(body);
  return body;
}

export function buildCar(world, x, y, withRocket = false) {
  // A little car: a chassis box pinned to two motor wheels.
  const chassis = makeBody({
    shape: 'box', x, y, hw: 52, hh: 16, mass: 2.2, color: '#2a9d8f', kind: 'block',
  });
  const w1 = makeBody({
    shape: 'circle', x: x - 34, y: y + 22, r: 24, mass: 1.2,
    color: '#222831', kind: 'wheel', friction: 0.9,
  });
  const w2 = makeBody({
    shape: 'circle', x: x + 34, y: y + 22, r: 24, mass: 1.2,
    color: '#222831', kind: 'wheel', friction: 0.9,
  });
  world.bodies.push(chassis, w1, w2);
  world.joints.push(makeJoint(chassis, w1, -34, 10, 0, 0));
  world.joints.push(makeJoint(chassis, w2, 34, 10, 0, 0));
  let rocket = null;
  if (withRocket) {
    rocket = makeBody({
      shape: 'box', x: x + 58, y: y - 6, hw: 13, hh: 26, angle: -0.5,
      mass: 0.9, color: '#e63946', kind: 'rocket',
    });
    world.bodies.push(rocket);
    world.joints.push(makeJoint(chassis, rocket, 48, -6, -8, 18));
  }
  return { chassis, w1, w2, rocket };
}

export function fireCannon(world) {
  const c = world.cannon;
  const ball = makeBody({
    shape: 'circle', x: c.x + Math.cos(c.angle) * 46, y: c.y + Math.sin(c.angle) * 46,
    r: 22, mass: 6, color: '#3a3a3a', kind: 'ball', restitution: 0.3,
  });
  const speed = 1400;
  ball.vx = Math.cos(c.angle) * speed;
  ball.vy = Math.sin(c.angle) * speed;
  world.bodies.push(ball);
  world.events.push({ type: 'fire', x: c.x, y: c.y });
  return ball;
}

export function wreckingBall(world, x = 640, y = 300) {
  // A heavy ball on a chain from the sky: swings in and smashes things.
  // Anchored above the given point so it can reach the tower.
  const anchor = makeBody({
    shape: 'circle', x, y: 40, r: 6, isStatic: true, color: '#888', kind: 'static',
  });
  const ball = makeBody({
    shape: 'circle', x: x - 170, y, r: 34, mass: 14,
    color: '#3a3a3a', kind: 'ball', restitution: 0.25,
  });
  ball.vx = 300;
  world.bodies.push(anchor, ball);
  world.joints.push(makeJoint(anchor, ball, 0, 0, 0, 0));
  // Chain link length is the joint rest length; set it to the anchor distance.
  const j = world.joints[world.joints.length - 1];
  j.rest = Math.hypot(ball.x - anchor.x, ball.y - anchor.y);
  return ball;
}

export function scatterDemo(world, seed = 7) {
  // A busy demo scene for the cover shot: tower, car, balls in the air.
  const rnd = mulberry32(seed);
  const car = buildCar(world, 420, 520, true);
  car.w1.motor = 9;
  car.w2.motor = 9;
  car.rocket.thrust = 1;
  for (let i = 0; i < 5; i++) {
    const b = spawnPart(world, 'ball', 300 + rnd() * 500, 120 + rnd() * 200);
    b.vx = (rnd() - 0.5) * 300;
    b.vy = rnd() * 200;
  }
  spawnPart(world, 'block', 760, 300, 0.4);
  spawnPart(world, 'beam', 830, 220, -0.3);
  return car;
}
