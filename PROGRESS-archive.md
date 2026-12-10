# Implementation progress — archive

Finished-milestone details moved out of [PROGRESS.md](PROGRESS.md). Newest first.

## Completed in Milestone 6

- Import checks (`content/packImport.ts`, `content/packLoader.ts`): 1 MB file limit, readable JSON
  syntax errors with line/column (`content/jsonPosition.ts`, independent of browser wording),
  missing or other `schemaVersion`, 500-question limit, empty packs, Zod issues in Hungarian (zod
  `hu` locale plus the existing custom messages, with the question ID in the path), duplicate
  question/asset IDs inside a pack and against every installed pack, bundled pack IDs reserved,
  same custom pack ID = replacement. Long error lists are cut at 12 lines with a count.
- Preview before saving: question and image counts, a game × difficulty table, a warning for
  `foto:` photos missing from the library, and `Hozzáadás` / `Csere` / `Mégsem`.
- Library (`services/customContent.ts`, `app/ContentProvider.tsx`, `app/contentContext.ts`):
  custom packs and disabled pack IDs in `localStorage`. Every change is saved first and applied
  only if the save worked, so a refused save or a bad file never changes the library. Stored packs
  are revalidated one by one on load; damaged entries are dropped and reported.
- Enable/disable for bundled and custom packs. New sessions and free-play picks use enabled packs
  only; lookups cover every installed pack, so a saved game survives a pack being switched off. A
  save whose questions are gone (pack deleted) is no longer offered for resume.
- `Saját kérdések` screen (`app/ContentScreen.tsx`, from Home): quick start (add the family example
  pack, download the template, load a pack), pack list with toggles, export and confirmed delete,
  family photo library with disclosure, thumbnails, `foto:<id>` codes and confirmed delete.
- Local photos (`services/photoLibrary.ts`): JPG/PNG/WebP only, checked by MIME type and file
  signature (SVG, renamed or empty files refused), 5 MB each, 100 photos. Blobs in IndexedDB, or
  session-only with a visible notice. Object URLs are created on load (before the first frame,
  `main.tsx`) and revoked on delete; `resolveAssetPath` maps `foto:<id>` to them and a missing
  photo to `data:,` (the usual image fallback, never a network request). Asset paths accept
  `foto:<id>` besides safe relative paths.
- Template (`content/templates/sablon-csomag.json`, one working example per minigame) and neutral
  family example pack (`content/templates/csaladi-peldacsomag.json`, no names, photos or invented
  facts), both validated at startup. Export/template download via a local Blob link
  (`services/download.ts`).
- Hungarian authoring guide `docs/sajat-kerdesek.md`: quick start, field reference for all 11
  games, photos and their limits (local only, not in exports), common error messages.
- `AssetImage` keys failures by resolved URL, so a re-added photo is retried; preload skips
  `foto:` paths. Imported text is rendered as React text only (no HTML).

## Milestone 6 verification results

- `node scripts/check.mjs --e2e` — format, lint, unit and build passed; 21 Vitest files with
  203 tests passed; 72 Playwright tests passed (24 specs × 1280×720, 1366×768, 1920×1080).
- New unit coverage (`customContent.test.ts`, `contentScreen.test.tsx`): valid preview counts;
  malformed JSON with exact line/column; BOM; missing and mismatched versions; Hungarian schema
  messages naming the question; oversized file, too many and zero questions; duplicate IDs within
  a pack and against bundled/custom packs; replacement; eight unsafe asset paths (URL,
  `javascript:`, `data:`, absolute, `..`, backslash, bad `foto:`); missing references; markup kept
  as data and rendered as text; export → import round trip; template covers all 11 games; storage
  round trip, partial corruption, quota and blocked storage; disabled packs excluded from sessions
  but resolvable; photo signature/type/size checks, ID derivation, object URL revoke; screen flows
  for import, replace, errors leaving storage byte-identical, refused save, example pack, toggles,
  confirmed deletes, photo errors, missing-photo warning; no `fetch`/XHR/`sendBeacon` during import
  and photo add; resume with a disabled custom pack and discard when the pack is gone.
- New e2e coverage (`custom-content.spec.ts`): a real PNG in IndexedDB and a `foto:` pack survive a
  reload; with the bundled Pixeltipp pack off, a one-round session plays the family photo
  (canvas ready, answer revealed); no request leaves the app origin; broken JSON explained;
  template preview shows 11 games; content screen does not overflow; export downloads
  `sablon-csomag.json`.

## Completed in Milestone 5

