# Secret surfers' own models

The user's Tripo models for the secret surfers (`src/surf-roster.ts` `SECRET_SURFERS`; unlocked by cheat codes,
`src/secret-surfers.ts`). Originals are kept out of the repo in `artifacts/tripo-originals/`.

| File | Who | Tris | Rig |
|---|---|---|---|
| `fantasy-queen.glb` | Fantasy Queen | 20k | none: static, shown on the Select Surfer turntable (`model`) |
| `fantasy-queen-rigged.glb` | Fantasy Queen | 19.6k | Tripo UE5 Mannequin preset: her body on the wave (`nativeModel`) |

## A secret surfer's own body

In Tripo: select the model → **Rig** → **Humanoid**, skeleton preset **UE5 Mannequin** → **Auto-Rig** (over its polygon
limit it offers **Retopologize** first: ~30k triangles) → **Export** GLB with the skeleton, no animation, 2K textures.
Save it here and set `nativeModel` on the surfer's profile in `src/surf-roster.ts`. A rig of 20-40k triangles needs no
slimming.

`src/surf-native-retarget.ts` drives it from the game's own (unseen) body. It reads Tripo's ActorCore rig (the KS
body: `Hip`, `Waist`, `L_Upperarm`…) and its UE5 Mannequin rig (`pelvis`, `spine_01`–`03`, `neck_01`, `head`,
`clavicle_l`, `upperarm_l`, `lowerarm_l`, `hand_l` with fingers, `thigh_l`, `calf_l`, `foot_l`, `ball_l`…); an Unreal
rig is turned and sized to the driver from its own skeleton, and its palms set from its knuckles.
