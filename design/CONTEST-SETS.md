# Live contest sets

## Design brief
Keep surfing your wave while the real heat opponent rides a separate wave behind you. The pressure comes from visible performances and their eventual judge scores. Turns, barrels, an Indy 540, landing and wipeout use a seeded choreography. This is an authored CPU ride, not an autonomous copy of the player's control solver or a claim about an actual athlete's ability.

## Core loop
The player draws their line and banks maneuvers while the rival takes set waves. The same rival maneuver plan drives the rendered performance and the judge cards. A landed air must finish before it counts; a failed landing does not score and ends the visible ride. The opponent score reaches the standings at the end of that wave. Both clocks pause with the game; player restarts do not restart the opponent schedule.

## Encounter plan
Use the existing deterministic 2–4-wave set generator: related wave heights and periods, lulls between groups, three visible crests maximum. Only actual heat opponents get an active surfer and name label. Waves have independent profile seeds and lifecycle phases. Teahupoo features a short barrel ride; longer breaks alternate air and barrel sequences between turns. Actual multi-wave paddling/catching and priority remain in the separate lineup prototype; the player's current wave and controls are preserved here.

The scene uses 128×70 grids and non-transmissive water for background crests. Rival characters reuse the authored rider, grab and wipeout rendering. Shared set-water geometry and one actor per opponent avoid a new full-resolution player scene for every wave. Background placement is rebased with the player's wave scene on restart; it is not a persistent world ocean simulation. Debug/contest provides a deterministic review with time seek, break selection and pause.

For readable contest pressure, background pockets track the current scrolling camera scene along the crest, with the rival staged sixteen metres ahead of the player’s focus on a separate offshore wave. Set arrival times, independent breaking phases, wave heights and shoreward spacing remain distinct. This is an intentional presentation approximation; it does not claim persistent geospatial or collision-accurate wave lanes.

Heat eligibility is now independent of finish-cinematic availability. All six registered breaks can run a head-to-head heat; the four newer breaks use a compact judged-wave / next-wave handoff until their location-specific judging cutscenes are authored. All six locations transition directly to judging/results: no paddle-in, ride-to-shore or beach-arrival sequence. Cloudbreak and J-Bay cut straight to the planted surfer and judges. This is the presentation rule for every future venue.

## Restart and sheet clearance
Set placement uses heat time for approach and the current player wave for world origin. Whole-sheet offshore/shoreward bounds maintain at least ten metres of clear water from the player's wave and between neighbouring set waves, while retaining arrival-based spacing when wider. The rival and their sheet share one placement. Player age is never subtracted from set arrival time; restarting or slow motion cannot pull an old set through the player. Geometry slots refresh immediately when their wave IDs change, including transitions inside the normal 24 Hz mesh update interval.

The review now includes the primary wave and surfer, a player-wave restart button independent of the heat clock, a player/rival camera toggle and a minimum water-gap readout. Clearance is a presentation safeguard for the existing staged ocean; free wave selection and persistent world simulation remain separate work.
