# A Nagy Családi Vetélkedő — V1 implementation plan

**Audience:** Codex / implementing developer  
**Product:** A Hungarian, single-device, mixed-generation browser party game  
**Status:** V1 scope agreed; implementation not started  
**Working title:** A Nagy Családi Vetélkedő (easy to rename)

## 1. Instructions for Codex

Implement this plan milestone by milestone. Inspect the repository first; preserve working code and conventions if a project already exists. If empty, use the recommended stack below. Do not implement later milestones prematurely or add unrequested features. Keep the application runnable after each milestone.

Before each milestone, briefly state the changes and any assumptions. Then implement, run the relevant tests and production build, and update `PROGRESS.md` with completed tasks, test results, known issues and the next milestone. Stop at the end of the requested milestone unless explicitly asked to continue. Do not claim a test passed if it was not run. Do not silently substitute mock content for verified production content.

Prioritize a playable vertical slice over elaborate abstractions. Use original visual design and content, not copied game-show branding, Pixoguess assets, or proprietary question banks. All UI and player-facing content must be Hungarian; code, technical docs and this plan may be English.

## 2. Product vision and constraints

A shared television game show for a real family gathering, enjoyable by a six-year-old and a sixty-year-old. One person can operate a laptop connected to a TV; everyone else talks, guesses, points, bids or votes from the sofa. It should feel like a polished digital party game, not schoolwork or a collection of forms. Players need no English, accounts, game controllers, phones, gaming experience or separate devices. One browser tab is sufficient for the whole session.

- Browser-first; deploy as a static website, playable by visiting a link. Also run locally for development. No required internet calls during a loaded session; no backend or paid API in V1. Do not promise offline reload/PWA support in V1.
- TV-first landscape layout, designed for 1920×1080 and tested at 1280×720 and 1366×768; handle browser scaling and smaller widths gracefully.
- Audience is physically together. No network multiplayer, phone controllers, automated speech recognition, camera input or second host screen.
- Host can read questions aloud; text never needs to be typed by the six-year-old. Use large pictures, clear Hungarian wording and short instructions.
- Default family difficulty mixes easy, familiar and occasionally challenging questions; optional `Gyerek`, `Családi`, `Felnőtt` filters. `Felnőtt` denotes difficulty, never inappropriate content.
- Default session: 15 rounds, approximately 20–30 minutes depending on discussion. Offer 5, 10, 15 or 20 rounds, or open-ended free play. These are configurable defaults, not promises about duration.
- Default scoring off (shared fun); optional teams or individuals with manual host-controlled points. No score for social rounds unless explicitly enabled for a distinct supported mechanic. No real-money betting, elimination or punishments.
- No mandatory countdown on thinking rounds: host can reveal after discussion. Timed observation and bidding rounds have pause/resume and skip controls.
- Accessible visuals: high contrast, large type, icons plus labels, reduced-motion option, optional sound, no rapid flashing. Never rely only on red/green to distinguish right and wrong.

## 3. V1 minigame roster (fixed scope)

| ID            | Hungarian name         | Core mechanic                                                |
| ------------- | ---------------------- | ------------------------------------------------------------ |
| `memory`      | Figyeltél?             | Memorize a scene, then answer an unexpected question         |
| `sort`        | Rakd sorrendbe!        | Order three to five items by a property                      |
| `compare`     | Több vagy kevesebb?    | Compare two quantities or properties                         |
| `survey`      | Mit mondana a többség? | Discover popular or prepared answer-board responses          |
| `rebus`       | Képbeszéd              | Decode emoji/picture clues                                   |
| `truth`       | Igaz vagy kamu?        | Evaluate an unusual claim or image                           |
| `object`      | Mire való ez?          | Identify an unfamiliar object's purpose                      |
| `auction`     | Ki tud többet?         | Bid on how many items can be named within a time limit       |
| `family_vote` | Kire illik leginkább?  | Everyone points/votes for a family member                    |
| `generations` | Generációk csatája     | Alternate old/new era recognition and explanation challenges |
| `pixel`       | Pixeltipp              | Progressively reveal a pixelated picture                     |

All 11 are part of the V1 release. Build simple implementations first; additional variants outside this roster are optional post-V1 work. Generációk csatája is both a selectable minigame and an optional cross-game content category (`generations` tag); do not count tagged questions twice in one session.

