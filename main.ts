import { cp, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import process from 'node:process';
import { buildDossier } from './vendor/makefun-game.ts';

const GAME_DIR = join(import.meta.dirname, 'game');
const SCREENSHOTS_DIR = join(import.meta.dirname, 'screenshots');

const outputDir = process.env.MAKEFUN_OUTPUT_DIR;
if (!outputDir) {
  console.error('MAKEFUN_OUTPUT_DIR is not set. Refusing to write into the source repo.');
  process.exit(1);
}

await mkdir(outputDir, { recursive: true });

const gameOut = join(outputDir, 'game');
const screenshotsOut = join(outputDir, 'screenshots');
await cp(GAME_DIR, gameOut, { recursive: true });
await cp(SCREENSHOTS_DIR, screenshotsOut, { recursive: true });

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});

await writeFile(join(outputDir, 'dossier.json'), dossier);

console.log(
  'Staged and validated',
  outputDir,
  `(${dossier.length.toLocaleString()}-byte dossier.json written)`
);
