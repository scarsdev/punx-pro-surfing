# Breakwater: reading the wave and earning the ride

Status: future design, saved 2026-09-10. No runtime changes or implementation approval are implied. User requirements below take precedence over earlier suggestions; proposed solutions still need prototype testing and user review.

Companions: [loop contract](GAMEPLAY-LOOP-CONTRACT.md) and [first encounter](GAMEPLAY-ENCOUNTER-PLAN.md). Earlier `artifacts/MOMENTUM-*` and `artifacts/aerial-design.md` describe historical implementation slices, not proof that this design exists.

## Design brief

Implementation note, 2026-09-11: the explicitly requested [special airs, revised fire and backside-turn pass](SPECIAL-AIRS-AND-BACKSIDE.md) is now a playable slice. The future design below is retained; this does not implement contests, unlocks, pumping mastery or connected-line judging.

Player promise: learn a recognisable real break, read an unfamiliar set, generate speed through your own line, and complete a committed ride that another player can respect.

Target feeling: anticipation, acceleration, commitment, narrowly maintained control, then the relief of actually riding away. Repetition should improve judgment and execution, not merely fill an unlock counter.

Primary verb: choose and execute a line through a changing wave. Secondary verbs: select a wave, load/release the board, pump, turn, stall, thread barrels, project, control an aerial, reconnect and recover.

Every 5-30 seconds: read the upcoming section, choose an approach, spend or gain speed, execute a manoeuvre, and use its exit to set up the next section. Across 1-5 minutes: learn the conditions, compare a completed ride with an unfinished one, and decide whether the next set offers the opportunity needed.

Success changes the line available, validates manoeuvres and contributes to a completed ride. Failure invalidates the failed move, interrupts the connection, affects the wave result and exposes a specific correctable mistake. In practice, retry quickly; in a future heat, the wave/time/priority cost remains real.

Expertise is visible in section choice, purposeful transitions, pressure timing, varied execution, speed retention and controlled finishes. The camera, wave shape, body motion, water sound and optional supported rumble must explain those decisions without hiding the next section.

Non-goals for this design pass: implementing controls, four special tricks, a contest engine, authentic named breaks, multiplayer, new assets or a progression economy. No new claim of realism or superiority over released games is established by this document.

## User requirements to retain

- Make famous real breaks recognisable in how they surf as well as how they look; the ambition is substantially better location fidelity than the reference games.
- A combo-linking system is mandatory. Its exact method is not settled.
- Add forceful Andy Irons-style speed pumping to connect sections, with the traversal usefulness of pushing in THPS but surf-specific motion and mechanics.
- Advanced tricks must have a demanding learning curve. Selecting a trick with L2 plus a direction is not sufficient evidence of skill.
- Contest scores of 8 or more require a completed wave under this game's proposed rules. Completion alone is not sufficient for an excellent score.
- Risk, style, flow, variety and challenging wave selection matter. Repeated easy airs must not produce automatic excellent results.
- A failed final manoeuvre changes the result of the whole ride. Two good turns and a barrel do not excuse an unmade closeout air.
- An uncontrolled aerial landing does not count merely because the surfer touches the board or is later carried along by foam. It must be made and ridden out under control.
- Contest waves need substantial random variety, with wave selection and priority providing tactical decisions.
- Preserve earlier career/progression suggestions for later, but do not treat those conventional systems as the game's defining appeal.

## 1. Break identity must survive a change in conditions

Proposed model: a persistent break profile plus a changing condition profile. Break identity includes coastline scale, takeoff landmarks, reef/sand shape, channels, section order, where the bowl forms, and the paths between sections. Conditions include swell direction, period and energy, tide, wind and set structure. A new seed should vary a break without turning it into a completely unrelated wave.

Authenticity acceptance is two separate gates:

1. Visual/geographic: compare measured or explicitly estimated scale, shoreline and landmarks against appropriately usable references.
2. Surfing behaviour: compare takeoff position, travel distances/times, section sequence, barrel shape, linking possibilities and changes with conditions against footage and knowledgeable surfer feedback.

Start with one user-selected break. Record provenance, usage rights and uncertainty for source data; do not invent precise bathymetry or claim a full fluid simulation when the implementation is an authored approximation. Original assets and implementation remain required. A recognisable cliff behind the same generic wave is not enough.

Potential distinctive feature: local knowledge. A player learns where a particular swell line stands up and where a low or high approach works. That knowledge is held by the player, not sold as a hidden grip or speed upgrade.

## 2. Combos connect useful exits, not a countdown

2026-09-11 user correction: the surfing equivalent of a manual is **holding one continuous rail line**, not performing pumps. Link manoeuvres through their physical consequences: a carve's exit heading and retained speed create the next approach. Pumping remains an optional traversal technique, not the combo activation gesture. Full rules and the user-selected 15-degree landing leeway: [linked lines](LINKED-LINES-AND-HIDDEN-ROUTES.md).