## 4. Recommended architecture

Use **TypeScript + React + Vite**, ordinary CSS/CSS modules, and a small reducer-based session engine. Use Canvas only for pixelation or other genuinely beneficial rendering. No game engine is necessary. Use Vitest for pure logic and React component tests, and Playwright for core end-to-end smoke tests. Pin package versions using a lockfile. Prefer native browser APIs and small dependencies. Use localStorage for preferences, custom packs and session persistence; guard quota and JSON parse errors. Use `speechSynthesis` optionally when a Hungarian voice is available, never as a core dependency. Use Web Audio or locally bundled licensed/original sound effects with a user-gesture unlock.

Suggested layout (adapt if repository already has a sensible structure):

```text
src/
  app/                 # Shell, routing/screens, error boundaries
  engine/              # Session reducer, scheduler, scoring, timer, RNG
  games/               # One directory per minigame, shared contracts
  components/          # TV layout, HUD, reveal, timer, host controls
  content/             # Typed schemas, pack loader, bundled question JSON
  services/            # Storage, audio, optional TTS, asset resolution
  styles/              # Design tokens, responsive layouts, animation
public/
  assets/              # Local pictures and sounds; asset manifest/licenses
  packs/               # Optional bundled packs, if using runtime JSON loading
tests/                 # Unit/integration/E2E tests, fixtures
PROGRESS.md
README.md
```

### 4.1 Data contracts

Keep content declarative JSON, with TypeScript discriminated unions plus runtime validation (Zod or equivalent) at import/load boundaries. Each question is immutable; presentation state (selected order, revealed answers, timer) lives in round state. Use stable IDs, not display labels, as keys.

```ts
type GameId =
  | 'memory'
  | 'sort'
  | 'compare'
  | 'survey'
  | 'rebus'
  | 'truth'
  | 'object'
  | 'auction'
  | 'family_vote'
  | 'generations'
  | 'pixel';
type Difficulty = 'easy' | 'medium' | 'hard';
type AssetRef = { id: string; path: string; altHu: string; credit?: string; license?: string };
type Option = { id: string; labelHu: string; assetId?: string };
type QuestionBase = {
  id: string;
  gameId: GameId;
  promptHu: string;
  difficulty: Difficulty;
  tags: string[];
  explanationHu?: string;
  sources?: string[];
};
type QuestionPack = {
  schemaVersion: 1;
  id: string;
  titleHu: string;
  questions: Question[];
  assets: AssetRef[];
};
// Implement Question as a discriminated union with the per-game payloads in §6.
```

Suggested session state: `sessionId`, `seed`, settings, participants (stable ID, visible name, team color), mode (`cooperative`, `teams`, `individual`), scoring enabled, selected game IDs, shuffled round schedule, current round index, current round phase, per-round game state, score ledger, seen question IDs, timer state and completion status. Persist a `schemaVersion` and serialize only plain data. Never store a timer handle or component instance.

Use a small game registry mapping each game ID to Hungarian label, icon, instructions, question schema, round renderer, initial state and capabilities (timed, manual scoring, etc.). Common game contract: receives typed question, round state, mode and host actions; renders round phases; can request reveal/complete, but does not mutate overall scores or session history directly. Keep phase transitions explicit; game-specific states may differ (e.g. survey answer-by-answer reveal).

### 4.2 Session flow

```text
Home → setup (mode, participants, games, difficulty, length)
     → round intro → challenge → host locks/discusses → reveal/results
     → optional point allocation → next round → … → final summary
```

Free play allows choosing a minigame repeatedly with no fixed session length. Include optional game-selection wheel but it must reflect the actual selected next game, not misrepresent scheduling. Shuffle eligible questions using a seeded RNG for tests. In mixed sessions, use a shuffled bag of enabled game IDs, skipping exhausted games, and avoid adjacent duplicates where possible. Never repeat a question within a session unless the host explicitly chooses replay. Check available content before starting; offer a shorter session or a broader filter if insufficient. Don't get stuck on an exhausted pool.

All host controls are visible on the same TV: no secret answer text before reveal. Host actions: reveal, skip (no automatic point), pause/resume, award points, undo last award, next, mute, fullscreen, exit with confirmation. Use one consistent default progression; keyboard shortcuts `Space` (primary action only when appropriate), `Enter` (focused control), `Esc` (pause/back/fullscreen browser behavior), `M` (mute when not typing). Avoid global shortcuts in text inputs or while dialogs are open. No accidental double advance on repeated key presses or double clicks.

