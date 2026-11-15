# Known issues awaiting a design decision

These tests are marked `todo` in `npm test`: they still run and report, but they do not
fail the suite. Each one needs a gameplay/tuning call from the owner rather than a code fix.
Remove the `todo` option from the test once the issue is decided. Recorded 28 Sep 2026.

## KI-1 Oval-barrel air carry margin (Teahupoʻo, Skeleton Bay)
`surf-air-carry.test.ts` wants a straight-up air to stay more than 4.5 m ahead of the peel.
It gets 4.42 m (Teahupoʻo) and 3.90 m (Skeleton Bay).
- **Cause:** ux-takeoff-barrels (26 Sep) removed a kink in the oval barrel's crest line. At
  the launch point the face now leans slightly back, so a vertical launch drifts backwards
  (about 1.5–1.8 m/s). Carry recovers to about 6 m ahead by touchdown, but its capped
  acceleration lets the gap dip in the first 0.5 s.
- **Options:** accept the smaller gap on oval breaks (fix the test's launch or lower the
  margin), or let carry cancel backward launch drift faster.

## KI-2 Linked carves at 3.3 Square force
`surf-face-response.test.ts`: "three sustained bottom/face cycles…" and "Snapper seed 1 length 700…"
need about 70 m of forward travel with no backward movement. The best result found is about 60 m.
- **Cause:** the stronger 13 Sep face-turn tune (`POWER_CARVE_FORCE_BANK` 3.3). The 13 Sep notes
  already flagged linked-carve carry as a tuning concern.
- **Options:** retune carry after linked carves, or rewrite these tests around the arc meter.

## KI-3 Slower peel leaves the pocket behind
`surf-turn-feel.test.ts` (V4 pocket), `surf-projection.test.ts`, and one of 12 cases in
`surf-carve-return.test.ts`.
- **Cause:** wave-pacing (21 Sep) slowed the shared peel from 10.5 to 5 m/s. Riders now end
  up 27–46 m ahead of the breaking section (limits 20.7–24 m).
- **Gameplay effect:** linked turns and scripted lines outrun the pocket, and an overheld carve
  can go a long way back into the whitewater without consequence.
- **Options:** accept this and update the limits, or bring the peel pace or pocket pull back up.

## KI-4 Hidden-wave practice starts inside the tube (Skeleton Bay, Temae, Beran Island, Waimea, Nias, G-Land, Desert Point, Angourie, Sunset)
`surf-hidden-path.test.ts`: "skeleton-bay: lip air in…", and "5m parent…" for skeleton-bay and temae.
Beran Island fails both since its peel became 40% faster (8 Oct 2026). Waimea fails "5m parent…" since its peel
became 40% faster too (9 Oct 2026: the foamball catches the scripted rider), and "lip air in…" since its
backdoor ledge's long barrel (line-sections.ts, 9 Oct 2026) runs over the practice's launch spot. Nias fails both since
its peel became twice as fast (21 Oct 2026), and G-Land since its went 1.5x (expert only, 21 Oct 2026). Desert Point fails
"5m parent…" (a sideways landing) since it became a grower, twice its takeoff size from 75% down the reef (22 Oct 2026). Angourie
fails "5m parent…" the same way since its crest turns evenly round the point into Point Beach (break-profile.ts
CREST_REFRACTION arc, 24 Oct 2026). Sunset fails "5m parent…" since its peel became real-speed, 1.85x (11 Nov
2026: no entry). (The hidden wave is switched off in
the game, `HIDDEN_WAVE.enabled=false`; these tests exercise its practice path only.)
- **Cause:** `hiddenPracticeSetup` starts the rider a fixed 3 s after the peel passes the entrance.
  At fast or hollow breaks the barrel reaches the launch point first. Holding launch under the
  roof disarms it, so no air happens. Starting 1–1.5 s earlier fixes both breaks, but it also
  changes timing at breaks that are close to the edge (Pipeline, Nias).
- **Options:** start earlier on fast/hollow breaks, move the hidden entrance out of the tube
  section, or accept that the player must get ahead of the tube first.

## KI-5 "Kiss" reward threshold became easier
`surf-mermaid-reward.test.ts` "a made move receives exactly 1000 extra once…".
- **Cause:** the 27 Sep scoring rescale multiplies points by roughly 1.46. A plain 360 on the
  secret wave now scores 3822 (it was 2625), which clears the 3000 kiss threshold.
- **Options:** raise the threshold to about 4370 to keep the old difficulty, or keep 3000 and
  test with a smaller move.

