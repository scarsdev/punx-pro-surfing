import * as THREE from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Arcade toon kit for the stylized coasts (Sea of Thieves / Fortnite rather
 * than a picture book): hard three-tone cel bands with cool hue-shifted
 * shadows, a warm rim light, ink outlines (inverted hull, works on instanced
 * meshes) and chunky exaggerated tree, palm and rock shapes.
 */
const TOON_GLSL=`
 // Three hard bands from the lit result, shadows hue-shifted cool, warm rim.
 float tLight=dot(outgoingLight,vec3(.299,.587,.114))/max(dot(diffuseColor.rgb,vec3(.299,.587,.114)),.001);
 float band=tLight<.42?0.:tLight<.8?1.:2.;
 vec3 tShadow=diffuseColor.rgb*vec3(.42,.5,.82),tMid=diffuseColor.rgb*vec3(.8,.84,.96),tLit=diffuseColor.rgb*vec3(1.02,.99,.9);
 outgoingLight=band<.5?tShadow:band<1.5?tMid:tLit;
 float tRim=pow(1.-clamp(dot(normalize(vViewPosition),-normalize(normal))*-1.,0.,1.),3.5);
 outgoingLight+=vec3(1.,.86,.62)*tRim*.35*step(.5,band);
`;
/** A punchy arcade toon material (vertex colours supported). */
export function arcadeToon(opts:THREE.MeshToonMaterialParameters={},key='arcade'){
 // The bands are final colours: skip the scene's filmic tone mapping so the palette stays punchy.
 const m=new THREE.MeshToonMaterial({toneMapped:false,fog:false,...opts});
 m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',TOON_GLSL+'\n#include <opaque_fragment>');};
 m.customProgramCacheKey=()=>'arcade-toon-'+key;
 return m;
}
/** Patch an existing toon material (e.g. the terrain) with the arcade bands. */
export function arcadeToonPatch(m:THREE.Material){
 m.toneMapped=false;(m as THREE.Material&{fog?:boolean}).fog=false;
 const prev=m.onBeforeCompile;
 m.onBeforeCompile=(shader,r)=>{prev.call(m,shader,r);shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',TOON_GLSL+'\n#include <opaque_fragment>');};
 const key=m.customProgramCacheKey();m.customProgramCacheKey=()=>key+'|arcade';
}

/** Geometry with smooth, welded normals so an inverted hull has no corner gaps. */
export function outlineGeometry(g:THREE.BufferGeometry){
 const c=new THREE.BufferGeometry();c.setAttribute('position',g.attributes.position.clone());if(g.index)c.setIndex(g.index.clone());
 const w=mergeVertices(c,1e-4);w.computeVertexNormals();c.dispose();return w;
}
/** Ink outline material: back faces pushed out along the normal (object units). */
export function inkMaterial(width:number,color=0x16202c){
 const m=new THREE.MeshBasicMaterial({color,side:THREE.BackSide});
 m.onBeforeCompile=shader=>{shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\n transformed+=normalize(normal)*${width.toFixed(4)};`);};
 m.customProgramCacheKey=()=>'ink-'+width.toFixed(4);
 return m;
}
/** Add an ink hull to an (instanced) mesh, sharing its instance matrices. */
export function addInk(mesh:THREE.Mesh,width:number,geometries:THREE.BufferGeometry[],materials:THREE.Material[]){
 const g=outlineGeometry(mesh.geometry),m=inkMaterial(width);geometries.push(g);materials.push(m);
 let hull:THREE.Mesh;
 if(mesh instanceof THREE.InstancedMesh){const im=new THREE.InstancedMesh(g,m,mesh.count);im.instanceMatrix=mesh.instanceMatrix;hull=im;}
 else hull=new THREE.Mesh(g,m);
 hull.name=mesh.name+' ink';hull.frustumCulled=false;hull.position.copy(mesh.position);hull.quaternion.copy(mesh.quaternion);hull.scale.copy(mesh.scale);
 mesh.parent?.add(hull);return hull;
}

const tint=(g:THREE.BufferGeometry,c:number)=>{const col=new THREE.Color(c),a=new Float32Array(g.attributes.position.count*3);for(let i=0;i<a.length;i+=3)col.toArray(a,i);g.setAttribute('color',new THREE.BufferAttribute(a,3));return g.index?g.toNonIndexed():g;};
const mergeAll=(parts:THREE.BufferGeometry[])=>{const g=mergeGeometries(parts.map(p=>{for(const k of Object.keys(p.attributes))if(k!=='position'&&k!=='color')p.deleteAttribute(k);return p.index?p.toNonIndexed():p;}))!;g.computeVertexNormals();return g;};
function blob(r:number,x:number,y:number,z:number,squash=1){const g=new THREE.IcosahedronGeometry(r,2);g.scale(1,squash,1);return g.translate(x,y,z);}

/** Unit-height chunky toon trees: clustered blob crowns on a stout trunk. */
export function toonTree(kind:'round'|'umbrella'|'tall'|'bush'|'mound'|'plume'){
 const trunk=(h:number,r:number)=>tint(new THREE.CylinderGeometry(r*.7,r,h,7).translate(0,h/2,0),0x6b4a32);
 if(kind==='bush')return mergeAll([tint(blob(.42,0,.4,0,.85),0xffffff),tint(blob(.3,.28,.32,.1,.8),0xffffff),tint(blob(.28,-.25,.3,-.12,.8),0xffffff)]);
 if(kind==='mound')return mergeAll([tint(blob(.5,0,.15,0,.45),0xffffff),tint(blob(.36,.38,.12,.15,.4),0xffffff)]);
 if(kind==='umbrella')return mergeAll([trunk(.5,.06),tint(blob(.42,0,.66,0,.5),0xffffff),tint(blob(.33,.38,.6,.12,.5),0xffffff),tint(blob(.33,-.36,.6,-.1,.5),0xffffff),tint(blob(.3,.05,.62,.36,.5),0xffffff),tint(blob(.3,-.05,.62,-.36,.5),0xffffff)]);
 if(kind==='tall')return mergeAll([trunk(.55,.05),tint(blob(.3,0,.58,0),0xffffff),tint(blob(.24,.12,.8,.05),0xffffff),tint(blob(.18,-.05,.96,0),0xffffff)]);
 if(kind==='plume'){const parts=[trunk(.7,.035)];for(let k=0;k<4;k++)parts.push(tint(blob(.17-.02*k,(k%2?-1:1)*.08,.45+k*.15,0,1.4),0xffffff));return mergeAll(parts);}
 return mergeAll([trunk(.45,.06),tint(blob(.34,0,.62,0),0xffffff),tint(blob(.26,.24,.55,.1),0xffffff),tint(blob(.26,-.22,.56,-.08),0xffffff),tint(blob(.22,0,.84,0),0xffffff)]);
}
/** Unit-height cartoon palm: fat curved trunk, big drooping fronds, coconuts. */
export function toonPalm(){
 const parts:THREE.BufferGeometry[]=[];
 const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(0,0,0),new THREE.Vector3(.06,.35,0),new THREE.Vector3(.16,.7,0),new THREE.Vector3(.26,.9,0)]);
 parts.push(tint(new THREE.TubeGeometry(curve,10,.04,7,false),0x9a7048));
 const top=new THREE.Vector3(.26,.9,0);
 for(let f=0;f<7;f++){ // fronds are green; the instance colour stays near white
  const a=f/7*Math.PI*2,d=new THREE.Vector3(Math.cos(a),0,Math.sin(a)),side=new THREE.Vector3(-d.z,0,d.x),pos:number[]=[];
  const pt=(s:number,w:number)=>top.clone().addScaledVector(d,.38*s).add(new THREE.Vector3(0,.1*Math.sin(s*2.2)-.24*s*s,0)).addScaledVector(side,w);
  const N=6;const verts:THREE.Vector3[]=[];for(let i=0;i<=N;i++){const s=i/N,w=.08*Math.sin(Math.min(1,s*1.15+.08)*Math.PI);verts.push(pt(s,-w),pt(s,w),pt(s,0).add(new THREE.Vector3(0,.02,0)));}
  for(let i=0;i<N;i++){const a0=i*3,b0=a0+3;for(const [p,q,r] of [[a0,b0,a0+2],[a0+2,b0,b0+2],[a0+2,b0+2,a0+1],[a0+1,b0+2,b0+1]])pos.push(...verts[p].toArray(),...verts[q].toArray(),...verts[r].toArray());}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));parts.push(tint(g,0x34c45a));
 }
 for(let i=0;i<3;i++)parts.push(tint(new THREE.IcosahedronGeometry(.035,1).translate(top.x+Math.cos(i*2.1)*.035,top.y-.04,Math.sin(i*2.1)*.035),0x7a5228));
 return mergeAll(parts);
}
/** Chunky rock: a squashed, faceted boulder. */
export function toonRock(){const g=new THREE.IcosahedronGeometry(.5,1);const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),w=1+.18*Math.sin(x*7+z*5)+.1*Math.cos(y*9);p.setXYZ(i,x*w,Math.max(-.1,y*.6*w),z*w);}g.computeVertexNormals();return g;}