User example: takeoff -> one-line bottom turn -> big air -> flowing landing -> big bottom turn -> backflip -> big bottom turn -> barrel -> big bottom turn -> 360 Indy -> controlled ride-out.

- Track completed manoeuvres, transition quality, section use, retained control and variety.
- Purposeful pumping, trimming and barrel stalling outside a committed turn can bridge manoeuvres if the rail line remains continuous. They do not generate endless free combo points.
- Wobbling and redrawing a committed turn/bottom-turn line resets the chain, even if the surfer recovers. Effective stall activation during either turn also resets it, even when accidental.
- Landing allows at most 15 degrees toward the foam beyond straight down the face, relative to the local wave. Exactly 15 degrees is allowed; greater adverse angle resets the chain. Later steering recovery cannot resurrect the broken chain. Physical catch/control/ride-out requirements still apply.
- Smooth arc adjustments and deliberate transitions between made moves are not wobble/redraw. Repeated setup bottom turns are valid connectors, not free multiplier steps or spam penalties.
- Do not break a line merely because the next legitimate section takes longer to reach than a global timer allows.
- Loss of control or missing the available connection breaks the link; do not secretly use a preferred prerecorded route as the only valid line.
- Speed is contextual: an intentional stall to fit a barrel outside a committed turn can be excellent flow. Maximum speed at every instant is not the objective. This does not exempt stall activation during a turn from the reset rule.
- Separate optional arcade combo points from contest judging. A long list of low-quality actions must not directly turn into a 9-point contest wave.

Potential distinctive feature: save a completed signature line with its wave seed, conditions and input replay. Another player can attempt the same opportunity, not just compare unrelated raw totals. Sharing and ghost infrastructure remain deferred.

## 3. Pumping is an active traversal skill

Proposed control experiment: use existing analogue R2 compression with left-stick line control. Load and release through the board's changing path; successful timing adds useful down-line carry from the wave. First prototype the response without changing the already working Cross launch, Square power turn, Circle grabs or L1/R1 wall drags.

- Timing follows the actual face/board motion, not a fixed music beat or a tap-rate counter.
- Rapid trigger spam, holding maximum pressure and pumping flat water must not create unlimited acceleration.
- A badly timed load should create drag or a lost connection, not a random wipeout roll.
- Distinguish compact acceleration pumps from more committed rail-to-rail loading by actual input and path; do not assume one fixed animation fits every speed or wave.
- Leg extension, hip travel, torso anticipation and arm counter-motion must visibly explain the force. No rigid vertical bouncing.
- Over-pumping can arrive too early and outrun a pocket; under-pumping can miss a section. This makes speed management a decision.

The existing boost remains unchanged by this design pass. Whether it is disabled in future competitive mastery rules is an explicit open decision; any assist setting must be consistent across a scored comparison.

## 4. A trick command requests an attempt, not a successful animation

Withdraw the previous idea that L2 plus a direction should automatically execute and recover a special. Preserve that mapping only as one possible intent selector. Exact expert controls are not approved.

Prototype a shared physical control vocabulary: line/approach, pressure/release, body rotation, extension/tuck, and board/feet recovery. The entry state and subsequent input determine the outcome. Do not manufacture difficulty with long arbitrary button passwords or invisible success percentages.

| Trick | Skill the proposed implementation must expose |
| --- | --- |
| Shove-it | Board rotation independent of the body, followed by a timed usable foot catch and ride-out. |
| Backflip | Appropriate projection, body rotation and opening in time to meet the landing surface. |
| Christ air | Earn airtime, visibly separate/extend, then deliberately recover the board and feet before contact. |
| Rodeo clown | Control a referenced off-axis body/board movement and recover orientation and support before landing. Exact choreography needs reference study. |

These are implementation intentions, not measured motion specifications. Source and review each trick's choreography before authoring it. An animation should not drag the trajectory, guarantee the catch or turn the rider and board into one rigid object.

Basic surfing should respond immediately. Expert actions should demand increasing precision. Assistance can help teaching/practice, but competition settings must be explicit and consistent. Do not silently make an expert trick easy by snapping it to a landing.

Progression may award access in Career later, but earning access must never substitute for learning execution. Initial control research should allow direct practice of the mechanic.

## 5. Judge what was actually made

Proposed manoeuvre states: attempt -> execution -> water contact -> controlled recovery -> validated. A failed contact cannot be reclassified as a completed air just because the surfer subsequently remounts or stands after belly-landing.

Validation considers plausible foot support, board alignment relative to the moving landing surface, stability and continued player-controlled travel. An impact followed immediately by a tumble is not a made aerial. Tune the confirmation interval and stability limits against actual motion; do not invent one universal speed or duration threshold in this document.

Separate an intentional controlled layback manoeuvre from falling on the torso after an air. Survival can continue the ride without retrospectively awarding the failed trick. A genuine controlled aerial recovery can count with lower execution quality than a clean landing.

