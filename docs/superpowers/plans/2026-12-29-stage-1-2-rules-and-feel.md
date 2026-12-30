# Stages 1-2: Rules and Feel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every match is a clear 2:30 race against 5 bots that moves smoothly and has a hole things visibly fall into.

**Architecture:** Pure maths and rules go in `js/core.js` (Node-testable, no DOM/THREE). `rules.js`, `hole.js`, `main.js`, `hud.js` call into it. The pit becomes visible through a stencil mask on the static ground.

**Tech Stack:** Three.js global build (`js/vendor/three.min.js`), classic script tags, `node --test`, headless Chrome.

**Spec:** `docs/superpowers/specs/2026-12-29-voidrush-overhaul-design.md`

Stages 3-6 (look, City, other maps, speed) get their own plans once this one is playable.

## Global Constraints

- Classic `<script>` tags sharing global scope. No modules, no build step. Must work from `file://`.
- Never lose saved data: key `holeRoyale.save.v1`; keep `gold`, `owned`, `color`, `design`, `campaignLevel`.
- Ground is never rebuilt per frame, and no full-screen per-pixel hole loop.
- Any game-file change bumps `GAME_VERSION` in `js/config.js` and `CACHE` in `sw.js` to match (`'voidrush-' + GAME_VERSION`).
- Matches are 150s, player plus 5 bots, 15s hole-vs-hole grace period.
- No co-author lines in commits. Never push.
- One coding agent at a time, on a clean committed tree. Agents do not commit; the lead verifies, then commits.

## Review Focus

- A returning player with a high `campaignLevel` (e.g. 47): bots cap at level-15 skill, nothing overflows. (Task 2)
- Two holes in the same size tier at 0:00: the truly bigger one ranks first, not whichever sorts first. (Task 2)
- Tab hidden for a minute, then resumed: no jump in position, camera or growth. (Task 4)
- Hole jumping several size tiers in one bite: swells once and ends exactly on the tier radius. (Task 4)
- Two holes overlapping or a hole hanging over the map edge: no see-through ground or missing pit. (Task 5)

---

### Task 1: Test tools that work here and run in parallel

**Files:**
- Modify: `tests/run-tests.sh`, `tests/integration/run-smoke.sh`, `tests/integration/smoke-suite.js`, `tests/README.md`

**Interfaces:**
- Produces: `smoke-levels.html?only=<comma list>`, where each entry is a level id or one of `solo_win`, `battle_elimination`, `stacked_building`. No `only` runs everything. Result line stays `SMOKE RESULT pass|fail`.
- Produces: `bash tests/integration/run-smoke.sh [names...]`. No names runs everything.

- [ ] **Step 1:** In `testStackedBuildingEating`, set `player.tx = firstSlice.x; player.tz = firstSlice.z;` alongside `player.x/z`. The hole currently drifts back to spawn mid-test.
- [ ] **Step 2:** Add `?only=` filtering in `smoke-suite.js`. An unknown name logs `SMOKE FAIL unknown_section name=<x>`.
- [ ] **Step 3:** `run-smoke.sh`: find Chrome at `$CHROME`, then `/c/Program Files/Google/Chrome/Application/chrome.exe`, then the `/mnt/c/...` path. Derive the page URL from the script location. With no names, split into three groups and run them at the same time, each with its own temporary `--user-data-dir` (deleted afterwards) and log file: `city,city-test,sizelab,stacked_building` / `island,desert` / `medieval,winter,solo_win,battle_elimination`. Each group is capped with `timeout 90`, output goes to a file (never a pipe, Chrome children hold it open). Print all SMOKE lines. Exit 0 only if every group printed `SMOKE RESULT pass`. Drop `--disable-gpu`.
- [ ] **Step 4:** `run-tests.sh`: use `node --test tests/unit/*.test.js`, and make sure the smoke suite still runs when unit tests fail (`set -e` currently stops it).
- [ ] **Step 5:** Run `bash tests/run-tests.sh`. Expected: `# pass 67`, three `SMOKE RESULT pass`, exit 0. Run `bash tests/integration/run-smoke.sh stacked_building` three times. Expected: pass each time.

### Task 2: Every match is a race

**Files:**
- Modify: `js/core.js`, `js/config.js`, `js/main.js`, `js/rules.js`, `js/hole.js`, `js/hud.js`, `js/levels/city-test.js`, `js/levels/sizelab.js`, `js/levels/city.js`, `index.html`, `css/style.css`, `sw.js`
- Test: `tests/unit/core.test.js`, `tests/integration/smoke-suite.js`, `tests/integration/smoke-levels.html`, `tests/integration/run-smoke.sh`