### 4.3 Scoring and live group input

Support cooperative play with no scoreboard, team or individual play with optional points. Default point scale is 100 for a correct round; when scores are on, host chooses a recipient or recipients and applies an award. A question may show the correct answer without immediately awarding points. If a group submits one digital answer, it is displayed for the group, not assumed to represent every participant. Others can answer verbally. Host can allocate partial points manually (e.g. 50), or skip. Use a score ledger with unique award IDs and round IDs; undo reverses the last award without mutating prior history. Guard duplicate application. Zero score or no winner is valid. No loss of points by default. For auction and survey, see game-specific rules.

### 4.4 Persistence, safety and assets

- Autosave at state transitions; on refresh offer to resume or start over. Restore timers paused with remaining duration rather than letting a family discussion expire while away. Timer uses an elapsed-time clock, not decrement counts; unit test with a fake clock. Clean up intervals/audio on phase changes.
- Bundled content is locally hosted. Do not use fragile remote image hotlinks; source original, public-domain or suitably licensed images and record attribution/license and factual references. Emoji and original SVGs are suitable for prototypes; use real/fun artwork where it materially improves the release.
- Provide a JSON pack importer with schema validation, duplicate IDs, required fields, references and safe path checks. Custom family photos can be loaded locally using file inputs if implemented in milestone 6; store blobs in IndexedDB or keep session-only with clear disclosure, not huge base64 images in localStorage. No uploading to external services. No HTML from imported content; render as text. Limit file types and sizes. Object URLs must be revoked when no longer needed. Local custom pack export may reference separate media; document this behavior.
- For factual questions include a source and units/context. Avoid misleading exact values for variable animal speeds, prices, etc.; prefer unambiguous comparisons or explain approximations. Survey answer boards without actual survey data must visibly say `Játékhoz összeállított válaszok` and use illustrative game points, not claimed population percentages. Never fabricate a poll or citations.

## 5. Visual direction / shared UI

Friendly, colorful, playful TV quiz show; original identity. Dark navy or rich purple backdrop, bold high-contrast cards, warm yellow accents and a few consistent game colors. Avoid endless tiny cards, developer-dashboard styling, childish clutter or copied TV branding. Use large full-screen question/illustration, centered text (roughly 40–64px desktop question text, adjusted for long wording), generous spacing, readable choices and a restrained score strip. Design around a distance of several metres from the screen. Ensure Hungarian accented characters render correctly (ő, ű).

Home has `Játék indítása`, `Játékmódok`, `Folytatás` when available, and `Beállítások`. Setup uses large selectable tiles and optional participant names/colors. Show only one short instruction per game intro; include a visual example when relevant. Reveal screen shows the correct result clearly, a short fun explanation where available, and a host-controlled next button. Use brief suspense, optional celebratory sounds, and motion that can be disabled or skipped. No auto-advancing reveal while people are still laughing or discussing.

## 6. Per-minigame implementation specification

### 6.1 Figyeltél? (`memory`)

Payload: `sceneAssetId`, `observeSeconds` (default 15), `questionHu`, `options` (2–4), `correctOptionId`; base prompt should be neutral, e.g. `Jegyezz meg minél több részletet!`.

Flow: intro → explicit start → show scene with countdown → hide scene completely → show one unexpected question → optional host selection → reveal correct answer and original scene, optionally highlight the relevant region. Do not expose question, alt text containing the answer, or choice hints during observation. Accessible observation alt text should be descriptive without prematurely giving the specific answer; offer a non-visual alternative pack if needed (not required for V1). Timer pause covers or freezes the scene consistently (cover the scene while paused so no extra study time). Prefer original or carefully checked illustrations with clear countable details. V1 only one question per scene per session; variants such as spot changes after release.

Example: scene with a picnic, one blue mug and a frog; ask `Milyen színű volt a bögre?` → `Kék`. Verify against the actual image.

### 6.2 Rakd sorrendbe! (`sort`)

Payload: `items` (3–5 options, each with `value`, optional `displayValueHu`), `direction` (`ascending` or `descending`), `unitHu`, explanation. Values must be finite and distinct; use comparable units and explicit sorting direction. Reject tied questions in V1.

