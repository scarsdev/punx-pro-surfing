# Linked moves, hidden routes and reef vision

2026-09-11: a first playable hidden split is now implemented, including warning audio, a receiving wedge, a 20-second bonus ride and a return current. See [the encounter scope](HIDDEN-PATH-PASS.md). The linked-line scoring, reef vision and unlock proposals below remain unimplemented.

2026-09-10 original proposal: Super-air launch/fire/scoring is implemented separately; no generic combo system is being silently introduced with it.

2026-09-11 direction update: the user accepted the linked-line concept but replaced the manual/pump analogy with **holding one continuous rail line**. The stricter reset rules below supersede the earlier wobble/recovery allowance. The follow-up allows a maximum 15-degree landing leeway toward the foam beyond straight down the face. This records design agreement, not authorization or evidence of a gameplay implementation.

## Player promise

Read a break deeply enough to connect individual manoeuvres into a line that another player would not have seen. Execution earns each move; the exit from one creates the approach to the next. The wave is the route, not an obstacle course decorated with water.

## Vocabulary

- **Move:** one validated turn, air, barrel or future floater. Several grabs inside an air remain parts of that one air; switching names does not create multiple links.
- **Link:** a controlled transition between two made moves, judged from the exit, travel and next entry.
- **Line:** the resulting sequence of linked moves on this wave. This is what the user previously called a combo; avoid presenting nested combos or a button-string counter.
- **Rail-line hold:** the surfing equivalent of a manual: maintaining one committed, continuous path through a turn and into the next move. It can be a sweeping or tightening curve; it is not a straight trajectory, frozen stick value, extra combo button, or mandatory pump rhythm.
- **Super air:** a currently implemented, apex-earned ×2 reward on that air alone. It does not automatically multiply a line or contest score.

## User-directed link rules

| What happens between moves | Proposed outcome |
| --- | --- |
| Made turn, continuous rail line held, next section entered under control | Link validated when the next move is made. |
| Pumping or trimming without interrupting the committed line | Can preserve a link, but neither is a required linking gesture or a source of free multiplier increments. |
| Intentional barrel hand-drag outside a committed turn | Can preserve the barrel line; this is distinct from activating stall during a turn. |
| The wave fattens or requires waiting for the pocket | Natural breathing room; no universal two-second countdown. |
| Same easy manoeuvre repeated | Preserve physical continuity, but stop increasing link value and reduce repetition credit. |
| Surfer wobbles and redraws the line during a turn/bottom turn | Reset the line, even if the surfer recovers and stays on the board. No restored chain after a save. |
| Stall is activated during a turn/bottom turn, even accidentally | Reset the line. Detect the effective stall action, without trying to infer whether the player meant it. |
| Air lands more than 15 degrees toward the foam beyond straight down the face | Reset the line at the landing; steering back into range afterward cannot rescue that chain. Exactly 15 degrees is allowed by this angle gate, subject to normal control/ride-out requirements. |
| Sustained uncontrolled slide, dead stall without a viable section, or abandonment of the wave | End the line with a readable reason. Distinguish intentional stall from loss of planing/control. |
| Failed air, unmade transfer, or wipeout | Break the line. The failed move scores zero. |
| Clean exit at the true end of an available ride | Complete the line; do not require a compulsory final air. |

Retained points treatment: made moves remain banked, while an unbanked **connection bonus** is lost on a line reset. Reset clears the active chain/multiplier and pending bonus, not the ride or earlier banked moves. A broken link is not automatically a wipeout, nor proof that an otherwise recovered move is unmade; manoeuvre validation stays separate. An actually failed move scores zero. A controlled safe-shoulder exit can bank a shorter line, while staying committed risks the bonus for more links; a natural fat/waiting section is not an automatic cash-out. Contest judging remains separate: the failed finish affects continuity/completion, and an early arcade cash-out cannot satisfy the completed-wave requirement for 8+.

### Landing boundary: maximum 15-degree leeway

The user allows up to **15 degrees toward the breaking foam beyond straight down the face**, perpendicular to the local crest. Straight down the face and angles toward the open shoulder remain eligible. Exactly 15 degrees of adverse angle is allowed; anything greater resets the line. This is a user-selected game tolerance, not a measured real-world rule. Express the boundary relative to the receiving wave's local crest/open-shoulder direction, not screen-left/right or an absolute world axis, so lefts, rights and curved/alternate lines behave consistently.

Using a signed local angle with zero straight down the face and positive toward the open shoulder, the adverse-angle cutoff is -15 degrees (inclusive). Future regression cases: 0, -14.9 and -15 degrees pass the angle gate; -15.1 degrees resets, mirrored for both wave directions. This leeway applies only to the landing-flow gate; it is not a new wobble allowance, stall exemption, automatic catch or steering correction.

For implementation review, inspect both actual travel and board heading relative to the receiving face: a cosmetically nose-forward board sliding backward must not pass. Exact projection, support-contact sampling and alignment tolerance need approved positive/negative replay examples before coding the gate. Passing the direction check alone never replaces the required physical catch, control and ride-out.

