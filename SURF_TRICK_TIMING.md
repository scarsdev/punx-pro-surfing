# Square catch timing

Square + left stick still starts the special. Hold to rotate/extend and **release**
Square in the target. Keyboard 1–4 uses the same hold/release rule.
For double/triple windows and linked specials/grabs, see
[Super-air sequences](SURF_AIR_SEQUENCES.md). The same bands repeat around 720°
and 1080° on qualified super airs; ordinary airs retain the single window.

If the first release misses and enough airtime remains, LAST CHANCE immediately
rebounds the needle right-to-left with mirrored bands at the left. This time
**click Square** (no direction/hold required) to re-catch. The return sweep runs
automatically, saving the current attempt rather than scoring an extra trick.
The combo stays live until an actual bail. See the sequence document for the
one-offer-per-flight and physical airtime rules.

| Region | Rotating specials | Christ extension | Feedback |
| --- | --- | --- | --- |
| Early buffer | 320° up to 335° | 0.32 up to 0.38 seconds | SLOPPY; can catch |
| Original clean band | 335–385° except red centre | 0.38–0.54 seconds except centre | Normal clean catch |
| Narrow red centre | 356–364° | 0.448–0.472 seconds | PERFECT + one crowd cheer |
| Late buffer | Above 385° through 400° | Above 0.54 through 0.60 seconds | SLOPPY; can catch |
| Outside | Below 320° / above 400° fails | Below 0.32 fails; a longer held extension remains sloppy/catchable | No Perfect reward |

Boundaries adjoining the clean band belong to clean; red endpoints belong to
Perfect. The late Christ hold stays catchable because extension cannot over-rotate.
One exported ruleset controls both judging and painted meter bounds. Mermaid's
Grace slows progression only; it does not change the graded windows.

The release locks the grade and needle. Recovery cannot promote a sloppy catch
to Perfect when the board settles at 360°. The immediate shout describes timing,
not a completed move. Existing board catch, aligned landing and 0.75-second
controlled ride-out remain mandatory. Wipeout loses points. No new point multiplier
or penalty is attached to timing in this slice. Banked score stamps retain the grade.

## Audio mapping

| Source supplied by user | Runtime asset | Event / group |
| --- | --- | --- |
| 205-002-bank-0002-01-002b0047.mp3 | public/audio/actions/perfect-cheer-01.mp3 | Perfect release / trick effects |
| 206-003-bank-0003-01-002b0048.mp3 | public/audio/actions/perfect-cheer-02.mp3 | Perfect release / trick effects |
| 207-004-bank-0004-01-002b0049.mp3 | public/audio/actions/perfect-cheer-03.mp3 | Perfect release / trick effects |

Original MP3 bytes preserved. Durations: 2.913, 4.288, 2.856 seconds.
One separately seeded shuffle visits all three before refilling and never immediately
repeats. One cheer per successful Perfect-release edge, not per frame, catch,
touchdown, or banked popup. No cheer for clean/sloppy timing or merely holding
through the red target. Mute/zero effects volume/unavailable audio drops the event,
never queues stale rewards. Restart and wipeout stop the cheer. Hidden tabs suspend
audio; manual pause follows the existing action-effects rule (one-shot tails finish).
Other audio mappings and their volume controls are unchanged.

## Verification / review

- Focused tests cover exact and just-outside boundaries, nonfinite input, frozen
  release feedback, and painted band alignment.
- Real fixed-step approach/flight/catch/landing/scoring runs cover all four tricks,
  all four example grades, both breaks and 60/120 Hz (64 flights). Tests require
  ride-out and exactly one Perfect sound edge; a later failed landing scores zero.
- Audio tests cover shuffle, no repeated reward, variant assets, mute, visibility,
  reset, failure, unlock/load retry and disposal.
- In the laboratory, open Four special airs and choose Example release timing,
  then Watch selected trick. This is explicitly a scripted replay, not a player score.
  Development-only `qaNoGamepad=1` isolates a QA tab from physical controller activity
  in another tab. It is never persisted and is disabled in production builds.
- Main-game browser replay verified a Perfect catch, a single decoded/started cheer
  and a Perfect banked score after ride-out. Playback state is evidence of triggering,
  not a subjective final listening/mix approval.