Flow: display shuffled items → host clicks cards in desired order (undo/reset supported; drag is optional, not required) → reveal button available after full selection, or host may reveal directly in verbal mode → animate correct order with values, then display the group's attempt if one exists. Exact order is correct; optional partial scoring stays manual. Use stable seeded shuffle. Example: `Rendezd sorba a hónapokat az év elejétől!` with `Január`, `Április`, `Augusztus`, `December`. Other categories: sizes, history, animal lifespan, distance, speeds with verified context.

### 6.3 Több vagy kevesebb? (`compare`)

Payload: two items with label, optional art, comparable numeric values, optional formatted display values, `relation` derived from values (`left`, `right`, or `equal`), `unitHu`; allow equality only if question offers a third choice.

Flow: show two big cards → verbal guess or click A/B (or equality) → reveal values and visual comparison. Use language like `Melyiknek van több lába?` rather than negative or trick wording. Example: three spiders (24 legs) vs four ants (24 legs), equality allowed. Another: an ordinary bicycle (2 wheels) vs a tricycle (3). Facts must be clear and verified where needed.

### 6.4 Mit mondana a többség? (`survey`)

Payload: `answers` (3–6 entries `{id, labelHu, aliasesHu[], points}`), `dataKind` (`curated` or `sourcedSurvey`), optional survey provenance/denominator/date for sourced results, optional `maxStrikes` (default 3). Distinct normalized aliases; curated points are game points, not percentages.

Flow: show question and covered answer slots → family calls out guesses → host enters a guess or uses a hidden-until-reveal safe matching action. Because host and players share the screen, never display a full answer picker/spoiler list. Implement text matching with case/diacritic/whitespace normalization, exact alias matching and no silent fuzzy acceptance of unknown guesses. On matched guess, offer reveal and show its points only once. For unmatched guesses, host can record a strike or dismiss/try another spelling. For a verbally valid unmatched answer, host may reveal the full board and award discretionary points, but do not expose unrevealed answers through autocomplete. `Mutasd az összeset!` ends guessing. Track current active team if scoring on, and optionally award revealed board-point subtotal to it via one ledger entry (no duplicate award); otherwise simply uncover answers. Example: `Mondj valamit, amit nem szeretnél a cipődben találni!` curated answers `Kavics`, `Pók`, `Víz`, `Rágógumi` with clearly labeled game points.

### 6.5 Képbeszéd (`rebus`)

Payload: `clues` (emoji strings or local asset IDs), `answerHu`, `aliasesHu`, optional `hintHu`, optional answer illustration, optional category. Flow: show large symbols → family guesses aloud → host optionally requests hint → reveal Hungarian answer and illustration. No text input required; manual scoring. Use familiar fairy tales, phrases and songs across ages; avoid adult-only/English puns. Example `👧 🧺 🐺 👵` → `Piroska és a farkas`. Support text fallback if emoji font lacks a glyph; test on Windows.

### 6.6 Igaz vagy kamu? (`truth`)

Payload: `claimHu`, `isTrue`, optional `assetId`, factual `explanationHu`, `sources` for production factual claims (false claims need a source for the correction). Flow: show claim and optional image → vote verbally or select `Igaz`/`Kamu` → reveal result, correction/explanation and source link in a secondary details area. Avoid presenting myths as true. Example prototype: `Minden háromszögnek négy oldala van.` → `Kamu`; a triangle has three sides. Release questions should be surprising, e.g. unusual animals with verified sources, not just trivial statements.

### 6.7 Mire való ez? (`object`)

Payload: `objectAssetId`, `answerHu`, `aliasesHu`, optional `hintHu`, optional `options`, optional `usageAssetId` (image or short local video), optional era. Flow: show a real object without label → verbal speculation/hint → reveal purpose and image of use or explanation. V1 can use still images only; video support optional. Example: a mechanical apple peeler → `Almahámozó`; show the actual mechanism. Balance vintage and modern objects, avoid unsafe demonstrations and unclear multi-purpose items.

### 6.8 Ki tud többet? (`auction`)

