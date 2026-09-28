# Four new breaks — first wave-profile pass

> Historical wave-profile pass. The subsequent [geographical backgrounds pass](GEOGRAPHICAL-BACKGROUNDS.md) adds all four coastlines and reefs; scenery-pending notes below describe the earlier state. Gameplay limitations still apply.

12 September 2026. Implemented in the existing wave-lab game at `/Users/spirit/Documents/Codex/2026-09-06/can/outputs/wave-lab`. Research and the future mechanics brief are in [NEW-BREAKS-RESEARCH.md](NEW-BREAKS-RESEARCH.md).

## Intent

Offer four different lines through a wave, using the existing Cloudbreak/J-Bay spatial-profile method. The player's immediate verbs remain rail steering, compression, power turns, existing rail grab and speed management. Each break should change the timing and line these actions require. New scenery and dedicated challenge rules are separate follow-ups.

**Current loop:** select a break and wave seed → start a ride → read the changing face and steer → bank existing turn/air/barrel scores → reach the distance boundary or wipe out → restart. New break completion currently means the existing grounded-distance boundary. It does not prove a successful takeoff or barrel exit.

## Implemented profiles

| Break / ID | Default game length | Authored first pass |
| --- | ---: | --- |
| Snapper Rocks / `snapper` | 420 m | Right. Fully hollow 0–10%, blend into an open wall over 10–14%, then expressive slower walls with zero, one or two seeded later hollow sections. Two optional air cues on open sections. |
| HT’s / `hts` | 240 m | Right. Sustained hollow reef line; seeded early increase in face height and projection suggests the double-up. Brief shoulders at 51% and 72% allow quick turns; increasing pace and closure at the end. |
| Desert Point / `desert-point` | 540 m | Left. Fast tubes separated by four or five seeded open windows; final 85–100% grows continuously to 1.35–2 times the earlier face height. Barrel approach cues follow the same authored positions. |
| Teahupoʻo / `teahupoo` | 120 m | Left. Short heavy slab with a broad projecting roof, entry face and final opening. Barrel cues only; no authored air wedges. |

Lengths, section timings not supplied by the user, odds and scalar intensities are tuning values. HT’s is half the default J-Bay length; Teahupoʻo is one-third default Cloudbreak. Editing either ride length later does not dynamically rescale the other break. Desert Point is longer than the default Cloudbreak. No geographic distance claim is intended.

The HT’s change is a smooth shape/intensity approximation. It is **not two independently simulated waves merging**, and it does not claim double physical energy. Snapper has no below-sea-level trough offset or takeoff rock geometry yet. Desert Point’s ankle-depth reef and wipeout penalty are not implemented. Teahupoʻo’s existing staged entry animation does not implement skill-based paddling.

## Integration

- A six-break registry supplies names, direction, per-break length bounds and supported deeper starts. The new profiles start at 0%; existing Cloudbreak −40% and J-Bay −20% starts remain available.
- Selector, URL loading, restart, seed variation, length input and percentage inspector accept all six IDs. Opposite-direction selection retains the existing Cloudbreak/J-Bay fallback; changing to a new break does not overwrite it with that fallback when its direction already agrees.
- Spatial changes still feed the same folded surface for rendering and contact. Peel travel integrates inverse pace so boundaries do not jump backwards. No new physics engine: retain the existing custom fixed-step 120 Hz face solver.
- The new profiles run as free-surf studies with ordinary maneuver scoring. Their contest controls and location finales are unavailable until authored. They stop at the grounded ride boundary and support restart.
- Cloudbreak/J-Bay retain their existing competitions and scenery. New profiles do not receive J-Bay scenery or a Fiji/J-Bay finale. The UI states that location scenery, rock/reef collision and special takeoffs are pending.
- Existing heat serialization recognizes all valid break IDs and venue text uses the shared registry, preventing silent mislabelling if those IDs appear in saved data. Dedicated competition balance for new locations is not shipped.

## Remaining work, ordered by dependency

1. Watch and measure complete reference rides and aerial references from the research queue. No new reference footage was visually inspected in this pass.
2. Human controller playtests: Snapper entry and release; HT’s shoulder opportunities; Desert Point's ability to complete 4–5 turns between tubes. A profile window alone does not establish an achievable maneuver.
3. Build Teahupoʻo’s paddle → commit/drop → rail hold → drive → turbulence → clean exit loop. Existing `surf-lineup.ts` and pump work should be inspected as prototypes before deciding what can be integrated. No new bindings assigned yet.
4. Author location scenery and shared seabed/rock collision. Inspect exact scale and position before assigning reef penalties. Wipeout costs remain unspecified; no currency, injury economy or unlock rule is invented.
5. Add location-specific completion/judging and exit scenes after gameplay acceptance. For Teahupoʻo, require a real clean barrel exit and controlled ride-out; the present distance boundary can be reached in flats recovery without earning the intended skill challenge.

More user wave details should update this brief and the corresponding profile, preserving the source-vs-tuning distinction.

## Verification

See [NEW-BREAKS-VERIFICATION.md](NEW-BREAKS-VERIFICATION.md). This is a first behavioral foundation, not finished location likeness or difficulty certification.
