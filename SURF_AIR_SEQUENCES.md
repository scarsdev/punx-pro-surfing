# Super-air sequences

## Design brief

Earn a spectacular linked air by arriving at the wedge with speed, then spending
that finite flight time well. The skill is choosing whether to catch now or risk
another rotation/move. No new unlock currency, buttons, flame style, wave changes,
landing auto-completion, or general trick-speed increase in this slice.

## Core loop contract

Load Cross and hit the qualified super-air apex with speed → hold Square and a
left-stick direction to rotate → release in a catch band → finish the catch →
choose another special or grab while time remains → align, land and ride out.
An unmade catch at touchdown or a failed landing loses the unbanked air. A first
missed catch can still be saved by the last-chance return sweep below; the combo
does not break merely because the first timing input missed. Each flight produces
one score/rail-chain entry after the existing 0.75-second controlled ride-out.

## Encounter / practice plan

Existing Cloudbreak/J-Bay apex wedges remain the launch gate. Approach speed,
up-face direction, minimum compression, apex location and release timing still
matter. The fast practice starts further down the face to permit a real charge;
it never seeds charge, a super-air reward, catch, or landing.

The Four special airs panel now has rotation count, follow-up move, approach speed
and release-grade selectors. Standard approach is 12 m/s; fast is 24 m/s. These
are approach setup values, not promised takeoff speeds. High-speed examples
measured about 21.7 m/s at launch and roughly four seconds of flight on the default
named breaks. Slower triple rodeos run out of catch time and fail.

## Controls and state

- Backflip: Square + left stick down (keyboard hold/release 1).
- Rodeo: Square + left stick right (2).
- Christ: Square + left stick up (3); one extension, not repeat rotations.
- Shove-it: Square + left stick left (4); only the board spins.
- Hold through 360° to attempt a double, through 720° to attempt a triple.
  Release near 720° or 1080°. The meter resets to each next revolution with an
  explicit count and target; it does not treat the gap between windows as a make.
- After the 0.24-second catch, a fresh Square + direction press starts the next
  special. Holding a button through recovery does not queue it. Up to three
  caught specials per flight. A first missed catch can offer one re-catch per
  flight, without adding a move to this count.
- After a special catch, Circle alone gives Indy without extra spin. Circle +
  D-pad also selects grabs without yaw. Circle + analog left stick still steers
  yaw as before; it is not a neutral-landing shortcut. Release the grab before
  starting another special. A rejected press while gripping never queues a trick.
- New specials need 0.65 m clearance and at least 0.5 s predicted remaining time.
  That is a start guard, not a promise the chosen trick can finish. Risk feedback
  warns if the next catch window plus recovery exceeds predicted airtime.

All three rotational specials use the existing clean/sloppy/perfect widths at
each full revolution. No fourth window. Release locks both grade and rotation
count; recovery cannot promote a sloppy release to Perfect. Completed moves are
stored in chronological order. Grabs only enter the sequence after actual contact
qualifies, and repeating the same grab does not farm extra components.

## Physics and animation ownership

Custom fixed-step surf flight remains ballistic at 9.81 m/s² with swept moving-
face contact; no new engine or collider layer. Normal lip lift is unchanged.
Qualified super airs preserve 1.22× base lift and add bounded speed/charge
projection above 12 m/s, capped at 19.5 m/s launch lift. Only takeoff calculates
this lift. Pressing, repeating or linking a trick never changes velocity or
extends the flight. The missed-face guard permits up to five seconds for a super
air; it does not delay an earlier physical touchdown.

Backflip releases its rail early on each cycle, then re-tucks for another.
Rodeo repeats continuous corked cycles. Shove-it rotates only the rendered board.
Caught layers restore exact neutral transforms before the next special/grab.
Animation tests cover cycle seams, mirrored stances, finite joints and restoration.

## Scoring and feedback

All caught components appear in the air name, e.g. `Super air · 360 shove-it + Indy`.
Double/triple specials earn 2.2×/3.6× their base trick value; the existing super-air
×2 applies once to the whole air, never once per component. Repeated rotations
are not ordinary yaw and are not counted a second time as manual air spin.
Final timing grade is the weakest special's grade. A Perfect first special cannot
hide a Sloppy second. The existing cheer fires per Perfect release only; none for
merely crossing an earlier red band while holding for another revolution.

## Last chance: immediate rebound

User refinement: this is an urgent second **click**, not a delayed reset needing
a new hold. A missed release immediately places the needle at the right end and
mirrors the catch bands to the left. On the next physics tick the needle travels
right-to-left automatically. A yellow-orange LAST CHANCE stamp sits above the
meter. Click Square (no direction required), or tap a trick number on keyboard,
in the return band to save the catch. There is no waiting/rearming stage.

The minimum return sweep is 0.48 s to its Perfect centre. An earlier, more
incomplete rotation needs a longer sweep so the pose can finish continuously.
Mermaid's Grace slows this sweep too. An offer requires enough predicted airtime
for the earliest return band plus the existing 0.24 s catch. It never changes
flight position, lift, gravity or the touchdown time. Only one offer per flight;
clicking outside its bands or letting it expire leaves the trick unmade.

The board finishes an under-rotation or unwinds an overshoot during the return,
without a pose snap. This saves the current attempt; it does not grant another
full trick/rotation or score a fumble. The successful second click locks its own
clean/sloppy/perfect grade and freezes the return needle. Landing and 0.75 s of
controlled ride-out still decide the score and combo; existing completed moves
and the live combo survive until an actual bail.

The Four special airs replay has a “Miss the first catch” checkbox for inspecting
the real input-driven rebound. It does not force a catch, landing or score.

HUD shows the current count/target, completed components and approximate time to
the face. The time is guidance only, not an automatic landing timer. Barrel advice
is hidden during an active special to prevent overlap. Pausing freezes the state.

## Verification

- Last-chance refinement: 24 dedicated checks, including all four specials on
  both breaks at 60/120 Hz, normal-air saves, instant reverse progression,
  mirrored bands, second-click grading, pause, no automatic catch, continuous
  pose, no lift change and combo preservation until actual touchdown failure.
  The combined aerial/scoring/combo/audio regression group passes 198 checks.

- Independent sequence suite: 74/74 tests. Literal boundaries at 720°/1080°;
  fresh input edges; history/cap; all three triples; linked specials; grab-first
  and special-first ordering; real DualSense input mapping; no extra yaw using
  Circle alone; underspeed and late/failed sequence losses; ordinary restrictions.
- Focused integration: 168/168 tests across sequence, timing, animations, audio,
  super-air physics, aerial flight and scoring. Real flights on both breaks at
  60/120 Hz; no forced catch, contact or score.
- Browser: fast Perfect triple rodeo landed and banked 9,100 after 0.75 s ride-out.
  Shove-it → Indy showed both chronological components, active grab, unbanked
  score and remaining-time/catch HUD, then banked 4,020 after controlled ride-out.
  No barrel-card overlap at 1430×800; no browser console errors.
- Wider run: 753/756 checks passed. Three reproduced failures are in the existing
  carve return, baseline motion comparison, and Node asynchronous V4-load tests.
  The same three were already recorded in `artifacts/hidden-path/VERIFICATION.md`.
  Those checks are not claimed as passing or fixed by this feature.

Browser validation is scripted replay of player inputs, not manual controller
playtesting or approval of every pose at game speed. No mobile control redesign.
