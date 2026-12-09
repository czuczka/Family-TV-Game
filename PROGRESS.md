# Implementation progress

Last updated: 2026-12-09  
Current boundary: **Milestone 3 complete; Milestone 4 not started.**

## Completed milestones

- Milestone 0 — Project foundation: complete.
- Milestone 1 — Pixeltipp vertical slice: complete.
- Milestone 2 — Core visual and knowledge rounds: complete.
- Milestone 3 — Creative and discovery rounds: complete.

Task lists and verification results for finished milestones are in
[PROGRESS-archive.md](PROGRESS-archive.md). When a milestone finishes, move its details there and
keep only status, open limitations and the next step here.

## Known issues and limitations

- The current machine runs Node.js 20.11.0, while the secure lint dependency chain requires
  Node.js 20.19.0 or newer. The project declares this supported minimum. Validation can still run on
  the current machine, but fresh installs show an engine warning until Node is upgraded.
- Seven games are playable (Figyeltél?, Rakd sorrendbe!, Több vagy kevesebb?, Igaz vagy kamu?,
  Képbeszéd, Mire való ez?, Pixeltipp). Mit mondana a többség?, Ki tud többet?, Kire illik
  leginkább? and Generációk csatája stay unavailable until Milestone 4.
- All 54 questions are development content, not reviewed release content. Factual items cite
  English Wikipedia articles chosen by the developer; a human still needs to check each claim and
  replace or add sources before release. Memory answers were checked against rendered scenes.
- Object and rebus art is simple original SVG / system emoji, functional rather than polished;
  the final visual pass is planned separately. Rebus clues use emoji only so far (image clues are
  supported by the schema but unused).
- The `Generációk` theme currently only finds 5 tagged object questions; it grows when the
  Generációk csatája game and more tagged content arrive.
- Emoji fallback detection relies on canvas colour sampling; it was exercised in Chromium on
  Windows, not on other browsers or older Windows builds.
- A refresh or tab close freezes the observation timer at that moment (`pagehide`). If the browser
  crashes without `pagehide`, the restored timer keeps only the elapsed time from the last state
  change, so the group may get some observation time back. Hiding the tab auto-pauses the session.
- Every bundled compare question offers `Ugyanannyi` on purpose, so the third choice never hints
  that an answer is equal. The schema still allows two-choice questions for unequal pairs.
- Sound, fullscreen, reduced-motion toggle and advanced preferences remain later work.

## Next step (not started)

Milestone 4: add Mit mondana a többség?, Ki tud többet?, Kire illik leginkább? and Generációk
csatája, plus the remaining scoring modes, as specified in `MILESTONES.md`. Do not begin
Milestone 4 without an explicit request.
