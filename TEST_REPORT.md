# Crash Yard — Test Report

Entry: "Crash Yard — Physics Sandbox" for best-physics-sandbox-game-20261129-0300.
Built 29 Nov 2026, ~10:35–11:45 WIB. All files written fresh for this entry.

## What was built

A complete 2D physics sandbox in the browser (canvas + DOM toolbar, ES
modules, no library, no network request). The player places blocks, beams,
balls, wheels, rockets and bombs, drags parts around, drives motor-wheel
cars, fires a cannon, drops a wrecking ball and detonates bombs. A target
tower of red ★ blocks pays +100 points per block knocked off. A small
physics engine (circles and boxes, gravity, SAT collisions, impulses with
friction and restitution, distance joints, explosions) is in
`game/src/engine.js`.

## Headless physics tests (Node, no browser)

`node /tmp/test-physics.mjs` — 9/9 PASS:

| Test | Result |
| --- | --- |
| Tower stable at rest (3 s) | PASS — max drift 4.4 px |
| Dropped ball stays in arena, settles | PASS — rests at y=616, vy=0 |
| Cannon fire knocks targets down | PASS — score 200 (2 targets) |
| Motor-wheel car drives right | PASS — chassis x 300 → 983 |
| Bomb explosion throws blocks | PASS — block thrown 26,553 px (path length) |
| Wrecking ball disturbs tower | PASS — score 300 |
| Rocket thrust climbs | PASS — dy −314 px in 1.2 s |
| bodyAt finds / misses bodies | PASS |
| Simulation deterministic | PASS — two identical runs byte-equal |

Bugs found and fixed during testing: tower beams overlapping the block
rows (9 px) and each other; the tower floating 9 px above its platform;
the top target ball wedging into a gap; the cannonball clipping the ramp's
corner on its way out (fixed by steepening the firing angle and moving the
ramp clear of the firing lane); box stacks sagging without contact
iteration (fixed by solving contacts 6× per substep and making resting
contacts inelastic).

## Browser play-test (headless Chromium, real renders)

- Interactive load (`index.html`, no query): renders with no console
  errors and no failed requests (only the headless shell's own DBus
  noise). Tower stands, toolbar and HUD work.
- Screenshots taken with the headless shell at 1280×900, then converted
  to JPEG quality 82 with PIL:
  - screenshot-1.jpg (96,354 B) — cover: rocket car, balls in the air,
    tower standing, toolbar visible.
  - screenshot-2.jpg (92,626 B) — collapse: cannonball mid-flight,
    tower tumbling, HUD Score 100.
  - screenshot-3.jpg (96,075 B) — build: bridge of beams/blocks/balls,
    car on the ramp.
  - screenshot-4.jpg (92,614 B) — fly: rocket car airborne, intact,
    flame trail.
- Each screenshot is 1280×900 (long side 1280, short side 900) and under
  the 256 KiB cap. All four were viewed and confirmed to show the game
  itself, unedited. A placement-ghost artifact at the canvas corner in
  early shots was fixed (ghost suppressed in shot mode).

## main.ts run verification

- `MAKEFUN_OUTPUT_DIR=/tmp/out1 node main.ts` and a second run to
  `/tmp/out2`: both wrote dossier.json; `diff -r` clean — the dossier is
  byte-identical across runs (552,188 bytes, under the 1.5 MiB cap).
- Dossier text contains all 8 game sources (index.html first, then the
  modules in load order); vendor/makefun-game.ts is at the repo root as
  the kit requires and is byte-identical to the kit copy (sha256
  dc671875…).
- Gates: game/ 9 files, 45,641 bytes (cap 993 / 48 MiB); /output total
  975,498 bytes (cap 1000 entries / 64 MiB); 4 screenshots, each under
  256 KiB.

## Not verified

- Nothing runs the game before the reward is paid except the checks
  above; the finalist review (top 3) is the make.fun team's own step.
- The dossier gate and transcript gate run at submission time, not here.