Proposed contest contract:

- Failed manoeuvre: zero credit for that manoeuvre. Earlier completed manoeuvres remain evidence for the ride.
- Unfinished wave: affected continuity/completion assessment and a score below 8, per the user's game rule.
- Complete wave: eligible, not guaranteed, to receive 8 or more. Quality, section difficulty, variety and flow still decide the result.
- Completion means controlling the finish appropriate to the available ride, including the finishing manoeuvre and its ride-out. It is not simply surviving a countdown or kicking out early to protect a provisional 8.
- A naturally short but exceptional barrel can be a complete ride; do not force five manoeuvres or an air on a wave that offers neither.
- A giant uncontrolled air cannot beat controlled surfing by amplitude alone. Nor should wave size alone automatically determine the winner.

Use a condition-aware, auditable judge model rather than adding fixed trick prices. Finalise the wave at its end. During riding, show manoeuvre/connection feedback without claiming a provisional score is already banked. A post-wave explanation should name the decisive reasons rather than unexplained judge randomness.

Real-world distinction: the ISA's July 2026 shortboard criteria cover difficulty, combinations, variety and quality of execution, with emphasis varying by conditions; the 8-10 band describes excellence. That cited criteria section does not specify this game's universal completion cap. Keep the cap documented as our explicit design rule, not a verbatim real-world rule. Reference: [ISA July 2026 Rulebook, shortboarding criteria](https://isasurf.org/downloads/ISA_Rulebook_July_2026.pdf#page=46).

## 6. Random waves, readable opportunities

Proposed heat generator: sample sets from a seeded, break- and condition-constrained model. Correlate size, period, direction, section length, steepness and closure rather than rolling every parameter independently. Different waves offer different routes and risks; the biggest need not be the best choice.

Use a common evolving wave field for competitors. Seed plus input history must reproduce a heat for fairness checks. No personalised perfect waves, unseen opponent foreknowledge, rubber-band conditions or random success/failure rolls for an otherwise identical landing.

Priority creates a readable choice: take a runner now, or retain the opportunity to select a later set wave. Wave shape and swell lines offer clues, not a numerical future-score label. Exact priority acquisition, relinquishing, interference penalties, opponent behaviour and heat format require a separate approved rules design; none is implemented here.

Example tension: the player needs a strong score. A smaller wave offers a reliable connected line now; a larger set wave may offer a barrel and finishing ramp, but could shut down. The decision starts before takeoff, and continues as the wave reveals itself.

## Distinctive learning and replay candidates

- Practice can replay the exact missed section, starting before the decision that caused failure, with the same incoming speed and conditions. Optional slow replay shows an early release, an unreachable catch or a poor line. Competitive time/results cannot be rewound.
- Saved signature lines let players compare how they interpreted the same wave; a different good route is valid.
- A local-knowledge notebook can retain observations about a break under different conditions. It should record discovery, not grant a hidden physics buff.

These are proposals, not claims that no other game has ever used similar features.

## Earlier ideas retained for future implementation

All items remain a backlog, not authorised runtime work:

- Free Surf and unrestricted Practice; Career access/unlock policy remains open.
- Skill challenges for aerials, grab release, barrels and complete rides; no arbitrary repetition grind.
- Contest tour, named rivals, increasing difficulty and alternate event formats (barrel, aerial, complete-wave).
- Personal records, high-score targets, optional shared-condition replays/ghosts.
- Boards with transparent handling differences, outfits and new breaks as rewards.
- Progressive trick/combo challenges after the underlying execution is proven.
- A compact first career slice with one break, one rival and one earnable trick.
- The earlier three-wave contest idea is retained as an optional challenge format, not selected for the new random-set/priority heat concept.
- Generic timed multipliers, banking an arcade chain, flow/boost meters and one-special-per-air limits are unresolved proposals, not foundations to implement automatically.

## Next decision and gate

Recommended order: validate pump-driven section linking and honest contact/recovery first; then one expert trick; then small seeded wave variation and judging; then full contests/progression. Research one chosen real break in parallel as a separately scoped effort. See the encounter plan for what would count as evidence.
# Current implementation slice · 2026-09-10

The user selected varied Cloudbreak/J-Bay waves as the first build step. See [BREAK-PROFILES.md](BREAK-PROFILES.md) for the supplied percentage descriptions, provisional 4.5 m Cloudbreak second-reef threshold, seeded section system and animated opportunity cues. This supersedes the earlier undecided-break planning order. The 2026-09-11 follow-up implements apex-triggered super airs, flaming-board feedback and a single-air ×2 banked after controlled ride-out; see [SUPER-AIR-PASS.md](SUPER-AIR-PASS.md). The wider linked-line and contest systems remain unimplemented. The user's split-swell/reef-route and special vision-board idea is preserved in [LINKED-LINES-AND-HIDDEN-ROUTES.md](LINKED-LINES-AND-HIDDEN-ROUTES.md).
