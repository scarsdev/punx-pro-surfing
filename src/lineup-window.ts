import * as THREE from 'three';

/** The beach cameras' clear window (the player, Oct 13: from the beach, the set's waves rolling in between the
 * camera and the rider "need to be there but not affect" the view: you must see the surfer you control). Those
 * waves stay drawn as ghosts (LINEUP_GHOST); through a soft circle round the rider on screen, anything of theirs
 * nearer the camera than the rider is cleared, so the rider and the face round him read cleanly while the rest
 * of each wave still shows. Sized to `metres` round him at his distance, as a share of the frame's height
 * within [min, max]; clear inside `inner` of its radius (`clear`: what is left of the ghost there), easing out
 * to the edge; centred `lift` m above the board, on his body. */
export const LINEUP_WINDOW={metres:7,min:.2,max:.4,inner:.15,clear:.05,lift:.8};

/** The window's uniforms, shared by the set's water and its whitewater: (centre x, y in NDC, radius in NDC
 * height units, the rider's depth from the camera, m; radius 0: off), the frame's aspect and the camera's
 * projection (its own name: three declares projectionMatrix in a transmitting fragment already). */
export const createLineupWindow=()=>({ghostWindow:{value:new THREE.Vector4()},ghostAspect:{value:1},ghostProjection:{value:new THREE.Matrix4()}});
export type LineupWindow=ReturnType<typeof createLineupWindow>;

/** GLSL: how much of a fragment at clip-space ndc and view depth is left (1 outside the window). */
export const LINEUP_WINDOW_GLSL=`uniform vec4 ghostWindow;uniform float ghostAspect;uniform mat4 ghostProjection;
float ghostWindowAlpha(vec2 ndc,float depth){
 if(ghostWindow.z<=0.||depth>=ghostWindow.w)return 1.;
 float d=length(vec2((ndc.x-ghostWindow.x)*ghostAspect,ndc.y-ghostWindow.y))/ghostWindow.z;
 return mix(${LINEUP_WINDOW.clear.toFixed(3)},1.,smoothstep(${LINEUP_WINDOW.inner.toFixed(3)},1.,d));
}
`;

const centre=new THREE.Vector3(),view=new THREE.Vector3();
/** Aim the window at the rider (world position of the board) for this camera, or close it. No allocation. */
export function aimLineupWindow(w:LineupWindow,camera:THREE.PerspectiveCamera,rider:THREE.Vector3|null){
 const out=w.ghostWindow.value;
 if(!rider){out.z=0;return;}
 centre.copy(rider);centre.y+=LINEUP_WINDOW.lift;
 camera.updateMatrixWorld(); // (this frame's view: the render would update it after)
 view.copy(centre).applyMatrix4(camera.matrixWorldInverse);
 const depth=-view.z;if(!(depth>.5)){out.z=0;return;}
 centre.project(camera);
 // NDC height per metre at his distance: 1 / (depth tan(fov / 2)).
 const perMetre=1/(depth*Math.tan(THREE.MathUtils.degToRad(camera.fov)/2));
 const radius=THREE.MathUtils.clamp(LINEUP_WINDOW.metres*perMetre,2*LINEUP_WINDOW.min,2*LINEUP_WINDOW.max);
 out.set(centre.x,centre.y,radius,depth);w.ghostAspect.value=camera.aspect;w.ghostProjection.value.copy(camera.projectionMatrix);
}
