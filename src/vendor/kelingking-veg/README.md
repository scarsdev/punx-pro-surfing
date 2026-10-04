Plant growers from "kelingking" by Samnang Aing (MIT, see LICENSE):
https://github.com/Sam1983Aing/kelingking  src/veg/grow/{core,leaves,species}.js, unmodified.

Also src/veg/impostor-common.js (unmodified) and src/veg/impostor-bake-rt.js (only its import of
`./grow/leaves.js` changed to `./leaves.js`): the impostor baker. The foliage lighting of
src/veg/foliage-glsl.js and plant-material.js is ported into src/coast-light.ts and
src/coast-impostors.ts.
