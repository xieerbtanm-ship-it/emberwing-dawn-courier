// Emberwing Dawn Courier — hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/: index.html plus plain ES
// modules, no build step, no network. This program's only job is to hand it
// in: copy game/ and screenshots/ beside this file into the output folder
// (/output in the grader, MAKEFUN_OUTPUT_DIR when run locally) and write the
// dossier the judge reads, using the kit's vendored library unchanged.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const root = fileURLToPath(new URL(".", import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The gate's own caps, so a local run refuses exactly what the scorer would:
// at most 4 screenshots of 256 KiB, a game tree under 993 entries / 48 MiB,
// paths under game/ shorter than 1000 bytes, dossier text capped at 160 KiB.
const gateCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyInto(name: string): void {
  const from = join(root, name);
  if (!existsSync(from)) throw new Error(`missing ${name}/ beside main.ts`);
  cpSync(from, join(output, name), { recursive: true });
}

mkdirSync(output, { recursive: true });
copyInto("game");
copyInto("screenshots");
writeFileSync(join(output, "dossier.json"), buildDossier(output, gateCaps));
console.log(`Emberwing handed in: game/, screenshots/ and dossier.json written to ${output}`);
