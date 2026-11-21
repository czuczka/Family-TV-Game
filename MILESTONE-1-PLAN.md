# Milestone 1 implementation plan — Pixeltipp vertical slice

Scope boundary: implement only the five-round Pixeltipp path described in `PLAN.md`. Other
minigames, mixed scheduling, audio, fullscreen, custom content and release-level polish remain out
of scope.

## Work plan

- [x] Add six original, local Pixeltipp illustrations and a validated development pack.
- [x] Add deterministic seeded scheduling with no repeated question in a session.
- [x] Add a serializable reducer for intro, challenge, reveal, scoring and summary phases.
- [x] Add cooperative and two-team setup with optional manual scoring.
- [x] Add real canvas downsampling and host-controlled reveal stages.
- [x] Add pause, skip, exit confirmation, score award/undo and next-round controls.
- [x] Add safe local session autosave, resume and start-over behavior.
- [x] Add contextual keyboard controls without triggering inside form fields or dialogs.
- [x] Add reducer, scheduler, component, storage and five-round browser tests.
- [x] Validate 1280×720, 1366×768 and 1920×1080; run the production build.
- [x] Update `README.md` and `PROGRESS.md`, then stop before Milestone 2.

## Acceptance path

1. Start from the Hungarian home screen.
2. Choose cooperative or two-team play and enable or disable scoring.
3. Complete five unique Pixeltipp rounds using only the shared TV and host controls.
4. Progress pixelation or reveal at any stage without exposing the answer early.
5. Award or skip manual points, undo the latest award and continue deliberately.
6. Pause/resume or refresh and continue from a safely paused session.
7. Reach a Hungarian final summary with the correct scores and five completed rounds.
