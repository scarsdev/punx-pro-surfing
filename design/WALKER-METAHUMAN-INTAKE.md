# Walker MetaHuman intake — 22 September 2026

User supplied `/Users/spirit/Downloads/walker.mhpkg` for evaluating a better surfer model. Original package untouched.

## Verified locally

The 1280.88 MiB package is a ZIP with five entries:

- `Walker.uasset`
- `Walker/Textures/T_MH_Walker_Source_Basecolor.uasset`
- `Walker/Textures/T_MH_Walker_Source_Normal.uasset`
- `Manifest.json`
- `FileList.json`

Manifest: asset type Character, editable character true, engine version 5.6, one character, no included clothing, no grooms, no preassembled LODs or physics. Unreal object path `/Game/EditableCharacters/Walker/Walker.Walker`.

No standalone FBX, GLB or ready-to-retarget skeleton is present. No Unreal Editor was found in standard application/shared locations or the Spotlight search. Blender is installed. The character has not been assembled, rendered or imported into the game, so its proportions, deformation and runtime cost remain unverified. An Unreal source package cannot be substituted for a GLB in the Three.js loader.

## Next concrete trial

1. Locate an existing Unreal installation or prepare an Unreal 5.7+ project on this Mac, with MetaHuman Creator Core Data and plugin. Version 5.7 introduced Creator support on macOS; package itself was authored in 5.6.
2. Import a working copy of Walker, inspect its body/face and assemble/export geometry and textures. Use a lean athletic silhouette and surf clothing; no need to change the game engine.
3. Convert an optimized body/head export to GLB with baked PBR textures and a manageable skeleton; avoid bringing Unreal facial RigLogic or strand hair into the browser trial.
4. Retarget onto the current action system in an isolated preview. Check feet, wrists/grabs, both stances, pre-spin wind-up, powered carve and landing transitions. Compare against the accepted surfer before switching the game default.
5. Measure render/animation cost at the same scene and graphics settings. A better mesh does not supply the surf choreography or cloth response automatically.

Official references inspected:
- [MetaHuman package verification](https://dev.epicgames.com/documentation/metahuman/verify-and-package-metahuman-assets-for-fab)
- [Creator setup and Core Data](https://dev.epicgames.com/documentation/metahuman/getting-started-with-metahuman-creator-in-unreal-engine)
- [Creator export tools](https://dev.epicgames.com/documentation/metahuman/metahuman-creator-export-tool-in-unreal-engine)
- [5.7 macOS support](https://www.metahuman.com/releases/metahuman-5-7-is-now-available)

No software installation, package upload, or game-default character replacement has been performed.
