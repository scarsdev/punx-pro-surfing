# Paddle and takeoff first pass

## Design brief
Make the first decision on the wave matter. Hold Up/W to build paddle speed; steer with existing rails to angle the board; press Cross/Shift to commit to a pop-up. Approach, paddle, choose timing, plant feet, hold the line, ride, retry. A later entry close to the lip is rewarded with depth and a low planted line, especially at Teahupoo and Desert Point. Insufficient speed or premature presses give recoverable feedback; missing the closing window loses the wave. Triangle/R retries. Existing post-takeoff controls remain available.

## Core loop contract
Normal momentum starts use live input. Wave time advances throughout paddling and the 0.85-second pop-up. The actual peel-to-board gap sets the catch window; paddle speed and heading determine entry and carry into the solver. No automatic stand-up, frozen lip, or reset of time/position when feet plant. Paddle/pop-up do not score tricks. Holding the pop-up button cannot also load an aerial until released. Pause/focus loss stop input/time using the existing game clock. Named debug replays retain their direct riding starts.

## Encounter plan
All six breaks start with four seconds of swell lead-in. Teahupoo and Desert use a 22m to -3m catch window, with best timing near 5m ahead; other locations initially use 30m to -5m and 12m. Minimum paddle speed 2.3m/s; hold-input speed capped at 5.3m/s. Surface-constrained paddling and a bounded catch acceleration fit the existing moving-wave frame. These are provisional feel values, not measured surf physics. Free-ocean lineup positioning, selecting arbitrary set waves, duck-diving and detailed reef-impact consequences remain future work. No judging changes in this pass.

## Validation
Pure model tests cover inputs, early/slow recoveries, missed wave, late/deep transfer, animation timing, release gating and integration into the real ride solver. Browser checks cover prone/paddle, input-driven pop-up, transition and retry. Physical gamepad verification remains separate from keyboard/pointer verification.
