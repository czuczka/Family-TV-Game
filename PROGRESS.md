# Implementation progress

Last updated: 2026-11-21  
Current boundary: **Milestone 1 complete; Milestone 2 not started.**

## Completed milestones

- Milestone 0 — Project foundation: complete.
- Milestone 1 — Pixeltipp vertical slice: complete.

Task lists and verification results for finished milestones are in
[PROGRESS-archive.md](PROGRESS-archive.md). When a milestone finishes, move its details there and
keep only status, open limitations and the next step here.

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