- Preferences (`services/preferences.ts`, `app/PreferencesProvider.tsx`): sound on/off, volume,
  motion (`Rendszer szerint` / `Kevesebb mozgás` / `Teljes animáció`), stronger contrast, optional
  speech, game reel on/off. Stored in `localStorage`; each field falls back to its default on its
  own, so corrupt or foreign data never breaks the app. New `Beállítások` screen on Home and a
  compact settings panel inside the pause dialog.
- Sound (`services/audio.ts`): original cues synthesized with Web Audio at runtime (no audio files,
  nothing to license). The context is created on the first click/key press only. Cues: round start,
  reveal, award, survey match/strike, auction count, last-three-second countdown tick, final
  fanfare. `stopAll()` runs on every phase or round change, on pause and on leaving the session
  (`app/sessionEffects.ts`), so no sound carries into another round. `M` mutes (header button too).
  Without Web Audio the engine is a silent no-op and settings say so.
- Fullscreen (`services/fullscreen.ts`): header button and `F` key when supported; otherwise the
  button is hidden and settings explain the browser's own fullscreen (F11). Refused requests are
  swallowed.
- Reduced motion and contrast are set on `<html>` (`data-motion`, `data-contrast`); motion follows
  the OS by default. `prefers-contrast: more` is honoured too.
- Optional Hungarian speech (`services/speech.ts`): reads the round intro aloud only if enabled and a
  `hu` voice exists; the toggle is disabled with a note otherwise. Speech is cancelled on every
  step change.
- Reliability: progression actions (`START_ROUND`, `REVEAL`, `OPEN_SCORING`, `NEXT_ROUND`, skip,
  etc.) are ignored for 350 ms after a phase/round change, and those buttons take no pointer events
  meanwhile (`data-settling` on `.game-screen`), so double clicks or a held Enter never skip a
  reveal or scoring. Game rounds are keyed by round index so timers never carry over. Session
  storage access is guarded (blocked storage → unsaved play); finished saves are not offered for
  resume; an `ErrorBoundary` replaces any render crash with a Hungarian recovery card.
- Confirmations: only for destructive choices — leaving a game (existing) and starting a new game
  while a paused one exists. `ConfirmDialog` focuses `Mégsem`, Esc cancels, Tab is trapped.
- Show polish (kept modest; the deep visual overhaul is still planned for the end): one accent
  colour per game (chip, intro badge, progress dot, reveal card edge), intro with round number,
  honest game reel that always lands on the scheduled game (mixed sessions; static under reduced
  motion), reveal pop, ranked final scores with winner/tie line, one strong focus ring everywhere.
- Crowded sessions: score strip wraps to two rows with truncated names (full name in `title`),
  compact scoring rows, scrollable reveal card, compact 8-player summary.

## Milestone 5 verification results

- `node scripts/check.mjs --e2e` — format, lint, unit and build passed; 19 Vitest files with
  170 tests passed; 66 Playwright tests passed (22 specs × 1280×720, 1366×768, 1920×1080).
- New unit coverage (`polishServices`, `showReliability`): preference defaults/round trip/partial
  corruption/blocked storage; audio unlock-before-play, mute, zero volume, `stopAll`, suspended and
  failing contexts; fullscreen unsupported/refused; Hungarian voice detection; rapid-click guard
  with fake timers; held keys and typing targets; cue sequence and `stopAll` on step change and
  pause; `M` persistence; award and fanfare cues; tie ranking; reel landing; new-game confirmation;
  seven kinds of corrupt saves start on Home; scoring-phase resume; error boundary recovery.
- New e2e coverage (`show-polish.spec.ts`): settings survive reload and apply to `<html>`; corrupt
  preferences fall back; OS reduced motion stops the reel; animated reel lands on the scheduled
  game; refresh during challenge, reveal, scoring and intro resumes paused at the same step;
  double clicks never skip reveal or scoring; exit dialog focus/Esc and new-game confirmation; no
  fullscreen and no Web Audio stay playable without console errors; eight players with long
  Hungarian names fit header, scoring and summary at all three sizes.

## Completed in Milestone 4

