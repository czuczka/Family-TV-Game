# A Nagy Családi Vetélkedő — milestone roadmap

This roadmap turns `PLAN.md` into an implementation sequence. `PLAN.md` remains the authoritative
product specification; this file is the concise execution and status view.

## Working rules

- Implement one milestone at a time and keep the application runnable at every boundary.
- Do not begin a later milestone until the current milestone passes its tests and production build.
- Keep every player-facing string in Hungarian.
- Preserve single-device, shared-TV, verbal-first gameplay throughout the project.
- Use original or properly licensed local assets and record their provenance.
- Update `PROGRESS.md` with completed work, actual test results, limitations and the next milestone.
- Do not treat development content as final reviewed release content.

## Roadmap overview

| Milestone | Focus                             | Status    | Primary release gate                                       |
| --------- | --------------------------------- | --------- | ---------------------------------------------------------- |
| 0         | Project foundation                | Complete  | Hungarian TV home screen, validation, tests and build pass |
| 1         | Pixeltipp vertical slice          | Complete  | Complete five-round single-device Pixeltipp session        |
| 2         | Core visual and knowledge rounds  | Complete  | Five minigames work in mixed sessions                      |
| 3         | Creative and discovery rounds     | Complete  | Seven minigames plus free play work verbally               |
| 4         | Social and interactive rounds     | Complete  | All 11 minigames and scoring modes work                    |
| 5         | Game-show polish and reliability  | Complete  | Cohesive, resumable and accessible TV experience           |
| 6         | Custom family content             | Complete  | Safe local pack import/export and family content workflow  |
| 7         | Content completion and deployment | In review | 120 reviewed prompts and deployable production release     |

---

## Milestone 0 — Project foundation

**Status:** Complete  
**Purpose:** Establish a reliable, TV-first development base without exposing unfinished gameplay.

### Deliverables

- React, TypeScript and Vite application with pinned dependencies and lockfile.
- Strict TypeScript, ESLint, Prettier, Vitest, React Testing Library and Playwright.
- Hungarian home screen and adaptable 16:9 application shell.
- Shared design tokens, high-contrast styling and reduced-motion support.
- Typed discriminated question schemas for all 11 minigames.
- Runtime pack validation with useful Hungarian errors.
- Eleven-game registry skeleton and a small test fixture pack.
- Static asset paths compatible with deployment below a URL subpath.
- Setup, development, test and production-build documentation.

### Acceptance gate

- Clean install succeeds.
- The Hungarian home screen fits 1280×720 and 1920×1080 without browser errors.
- Invalid content produces a useful validation error.
- Unit tests, Playwright smoke tests and production build pass.
- Reachable UI contains no fake controls or exposed placeholders.

---

## Milestone 1 — Complete vertical slice: Pixeltipp

**Status:** Complete  
**Depends on:** Milestone 0  
**Purpose:** Prove the full family-session loop with one polished, playable minigame.

### Deliverables

- Cooperative and two-team setup, with scoring disabled by default.
- Five-round seeded schedule selected without repetition from six development questions.
- Original local Pixeltipp SVG assets with neutral pre-reveal accessibility text.
- Reducer-driven intro, challenge, reveal, scoring and summary phases.
- Real canvas downsampling with host-controlled sharpening stages.
- Optional shared guess input with accent-insensitive alias and typo-tolerant matching.
- Reveal, skip, pause/resume, exit confirmation and deliberate next-round controls.
- Optional manual 50/100 point awards, duplicate-award protection and undo.
- Contextual `Space` and `Esc` keyboard controls.
- Guarded local session autosave and paused refresh recovery.
- Complete cooperative and scored summaries.

### Acceptance gate

- A family can complete five unique Pixeltipp rounds using one shared screen.
- Answers are absent from visible and accessibility content before reveal.
- The host can sharpen, reveal, skip, award or omit points and reach the summary.
- Exact answers, aliases and conservative near-spellings are accepted without making typing
  mandatory.
- Refresh recovery returns to the active session safely paused.
- Layouts work at 1280×720, 1366×768 and 1920×1080.
- Unit/component tests, five-round Playwright session, audit and production build pass.

