// Crash Yard — scripted scenes for screenshots. ?shot=<name> builds a fixed
// scene with a seeded random generator, runs the physics a fixed number of
// steps synchronously, and then the page renders it: the screenshot shows
// the game mid-action, deterministically, with no waiting.

import { stepWorld } from './engine.js';
import { buildCar, fireCannon, scatterDemo, spawnPart } from './world.js';

const STEPS = 1 / 60;

function runSteps(world, n) {
  for (let i = 0; i < n; i++) stepWorld(world, STEPS);
}

export const SHOTS = {
  // Cover: busy yard — car with a rocket, balls in the air, tower standing.
  cover(world) {
    scatterDemo(world, 7);
    runSteps(world, 55);
  },
  // Collapse: cannon fires into the tower, caught mid-tumble.
  collapse(world) {
    const ball = fireCannon(world);
    ball.vx *= 1.05;
    runSteps(world, 95);
  },
  // Build: a bridge of beams and blocks, balls resting on it, car on the ramp.
  build(world) {
    spawnPart(world, 'beam', 560, 560, 0);
    spawnPart(world, 'beam', 680, 560, 0);
    spawnPart(world, 'block', 500, 519, 0);
    spawnPart(world, 'block', 620, 519, 0);
    spawnPart(world, 'block', 740, 519, 0);
    spawnPart(world, 'ball', 560, 527);
    spawnPart(world, 'ball', 680, 527);
    buildCar(world, 300, 520, false);
    runSteps(world, 15);
  },
  // Fly: rocket car already airborne, rocket lit, wheels spinning.
  fly(world) {
    const car = buildCar(world, 500, 300, true);
    car.w1.motor = 12;
    car.w2.motor = 12;
    car.chassis.vx = 380;
    car.chassis.vy = 60;
    car.chassis.angVel = 0.5;
    car.rocket.thrust = 1;
    runSteps(world, 25);
  },
};

export function applyShot(game, name) {
  const shot = SHOTS[name];
  if (!shot) return false;
  shot(game.world);
  return true;
}