- Added the final four games, completing the 11-game roster (`PLAYABLE_GAME_IDS`):
  - Mit mondana a többség? (`survey`): covered board sorted by points, host-typed guesses with
    exact normalized label/alias matching (`games/survey/surveyMatcher.ts`, no fuzzy acceptance),
    duplicate notice, unmatched guess → `✗ Hiba` strike or `Másképp írom`, strike limit, `Mutasd az
összeset!` (never on `Space` while guessing is open). Input has `autocomplete="off"` and no
    picker. Curated boards always show `Játékhoz összeállított válaszok` and game points.
  - Ki tud többet? (`auction`): pure bidding logic in `engine/auction.ts` — rotating first bidder,
    strictly increasing bids within min/max, passes, last-bidder-cannot-pass rule, automatic winner
    at max bid or when all others passed, confirmed target, then a pausable timer with host
    `+1 jó válasz` (`Space`), optional notes, undo, early finish or timeout → success/fail. Fewer
    than two participants means the group sets its own target. No auto-award.
  - Kire illik leginkább? (`family_vote`): scenario, `3, 2, 1!` countdown, optional tie / name /
    participant-chip record on reveal, skip; scoring can never open (`canScoreRound`).
  - Generációk csatája (`generations`): era badge, image or text clue, identify/explain prompt,
    reveal with aliases, explanation and sources. Schedules alternate retro/modern with a shared
    clue after each pair (`alternateEras`); free play prefers the opposite era.
- Setup: `Közös játék`, `Csapatok` (2–4) and `Egyéni` (2–8) with editable names, colours, add/
  remove and the global scoring toggle; three-column game tiles and the roster in the right column
  so the screen fits 1280×720 even with 8 players.
- Scoring: `+25/+50/+100` partial points, game suggestions (survey board subtotal for the active
  team, `+100` for a successful bid), one award per recipient per round, integer 1–1000 only, undo
  limited to the current round, no scoring for games without `manualScoring`.
- Survey schema now rejects duplicate answer IDs, ambiguous normalized aliases and sourced surveys
  without provenance and sources. Saves store `survey`/`auction`/`vote` round state and the
  `individual` mode; older saves still resume.
- Content: 7 survey, 7 auction, 7 family-vote and 8 generations development prompts (83 total),
  4 original SVGs in `public/assets/generations/` with credit and licence.

## Milestone 4 verification results

- `node scripts/check.mjs --e2e` — format, lint, unit and build passed; 17 Vitest files with
  140 tests passed; 42 Playwright tests passed (14 specs × 1280×720, 1366×768, 1920×1080).
- E2E coverage: a 15-round mixed session in which all 11 games appear and are finished purely
  verbally without leaks; a scored three-team session of survey (strike, show all, partial award),
  auction (bid, passes, timer, `Space` count, success, suggested award + undo) and family vote
  (`Space` countdown, no scoring, name record); a generations-only individual session checking
  era alternation; setup without overflow for 3 teams and 4 players.
- Unit coverage: survey aliases, normalization, no fuzzy match, duplicates, unmatched guesses,
  strikes and limit, foreign answer IDs, ambiguous-alias and sourced-survey schema rejection; bid
  rotation, legality, passes, max bid, forced last bidder, single-participant mode, target success,
  timeout failure, pause/resume of the answer clock; family-vote tie/name/skip and guaranteed
  no-score; era alternation in schedules and free play; partial/invalid/duplicate awards, undo
  scope across transitions, global scoring off, individual recipients; setup roster limits.
- New setup and round screens were reviewed from 1280×720 screenshots of the production build.

## Completed in Milestone 3

- Added Képbeszéd (`rebus`) and Mire való ez? (`object`) with dedicated renderers. Both run on
  spoken guesses plus one host reveal; an optional `Segítség` button shows the hint (never on
  `Space`, never automatically). Aliases appear only on reveal as `Ez is jó válasz`.
- Rebus clues are now `{ symbol | assetId, labelHu }`. Emoji glyph support is checked once per
  symbol via canvas; a missing glyph shows its Hungarian label instead. Object questions support
  optional choice cards (`options` + validated `correctOptionId`), an era chip and a usage picture
  shown on reveal.
- Added free play (`playMode: 'free'`): a `pick` phase where the host chooses the next game, with
  per-game counts of unplayed questions, seeded draws without repeats, an explicit
  `Elfogyott · Újrajátszás` replay once a game runs dry, and `Játék befejezése` into the summary.
  Award keys now include the round position, so replayed questions score correctly.
- Added the optional `Generációk` theme filter (`theme: 'generations'`, tag `generations`) across
  all selected games; questions are de-duplicated by ID so none counts twice.
- Setup: two-column game tiles, `Mindegyik`/`Egyik sem`, the theme toggle, and `Szabad` as a length
  option. Single-game sessions are `Egyik sem` + one tile.
- Added `AssetImage` (neutral fallback notice with an in-place `Kör kihagyása`, never naming the
  picture) and next-round image preloading. Manifest validation now checks nested asset IDs.