**Interfaces (all in `js/core.js`, exported for Node):**
- `BOT_COUNT = 5`
- `playableLevelIds(levels: object): string[]` - ids whose level lacks `debugOnly: true`
- `botSkill(level: number): {speedMul, retargetMin, retargetMax, huntRatio}`
- `advancesLevel(rank: number, eaten: boolean): boolean`
- `rankHoles(holes: array): array` - new array, by `trueR` descending
- `sizeProgress(trueR: number): number` - 0..1 towards the next `SIZE_TIERS` entry; 1 at the top

- [ ] **Step 1: Write failing unit tests**

```js
test('debug-only levels are not playable', () => {
  assert.deepStrictEqual(core.playableLevelIds({ a: {}, b: { debugOnly: true }, c: {} }), ['a', 'c']);
});
test('bots ramp from level 1 to 15 then hold', () => {
  const a = core.botSkill(1), z = core.botSkill(15);
  assert.deepStrictEqual(a, { speedMul: 0.78, retargetMin: 0.9, retargetMax: 1.5, huntRatio: 2.4 });
  assert.deepStrictEqual(z, { speedMul: 1, retargetMin: 0.3, retargetMax: 0.6, huntRatio: 1.75 });
  assert.deepStrictEqual(core.botSkill(47), z);
  assert.deepStrictEqual(core.botSkill(0), a);
  assert(core.botSkill(8).speedMul > a.speedMul && core.botSkill(8).speedMul < 1);
});
test('top three advance, swallowed never does', () => {
  assert.deepStrictEqual([1, 2, 3, 4, 6].map(r => core.advancesLevel(r, false)), [true, true, true, false, false]);
  assert.strictEqual(core.advancesLevel(0, true), false);
});
test('ranking uses true size, not tier', () => {
  const a = { r: 12, trueR: 12.1 }, b = { r: 12, trueR: 13.9 };
  assert.deepStrictEqual(core.rankHoles([a, b]), [b, a]);
});
test('size progress', () => {
  assert.strictEqual(core.sizeProgress(8), 0);
  assert.strictEqual(core.sizeProgress(8.5), 0.5);
  assert.strictEqual(core.sizeProgress(110), 1);
});
```

- [ ] **Step 2:** Run `node --test tests/unit/core.test.js`. Expected: the new tests fail.
- [ ] **Step 3:** Implement the functions. `botSkill` interpolates linearly over levels 1-15.
- [ ] **Step 4:** Remove solo mode everywhere: `isBattleLevel`, `BATTLE_EVERY`, `soloTargetPct`, `soloReward`, `battleMode`, `soloWon`, `targetPct`, `winDelay`, the 300s timer, City's `targetPct`, `#progressGoal`, and their tests. `growRadius(r, addArea)` always applies the battle damping. Every match lasts `MATCH_TIME`.
- [ ] **Step 5:** Wire up the rules. `init` spawns `BOT_COUNT` bots, except on `noEat` levels, which get none and must not end the match. `start()` picks from `playableLevelIds(LEVELS)`. Mark `city-test` and `sizelab` `debugOnly: true`. Bots use `botSkill(SAVE.campaignLevel)` for speed, retarget timing and hunt ratio; keep the slower touch-device retargeting as a floor of 0.55s. All rankings, including the leaderboard, use `rankHoles`. `campaignLevel` goes up only when `advancesLevel`.
- [ ] **Step 6:** Copy, exactly:
  - `#playText`: `<b>Drag</b> to steer your hole. Swallow anything small enough to fit and you grow. Rivals can swallow you too, so stay clear of bigger holes. <b>Biggest hole when time runs out wins.</b>`
  - `#levelInfo`: `Level N · Finish top 3 to move up`
  - Results button: `Next level` if advanced, otherwise `Try again`
  - Placed 4th-6th headline: `You placed #N. Top 3 moves up.` Other headlines unchanged.
- [ ] **Step 7:** `#progressFill` shows `sizeProgress(player.trueR)` and `#progressPct` reads `Next size`, or `Max size` at the top. Show the leaderboard in every match.
- [ ] **Step 8:** Smoke suite: replace `solo_win` with `race_rules` (campaignLevel 1 gives 6 holes and `timeLeft === 150`; finishing with the player biggest raises `campaignLevel` by 1; finishing smallest leaves it unchanged). Update the group list in `run-smoke.sh`.
- [ ] **Step 9:** Set version `2.44.000`. Run `bash tests/run-tests.sh`. Expected: all pass, exit 0. `grep -rnE "battleMode|soloWon|targetPct|isBattleLevel" js tests` prints nothing.

### Task 3: Fast eating check

**Files:** Modify `js/rules.js`, `js/spatial.js`, `js/config.js`, `sw.js`; Test `tests/integration/smoke-suite.js`

**Interfaces:**
- Produces: `update(dt)` does one `PROP_GRID.queryCircle` per hole per frame, plus bot planning. Behaviour is unchanged.

