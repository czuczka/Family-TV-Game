# Implementation progress

Last updated: 2026-12-09  
Current boundary: **Milestone 2 complete; Milestone 3 not started.**

## Completed milestones

- Milestone 0 — Project foundation: complete.
- Milestone 1 — Pixeltipp vertical slice: complete.
- Milestone 2 — Core visual and knowledge rounds: complete.

Task lists and verification results for finished milestones are in
[PROGRESS-archive.md](PROGRESS-archive.md). When a milestone finishes, move its details there and
keep only status, open limitations and the next step here.

## Known issues and limitations

- The current machine runs Node.js 20.10.0, while the secure lint dependency chain requires
  Node.js 20.19.0 or newer. The project declares this supported minimum. Validation can still run on
  the current machine, but fresh installs show an engine warning until Node is upgraded.
- Five games are playable (Figyeltél?, Rakd sorrendbe!, Több vagy kevesebb?, Igaz vagy kamu?,
  Pixeltipp). The other six registered minigames stay unavailable until their milestones.
- All 34 questions are development content, not reviewed release content. Factual items cite
  English Wikipedia articles chosen by the developer; a human still needs to check each claim and
  replace or add sources before release. Memory answers were checked against rendered scenes.
- Content depth limits filtered sessions: `Gyerek` has 19 easy questions and `Felnőtt` 15
  medium/hard questions, so 20-round sessions on those levels are offered as shorter sessions.
- A refresh or tab close freezes the observation timer at that moment (`pagehide`). If the browser
  crashes without `pagehide`, the restored timer keeps only the elapsed time from the last state
  change, so the group may get some observation time back. Hiding the tab auto-pauses the session.
- Every bundled compare question offers `Ugyanannyi` on purpose, so the third choice never hints
  that an answer is equal. The schema still allows two-choice questions for unequal pairs.
- Sound, fullscreen, free play, reduced-motion toggle and advanced preferences remain later work.

## Next step (not started)

Milestone 3: add Mit mondana a többség? and Képbeszéd, plus free play, as specified in
`MILESTONES.md`. Do not begin Milestone 3 without an explicit request.
