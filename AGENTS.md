# Screen audio

For every new player-facing game screen, add its music playlist event to the Screen playlists category in `src/audio-allocations.ts` as part of implementing the screen. Expose multiple tracks and shuffle through the shared audio settings editor. If the screen is not built yet, label its event reserved.

Follow `AUDIO_SETTINGS.md` for screen-owned playback, mute/visibility/exit handling, legacy assignment compatibility, and verification. Keep button/trick SFX separate from music. Preserve user audio assignments and uploads during testing.

# Workflow rules (every task)

1. **Work in git, in this checkout.** Start each task on a clean tree. Make one commit per
   task (or several small ones) with a message saying what changed and why. Do not use the
   old `BreakwaterOPUS/implementation/<task>/{baseline,staged}` + `apply.py` copy workflow;
   git history is the record. Never commit `public/audio/user-library` media, `.audio-project/`,
   `artifacts/`, `dist/` or `.vite-cache/` (see `.gitignore`).
2. **Run the full gate before calling a task done:** `npm run check` (full-project typecheck
   including tests, the whole `npm test` suite, and the production build). Running only the
   tests you think are affected is not enough; that is how 141 failures accumulated.
3. **A failing test is either a regression or a stale expectation.** If you change behaviour on
   purpose, update every test that encodes the old behaviour in the same commit, with a
   one-line comment saying why. Never weaken an assertion just to get green.
4. **Design questions go to the owner.** If a test fails because of a tuning or gameplay
   trade-off, mark it `{todo:'KI-n ...'}` and add an entry to `KNOWN_ISSUES.md` instead of
   guessing a new number.
5. **Keep tests about rules, not incidental numbers.** Put tunable constants in one place and
   let tests assert invariants (e.g. "the rider stays ahead of the peel") rather than
   re-stating the current value.
6. **Frame loop hygiene:** no DOM lookups or allocations per frame in `frame()`/`updateWave()`.
   Cache element references and only write to the DOM when a value changes.
