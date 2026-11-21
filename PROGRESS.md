# Implementation progress

Last updated: 2026-11-21  
Current boundary: **Milestone 1 complete; Milestone 2 not started.**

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

## Known issues and limitations

- The current machine runs Node.js 20.10.0, while the secure lint dependency chain requires
  Node.js 20.19.0 or newer. The project declares this supported minimum. Validation can still run on
  the current machine, but fresh installs show an engine warning until Node is upgraded.
- Only Pixeltipp is playable. The other ten registered minigames remain intentionally unavailable
  until their specified milestones.
- The six Pixeltipp questions are reviewed development content, not the final release allocation.
- Sound, fullscreen, free play, difficulty filters and advanced preferences remain later-milestone
  work.

## Next step (not started)

Milestone 2: add Figyeltél?, Rakd sorrendbe!, Több vagy kevesebb? and Igaz vagy kamu?, plus the
mixed-game scheduler, difficulty filtering, selectable game tiles and expanded session lengths
specified in `PLAN.md`. Do not begin Milestone 2 without an explicit request.
