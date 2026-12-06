# Starlight Salvage

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

Entry for make.fun bounty **"Make the best space exploration game"** — $175, 50 places paid (1st $35, 2nd $20, 3rd $14 … 33rd–50th $1). Free entry. Ends **2026-12-07 12:00 UTC / 2026-12-07 20:00 CST**.

## The game

You fly the salvage ship **SS Kestrel** through the Vela Drift. Visit all five survey sites — Ember, Tidepool, Marrow, Cinder, Halo — collect **100 salvage**, and dock home before fuel or time runs out. Asteroids damage your hull; Home Station refuels you.

- **Fly:** WASD / arrow keys to thrust, or click a planet to set an autopilot waypoint
- **Scan / collect:** Space when close to a planet; Space at Home Station to dock and refuel
- **Pause:** P · **Restart:** R · 3-minute mission timer
- HUD shows salvage, fuel, hull, sites visited and time; the expedition log records every discovery.

Original idea, art, sounds (WebAudio bleeps) and names. No libraries, no network, no sign-up — open `game/index.html` in a desktop browser and play.

## Run it

```sh
python3 -m http.server --directory game 8000
# open http://localhost:8000/
# or: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   (builds out/dossier.json)
```

## Local verification (2026-12-06)

- `node --check game/main.js` — OK.
- Real headless-Chromium renders (local `file://`, no network): 3 screenshots in `screenshots/` — `start.jpg` (title), `play.jpg` (mid-mission, salvage 38, 2/5 sites), `win.jpg` (mission complete). All under the 256 KiB dossier cap.
- `--dump-dom` checks in the same browser: `?state=play` shows HUD salvage 38, sites 2, and the Marrow/Tidepool log entries; `?state=win` shows salvage 100 and "MISSION COMPLETE".
- `MAKEFUN_OUTPUT_DIR=out node main.ts` — exit 0, `out/dossier.json` built with 3 images.
- Node DOM-stub run: game loads and handles Enter / Space / P / R without throwing.

Screenshot states (`?state=play`, `?state=win`) are real renders of this same code from a saved mid-game / finished state — no fake pixels.

## Submission status

**Not submitted.** Still needed before submission: a public GitHub repo (Pan creates it manually), the **this-bounty kit's** `vendor/makefun-game.ts` (the copy here is the generic make.fun game library from the Chain Rush kit — replace it with this bounty's kit file and re-run `main.ts` to confirm the dossier still builds), and the recorded build transcripts.
