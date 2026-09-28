# Event draw and season results

Two separate screens serve the same career:

- `/results/event/`: current round, defeated opponents and scores, the next assigned opponent, potential later opponents, and the complete eight-surfer bracket. Finished event draws remain accessible from season event rows.
- `/results/`: persisted season year, overall ranking, total points, every competitor's points and placing per event, event-entry status, and heat performance records.

The Atlas and in-game competition panel link to results. The completed heat report links to both screens. Entering an event creates its bracket; Surf this heat launches the assigned player/rival matchup directly, keeping the existing versus introduction. The completed heat is archived once and advances the draw. Reloaded sessions retain the same bracket and match seed.

## Initial game format

Eight surfers, head-to-head quarterfinals, semifinals, final. The roster is seeded with the chosen player first; future seeding formats are not implemented. CPU heats use the existing judged-wave simulator and resolve when the player's round completes. If the player is eliminated, the remaining CPU draw resolves to produce complete event standings. Tied heat totals trigger a replay with a new seed, without awarding advancement.

Provisional game points (not official WSL rules): winner 1,000; runner-up 750; equal third 500; equal fifth 250. Points are awarded at event completion. Equal season totals share a rank. One result per event per season; standalone heats contribute heat records but never event points. New-season rollover is not implemented; the saved campaign retains its starting year.

Cloudbreak and J-Bay retain their existing competition support. Snapper, HT's, Desert Point and Teahupoʻo are visible future stops with Atlas links; this work does not enable incomplete gameplay/finales there.

## Persistence

Career storage is separate per selected surfer, under `breakwater-career-v1:<surfer-id>` in localStorage. Full completed heat reports are saved, then standings are derived from them and the draw. No existing heat, audio, player selection or Atlas storage is replaced. Invalid saves are left untouched; unavailable storage is reported. Pre-existing historical heats cannot be reconstructed automatically.

The design review at `/debug/results/?view=event` or `?view=season` uses explicitly labelled in-memory samples and does not read/write real career results. It includes a completed Cloudbreak final and an in-progress J-Bay semifinal.

## Verification

- Production TypeScript/Vite build passes.
- 43 focused checks pass, including event advancement, early elimination, ties/replays, duplicate result handling, opponent/seed validation, event-entry guards, save/reload, year-to-date totals, storage failures, and existing heat/selection/results-audio behavior.
- Browser: populated event and season screens, empty real-career state, longer surfer names, and a narrow layout with horizontal scrolling confined to the points table. No console errors in results previews.
- Live game integration passed on isolated port 5181: entered Cloudbreak, launched the assigned Kelly Slater / Tom Curren quarterfinal, continued multiple waves, reloaded the saved heat at two seconds remaining, completed the final horn, returned to the finished event draw, and verified fifth-place 250 points in season standings before and after reload. No console errors or save errors occurred. The normal port-5173 career was untouched.