- [ ] **Step 1:** Add smoke section `eat_cost`: on `city`, wrap `PROP_GRID.queryCircle` with a counter, set every bot's `retarget` to 99, run one `update(1/60)`, and fail if the count exceeds `holes.length`. Run it. Expected: FAIL with a count in the thousands.
- [ ] **Step 2:** Restructure the swallow pass in `update`: (a) advance only falling and settling items, kept in an active list rather than found by scanning `objects`; (b) for each hole, query once at `h.r + 40` into a reused array and run the existing eat, stack-drop and tipping logic on the results; (c) items that were tipping but are no longer near a hole still ease back upright. The first hole in `holes` order still wins a contested item.
- [ ] **Step 3:** Run `run-smoke.sh eat_cost stacked_building city battle_elimination race_rules`. Expected: pass. Set version `2.44.001`.

### Task 4: Smooth movement, growth and camera

**Files:** Modify `js/core.js`, `js/hole.js`, `js/main.js`, `js/input.js`, `js/config.js`, `sw.js`; Test `tests/unit/core.test.js`, `tests/integration/smoke-suite.js`

**Interfaces (in `js/core.js`):**
- `damp(current, target, rate, dt): number` = `target + (current - target) * Math.exp(-rate * dt)`
- `growStep(r, targetR, dt): number` - `damp` at rate 14, returns `targetR` once within 0.05

- [ ] **Step 1: Write failing tests**

```js
test('damp gives the same result at any frame rate', () => {
  let a = 0, b = 0;
  for (let i = 0; i < 30; i++) a = core.damp(a, 10, 5, 1 / 30);
  for (let i = 0; i < 120; i++) b = core.damp(b, 10, 5, 1 / 120);
  assert(Math.abs(a - b) < 1e-9);
});
test('growth lands exactly on the tier within 0.5s', () => {
  let r = 8;
  for (let i = 0; i < 30; i++) r = core.growStep(r, 24, 1 / 60);
  assert.strictEqual(r, 24);
});
```

- [ ] **Step 2:** Run them. Expected: FAIL. Implement both functions. Expected: PASS.
- [ ] **Step 3:** `moveHole`: give holes `vx, vz`; damp them toward the desired velocity at rate 20 (about 0.15s). Slow down inside the last `speed * 0.1` units so the hole does not overshoot or jitter at its target. Zero the velocity component that hits the map limit. On release the hole glides to a stop. `h.r` moves with `growStep`; eating uses the current `h.r`.
- [ ] **Step 4:** `render(dt)`: camera position uses `damp` at rate 5 per axis; the paused and menu paths pass 0. The ring scales up to 1.08x and back over 0.25s on each size gain. `dt` stays capped at 0.05.
- [ ] **Step 5:** Reuse vectors in `render` and `update` instead of allocating each frame (`want`, `v`, `pv`, `hit`).
- [ ] **Step 6:** Smoke section `motion`: after 1s at 30fps and 1s at 120fps from the same start and target, player position differs by under 2 units; with the target at the current position the hole ends at rest. Set version `2.44.002`. Run `bash tests/run-tests.sh`. Expected: all pass.

### Task 5: A hole you can see into

**Files:** Modify `js/engine.js`, `js/hole.js`, `js/rules.js`, `js/props.js`, `js/config.js`, `sw.js`; Test `tests/integration/smoke-suite.js`

**Interfaces:**
- Produces: `h.mouth` is an invisible stencil writer (`colorWrite: false`, `depthWrite: false`, `stencilWrite: true`, ref 1, replace, `renderOrder` -10). `ground`, `groundUnderlay` and prop shadow materials draw only where stencil is not 1. Renderer is created with `stencil: true`.

- [ ] **Step 1:** Implement the mask. Draw order: mouths, then everything else, relying on explicit `renderOrder` because `sortObjects` is false; add mouths to the scene first or enable sorting only if measured to be free. Pit walls and floor draw normally and hide behind the ground outside the mouth.
- [ ] **Step 2:** Make the pit read well from above: visible depth of about `1.2 * r` (minimum 20, maximum `HOLE_DEPTH`), wall fading from soil colour to black. Falling items must stay visible until the dark. Drop the grey `mouth` colour.
- [ ] **Step 3:** Falling items keep the lean they had at the rim, so tipping flows into the fall with no snap. Remove the constant sideways tumble that spins every item the same way.
- [ ] **Step 4:** Smoke section `pit`: place the hole on open ground with a bright red box 6 units below the surface at its centre, render, and read the centre pixel. Pass if red dominates. A pixel 1.3 radii away must not be red. Repeat with two overlapping holes and with a hole over the map edge.
- [ ] **Step 5:** Compare `renderer.info.render.calls` and average `render()` time before and after at r=28 on city; report both numbers. Set version `2.44.003`. Run `bash tests/run-tests.sh`. Expected: all pass.

### Lead checks after Task 5

- Bot-played full matches on all five maps, two at a time: someone finishes above radius 40, and no match ends early.
- Screenshots of eating, tipping, growing and the results screen, inspected by the lead.