Payload: `categoryHu`, `seconds` (default 30), `minBid` (default 1), `maxBid` (optional), optional `examplesHu` (only after challenge). Flow: teams/individuals alternately bid on number of distinct valid answers, or pass. Host taps increment or enters a bid for the active bidder; bids must strictly increase. Keep passed bidders out of current bidding. When all but one have passed or max bid reached, confirm winning bidder/target. For one participant/cooperative mode, let group set a target directly. Start a visible timer only when host confirms; host increments accepted unique answers, with optional text notes and undo; host adjudicates validity/duplicates. At target, host may finish early; at timeout show success/fail; no auto-award until confirmed. Default scored success 100, failure 0; cooperative shows result only. Categories should allow a child to contribute: `Mondj olyan állatokat, amelyek vízben élnek!`, `Mondj piros színű dolgokat!`. No points wagering.

### 6.9 Kire illik leginkább? (`family_vote`)

Payload: `scenarioHu`, optional `followUpHu` and optional illustration. Flow: display gentle funny scenario → countdown 3–2–1 or host trigger → everyone points at a family member (or calls a name) in real life → optional host records a show-of-hands winner or tie → next. There is no correct answer, no effect on competitive scores, and no mandatory individual-name entry. Use only affectionate, non-embarrassing prompts; no body, health, ability, income, family conflicts or humiliating topics. Allow skip without explanation. Examples: `Ki barátkozna össze először egy földönkívülivel?`, `Ki készítene a legtöbb palacsintát egy óra alatt?`.

### 6.10 Generációk csatája (`generations`)

Payload: `era` (`retro`, `modern`, `shared`), `format` (`identify` or `explain`), `clueAssetId` or `clueHu`, `answerHu`, `aliasesHu`, optional reveal art, explanation and references for factual claims. Alternate retro and modern when available; allow shared-era content. Ask what an object was, how it was used, or what a particular familiar trend means. Encourage younger and older players to help each other; don't assume all ages know particular technology. Use mixed teams; optional manual scoring. Examples: cassette tape, floppy disk, QR code, familiar toys. Avoid English-dependent slang or copyrighted assets without permission. Also allow other games' `generations` tag to be filtered as a themed pack.

### 6.11 Pixeltipp (`pixel`)

Payload: `imageAssetId`, `answerHu`, `aliasesHu`, optional `categoryHu`, optional custom `revealStages` (coarse-to-fine integer downsample widths), optional `stageDurationSeconds` (default no auto-reveal). Flow: show heavily pixelated full image → host clicks `Élesebben` after discussion to progress stages → host can reveal answer at any point; final reveal shows original image and answer. Optional automatic timed reveal can be enabled, paused and skipped. Suggested widths `[8, 16, 32, 64, 128, 256]` plus original, preserving aspect ratio. Render by downsampling into a small offscreen canvas and scaling back with image smoothing disabled; keep decoded original only once. Avoid CSS blur substituting for pixelation. Browser CORS issues avoided through local assets. Default points manual; optionally show suggested points by stage (e.g. 100/80/60/40/20/10) in scored mode. No penalty if a younger player needs a clearer image. Images should have recognizable subjects and a single salient answer. Use neutral alt text before reveal; this is a visual game.

## 7. Milestones and acceptance criteria

### Milestone 0 — Project foundation

- Inspect repo, scaffold if empty, configure TypeScript, lint/format, dev server, test runner and production build. Create README with `npm install`/`npm ci`, `npm run dev`, `npm run test`, `npm run build`, and progress tracking.
- Establish design tokens, app shell and 16:9 adaptable layout. Define question schema/registry skeleton, runtime validation and small fixture pack. Set up static asset path handling compatible with deployment under a subpath.
- Establish a minimal unit test and Playwright smoke test.

**Done when:** a clean install runs the Hungarian home screen at 720p and 1080p without console errors; tests/build pass; invalid fixture receives a useful validation error. No fake buttons or exposed placeholders in reachable UI.

### Milestone 1 — Complete vertical slice (Pixeltipp)

- Implement setup, basic session reducer, one eligible game, host controls, reveal, optional manual scoring, pause/exit and summary; build Pixeltipp canvas rendering with local assets.
- Add at least six playable pixel questions for development, seeded no-repeat scheduling, one short session path and keyboard controls. Settings can initially be limited to supported options.
- Create tests for stage progression, no premature reveal, duplicate award prevention, round completion, and 5-round end-to-end session.

**Done when:** a family can play a complete five-round Pixeltipp session on one laptop, view the TV, guess aloud, progress pixelation or reveal, award or skip points, and see a final summary. Works with no second device and no network API.

