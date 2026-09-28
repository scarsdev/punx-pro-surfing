# Proposed first proof: earn the section and ride away

Status: future prototype plan, 2026-09-10. No game code changed. Parent: [gameplay direction](GAMEPLAY-DIRECTION.md).

2026-09-11 follow-up: named break profiles and the [super-air pass](SUPER-AIR-PASS.md) supersede the earlier undecided-break order. They do not prove this entire encounter, expert trick execution, pumping or branching routes. See [linked moves and hidden routes](LINKED-LINES-AND-HIDDEN-ROUTES.md) for the current proposal.

## Why this slice

2026-09-11 scope update: the user explicitly requested all four special airs next. Their [practice encounter](SPECIAL-AIRS-AND-BACKSIDE.md) now reuses Cloudbreak/J-Bay approaches to test launch, execution, catch and controlled ride-out. The historical prototype order below is superseded for this narrow slice; future pumping, routes and contest work is still unimplemented.

Test whether interpretation and execution create a memorable ride before adding four animation shortcuts or a large career menu. This is a design gate, not a claim that the current model already has the necessary physics or rig support.

## The encounter

Use an explicitly synthetic test wave until the user selects a real break and adequate reference/data are available. It should contain a readable takeoff/bowl, a linking wall that rewards useful pumping, and a finishing section with a viable landing surface. Author at least a conservative route and a demanding route; do not force one animation sequence.

| Beat | Player decision | State-dependent consequence |
| --- | --- | --- |
| Approach/drop | Which line reaches the first turn with useful energy? | Different exit speed, angle and position. |
| Loaded turn | Commit hard or redirect earlier? | Better setup or unnecessary drag/delay. |
| Linking wall | Pump, trim, take a high line, or wait for the pocket? | Arrive at the next section early, correctly, or too late. |
| Finishing section | Controlled turn or expert air? | Different opportunity and risk, not a guaranteed points purchase. |
| Contact/exit | Align, catch/support, absorb, keep surfing | Validate the manoeuvre or record an unmade attempt. |

Camera must show the upcoming decision early enough to act on it; cinematic motion must not conceal the landing zone or acceleration path. Board/body motion and water response communicate pressure and contact. A failure explanation should use the causal state rather than generic "bad timing".

## Staged prototype order

2026-09-11 linking-only proof supersedes the pump-first connector experiment below: compare the same short bottom-turn → air → landing → next bottom-turn route with (a) one continuous arc and flowing landing, (b) visible wobble/redraw, (c) accidental stall activation mid-turn and (d) landing more than 15 degrees toward the foam beyond straight down the face. Only (a) should preserve the chain. The other runs may remain physically recoverable but must reset the chain with the correct reason. Add boundary controls at 0, 14.9 and exactly 15 degrees adverse angle (eligible) versus 15.1 degrees (reset), mirrored for both wave directions. Include smooth arc-radius changes, input noise and legitimate manoeuvre transitions as negative controls for false resets. A second case holds a barrel line with purposeful hand-drag outside a turn. These are future acceptance cases, not passing runtime tests.

1. Instrument approach, pressure timing, section arrival and controlled recovery using the existing board and controller. Audit current automatic aerial alignment before claiming expert difficulty.
2. Prototype pump timing and at least two viable connecting lines. Start without new graphics, economy or contest UI.
3. Add one special only after the line works. Shove-it is a candidate because it tests independent board motion and a deliberate catch; it is not asserted to be the easiest implementation. User chooses/approves the first trick.
4. Compare clean landing, recoverable impact and clearly unmade aerial using actual rig/contact motion. Success audio and score use the same validated event.
5. Add a small family of seeded conditions: e.g. a short fast wall, a longer connecting wall and a more hollow section. Preserve geometric continuity and readable clues.
6. Judge recorded completed/failed ride pairs before a full heat system. Then test shared random sets and priority as a separate slice.

## What would count as progress

- On the same wave and entry state, a deliberate pressure/line sequence reaches a section that passive trim cannot; trigger spam does not outperform it.
- A player can explain the difference between arriving early, arriving late and arriving with poor direction, from what they saw and felt.
- Two different purposeful lines can connect successfully. A fixed memorised gesture at the wrong section cannot guarantee the same air.
- Bad catches, unfinished rotations, belly landings and immediate post-contact falls do not receive trick credit.
- A genuine controlled recovery remains possible. Difficulty is not produced by making every small correction a wipeout.
- A first-time player can learn basic surfing while an experienced player demonstrates clearly better section use and execution. Record attempts and learning over sessions; do not claim a retention benefit without playtests.
- Completing the demanding line is repeatable with skill, not guaranteed or dependent on hidden random forgiveness.
- A player who fails wants to retry a specific correctable decision; a player who succeeds wants to attempt a different line or condition.
- Seeds and replays reproduce results, and input handedness, pause/restart and assist settings are tested consistently.
- Surface contacts match what is visible. Automated checks, browser observations and user gamepad feedback remain separate evidence layers.

Practice may restart before the missed decision while preserving the original entry state. Future competitive heats cannot use that rewind to alter results.

## Real-break research gate

After a break is selected, gather representative conditions and reference views, source licences, scale estimates and known uncertainty. Build the characteristic section progression first. Compare the same identifiable landmarks and comparable wave conditions; a single attractive screenshot is insufficient proof of authenticity.

If reference data cannot support precise underwater geometry, label it an informed authored reconstruction. Do not spend on or retrieve proprietary mapping data without authorisation.

## Deferred decisions

Exact expert input grammar, first special trick, real break, heat length/format, priority rules, score weights, finish detection, assist/boost policy, unlock progression and multiplayer infrastructure. These are intentionally not settled by saving the user's direction.
# Current encounter: percentage-based real-break prototype

Cloudbreak left and J-Bay right are now selected by the user. Their local section knowledge is recorded in [BREAK-PROFILES.md](BREAK-PROFILES.md). First decision: standard or eligible deeper takeoff; first opportunity: open takeoff turn or seeded early tube; escalation: slower linking walls into main reef/fast point sections; finish: closing turn or air opportunity. The same seed preserves section locations. Animated draw-up and air-wedge cues telegraph upcoming decisions, with temporary camera anticipation. Scenery, priority and judging remain subsequent slices, not proof supplied by this prototype.
