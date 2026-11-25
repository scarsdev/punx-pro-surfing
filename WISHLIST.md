# Wishlist

Ideas for a future version. Nothing here is scheduled or started.

## Judges' tower: watch other players surf a break

*Added 25 Nov 2026.*

A game option to sit in the judges' tower and watch 5, 10 or 20 players surfing a break (Cloudbreak first).

**Approach: recorded rides, not live.** Players' rides are uploaded as replay tapes, and the tower view plays a batch of
them back on the set waves with names and scores. Truly live viewing (a connection per player, a relay server, wave
sync, lag) is much harder and the tower would usually be empty; skip it.

**What exists already:** every ride is saved as a compact tape for the replay editor; Cloudbreak and Teahupoʻo have
judging towers; the rest of the set is drawn at every break; the sales site runs on Cloudflare with a database.

**Work, in order:**
1. Prototype with no server: the tower camera at Cloudbreak playing back the player's own saved rides, one per set wave.
2. Several riders at once: more than one animated rider, each on their own wave of the set. One per wave keeps it
   manageable; 20 on screen needs simpler distant riders for weak machines.
3. Server: upload endpoint, tape storage per break, a "recent rides at this break" list, size checks and abuse limits.
4. Other breaks.

**Size:** a first version (one break, one surfer per wave) is a few days; polished across all breaks, about two weeks.

**Decide first:** uploading rides sends players' names and rides off their machine, so it needs an opt-in and a line in
the privacy policy.

## Server-side unlock records

*Added 25 Nov 2026.*

What a player has unlocked is saved in their own browser, so it can be edited there. Fine while unlocks are only earned.
If unlocks are ever sold separately, record purchases on the server against the licence key.
