# Crash Yard — Physics Sandbox

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/aldayy20/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/aldayy20/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A complete original physics sandbox game for the [make.fun best physics sandbox game bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300). Build towers, bridges and cars from blocks, beams, balls, wheels, rockets and bombs, then smash them with a cannon, a wrecking ball or a bomb — all simulated by a small 2D physics engine written for this game, with no library and no network request.

Made with make.fun — join with referral code `axs8j3b9`.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and open http://localhost:8080).

- Click to place the selected part; drag parts to move them.
- Toolbar: Block (1), Beam (2), Ball (3), Wheel (4), Rocket (5), Bomb (6), Drag (7), Erase (8), Wrecking Ball (9).
- FIRE (Space) shoots the cannon; BOOM (B) detonates all bombs; Car spawns a drivable car.
- Drive with ← → or A / D; Rockets ignites every rocket; G toggles low gravity; P pauses; R resets the yard; C clears your parts.
- Knock the red ★ target blocks off the tower for +100 points each.

## What is inside

- `game/index.html` + `game/style.css` — page, toolbar, HUD and help.
- `game/src/engine.js` — the physics engine: circles and boxes, gravity, SAT collisions, impulses with friction and restitution, distance joints, explosions, particles.
- `game/src/world.js` — the arena, the target tower, the cannon, part factories, the car and the wrecking ball.
- `game/src/render.js` — canvas drawing: sky, clouds, hills, ground, bodies, joints, particles.
- `game/src/input.js` — mouse, keyboard and toolbar wiring.
- `game/src/shots.js` — scripted scenes for the screenshots (`?shot=cover|collapse|build|fly`).
- `game/src/audio.js` — tiny Web Audio bleeps for firing, booms and scoring.
- `game/src/main.js` — boot and the fixed 60 Hz game loop.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's library, copied unchanged.

## Screenshots

Four real renders of the game running in a headless browser: the cover (a busy yard with a rocket car and balls in the air), the cannon mid-collapse of the tower, a bridge half-built, and the rocket car flying off the ramp.