- Content: 12 rebus questions (tales, proverbs, a song; emoji only) and 8 object questions with
  10 original SVGs (8 objects, 2 usage scenes) in `public/assets/object/`, each with credit and
  licence in the pack manifest. 5 object questions carry the `generations` tag.
- Saves gained defaults for `theme`, `playMode` and `hintShown`; older saves still resume.

## Milestone 3 verification results

- `node scripts/check.mjs --e2e` — format, lint, unit and build passed; 15 Vitest files with
  107 tests passed; 36 Playwright tests passed (12 specs × 1280×720, 1366×768, 1920×1080).
- E2E coverage: a ten-round mixed session containing all seven games played purely verbally with
  no answer, alias, hint or source leaks during challenges; free play with hint, `Space` reveal,
  game switching and finish; an aborted object image showing the neutral fallback and skipping
  back to the picker; picker and setup without overflow.
- Unit coverage: hint visibility and manual-only reveal, `Space` mapping, alias secrecy, image
  error and missing-manifest fallbacks, skip path, optional object choices, free-play engine
  (pick/next/skip/finish, replay only on request, replay scoring), picker UI, theme filter and
  de-duplication, nested asset validation, setup free play / theme / single game, storage of a
  picker-phase save.
- New screens and all object SVGs were reviewed from 1280×720 screenshots of the production build.

## Completed in Milestone 2

- Added four games with dedicated round renderers: Figyeltél? (`memory`), Rakd sorrendbe!
  (`sort`), Több vagy kevesebb? (`compare`) and Igaz vagy kamu? (`truth`). `SessionScreen` is now a
  generic shell; per-game host buttons and the `Space` action come from `games/controls.ts`.
- Added shared components: `ChoiceCards` (icon + text correctness, never colour alone),
  `Countdown`, `OrderingBoard`/`OrderReveal` and `RoundPanel`/`SourceList`.
- Added a serializable elapsed-time timer (`engine/timer.ts`). Observation starts on round start,
  pause freezes it and covers the scene, resume continues with the exact remaining time, expiry
  ends observation once. The scene is unmounted before the question and options are rendered.
- Added the mixed-game scheduler: seeded shuffled bag of enabled games, per-game seeded pools, no
  repeated question, adjacent-duplicate avoidance with look-ahead when the pool will be exhausted,
  and shorter schedules instead of failure when content runs out.
- Added setup tiles for the five playable games, `Gyerek`/`Családi`/`Felnőtt` difficulty
  (easy / all / medium+hard), 5/10/15/20 rounds (default 15), per-game question counts, and an
  availability note that offers a shorter session or blocks start with a Hungarian explanation.
- Sort rounds store a seeded display order that is never already solved; exact full order is the
  only automatic “correct” result. Compare relations are validated against values, equality
  requires the third choice, and values appear only after reveal.
- Added a content catalog merging all bundled packs with cross-pack ID collision checks, and six
  original memory scene SVGs plus 7 sort, 7 compare and 8 truth development questions.
- Session saves stay on schema version 1 with defaults for new fields, so Milestone 1 saves still
  resume; saves referencing missing questions are discarded. Timers are frozen on `pagehide`.
- Summary now reports played rounds per game.

## Milestone 2 verification results

- `node scripts/check.mjs --e2e` — format, lint, unit and build passed; 13 Vitest files with
  73 tests passed; 27 Playwright tests passed (9 specs × 1280×720, 1366×768, 1920×1080).
- E2E coverage: a five-round mixed session containing all five games played purely verbally with
  no answer leaks in any challenge step; on-screen marking with sort undo, equality and truth
  votes; memory pause (covered scene, no time gained over a 2-minute fake-clock pause) and
  automatic hide on expiry; refresh during observation resuming paused with remaining time;
  setup shortage and no-game handling and no overflow at 720p; the existing Pixeltipp sessions.
- Unit coverage: fake-clock timer and countdown, scheduler determinism/filters/no-repeat/adjacency/
  exhaustion, reducer rules for each game, exact-order evaluation, compare schema rules, content
  minimums and asset existence, storage migration, and secrecy before reveal for every game.
- All game screens were also reviewed from 1280×720 screenshots.

## Completed in Milestone 1

- Added a project-wide implementation roadmap for Milestones 0–7 in `MILESTONES.md`.
- Added six original local SVG subjects and a validated Pixeltipp development pack. Neutral
  pre-reveal asset text does not disclose answers; all asset credits and ownership are recorded.
- Added deterministic seeded scheduling for five unique questions selected from six eligible
  Pixeltipp questions.