## KI-6 Legacy scripted carving controller
`surf-motion.test.ts` "comparison inputs…". The old assisted carving-test controller now peaks
at a face height of 0.2129, against a 0.215 minimum. It has failed since the 8–9 Sep wave
redesign. **Options:** retune its scripted inputs, accept the new range, or retire the harness.

## KI-7 Power pose barely misses its minimum on-screen time
`surf-power-clip.test.ts`. At full stick the loaded pose shows for 0.183 s against a 0.2 s
minimum: the 3.3 carve leaves the upper face at 0.617 s, and the pose takes 0.43 s to load.
**Options:** load the pose faster, or accept the shorter pose.

## KI-8 Beran Island's, Nias's, G-Land's and Waimea's fast peels outrun the air carry at first
`surf-air-carry.test.ts` "vertical air keeps pace with beran…" and "…with waimea". The user asked for Beran's
peel to be 40% faster ("really really fast", 8 Oct 2026), then Waimea's ("too slow for a huge big wave spot",
9 Oct 2026), then Beran's 25% more again (1.75x, 9 Oct 2026). A straight-up air off the face now dips to 2.5 m
ahead of the peel at Beran and 4.3 m at Waimea, against the test's 4.5 m. Nias's peel became twice as fast (user, 21 Oct
2026: "it needs to peel 2x as fast its a very fast wave irl"): 3.1 m. G-Land went 1.5x (user, 21 Oct 2026: "an expert only
location - make it similar to skeleton bay just a tad slower"): 4.4 m.
- **Cause:** carry adds down-line speed with capped acceleration (20 m/s², eased over 0.14 s). From a
  vertical launch it takes about half a second to match a peel this fast, and the curl gains on the rider
  meanwhile. The rider still lands in front of the curl.
- **Options:** accept a smaller margin at the fastest break (an air there is meant to be harder), or let
  the carry respond faster when the peel is fast (this would change every break's air feel).

## KI-9 Turning back down the line after the Circle cutback takes longer
`surf-cutback.test.ts` "the turn back down the line is as quick as it was from mid-face". The player
asked (12 Oct 2026) for the Circle cutback to match ~/Downloads/FS tube to cutback.mp4: one big
carve from the top of the face down to about a third of the way up it, at the clip's ~7 m/s, not
the old hairpin along the top. Handed back there, a full rail back down the line takes 1.29-1.31 s
to point down the line, against the old 1.1 s from mid-face at ~10 m/s. It still bites (the landing
snap) and makes it from the closest start the cutback allows (which grew from 15 m to 18.5 m ahead of
the curl on the default wave, minLead 2 -> 2.7 s).
- **Cause:** speed. At the hand-off the carve is at ~6.7 m/s; the turn back reaches 1.12 s if the
  carve runs at 9 m/s, but then the arc carves down to 0.14 of the face, nearly off the bottom.
- **Options:** accept the slower turn back (the clip's rider also comes out of the turn slow and
  drives into the foam); let the speed come back faster after the arc; or carve faster and shallower
  than the clip.

## KI-10 Hidden-wave transfers into Teahupoʻo's bending West Bowl
`surf-hidden-path.test.ts`: "teahupoo: lip air in…" and "teahupoo: 5m parent…" since Teahupoʻo's crest bends round
through its last 200 m (crest-bend.ts, 29 Oct 2026). Both pass with the bend switched off. (The hidden wave is
switched off in the game, `HIDDEN_WAVE.enabled=false`; these tests exercise its practice path only.)
- **Cause:** the secret wave never bends, and its transfer and return airs are solved against a straight parent;
  the return lands into the parent where it has turned and its cross-sections stand stretched along z.
- **Fix when the hidden wave returns:** solve the return arc against the bent parent (its crest frame,
  travellingWaveColumn bend/stretch), or keep the practice up the point of the bend.

## Other gameplay observations from the test repair (not failing)
- **Stick-back brakes hard:** since 27 Sep, pulling the stick diagonally back while turning
  applies the tail brake at once. This is easy to do by accident on an analog stick.
- **Holding launch through a tube exit:** launch stays disarmed until the button is released.
  Players who hold launch the whole time (for example with the accessibility "hold to launch"
  assist) get no air after a tube.
- **Grace in Auto catch:** Mermaid's Grace has no effect in the default Auto catch mode; it
  only helps players who use Manual catch.
- **Narrow ordinary-air window:** on the default wave, ordinary airs only clear the solid lip
  at launch headings of about 1.12 rad or more.
