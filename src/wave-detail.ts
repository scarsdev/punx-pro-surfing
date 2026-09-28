import type {BufferGeometry,BufferAttribute} from 'three';
/** Three's wireframe cache compares index versions, not attribute identity. */
export function setWaveDetailIndex(geometry:BufferGeometry,index:BufferAttribute){
 index.version=Math.max(geometry.index?.version??0,index.version)+1;
 geometry.setIndex(index);
}

/** Keep fine tessellation attached to the travelling pocket, including the lab. */
export function crestSampleX(i:number,nx:number,pocket:number){
 const t=i/nx;
 return pocket-4+(t<.15?-600+536*t/.15:t<.85?-64+160*(t-.15)/.7:96+504*(t-.85)/.15);
}