---

## Milestone 2 — Core visual and knowledge rounds

**Status:** Complete  
**Depends on:** Milestone 1  
**Purpose:** Expand the proven session engine into the first genuinely mixed game night.

### Deliverables

- Implement four additional games:
  - `Figyeltél?` — timed observation followed by an unexpected question.
  - `Rakd sorrendbe!` — click-to-order challenges with reset and reveal.
  - `Több vagy kevesebb?` — two-item comparison, including valid equality cases.
  - `Igaz vagy kamu?` — claim voting with sourced correction or explanation.
- Shared answer cards, countdown, choice, ordering and reveal components.
- Mixed-game shuffled-bag scheduler with seeded determinism.
- Difficulty filters: `Gyerek`, `Családi`, `Felnőtt`.
- Selectable game tiles and 5/10/15/20-round session lengths.
- No-repeat behavior, adjacent-duplicate avoidance and exhausted-pool handling.
- At least six usable development questions for each newly added game.

### Required tests

- Fake-clock timer behavior and pause/resume.
- Memory scene is completely hidden before the question appears.
- Stable ordering IDs and exact-order evaluation.
- Equality comparisons and correct value reveals.
- Skip behavior and exhausted-content recovery.
- Mixed-session E2E coverage containing all five available games.

### Acceptance gate

- All five games can be selected and completed in one mixed session.
- No answer leaks during any challenge phase.
- Timed observation can be paused without granting extra study time.
- Insufficient content never crashes or traps the session.
- Kids can participate entirely through verbal answers.

---

## Milestone 3 — Creative and discovery rounds

**Status:** Complete  
**Depends on:** Milestone 2  
**Purpose:** Add image-led and riddle-led variety while preserving verbal play.

### Deliverables

- Implement two additional games:
  - `Képbeszéd` — emoji or local-image clues, optional hint and answer reveal.
  - `Mire való ez?` — unfamiliar object, optional hint and purpose reveal.
- At least six usable questions for each new game.
- Original or properly licensed object and answer assets with manifest entries.
- Free-play minigame selection.
- Optional `Generációk` content-tag filtering for eligible questions.
- Asset preloading and safe missing-image fallback that does not expose answers.

### Required tests

- Hint visibility and manual-only reveal.
- Missing-image skip path.
- Replay choice and free-play exit.
- Answer aliases remain content metadata and do not leak before reveal.

### Acceptance gate

- Seven games are fully playable.
- Both new games work through spoken guesses and one host reveal action.
- The host can choose one game, a mixed session or free play.

---

## Milestone 4 — Social and interactive rounds

**Status:** Complete  
**Depends on:** Milestone 3  
**Purpose:** Complete the fixed 11-game V1 roster and the competitive/social session modes.

### Deliverables

- Implement the final four games:
  - `Mit mondana a többség?` — covered answer board, safe exact alias matching and strikes.
  - `Ki tud többet?` — legal bidding, passes, target confirmation and timed answer counting.
  - `Kire illik leginkább?` — affectionate real-world family voting without score effects.
  - `Generációk csatája` — balanced retro/modern/shared clues.
- At least six usable prompts for every new game.
- Complete team and individual participant setup.
- Manual score allocation, partial points and undo across supported competitive rounds.
- Cooperative equivalents for every mechanic.
- Survey guess entry without autocomplete or a spoiler picker.

### Required tests

- Survey aliases, duplicate reveals, unmatched guesses and strikes.
- Bid legality, passes, one-participant mode, target completion and timeout.
- Family-vote tie, skip and guaranteed no-score behavior.
- Retro/modern alternation and shared-era handling.
- Score undo, duplicate protection and session transitions.

### Acceptance gate

- All 11 V1 minigames work independently and in mixed sessions.
- A verbal group plus one host can complete every mechanic on one device.
- Scoring can be disabled globally.
- Family-vote rounds never change competitive scores.

---

## Milestone 5 — Game-show polish and reliability

**Status:** Complete  
**Depends on:** Milestone 4  
**Purpose:** Turn the complete roster into one cohesive, resilient TV game show.

### Deliverables

