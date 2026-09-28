# Barrel speed controls

Grounded D-pad Down or left-stick back now requests a progressive stall independently of steering, crouch, power and rail grab. Keyboard Down / S matches it. D-pad Up or left-stick forward (keyboard Up / W) adds bounded exitward drive only while under barrel cover. Airborne D-pad directions retain aerial-grab selection.

Full stall input begins at 4% brake demand and builds smoothly toward 80% over 2.4 simulation seconds. Analog depth scales the demand. Release resets hold duration and rapidly clears braking, so the next press starts gently. Airborne and paused states cannot wind up a stall. Down supports the current face line immediately while the brake builds; deliberate rail steering remains available.

Forward input adds up to 3.8 m/s², tapering out near max(9, local peel speed × 1.35) m/s. It also feathers pigdog's automatic front-hand drag while preserving the rear rail grip. These are game tuning values, not measured surfing physics. There is no automatic pocket snap or forward drive outside cover.

Verification includes D-pad and analog mapping, combined crouch/grab input, hold/release curves, frame-rate tolerance, pocket entry/exit and the Teahupoʻo seed-2 pigdog drive fixture. The input-only secret-wave preview uses the shared stall curve to keep its existing demonstration working.

## Committed reef line — Teahupoʻo / Desert Point

The angled takeoff settles toward a low-middle barrel line before the lip covers the rider. Neutral or very light rail pressure holds that chosen face height; a deliberate turn (35% rail or more), power turn or aerial releases the help immediately. On release, a usable new line can settle again. Desert Point retains face support through its open turn windows, with momentum matching fading as the tube opens.

Neutral travel eases toward the actual moving lip, including spatial peel-speed changes. Down still progressively scrubs speed, a wet hand still brakes, and Up drives out. The assistance cannot accelerate against a brake, and it stops matching the pocket after a clean exit until the rider encounters cover again. It does not remove real lip/foamball failure or award scores.

These two starts preserve the selected takeoff position but phase the lip four metres behind it (previously sixteen), so cover arrives during the committed entry. Their staged paddle animation holds the wave phase until the feet plant; the normal ride clock then advances. This is still a staged entry, not a paddling simulation.

Implementation is bounded arcade acceleration and directional damping in the existing 120 Hz contact solver, not measured water momentum or new reef geometry. Thirty, sixty and 120 Hz fixtures cover entry, line hold, turn release, stall, drive and clean exit. Physical controller feel remains a user playtest.
