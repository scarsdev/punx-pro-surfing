import {Color,type ShaderMaterial} from 'three';
/** Shared tint for unlit water effects (wake, turn plume, spray, rail curls).
 * Their shaders output fixed foam colours, so without this they glow white at
 * sunset and by moonlight. Set from the lighting preset; white at midday. */
export const effectLight={value:new Color(1,1,1)};
/** The same light for the breaking wave's whitewater, spray and mist. Lifted a
 * little (per channel ^0.7) so the break stays the brightest thing on the water
 * at night, as moonlit foam is, while taking the light's hue. */
export const breakLight={value:new Color(1,1,1)};
export function setEffectLight(rgb:readonly number[],darkness:number){
 effectLight.value.fromArray(rgb).multiplyScalar(1-.45*darkness);
 const c=effectLight.value;breakLight.value.setRGB(c.r**.7,c.g**.7,c.b**.7);
}
/** Multiplies an effect shader's output by `light`, before tone mapping. */
export function followLight<T extends ShaderMaterial>(material:T,light:{value:Color}=breakLight){
 const at='#include <tonemapping_fragment>';
 if(!material.fragmentShader.includes(at))throw new Error('effect shader has no tone mapping include to light before');
 material.uniforms.effectLight=light;
 material.fragmentShader='uniform vec3 effectLight;\n'+material.fragmentShader.replace(at,'gl_FragColor.rgb*=effectLight;\n '+at);
 return material;
}
