import * as THREE from 'three';

// three's reversed depth buffer (WebGLRenderer reversedDepthBuffer, r187): the near plane is depth 1 and the far
// plane 0, through EXT_clip_control (without it three keeps the usual depth). Kept in a float depth texture, a
// far coast keeps its depth to centimetres where 24 bits gave ~0.6 m at 1 km (near .1, far 2000).

/** The scene depth textures' type: a 32-bit float (reversed depth's precision; Apple GPUs store 24 bits as one anyway). */
export const DEPTH_TEXTURE_TYPE=THREE.FloatType;

/** Metres from the camera of a perspective depth-buffer value; CPU twin of depthDistanceGLSL. */
export function depthDistance(depth:number,near:number,far:number,reversed=false){
 return reversed?near*far/(near+depth*(far-near)):near*far/(far-depth*(far-near));
}

/** GLSL `float name(float d)`: metres from the camera of a depth-buffer value, either way round (three defines
 * USE_REVERSED_DEPTH_BUFFER). Reversed it is written as such, never as 1.-d, which would throw the precision away. */
export function depthDistanceGLSL(name:string,near='near',far='far'){return `
float ${name}(float d){
#ifdef USE_REVERSED_DEPTH_BUFFER
 return ${near}*${far}/(${near}+d*(${far}-${near}));
#else
 return ${near}*${far}/(${far}-d*(${far}-${near}));
#endif
}
`;}

/** renderer.resetState(), keeping the reversed depth: three's state reset turns it off (r187), and every draw after it
 * then tests depth the usual way round against reversed projections (and compiles without the define). The reset
 * also forgets the depth clear, which turning it back on doesn't restore: it would clear to 1, the nearest, and
 * nothing would draw (water E's frame went black). */
export function resetRendererState(renderer:THREE.WebGLRenderer){
 renderer.resetState();
 if(renderer.capabilities?.reversedDepthBuffer){const depth=renderer.state.buffers.depth;depth.setReversed(true);depth.setClear(1);}
}
