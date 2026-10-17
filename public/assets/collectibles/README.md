# Collectibles

`collectibles.glb`: the pickups on the wave, built by `tools/collectibles/build_collectibles.py` (Blender, headless;
the command is in its header) and loaded by `src/collectibles.ts`. Each piece faces glTF +Z, centred, one unit tall.

| Node | What | From | In the game |
|---|---|---|---|
| `letter-C`, `letter-O`, `letter-M`, `letter-B` | C-O-M-B-O letters, bevelled polished gold | Barlow Black Italic (OFL), made in the build | the 2-MINUTE RUN's letters (`src/combo-letters.ts`) |
| `stat-coin` | ancient dragon coin | the user's Tripo model | stat points (`src/stat-points.ts`) |
| `vhs-tape` | VHS cassette | the user's Tripo model | secret tapes (`src/secret-tapes.ts`) |
| `ig-phone` (`phone-body`, `phone-screen`) | smartphone; the game draws the follower boost on `phone-screen` | made in the build (the Tripo phone came out sheared) | IG boosts (`src/social-status.ts`) |

Every piece gets a glow that follows its own outline (`outlineGlow`, src/collectibles.ts) and the studio reflections
its gold and chrome need. The Tripo originals are in `artifacts/tripo-originals/` (slimmed in Blender first: weld,
decimate, 1024 px textures).
