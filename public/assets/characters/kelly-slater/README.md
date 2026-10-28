# Kelly Slater anatomy pilot

Anatomical mesh and skin: MakeHuman Community / MPFB2, CC0 1.0.
Source: https://github.com/makehumancommunity/mpfb2
Skin, eyes, brows, teeth: https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html

The model was generated and fitted in Blender with a dedicated athletic body,
above-knee graphite boardshorts, a bald head and anatomical joint weights.
The face remains a provisional art-directed likeness, not a scan.

This asset currently drives Kelly in **player select only**. Its native A-pose
skeleton must be retargeted before using the game's T-pose surfing clips.
Do not replace the gameplay model path directly: that causes visible deformation.

The editable Blender source and reproducible script are in the Breakwater workspace:
`artifacts/kelly-pilot/kelly-anatomy.blend` and `build-anatomy.py`.

## Surfer physique (Oct 2026)

The upper-body revision (muscle dial at its maximum, deltoids and upper arms at
full muscle and then pushed out another 18-22%, wrists 24% fuller, a strong
V-taper) read as a superhero, not a surfer. The same build now uses athletic
dials: muscle .80, weight .42, deltoid .50, upper arm .60, forearm .52, V-taper
and shoulder spread .14, the hand sculpt cut to cap .04 / belly .06 and wrists
to .16. The face, skin, rig, weights and pose behaviour are unchanged. Build
script: `artifacts/kelly-pilot/surfer-physique/build.py` in the BreakwaterOPUS
workspace (the original `build-anatomy.py` with only those dials changed).
