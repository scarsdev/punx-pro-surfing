import {barrelDimensions,smooth,type WaveSettings} from './wave';

// Metres behind the pocket, not world X: handedness only mirrors the mesh.
// The falling sheet is clear; aeration builds AFTER the actual landing line.
export function barrelOpticsBounds(s:WaveSettings){
 const b=barrelDimensions(s);
 if(s.secret)return [b.contact+b.depth*.45,b.closure,b.closure+b.closureLength*.45] as const;
 return [b.contact,b.contact+Math.min(6,b.depth*.5),b.contact+Math.min(8,b.depth*.65)] as const;
}
export function barrelOptics(d:number,u:number,s:WaveSettings){
 const [contact,clearEnd,foamFull]=barrelOpticsBounds(s);
 const sheet=smooth(.275,.315,u)*(1-smooth(.69,.735,u));
 const body=smooth(.16,.25,u)*(1-smooth(.76,.87,u));
 return {
  clear:sheet*smooth(-14,-4,d)*(1-smooth(contact,clearEnd,d)),
  aerated:body*smooth(contact+.4,foamFull,d),
 };
}
export const barrelOpticsGLSL=`
vec2 barrelOptics(float d,float u,vec3 bounds){
 float sheet=smoothstep(.275,.315,u)*(1.-smoothstep(.69,.735,u));
 float body=smoothstep(.16,.25,u)*(1.-smoothstep(.76,.87,u));
 return vec2(sheet*smoothstep(-14.,-4.,d)*(1.-smoothstep(bounds.x,bounds.y,d)),
             body*smoothstep(bounds.x+.4,bounds.z,d));
}
`;
