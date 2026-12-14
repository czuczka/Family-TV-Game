# A Nagy Családi Vetélkedő — Claude guide

Hungarian family game-show for one shared TV: 11 verbal-first minigames, single device, no phones.
Stack: Vite + React + TypeScript, Vitest + Testing Library, Playwright, ESLint, Prettier. Static build.

## Map

- `src/app/` — screens (`App`, `HomeScreen`, `SetupScreen`, `SessionScreen`, `FreePlayPicker`,
  `SettingsPanel`, `ContentScreen` = Saját kérdések), `participants` (roster helpers),
  `ContentProvider`/`contentContext` (custom packs, enable/disable, photos, live catalog),
  `PreferencesProvider`/`preferencesContext`
  (prefs, audio, fullscreen, M/F keys), `sessionEffects` (rapid-click guard, sound/speech cues),
  `ErrorBoundary`
- `src/engine/` — seeded `rng`, `scheduler` (mixed bag, filters, theme, era alternation, free-play
  picks), `timer`, `auction` (bidding/counting), `session` reducer (incl. free-play `pick`, scoring)
- `src/games/registry.ts` — all 11 minigames + `PLAYABLE_GAME_IDS`; `src/games/<id>/<Name>Round.tsx` —
  per-game renderers (all 11); `controls.ts` — host buttons + Space action
- `src/components/` — shared `AssetImage` (safe fallback), `ChoiceCards`, `ConfirmDialog`, `Countdown`,
  `GameWheel`,
  `OrderingBoard`, `RoundPanel` (+ hint/aliases), `ScoreStrip`
- `src/content/` — zod `schemas`, `packLoader`, `packImport` (custom-pack checks, preview, export),
  `jsonPosition`, `bundledPacks`, `catalog` (merged packs), `packs/*.json`, `templates/*.json`
  (template + family example pack)
- `src/services/` — `assets` (`resolveAssetPath`, base `./`, `foto:` → object URL), `preload`,
  `sessionStorage` (resume), `customContent` (custom packs in localStorage), `photoLibrary`
  (IndexedDB photos, signature checks, object URLs), `download`, `fileRead`, `preferences`,
  `audio` (synthesized cues), `fullscreen`, `speech` (optional Hungarian TTS)
- `docs/sajat-kerdesek.md` — Hungarian family authoring guide for custom packs
- `src/styles/` — `tokens.css`, `global.css` (TV-first layout), `games.css` (round components)
- `public/assets/<game>/` — original local SVG assets
- `tests/unit/*.test.ts(x)`, `tests/e2e/*.spec.ts` (viewports tv-720p, tv-1080p, tv-1366)
- `scripts/check.mjs` — compact verification runner (see below)
- `scripts/content-review.mjs` (review sheet) + `review-server.mjs`/`review-page.html` (local
  review page that writes marks into `docs/content-review.md`)

## Which doc to read (read only the section you need)

Find sections with Grep `^#{1,3} ` on the file, then Read with offset/limit.

| Task                                        | Read                                       |
| ------------------------------------------- | ------------------------------------------ |
| Current status, open limitations, next step | `PROGRESS.md` (short; read whole)          |
| Scope + acceptance gate of milestone N      | `MILESTONES.md` → `## Milestone N` only    |
| Spec of one minigame                        | `PLAN.md` → `### 6.x <Name> (\`id\`)` only |
| Data contracts / session flow / scoring     | `PLAN.md` → `### 4.1`–`4.4`                |
| Visual direction                            | `PLAN.md` → `## 5.`                        |
| Finished-milestone history                  | `PROGRESS-archive.md` (rarely needed)      |

`PLAN.md §7` duplicates the milestones; `MILESTONES.md` is the authoritative version.

## Rules

- One milestone at a time; never start the next one without an explicit request. App stays runnable.
- All player-facing text is Hungarian. Code, comments and technical docs are English.
- Single device, shared TV, verbal-first: no phones/second screens, no per-player input devices.
- Original or properly licensed local assets only; record provenance. No copied show branding.
- Development content is not final release content; don't present it as reviewed.
- Never claim a check passed unless it ran. After a milestone: update `PROGRESS.md` (status,
  real results, limitations, next step) and move the finished details to `PROGRESS-archive.md`.
- Formatting: Prettier (single quotes, trailing commas, width 100), LF endings (`.gitattributes`).

## Commands

```bash
npm install                          # once; Node >= 20.19 declared (20.11 works with warnings)
npx playwright install chromium      # once per machine, for e2e
npm run dev                          # http://localhost:5173
node scripts/check.mjs               # format, lint, unit, build — one line per step, stops on fail
node scripts/check.mjs --e2e         # ...plus Playwright (serves built dist/ via vite preview)
node scripts/check.mjs unit guessMatcher   # one Vitest file/filter
node scripts/check.mjs e2e pixel           # one e2e spec (needs a current build)
node scripts/check.mjs lint|format|build   # single step; add --verbose for full output
npx prettier --write <files>         # fix format failures
```

`npm run check` / `npm run test:e2e` still work but print full output; prefer the script.

## Verification order (cheapest first)

1. `node scripts/check.mjs unit <file>` for the code you touched
2. `node scripts/check.mjs` (format → lint → all unit → build), ~1 min
3. `node scripts/check.mjs --e2e` before finishing a milestone or touching screens/flow, ~1.5 min

Batch edits, then verify once; don't run the full suite after every small change.
