# Secret surfers' own models

The user's Tripo models for the secret surfers (`src/surf-roster.ts` `SECRET_SURFERS`; unlocked by cheat codes,
`src/secret-surfers.ts`). Originals are kept out of the repo in `artifacts/tripo-originals/` (main wave-lab checkout).

| File | Who | Tris | Rig |
|---|---|---|---|
| `fantasy-queen.glb` | Fantasy Queen | 20k | none: static, shown on the Select Surfer turntable (`model`) |
| `fantasy-queen-rigged.glb` | Fantasy Queen | 19.6k | Tripo UE5 Mannequin preset: her body on the wave (`nativeModel`) |
| `jackal-princess.glb` | Jackal Princess | 24k (from 51k) | UE5 Mannequin |
| `crimson-knight.glb` | Crimson Knight | 22.6k | UE5 Mannequin (metal/roughness map re-saved as JPEG) |
| `cyber-monk.glb` | Cyber Monk | 24k (from 54k) | UE5 Mannequin |
| `lizard-king.glb` | Lizard King | 24k (from 42k) | Mixamo (his sword is skinned to his hand) |
| `varkor-bloomdaw.glb` | Varkor Bloomdaw | 19k | UE5 Mannequin, as exported (see below) |

The five of Oct 25 2026 have no static figure: their rigged model stands on the Select Surfer turntable too, on the
board in the roster's stance. Their portraits and cut-outs in `public/assets/versus/` are rendered from these models.

## Locked, except in development

They are locked like the Fantasy Queen (each has its own cheat code on the pause menu), but open to pick in a dev build:
`DEV_UNLOCK` and `DEV_UNLOCKED_SURFERS` at the top of `src/secret-surfers.ts` are the one switch. A production build
(`npm run build`, the friends site) never applies it. Set `DEV_UNLOCK` to `false` to lock them in dev too.

## A secret surfer's own body

In Tripo: select the model → **Rig** → **Humanoid**, skeleton preset **UE5 Mannequin** (or Mixamo) → **Auto-Rig**
(over its polygon limit it offers **Retopologize** first: ~30k triangles) → **Export** GLB with the skeleton, no
animation, 2K textures. Over ~26k triangles, slim it in headless Blender (weld, decimate, JPEG textures; the script is
`artifacts/tripo-originals/tools/slim_rigged.py`). Save it here and set `nativeModel` on the surfer's profile in
`src/surf-roster.ts`; `src/surf-native-unreal.test.ts` drives every secret surfer's rig through the game's clips.

`src/surf-native-retarget.ts` drives it from the game's own (unseen) body. It reads Tripo's ActorCore rig (the KS
body: `Hip`, `Waist`, `L_Upperarm`…), its UE5 Mannequin rig (`pelvis`, `spine_01`–`03`, `neck_01`, `head`,
`clavicle_l`, `upperarm_l`, `lowerarm_l`, `hand_l` with fingers, `thigh_l`, `calf_l`, `foot_l`, `ball_l`…) and its
Mixamo rig (`mixamorig:Hips`, `Spine`–`Spine2`, `LeftArm`, `LeftForeArm`, `LeftHand` with fingers, `LeftUpLeg`,
`LeftLeg`, `LeftFoot`, `LeftToeBase`…); such a rig is turned and sized to the driver from its own skeleton, and its
palms set from its knuckles.

Varkor Bloomdaw's auto-rig is off on his right leg: the right ankle joint sits away from the right foot's mesh, and the
foot's skin went to the shin's twist bone (`calf_twist_01_r`), so that foot turns with his shin. Moving the weights onto
the foot doesn't help (the foot is then out of the leg's reach); re-rigging him in Tripo is the fix.