### Continuous does not mean rigid

Smoothly tightening or opening an arc is still one line. Meaningful wobble/re-carving during the committed move breaks it; calibrated stick noise or numerical contact jitter must not masquerade as that mistake. Planned transitions into a new manoeuvre, including a legitimate cutback/roundhouse, must be distinguished from redrawing an unfinished turn. These are recognition requirements, not a grace period that restores a visibly broken line.

User's expert example: **takeoff → one-line bottom turn → big air → clean flowing landing → big bottom turn → backflip air → big bottom turn → barrel → big bottom turn → 360 Indy → controlled ride-out**. Repeated setup bottom turns are legitimate connectors, not repetition penalties or free multiplier steps. The example is an optional player-created line, not a compulsory recipe.

Not yet settled: line bonus weights/cap, safe-bank detection, measurable wobble/redraw thresholds, and support-contact/travel-versus-heading sampling details. The landing-flow leeway is fixed at 15 degrees maximum. No universal countdown, pump-to-link requirement or all-points-at-risk policy is authorized by this update. Feedback must distinguish `LINE REDRAWN`, `STALL DURING TURN` and `LANDING AGAINST FLOW` so a reset is explainable.

## What Surf's Up teaches us

Source: Ubisoft's original PC manual, hosted in an archive: [Surf's Up manual](https://oldgamesdownload.com/wp-content/uploads/Surfs_Up_Manual_Win_EN_OldGamesDownload.com_.pdf), printed pages 12–14 and 18.

Documented rules: working across the wave gains speed; tricks earn energy; Stoke mode allows enhanced aerials; current trick points bank on a successful landing; collectible objects provide ×2/×3/×5 bonuses. The manual does not establish a continuous, section-to-section surfing link rule.

Our adaptation, not a claim about that game: move the reward opportunity into the water itself. The apex replaces a collectible, execution replaces a one-button permission, and a controlled exit connects to the next section. Keep the readable build-up/payoff and pending-versus-banked distinction. Do not import rails, rocks, tree grinds or obstacle smashing.

This is a manual-based mechanics comparison. The earlier YouTube segment was not newly watched in this pass; the tool could not fetch that page.

## User's new idea: split swells and secret wave lines

The user described mixed swells and reef features producing a choice between a lower wave and another line behind the lip, sometimes heading on a different tangent along the reef. Some unlocked boards could grant a special vision that reveals these routes and exceptional opportunities.

Preserve that specific idea:

1. A seeded encounter can fork into two physically present, moving ridges. The upper route is not a painted arrow or an invisible bonus trigger.
2. A **reef-vision board** can briefly reveal interference creases, alternate ridges and likely reconnection zones. Name/effect/duration are provisional. It reveals a route; it does not create a wave or guarantee its success.
3. Show the fork early enough to choose: subtle crossed swell lines, an accelerating shoulder, a feathering upper lip or a locally standing reef wedge. The special board amplifies clues that experts can learn to read without it.
4. Lower path: often a more forgiving line with turns and speed retention. Upper path: a more demanding transfer, fast runner, rare barrel or apex air. Neither should be universally best.
5. Once committed, the player must preserve speed, hit the moving landing/support surface and either rejoin or finish the branch cleanly. Missing the transfer breaks the line; a teleport cannot rescue it.
6. Unlock through discovering/finishing meaningful routes, not a purchased stat advantage. Ranked fairness still needs an explicit policy: equal equipment, separate equipment classes, or another agreed rule.

Possible memorable sequence: power carve → pump into a split → transfer behind the main lip → brief hidden runner → super-air wedge → land onto the lower wall → finishing barrel. This is a design example, not existing playable content.

## Technical proof before building a catalogue of secrets

The current wave has one along-crest coordinate and a folded cross-section. Profiles change that surface's character; they do **not** create independent swell branches. Build one synthetic two-route encounter first:

- A shared branch graph with separate centreline/tangent, travel clock, profile and seeded swell phase for each ridge.
- Render and contact sampling from the same branch state; label active support explicitly rather than choosing a visually hidden nearest face.
- A real airborne or supported transfer, with collision against both possible receiving faces; keep the player's world velocity through transfer.
- Camera framing of the choice and receiving wall, then a smooth change of follow tangent.
- Deterministic tests for successful transfer, missed transfer, alternate lower route, mirrored direction, pause/restart and reseeding.

Success criterion: two visibly different, physically reachable paths and a choice the player can explain. No authentic-break claim until the user's local knowledge/reference supports that particular split.

## Order

1. Finish the super-air proof and human timing/landing test.
2. Settle the linked-move reward/failure policy.
3. Prove one branching-wave transfer and its ordinary visual clues.
4. Add a reef-vision board as an unlockable discovery tool.
5. Expand routes and contest/equipment rules only after the above is playable.
