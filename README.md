# Breakwater — wave laboratory

Original Three.js prototype. Run `npm install`, then `npm run dev` from this directory. Open the local address printed in the terminal. `npm run build` validates TypeScript and creates `dist/`; `npm test` runs geometry tests.

Drag to orbit, scroll to zoom. Use the panel to adjust height, steepness, lip projection, thickness and peel speed. Compare Water, Plain shading and Wireframe. Space pauses; R resets shape and simulation time. Playback automatically restarts after the break travels off the patch. Camera and display choices survive Reset.

The 1.8 m orange mannequin is only a scale reference. This is an authored wave-shape model, not fluid simulation or surfer physics. The sky is procedural; photographic sky mapping is a later pass. Foam is a placeholder particle approximation. Extreme shapes still require visual and intersection testing.

Next acceptance gate: user review of face curvature, lip shape and wave-to-human scale before adding rider mechanics or investing in final water materials.