### Milestone 2 — Core visual and knowledge rounds (four more games)

- Add Figyeltél?, Rakd sorrendbe!, Több vagy kevesebb?, Igaz vagy kamu?. Register games and schemas; build shared answer cards, countdown, choice handling, ordering and reveal components.
- Implement mixed-game shuffled bag, difficulty filter, selected game tiles, 5/10/15/20 round choices, no-repeat/exhaustion logic. Include at least six usable questions per game across different difficulties (expand in milestone 7).
- Test timers with fake clock, pause/resume, memory scene hiding, stable order IDs, equal comparisons, correct reveals and skip behavior. E2E mixed session including all five games.

**Done when:** all five games can be selected and played through a mixed session; no answer leaks during challenges; no exhausted-pool crash; kids can participate verbally. Host can pause timed rounds and resume.

### Milestone 3 — Creative / discovery rounds (two more games)

- Add Képbeszéd and Mire való ez? (hints, answer aliases, reveal art and optional explanation). Add at least six questions per game; use licensed/original assets and manifest.
- Add free-play minigame selection and optional `Generációk` themed tag support in eligible content. Improve asset preload and graceful fallback on missing assets; don't expose the answer on failure.
- Test hint visibility, manual-only reveal, missing-image skip, replay choice and free-play exit.

**Done when:** seven games are fully playable; both new mechanics can run entirely by verbal guesses and one reveal action. Host can select a single game or a mixed session.

### Milestone 4 — Social / interactive rounds (final four games)

- Add Mit mondana a többség?, Ki tud többet?, Kire illik leginkább?, Generációk csatája. Implement survey answer board, safe guess matching, strikes, bidding with pass/target/timer, accepted-answer counter, non-scored family-vote flow and retro/modern alternation.
- Complete optional teams/individual setup, name/color entry, score allocation/undo, cooperative equivalents. Use no separate device or hidden second screen. Add at least six usable prompts per new game.
- Test survey aliases/duplicate reveals, unmatched guesses, no spoiler picker, bid legality/passes/timeout, one-participant mode, vote ties/skips/no points, retro/modern balancing, score undo and session transitions.

**Done when:** all 11 V1 minigames work in standalone or mixed mode. A fully verbal group plus one host can complete every round. Scoring can be disabled globally; social vote rounds do not award points.

### Milestone 5 — Game-show polish and reliability

- Polish TV typography, contrast, game-specific visual identities, round intro, scoreboard, transitions, optional animated game wheel, answer reveals and final summary. Add original/licensed sounds, mute/volume and reduced motion. Fullscreen with graceful fallback if unsupported; audio starts only after user interaction.
- Implement session resume and preference persistence; restore paused timers; handle corrupt or incompatible save data without crashing. Optional Hungarian TTS with availability detection; no dependency on TTS.
- Expand keyboard usability and focus indicators; ensure host controls remain reachable without overlapping answers or question art. Add confirmation for abandoning a session, not for routine actions.
- Test 720p/1080p/1366×768, high contrast and reduced motion, no-audio fallback, refresh at challenge/reveal/score phase, rapid clicks, keyboard and long Hungarian text.

**Done when:** all 11 feel like one cohesive game show, not separate prototypes; no visual clipping at target sizes; settings survive reload; paused session safely resumes; timers and audio never continue into the wrong round.

### Milestone 6 — Custom family content and pack tooling

- Implement pack validation/import/export of JSON, readable Hungarian error messages, preview of counts by game/difficulty, duplicate handling and ability to enable/disable packs. Provide template JSON and authoring guide with one example per game. No full visual editor required in V1.
- Add simple local-photo workflow for memory/pixel/object/generations if feasible: select images, validate size/type, store locally (IndexedDB or session-only with warning), reference by stable asset ID. If photo workflow is deferred, document how to author local static packs and keep JSON import/export working; do not silently upload photos.
- Add a personalized family pack with neutral example prompts; no invented family names, photos or biographical facts. Provide a quick-start path for user to add their own.
- Test malformed/version-mismatched packs, file size, duplicate IDs, invalid asset refs, save/restore, escaping and no external uploads. Custom media export limitations must be documented explicitly.

**Done when:** the user can add custom questions without editing app code; invalid imports never corrupt the existing library; family-specific prompts can be played; local personal data stays local.

