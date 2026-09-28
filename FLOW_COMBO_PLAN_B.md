# Plan B: Flow-Combo trial

## Design brief
Ride one continuous line: compress, release into a redirect, carry earned speed into the next section. Over 5–30 seconds, alternate bottom/top pumps, carves, an air or a tube. Across a wave, choose safer flowing lines or later, faster takeoffs and more committed sections. Poor pump timing costs speed; stalls hold the current multiplier; a fall loses the unbanked chain. The 8-second link timeout banks the completed chain once; wave end also banks any remaining chain. Plan A remains the default and all scripted replays retain its behavior.

## Core loop contract
- Select Plan B in Ride dev controls, then start/restart. The active ride keeps its selected scheme until restart.
- Left stick selects rail; right-stick magnitude sets turn response and vertical axis shifts weight. RT compress/release pumps; LT tucks. Cross/A charges air, Circle/B plus right stick chooses grab. On the face, Square/X stalls. In air, Square/X plus right stick selects flips/spins, Triangle/Y plus right stick selects signatures, and bumpers spin. Triangle has no kick-out or bail action.
- Keyboard: A/D rails, arrows weight/intensity (Q full turn), V pump, Z tuck, Shift air, E + arrows grab, X stall, 1–8 flips, Alt+1–8 signatures, F/G spin. W/S still paddle at entry.
- A visible pump meter marks a finite release window. Pressing/holding alone grants no ongoing thrust. Release must follow a load with forward contact in a bottom/top redirect or tube. Repeated clean strokes compound within a speed ceiling; mistimed releases bleed speed.
- Section entry opens a scoring window at sufficient speed and control. Maneuvers committed inside it remain eligible through completion. Linked controlled exits grow the multiplier; stalling/losing control freezes it until a controlled line resumes. Each completed scoring move refills the 8-second link window. Expiry banks the chain, including its multiplier, and the next move starts a fresh chain. Active maneuvers have bounded timer protection; stalls do not stop the countdown. A fall loses only the current provisional chain and preserves earlier banks. Wave end flushes any remaining chain once.
- Existing collision, charged lip launch, landing, wave-end, next-wave and audio event systems remain authoritative. Plan B disables free boost, legacy compression pump and automatic air carry.

## Encounter and tuning
Use a 4 m open-face break first. Start on the upper face, descend, load RT low, release as the board redirects upward, then repeat high as it redirects down. The camera and wave geometry remain unchanged. The visible cue reports compression, release, quality, section and speed. Start with 0.28 of legacy wave drive, 0.22–0.62 s release timing (speed scaled), 0.35 s impulse delivery and bounded 18–26 m/s ceiling. No collision immunity or forced line correction. Normal paddle timing still risks the closing lip; Plan B weights its exit speed by catch quality and entry depth.

## Verification
- 40 focused tests pass: 16 Flow-Combo checks, 17 existing gamepad checks and 7 existing combo checks.
- TypeScript and production build pass. The existing large Three.js bundle warning remains.
- Scoring regression: 20 of 21 pass; the power-carve lip-bail reason check also fails before these changes. The earlier air regression run had three landing failures, reproduced with the pre-change gamepad mapping. These physics failures are separate from the control and combo updates.
- Observed in the live browser: selecting and starting Plan B, its pump/section HUD, unbanked score labels. Switching back to Plan A restores the original controls and timed combo display. No browser errors observed.
- Precise analog pumping and full maneuver-chain feel are covered by deterministic tests, but physical-controller gameplay tuning still needs a playtest. Existing turn, air and barrel maneuvers are reused; no new floater animation is introduced.
