import {Color} from 'three';
/** Shared tint for unlit water effects (wake, turn plume, spray, rail curls).
 * Their shaders output fixed foam colours, so without this they glow white at
 * sunset and by moonlight. Set from the lighting preset; white at midday. */
export const effectLight={value:new Color(1,1,1)};
