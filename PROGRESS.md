# Implementation progress

Last updated: 2026-12-09  
Current boundary: **Milestone 4 complete; Milestone 5 not started.**

## Completed milestones

- Milestone 0 — Project foundation: complete.
- Milestone 1 — Pixeltipp vertical slice: complete.
- Milestone 2 — Core visual and knowledge rounds: complete.
- Milestone 3 — Creative and discovery rounds: complete.
- Milestone 4 — Social and interactive rounds: complete.

Task lists and verification results for finished milestones are in
[PROGRESS-archive.md](PROGRESS-archive.md). When a milestone finishes, move its details there and
keep only status, open limitations and the next step here.

## Known issues and limitations

- The current machine runs Node.js 20.11.0, while the secure lint dependency chain requires
  Node.js 20.19.0 or newer. The project declares this supported minimum. Validation can still run on
  the current machine, but fresh installs show an engine warning until Node is upgraded.
- All 11 games are playable. All 83 questions are development content, not reviewed release
  content. Factual items cite English Wikipedia articles chosen by the developer; a human still
  needs to check each claim and replace or add sources before release. Memory answers were checked
  against rendered scenes. Survey boards are curated (`Játékhoz összeállított válaszok`) with
  invented game points; no real survey data exists yet.
- Survey guesses must be typed by the host and match a label or alias exactly (after case, accent
  and space normalization). Inflected or unusual wordings not listed as aliases count as misses
  until the host retypes them; alias lists need widening during content review.
- Ki tud többet? bidding has no "restart bidding" action; a mistaken bid can only be fixed by
  skipping the round. Answer validity and duplicates are judged by the host only.
- Kire illik leginkább? results are kept only in the round state (no history screen).
- Up to 8 participants fit the setup at 1280×720; the header score strip and scoring panel were
  checked with 2–3 teams, not with 8 individual players.
- Object and rebus art is simple original SVG / system emoji, functional rather than polished;
  the final visual pass is planned separately. Rebus clues use emoji only so far (image clues are
  supported by the schema but unused).
- The `Generációk` theme finds 13 tagged questions (8 Generációk csatája, 5 object); era
  alternation applies only within the Generációk csatája game itself.
- Emoji fallback detection relies on canvas colour sampling; it was exercised in Chromium on
  Windows, not on other browsers or older Windows builds.
- A refresh or tab close freezes the observation timer at that moment (`pagehide`). If the browser
  crashes without `pagehide`, the restored timer keeps only the elapsed time from the last state
  change, so the group may get some observation time back. Hiding the tab auto-pauses the session.
- Every bundled compare question offers `Ugyanannyi` on purpose, so the third choice never hints
  that an answer is equal. The schema still allows two-choice questions for unequal pairs.
- Sound, fullscreen, reduced-motion toggle and advanced preferences remain later work.

## Next step (not started)

Milestone 5: game-show polish and reliability (sound, fullscreen, reduced motion, cohesive
visuals, resume and accessibility hardening), as specified in `MILESTONES.md`. Do not begin
Milestone 5 without an explicit request.