- Added a plain-data session reducer with explicit intro, challenge, reveal, scoring and summary
  phases, stage progression, pause/resume, skip and round completion.
- Added cooperative play and two-team setup. Team scoring is optional and remains disabled by
  default.
- Added manual 50/100 point awards, per-round duplicate protection, score totals, optional
  point-free progression and undo of the latest award.
- Added real canvas downsampling with image smoothing disabled during pixel scaling. The original
  image is drawn only after reveal.
- Added an optional shared Pixeltipp guess field. Matching ignores case, Hungarian accents,
  punctuation and spacing, accepts declared aliases, and tolerates conservative edit-distance
  spelling mistakes. Wrong guesses provide neutral feedback without revealing the answer.
- Added visible same-screen host controls for starting, sharpening, revealing, skipping, pausing,
  exiting, scoring and advancing. No second device or hidden answer screen is used.
- Added contextual `Space` and `Esc` keyboard controls with repeat and form-input guards.
- Added guarded localStorage autosave. Corrupt data is discarded safely; an active restored session
  is covered and paused until the host resumes it.
- Added a five-round summary for cooperative and scored sessions.
- Added responsive layouts for 1280×720, 1366×768 and 1920×1080.
- Added scheduler, reducer, scoring, secrecy, persistence and complete-session tests.

## Milestone 1 verification results

- `npm run lint` — passed with no ESLint errors or warnings.
- `npm run format:check` — passed.
- `npm run test` — passed; 9 test files and 21 tests passed.
- `npm run build` — passed; TypeScript and Vite production build completed.
- `npm run test:e2e` — passed; 12 Playwright tests passed across 1280×720, 1366×768 and
  1920×1080. Coverage includes the home screen, a complete five-round scored session, keyboard
  controls, progressive sharpening, rejected guesses, similar-answer acceptance, answer secrecy,
  five unique questions and paused refresh recovery.
- Visual review — setup, challenge, typed-guess feedback, reveal and scoring screens inspected at
  1280×720 from the production build. No clipping or unreadable host controls observed.
- `npm audit --audit-level=moderate` — passed; 0 vulnerabilities.

## Completed in Milestone 0

- Inspected the initial repository; it contained only the implementation plan. Renamed the plan
  to the canonical `PLAN.md` expected by future milestone instructions.
- Created a pinned React 19 + TypeScript 5 + Vite 6 project with npm lockfile.
- Configured strict TypeScript, type-aware ESLint, Prettier, Vitest, React Testing Library and
  Playwright.
- Built a Hungarian, single-screen home experience with no inactive or misleading controls.
- Added a TV-first full-viewport shell, design tokens, high-contrast styling, responsive layouts,
  reduced-motion handling and 720p/1080p overflow coverage.
- Added runtime-validated Zod schemas and TypeScript discriminated unions for all 11 planned game
  question payloads.
- Added immutable question-pack loading with Hungarian validation messages, stable ID checks,
  duplicate detection, safe relative asset paths and asset-reference validation.
- Added a small, explicitly named test fixture pack and validate it at its import boundary.
- Added the 11-game Hungarian registry metadata skeleton and capability flags. No round renderers or
  gameplay from later milestones were added.
- Added deployment-subpath-safe Vite and public asset path handling.
- Added unit/component tests and Playwright smoke tests for the Hungarian home screen at 1280×720
  and 1920×1080.
- Added local setup, development, test and build documentation in `README.md`.

## Verification results

- `npx --yes npm@10.9.4 ci` — passed; 266 packages installed from the lockfile, 0 known
  vulnerabilities. The expected Node engine warning described below was emitted.
- `npm run format:check` — passed; all matched files use Prettier formatting.
- `npm run lint` — passed with no ESLint errors or warnings.
- `npm run test` — passed; 4 test files and 6 tests passed.
  - Hungarian home-screen component rendering
  - valid immutable fixture loading
  - useful invalid-content validation messages
  - unknown asset-reference rejection
  - complete 11-game registry metadata
  - relative/subpath asset URL resolution
- `npm run build` — passed; TypeScript project build and Vite production build completed. Output:
  `dist/index.html` plus hashed CSS/JavaScript assets.
- `npm run test:e2e` — passed; 2 Playwright tests passed against the production preview:
  1280×720 and 1920×1080. Both assert the Hungarian home screen is visible, has no horizontal or
  vertical overflow, and emits no browser console/page errors.
- `npm audit --audit-level=moderate` — passed; 0 vulnerabilities.
- Visual review — completed from a 1280×720 production screenshot; hierarchy, accents, contrast and
  full-screen fit were verified. The temporary preview server was stopped afterward.
