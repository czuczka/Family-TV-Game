# Implementation progress

Last updated: 2026-11-21  
Current boundary: **Milestone 0 complete; Milestone 1 not started.**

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
- This milestone intentionally has no setup flow, session engine, scoring, minigame renderer or
  playable round. The reachable UI contains no controls that pretend those features exist.
- The bundled pack is a test fixture only, not production question content.

## Next step (not started)

Milestone 1: implement the complete five-round Pixeltipp vertical slice exactly as specified in
`PLAN.md`, including setup, session reducer, canvas pixelation, host controls, manual scoring,
persistence boundaries and its required tests. Do not add other minigames during that milestone.