### Milestone 7 — Content completion, testing and deployment

- Ship at least **120 distinct, manually reviewed playable prompts** in Hungarian (not counting aliases, hints or the same prompt with a changed ID). Minimum per-game allocation:

  | Game                   |  Target |
  | ---------------------- | ------: |
  | Figyeltél?             |      10 |
  | Rakd sorrendbe!        |      12 |
  | Több vagy kevesebb?    |      12 |
  | Mit mondana a többség? |      10 |
  | Képbeszéd              |      12 |
  | Igaz vagy kamu?        |      12 |
  | Mire való ez?          |      10 |
  | Ki tud többet?         |      10 |
  | Kire illik leginkább?  |      10 |
  | Generációk csatája     |      10 |
  | Pixeltipp              |      12 |
  | **Total**              | **120** |

  Aim for at least 40% easy and roughly 40% medium, 20% hard overall, with easy prompts in every game. Validate factual content against real sources and images against their answers; mark curated survey boards clearly. If source or asset licensing cannot be verified, replace with original/clearly verifiable content or report the gap rather than fabricating. Avoid repeating near-identical prompts. Ensure 20-round `Családi` sessions have sufficient content.

- Production static build; deploy instructions for GitHub Pages (including Vite base path) or equivalent static host. Do not publish to an account or remote repo without user authorization. Test built output with target subpath, correct asset loading, and no essential third-party resources.
- Run all unit/integration/E2E checks and manually smoke-test every game in cooperative and scored modes, full mixed session, small/large team inputs, content import and resume. Check Hungarian spelling, audio levels, controls and licenses. Document keyboard shortcuts, hosting instructions, content editing, known limitations and actual test results.

**Done when:** a production URL can be hosted from `dist/`; all 11 games are usable with 120 reviewed prompts, 20-round mixed sessions work, one laptop is the only device, no required login or external API, and clean install/test/build succeeds. Release is not complete if content/assets or critical tests remain missing; list them explicitly.

## 8. Cross-cutting test matrix

| Area           | Cases                                                                                                      |
| -------------- | ---------------------------------------------------------------------------------------------------------- |
| Scheduler      | seeded deterministic selection, filters, no repeat, exhausted category, 1/11 enabled games, session length |
| Engine         | legal round transitions, pause/resume, skipped round, reveal once, early finish, final screen              |
| Score          | optional/off, multiple recipients, no double award, undo, non-scored rounds, reload                        |
| Input          | verbal-only play, mouse, keyboard, focus, rapid clicks, disabled actions, Hungarian text                   |
| Assets         | resolution/subpath, missing file fallback, no remote dependency, local photo privacy                       |
| Timers         | drift-resistant elapsed time, pause, return from background, resume after refresh, timeout once            |
| Content import | runtime schema, ID collisions, invalid values/options, unknown tags, invalid paths, version handling       |
| TV UI          | 1280×720, 1366×768, 1920×1080, long text, reduced motion, sound off                                        |
| Full sessions  | 5-round solo, 15-round cooperative, 20-round mixed team session, free play                                 |

## 9. Explicitly out of scope for V1

Online network multiplayer, phone input, accounts, cloud saves, leaderboard services, AI-generated questions at runtime, automatic speech recognition, paid APIs, native mobile apps, game engine, complicated visual question editor, advanced physics games, mandatory PWA installation, automated player identification, licensed TV-show theme music, and monetization. Optional future enhancements should not block V1.

## 10. First Codex instruction

After adding this file to the repository (e.g. `PLAN.md`), use:

> Read `PLAN.md` in full and inspect the current repository. Implement Milestone 0 only. Use the plan's Hungarian single-device TV-first constraints and recommended architecture unless existing code dictates a better compatible approach. Keep all later milestones out of scope. Run the relevant tests and build, update `PROGRESS.md`, and summarize what was completed, which tests actually ran, any blockers, and how to launch the app. Stop after Milestone 0.

For subsequent milestones:

> Read `PLAN.md` and `PROGRESS.md`, inspect the existing implementation, and implement Milestone N only. Preserve the previously working milestones, add the specified tests, run the relevant checks and production build, update `PROGRESS.md`, report real results and stop at the milestone boundary.

If a human playtest reveals a usability issue, fix it before building more games. The goal is a genuinely enjoyable family evening, not merely a feature-complete checklist.
