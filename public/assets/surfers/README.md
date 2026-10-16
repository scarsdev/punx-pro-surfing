# Secret surfers' own models

The user's Tripo models for the secret surfers (`src/surf-roster.ts` `SECRET_SURFERS`; unlocked by cheat codes,
`src/secret-surfers.ts`). Originals are kept out of the repo in `artifacts/tripo-originals/`.

| File | Who | Tris | Rig |
|---|---|---|---|
| `fantasy-queen.glb` | Fantasy Queen | 20k | none: static, shown on the Select Surfer turntable (`model`) |

## Riding on her own body

Until a surfer has a rigged model she rides the game's own body in her look (`src/surfer-looks.ts` `SECRET_LOOKS`).
To put her own body on the wave:

1. In Tripo, select her model → **Rig** (left toolbar) → the humanoid / biped auto-rig.
2. **Export** → GLB with the skeleton (no animations needed: the game drives the joints).
3. Slim it in Blender to ~20-40k tris (the Decimate modifier keeps the skin weights) and save it here as
   `fantasy-queen-rigged.glb`.
4. Set `nativeModel:'/assets/surfers/fantasy-queen-rigged.glb'` on her profile in `src/surf-roster.ts`.

The game drives a rigged model through `src/surf-native-retarget.ts`, which looks for Tripo's humanoid joint names:
`pelvis`, `spine_01`–`spine_03`, `neck_01`, `Head`, `clavicle_l/r`, `upperarm_l/r`, `lowerarm_l/r`, `hand_l/r`,
`middle_01_l/r`, `thigh_l/r`, `calf_l/r`, `foot_l/r`, `ball_l/r`.
