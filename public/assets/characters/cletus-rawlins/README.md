# Anatomy pilot (Cletus Rawlins, the roster's first surfer)

Anatomical mesh and skin: MakeHuman Community / MPFB2, CC0 1.0.
Source: https://github.com/makehumancommunity/mpfb2
Skin, eyes, brows, teeth: https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html

The model was generated and fitted in Blender with a dedicated athletic body,
above-knee graphite boardshorts, a bald head and anatomical joint weights.
The face is the base mesh's own: nobody's likeness. In the game he wears the roster's hair, mullet and moustache
(`src/surfer-looks.ts`).

This asset currently drives him in **player select only**. Its native A-pose
skeleton must be retargeted before using the game's T-pose surfing clips.
Do not replace the gameplay model path directly: that causes visible deformation.

The editable Blender source and reproducible script are in the Breakwater workspace:
the anatomy pilot's folder under `artifacts/` (the `.blend` and `build-anatomy.py`).
