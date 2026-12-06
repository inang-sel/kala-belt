// KALA BELT — hand-in program (Node 22, standard library only). The game
// is the static files under game/ beside this file; the program copies
// game/ and screenshots/ to the output directory and writes
// /output/dossier.json, the summary the judge reads, using the vendored
// make.fun library. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in
// all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  console.log(`dossier.json written to ${join(outDir, 'dossier.json')}`);
  console.log(handInSummary(outDir));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const line of findProblems(outDir)) console.error(`  ${line}`);
  process.exitCode = 1;
}

// One line per thing handed in: how many game files, and the screenshots
// in name order (the first is the cover the judge sees first).
function handInSummary(dir: string): string {
  let files = 0;
  const count = (rel: string) => {
    for (const e of readdirSync(join(dir, 'game', rel), { withFileTypes: true })) {
      if (e.isDirectory()) count(rel === '' ? e.name : `${rel}/${e.name}`);
      else if (e.isFile()) files += 1;
    }
  };
  try {
    count('');
  } catch {
    files = 0;
  }
  let shots: string[] = [];
  try {
    shots = readdirSync(join(dir, 'screenshots'), { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    shots = [];
  }
  return [
    `handed in: game/ (${files} files) + screenshots/ (${shots.length})`,
    ...shots.map((s, i) => `  ${i === 0 ? 'cover' : '     '} ${s}`),
  ].join('\n');
}

// Walk the output the way buildDossier walks it and list every refusal it
// would make, so a local run shows all of them instead of only the first.
function findProblems(dir: string): string[] {
  const problems: string[] = [];
  const fmt = (n: number) => n.toLocaleString('en-US');

  // game/: every file and directory, sizes summed, index.html required.
  const gameDir = join(dir, 'game');
  if (!existsSync(gameDir) || !lstatSync(gameDir).isDirectory()) {
    problems.push('dossier: game/ is missing or not a directory');
  } else {
    let entries = 0;
    let bytes = 0;
    let indexBytes = -1;
    const walk = (rel: string) => {
      for (const entry of readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true })) {
        const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
        entries += 1;
        if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) {
          problems.push(`dossier cap: game/${path} is a path of ${fmt(Buffer.byteLength(path))} bytes (max ${fmt(GAME_PATH_MAX_BYTES)})`);
        }
        const full = join(gameDir, path);
        if (entry.isDirectory()) walk(path);
        else if (entry.isFile()) {
          const size = lstatSync(full).size;
          bytes += size;
          if (path === 'index.html') indexBytes = size;
        } else {
          problems.push(`dossier: game/${path} is a link or special file (game/ holds plain files only)`);
        }
      }
    };
    walk('');
    if (entries > caps.game_max_files) problems.push(`dossier cap: game/ has ${fmt(entries)} files and directories (max ${fmt(caps.game_max_files)})`);
    if (bytes > caps.game_max_bytes) problems.push(`dossier cap: game/ files come to ${fmt(bytes)} bytes (max ${fmt(caps.game_max_bytes)})`);
    if (indexBytes === -1) problems.push('dossier: game/index.html is missing');
    else if (indexBytes > INDEX_HTML_MAX_BYTES) problems.push(`dossier cap: game/index.html is ${fmt(indexBytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }

  // screenshots/: plain PNG or JPEG files, first by name is the cover.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!existsSync(shotsDir) || !lstatSync(shotsDir).isDirectory()) {
    problems.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const names = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (names.length === 0) problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (names.length > maxShots) problems.push(`dossier cap: screenshots/ has ${fmt(names.length)} files (max ${fmt(maxShots)})`);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of names) {
      const full = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      if (lstatSync(full).size > maxShotBytes) {
        problems.push(`dossier cap: screenshots/${name} is ${fmt(lstatSync(full).size)} bytes (max ${fmt(maxShotBytes)})`);
      }
      const head = readFileSync(full).subarray(0, 8);
      const isPng = head.equals(pngMagic);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return problems;
}
