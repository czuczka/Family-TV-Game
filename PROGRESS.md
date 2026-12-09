# Implementation progress

Last updated: 2026-12-09  
Current boundary: **Milestone 5 complete; Milestone 6 not started.**

## Completed milestones

- Milestone 0 — Project foundation: complete.
- Milestone 1 — Pixeltipp vertical slice: complete.
- Milestone 2 — Core visual and knowledge rounds: complete.
- Milestone 3 — Creative and discovery rounds: complete.
- Milestone 4 — Social and interactive rounds: complete.
- Milestone 5 — Game-show polish and reliability: complete.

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
- With more than four participants the score strip truncates long names (full name on hover and
  in the final summary); the reveal card scrolls if a long explanation plus eight scoring rows do
  not fit.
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
- Visual overhaul, first pass (2026-12-09, on request, outside the milestone plan): a party-show
  theme layer in `src/styles/theme.css` — vivid per-game stage colours with a slowly turning
  sunburst, Lilita One + Nunito (bundled OFL fonts), ink-outlined "sticker" cards and pill buttons
  with hard shadows, paper cards for claims/vote prompts/auction categories. The first render
  waits up to 1.5 s for the local fonts so the first frame never uses fallback metrics. Checked by
  screenshot at 720p (all games) and 1080p (home, Pixeltipp, summary); the high-contrast variant was
  only checked by the overflow tests. Game art (SVG scenes, emoji) is unchanged, and the rotating
  rays were not profiled on a low-end TV laptop.
- Sound cues are simple synthesized tones, not designed audio; volume balance was checked by
  ear only on one machine. The countdown tick covers the timers that use `Countdown` (memory,
  auction); the family-vote 3–2–1 is silent.
- Hungarian speech was only tested with mocked voices (no `hu` voice on the dev machine). It reads
  the game name and one-line instruction at each intro, nothing else.
- The rapid-click guard is 350 ms after each phase or round change; keyboard `Space` in that window
  is ignored too. Playwright tests that press `Space` right after a transition wait for it
  (`waitSettled`).
- The high-contrast mode was checked for overflow, not with an accessibility contrast audit.

## Next step (not started)

Milestone 6: custom family content and pack tooling (safe local JSON import/export, family photos
kept local, validation and clear errors), as specified in `MILESTONES.md`. Do not begin Milestone 6
without an explicit request.
