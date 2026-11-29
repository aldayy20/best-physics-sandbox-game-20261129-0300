// Crash Yard — the hand-in program (Node 22+, standard library only).
//
// It copies this repository's game/ and screenshots/ into the output
// directory and writes output/dossier.json with the vendored make.fun
// library, exactly as the scorer expects. Outside the grader, set
// MAKEFUN_OUTPUT_DIR to a local folder:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The dossier is byte-for-byte deterministic: running this twice over the
// same files writes the same dossier.json.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function isPlainFile(path) {
  try {
    return lstatSync(path).isFile();
  } catch {
    return false;
  }
}

// Count every entry under game/ (files and directories alike) and the bytes
// of its files, so a refusal can name what is over the cap.
function walkGame(root) {
  let entries = 0;
  let bytes = 0;
  const stack = [root];
  while (stack.length > 0) {
    const dir = stack.pop();
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      entries += 1;
      const st = lstatSync(path);
      if (st.isDirectory()) stack.push(path);
      else if (st.isFile()) bytes += st.size;
    }
  }
  return { entries, bytes };
}

function refusalLines() {
  const lines = [];
  const gameDir = join(outDir, 'game');
  const shotsDir = join(outDir, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) {
    lines.push('game/index.html is missing');
  } else if (!isPlainFile(join(gameDir, 'index.html'))) {
    lines.push('game/index.html is not a regular file');
  }
  const { entries, bytes } = walkGame(gameDir);
  if (entries > CAPS.game_max_files) lines.push(`game/ has ${entries} entries (max ${CAPS.game_max_files})`);
  if (bytes > CAPS.game_max_bytes) lines.push(`game/ totals ${bytes} bytes (max ${CAPS.game_max_bytes})`);
  if (!existsSync(shotsDir)) {
    lines.push('screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir)
      .filter((name) => !name.startsWith('.') && isPlainFile(join(shotsDir, name)))
      .sort();
    if (shots.length === 0) lines.push('screenshots/ holds no image');
    if (shots.length > CAPS.screenshots.max) lines.push(`screenshots/ has ${shots.length} files (max ${CAPS.screenshots.max})`);
    for (const name of shots) {
      const path = join(shotsDir, name);
      const size = lstatSync(path).size;
      if (size > CAPS.screenshots.max_bytes) lines.push(`screenshots/${name} is ${size} bytes (max ${CAPS.screenshots.max_bytes})`);
      const head = readFileSync(path).subarray(0, 8);
      const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) lines.push(`screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return lines;
}

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, CAPS));
  console.log(`dossier.json written to ${outDir}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const found = refusalLines();
  console.error(`main.ts: no dossier.json written: buildDossier refuses this entry${found.length ? ` (${found.length} reason${found.length === 1 ? '' : 's'}):` : ':'}`);
  for (const line of found) console.error(`  ${line}`);
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}
