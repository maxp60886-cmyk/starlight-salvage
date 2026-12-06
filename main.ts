// Starlight Salvage — make.fun entry (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html + main.js + style.css, no library,
// no network request). This program hands it in: it copies game/ and
// screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library.
//
// Serve it locally with any static server, e.g. `python3 -m http.server`,
// then open http://localhost:8000/game/ — or run the dossier build directly:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// A screenshot name the dossier accepts: letters, digits and . _ -, not
// starting with . or -, 1 to 128 characters.
const SHOT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

mkdirSync(out, { recursive: true, mode: 0o755 });
cpSync(join(here, "game"), join(out, "game"), { recursive: true });
const shotsOut = join(out, "screenshots");
mkdirSync(shotsOut, { recursive: true, mode: 0o755 });
chmodSync(shotsOut, 0o755);
if (existsSync(join(here, "screenshots"))) {
  cpSync(join(here, "screenshots"), shotsOut, { recursive: true });
}
if (readdirSync(shotsOut).filter((n) => !n.startsWith(".")).length === 0) {
  // No renders beside this file: the screenshots are binary, so they cannot
  // travel through the text-only push used for this repo, and a checkout of it
  // holds no screenshots/ at all. They travel as base64 in screenshots-data/
  // beside this file instead (one .b64 file per render, named for it); decode
  // them here so /output still holds the real renders. The files are written
  // 0644 (chmod, so no umask can change it), and the names are checked against
  // the dossier's own image-name rule.
  const dataDir = join(here, "screenshots-data");
  for (const entry of readdirSync(dataDir).sort()) {
    if (!entry.endsWith(".b64")) continue;
    const name = entry.slice(0, -".b64".length);
    if (!SHOT_NAME.test(name)) throw new Error(`screenshots-data/${entry}: bad screenshot name ${JSON.stringify(name)}`);
    const shotPath = join(shotsOut, name);
    writeFileSync(shotPath, Buffer.from(readFileSync(join(dataDir, entry), "utf8"), "base64"), { mode: 0o644 });
    chmodSync(shotPath, 0o644);
  }
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the others refuse
// an entry the scorer would refuse (more than 4 screenshots or one over 256 KiB;
// more than 993 files in game/ or 48 MiB of game files in all, or a path under
// game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossierPath = join(out, "dossier.json");
  writeFileSync(dossierPath, buildDossier(out, caps), { mode: 0o644 });
  chmodSync(dossierPath, 0o644);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; its message names the cap and the
  // path over it. The grader keeps a run's output from you, so a local run
  // (MAKEFUN_OUTPUT_DIR=out node main.ts) is where you read this before submit.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
