# Cloudbreak / J-Bay: first playable behaviour pass

2026-09-10. User-authored section descriptions, not surveyed bathymetry or verified geographic reconstruction. No new purchased/downloaded assets.

## Source brief

| Break | Progress | User's intended character |
| --- | --- | --- |
| Cloudbreak, left | −40–0% | Second reef on 12 ft+ surfer-sized waves. User clarified this as about 4–5 m on this game's scale. Use 4.5 m as a provisional deeper-start threshold, not a real-world conversion. |
| Cloudbreak | 0–25% | Standard takeoff; occasional immediate tube, usually speed-turn down the line. |
| Cloudbreak | 25–50% | Slows for one or two bigger turns. |
| Cloudbreak | 50–75/90% | Main square barrel; two long tubes or one very long connected tube. |
| Cloudbreak | 90–100% | One or two closing turns before very shallow reef. |
| J-Bay, right | −20–0% | Deeper runner takeoff for an extra turn/floater or two. |
| J-Bay | 0–35% | Slower open wall: 3–4 turns, roundhouse, floaters, airs. |
| J-Bay | 35–70% | Shallower/hollower linking section: tubes, bigger turns and floaters. |
| J-Bay | 70–100% | Fast long walls and narrow almond tubes, occasional wider openings, final large closeout. |

Cloudbreak scenery brief retained for a later art pass: shallow clear reef, Tavarua, Namotu and mainland Fiji background. Those landmarks are not built in this pass. J-Bay terrain/reference placement remains to be supplied/researched.

## Implemented system

- Break selector alongside the wave controls: original laboratory / Cloudbreak left / J-Bay right. Direction follows the named break; selecting the opposite hand switches the named profile. Stance remains independently selectable.
- Progress is along-wave distance relative to the standard takeoff, not elapsed time or the surfer's height on the face. Negative starts keep their real negative percentage.
- Spatial section blends control face height, wall width/steepness, projection, hollowness, roof shape and peel speed. The existing folded surface drives rendering, board contact and body/lip contact.
- Peel position integrates the reciprocal spatial pace. A slower section does not suddenly shift the pocket backwards when its speed changes.
- Reproducible wave seeds choose takeoff tubes, connected/split main tubes, barrel exit between 75–90%, broad J-Bay openings, and modest size/pace variation. Initial odds are tuning choices, not measured occurrence rates. Restart preserves the wave; New wave variation changes its seed.
- Prototype lengths default to 360 m / 480 m, editable 150–550 m. These are pacing scaffolds, explicitly not measured break lengths. Percentage boundaries do not change when length changes.
- The section inspector pauses at a chosen percentage with the rider near the current pitching pocket. The normal start remains ahead of the pocket. Negative Cloudbreak start is disabled below 4.5 m; J-Bay permits −20%.
- Break/seed/start/length are reflected in the URL. This is not a complete new persistence system for all existing shape sliders.
- At 100%, a grounded, non-wiped-out live ride pauses. This is a prototype ride boundary, not a completed contest judging system. An ongoing aerial is allowed to return first.

## Animated opportunity cues

The user's additional requirement: the water should hint at an epic barrel or air wedge ahead.

- Barrel cues: broad localized draw-up with a higher crest, narrowed face and extra projection into the existing hollow section.
- Air cues: shorter localized crest, steeper face, slightly reduced throw and stronger fine feather spray. They are part of the collision/contact surface, not a visual-only ramp.
- Formation starts 38 m ahead of the moving peel, develops smoothly approaching the fold and fades behind it. Pause/scrub/replay reproduce the same cue. No per-frame random popping.
- Cloudbreak hints align with its main-barrel entrances and selected turning/finishing sections. J-Bay barrel hints align with the same seeded opening peaks used by its wave shape.
- A temporary camera anticipation shot includes an approaching apex, then returns to normal action shots. The behind-surfer barrel camera takes precedence.
- Fine lip VFX retain their existing pools; no new particle system or automatic launch/boost is added. Low-pitch open sections suppress premature impact billows.
- These are readable opportunities, not promises of a guaranteed tube, air or landing. The player must arrive on the correct line with sufficient speed and input timing.

## Follow-up: earned super air (implemented 2026-09-11)

Named-break air wedges now support a speed/position/release-gated super air, rail flames in flight and a provisional ×2 on that air only. Banking requires a clean landing followed by 0.75 seconds of controlled ride-out. See [SUPER-AIR-PASS.md](SUPER-AIR-PASS.md) for controls, tuning and verification. Linked moves, split-wave routes and unlockable reef vision remain [separate proposals](LINKED-LINES-AND-HIDDEN-ROUTES.md), not implemented systems.

## Boundaries / remaining work

- The custom 120 Hz constrained-face board solver is retained; this is art-directed arcade surfing, not a new hydrodynamic solver.
- No scenery/reef collision, measured coastline, contests/priority, new combo rules, pumping mechanic or special trick animations shipped here. Super-air flames and the single-air multiplier were added in the follow-up above.
- The inspector proves section differences; it does not prove real-world likeness or competitive difficulty. Human PS5 playtesting is still required for pace and warning distance.
- Profile-specific clean exits through a soft opening currently use the existing barrel-cover logic. Its scoring needs a dedicated follow-up before contest-quality two-tube judging.
- Very slow custom peel settings may make authored rides long; the timeline now extends to their actual profile duration.

## Verification

See `BREAK-PROFILE-QA.md` for exact automated/browser results and remaining failures. Original laboratory selection is retained as the comparison baseline.
