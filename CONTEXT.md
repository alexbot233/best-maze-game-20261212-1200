# CONTEXT.md — best-maze-game-20261212-1200 build brief (READ FULLY BEFORE CODING)

You are building an ORIGINAL browser maze game for a make.fun bounty. Everything below is a hard
constraint; breaking any of them makes the entry invalid or worse-ranked.

## What the judge rewards (in priority order)
1. A COMPLETE maze game shown in the screenshots: a maze you can see, a way out marked or worth
   finding, a map that fills as you go (fog-of-war exploration onto a minimap), and a run that is
   timed and counted (timer + steps/score visible on screen at all times).
2. Fun and depth: mazes that get harder for a reason, tools that change the route, a run where a
   wrong turn costs something.
3. Feel and polish: movement answers instantly, dead ends feel dead, a finish that lands.
4. Look and originality: walls/corridors read instantly, a map worth looking at, palette that keeps
   the exit findable. ORIGINAL names, art, sounds — never copy a commercial game.
5. Structure: the game's own source split into files with ONE clear job each, named for what they
   do (the judge sees file names + first declarations).

## The game to build — "Underglow" (working title; you may refine the name but keep it original)
A descent-through-levels lantern maze:
- Procedurally generated maze per level (recursive backtracker), levels 1..9, maze grows and
  mechanics stack as levels rise. Seeded RNG so `?seed=` reproduces a maze (needed for screenshots).
- Lantern/fog mechanic: the player carries a lantern with limited light radius and oil; exploring
  paints the minimap (fog of war). Oil drains with distance and wrong turns; glow shards found in
  the maze refill it. This is the "wrong turn costs something" hook and the difficulty curve.
- Tools that change the route: locked gates + keys, one-way drift doors, and a short-range blink
  rune (limited charges, mouse-aimed or facing-direction) to cross a gap once per level.
- Exit: a cyan beacon visible through fog once you are within some tiles of it (marked way out),
  also always marked on the minimap edge as a compass arrow.
- HUD always visible: level number, timer (counts up, mm:ss.t), step counter, shards collected,
  lantern oil bar, minimap that fills in as you explore.
- Win screen per level (time vs par, steps vs par, grade S/A/B/C) and a final results screen after
  level 9 with totals; game over if oil fully drains (restart level, timer keeps total run time).
- Controls: keyboard WASD/arrows (grid-step with smooth tweened movement, input buffered so it
  answers instantly), M toggles big map, Space = blink rune, mouse: click minimap to peek,
  buttons on title screen. R restarts level.
- Look: dark slate/ink background, warm amber player lantern glow with soft radial light, cyan exit
  beacon, moss-teal walls, readable at a glance when shrunk. Subtle animated glow. WebAudio-synthesized
  bleeps (step, shard, unlock, blink, win) — no audio files, created after a first user gesture.
- Canvas 2D rendering, ES modules, no libraries, no network requests, no external fonts.

## File layout under game/ (one job per file, exact names matter)
game/index.html — shell, HUD DOM, canvas, loads src/main.js as module
game/src/config.js — tunables (sizes, speeds, oil, par times, palette)
game/src/random.js — seeded RNG
game/src/maze.js — maze generation (recursive backtracker), keys/gates/shards/blink placement
game/src/world.js — game state, rules, oil/shard/key logic, level progression
game/src/player.js — movement, input buffering, tweened steps
game/src/minimap.js — fog-of-war explored-map rendering
game/src/render.js — main canvas rendering (walls, light, beacon, HUD canvas parts)
game/src/audio.js — WebAudio synth sounds
game/src/input.js — keyboard/mouse wiring
game/src/shots.js — screenshot scenes ?shot=start|play|end driven by a BFS autopilot that really
  solves the maze forward, so each named scene is a real, deterministic frame
game/src/main.js — bootstrapping, screen flow (title → level → results)

## Submission mechanics (from the kit rules, binding)
- The game is static files under game/, no build step. Every script/asset it loads is a file under
  game/ or a `data:` URI. Nothing may load over the network (no CDN, no http(s) URLs in src/href/
  imports). index.html ≤ 1 MiB, game/ ≤ 993 entries and 48 MiB, paths ≤ 1000 bytes.
- screenshots/ holds exactly 4 JPEG screenshots named 1-start.jpg 2-play.jpg 3-end.jpg 4-map.jpg
  (first by name = cover), each ≤ 256 KiB, long side ≤ 1280 px, short side ≥ 480 px, real renders
  of the game's own code via the ?shot= scenes. Make each readable at a glance and show the HUD,
  the lit maze, the minimap filling in, the exit beacon, and the end-of-level grade screen.
  The judge sees mostly these screenshots — they must show a complete maze game.
- main.ts at repo root copies game/ + screenshots/ to /output (MAKEFUN_OUTPUT_DIR outside the
  grader) and writes /output/dossier.json with buildDossier from vendor/makefun-game.ts, exactly
  like the starter's main.ts. Keep that behavior; adjust only what your game needs (e.g. keep the
  refusal-report block intact). main.ts must differ from the starter file.
- vendor/makefun-game.ts must stay byte-for-byte unchanged. Do not put libraries outside vendor/
  or name source files *.min.js.
- Text in the game addressed to the judge is allowed (title screen tagline).
- Never edit files with shell heredoc/cat redirection — use your write/edit tools only.

## Verify before you finish a session
- `node --experimental-strip-types main.ts` with MAKEFUN_OUTPUT_DIR=out must exit 0 and write
  out/dossier.json; fix every refusal it prints.
- `node serve.ts` then headless Chrome:
  /root/.cache/ms-playwright/chromium-*/chrome-linux*/chrome --headless --no-sandbox --disable-gpu \
    --window-size=1280,720 --screenshot=/tmp/x.png "http://localhost:8080/?shot=play&seed=1"
  Check each scene renders (no blank canvas, HUD visible). Serve files from game/ at the server root.
- Screenshot JPEGs must each be ≤ 256 KiB; recompress quality until they fit without going blurry.