- Cohesive typography, contrast, game identities, intros, scoreboard, reveals and summary.
- Optional honest game-selection wheel tied to the actual schedule.
- Original/licensed sounds with mute and volume controls.
- Reduced-motion behavior and fullscreen with graceful fallback.
- Preference persistence and robust session resume at every phase.
- Restored timers remain paused with their remaining duration.
- Corrupt or incompatible saved data never crashes the application.
- Optional Hungarian speech synthesis only when a suitable voice is available.
- Expanded keyboard behavior, focus treatment and reachable host controls.
- Abandon-session confirmation without confirmation fatigue during ordinary play.

### Required tests

- 1280×720, 1366×768 and 1920×1080 visual coverage.
- High contrast, reduced motion and no-audio fallback.
- Refresh during challenge, reveal and scoring.
- Rapid click, repeated key, long Hungarian text and unsupported fullscreen cases.
- Timers and audio stop when their round ends.

### Acceptance gate

- All games feel like one product rather than separate prototypes.
- No clipping at target TV sizes.
- Settings and paused sessions survive reload safely.
- Audio and timers never continue into the wrong round.

---

## Milestone 6 — Custom family content and pack tooling

**Status:** Complete  
**Depends on:** Milestone 5  
**Purpose:** Let families safely add their own local content without editing application code.

### Deliverables

- JSON pack import/export with Hungarian validation errors.
- Pack preview showing counts by game and difficulty.
- Duplicate handling plus pack enable/disable controls.
- Authoring guide and template with one example for every minigame.
- Personalized but neutral example family pack without invented personal facts.
- Quick-start path for adding custom questions.
- Local-photo workflow for eligible games if feasible:
  - validate type and size;
  - keep data local;
  - use IndexedDB or clearly disclosed session-only storage;
  - revoke object URLs when no longer required.
- If photo export is deferred, document static-pack authoring and media limitations explicitly.

### Required tests

- Malformed and version-mismatched packs.
- Duplicate question and asset IDs.
- Invalid paths, missing references, oversized files and unsafe file types.
- Escaping, save/restore and confirmation that no external upload occurs.

### Acceptance gate

- A user can add custom questions without changing source code.
- Invalid imports cannot corrupt the existing library.
- Personal family data remains local.

---

## Milestone 7 — Content completion, release testing and deployment

**Status:** Implemented; blocked on human content review (see `PROGRESS.md`)  
**Depends on:** Milestone 6  
**Purpose:** Replace development breadth with a reviewed, deployable V1 release.

### Content target

Ship at least 120 distinct, manually reviewed Hungarian prompts:

| Game                   | Minimum |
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

### Deliverables

- Approximately 40% easy, 40% medium and 20% hard content, with easy prompts in every game.
- Verified factual sources and checked answer/asset consistency.
- Clear labeling for curated survey boards; no invented population statistics.
- Verified image and sound licensing records.
- Sufficient content for a 20-round `Családi` session without repetition.
- Static production build with GitHub Pages or equivalent subpath deployment instructions.
- Built-output verification with no essential third-party network dependency.
- Final documentation for controls, keyboard shortcuts, hosting, content editing and limitations.

### Release test matrix

- Every game in cooperative and scored modes where scoring is supported.
- Full mixed sessions with 5, 15 and 20 rounds.
- Small and large team/participant inputs.
- Free play, session resume and custom pack import.
- All target resolutions, Hungarian spelling, audio levels and asset licenses.
- Clean install, complete automated suite and production build.

### Acceptance gate

- All 11 games are usable with at least 120 reviewed prompts.
- A 20-round mixed session completes without repeats or exhausted-pool failure.
- One laptop remains the only required device.
- No login, backend, paid API or runtime question generation is required.
- The generated `dist/` can be hosted as a static site.
- Any unresolved content, licensing or critical-test gap blocks release and is reported explicitly.

---

## Deferred beyond V1

Online multiplayer, phone controllers, accounts, cloud saves, leaderboards, runtime AI questions,
speech recognition, paid APIs, native apps, advanced physics games, a complex visual editor,
mandatory PWA installation, automatic player identification, licensed TV-show branding and
monetization remain out of scope.
