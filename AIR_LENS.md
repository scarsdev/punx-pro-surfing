# Big-air lens

Height-driven, real-time thin-lens depth of field inspired by a 90 mm f/2.8 lens, anamorphic adapter and diffusion. This is an art-directed approximation, not optical tracing through a measured Leica lens prescription. Camera pose and field of view are unchanged.

- Ramps from 0.8 to 3.6 metres of aerial clearance; fades on landing. Wipeouts, menus, results and hidden-wave cinematics disable it. Pausing freezes the effect with the trick.
- Normal riding uses direct rendering, with no extra lens passes. Active airs use colour/depth, a skinned surfer-and-board mask, and a 32-tap oval aperture gather. Bright highlights receive subtle diffusion; masked surfer samples are excluded from background blur.
- Tuning: `src/air-lens-optics.ts`. A sharp depth band (at least 2.5 metres either side of the rider focus plane) eases into progressive background blur over tens of metres. The soft shoulder avoids a flat maximum-blur plateau; foreground softness is half as strong. Maximum radius is 22 pixels at 1920 pixels wide and scales with resolution. Tone mapping/output conversion happen once after filtering.
- Developer panel: Tests → Aerial & barrel practice → Super air → Inspect big-air lens. Freezes the real scripted air at its apex. Toggle Big-air lens for a same-frame comparison. Resume continues the landing. Append `airDof=0` to a URL for a disabled comparison.

Validation: production build and 26 focused optics/aerial/camera tests passed. Browser comparison at Cloudbreak's 11.9 m scripted air apex confirmed the surfer and board stay crisp while water softens; no shader errors. Existing wave-simulation CPU cost is separate from lens rendering cost.
