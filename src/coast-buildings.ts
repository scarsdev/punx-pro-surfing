import * as THREE from 'three';

/**
 * Realistic buildings from OSM footprints (oriented boxes), instanced.
 * Walls: painted lap siding drawn in the shader (each board's shadow line and
 * downward tilt catch the sun) or a scanned plaster (Poly Haven, CC0); framed,
 * sill-lined windows with glass that reflects the sky; sliding doors on the sea
 * side; shade under the eaves and at the ground. Roofs: hip or gable, standing-seam
 * metal or shingles, some with solar panels; two-storey homes step the upper floor
 * back over a sloped lower roof. Lanais with see-through balustrades.
 * Per-instance colour is the paint; the coast's light (coast-light.ts) adds the shadows.
 */
export interface HouseSpec {x:number;z:number;base:number;w:number;d:number;h:number;angle:number;wall:number;roof:number;lanai:boolean}
/** pitch 0 = modern flat roof (slab with deep eaves). siding: painted lap boards instead of the wall scan. */
export interface HouseStyle {wall:string;roof:string;roofScale:number;wallScale:number;pitch:number;siding?:boolean}

/** Unit gable roof: ridge along x, spans z in [-.5,.5], eaves overhang, height 1 at the ridge. */
export function gableRoof(){
 const o=.08; // overhang (fraction of the scaled size; scaled per instance in metres below)
 const p:number[]=[],idx:number[]=[];
 const v=(x:number,y:number,z:number)=>{p.push(x,y,z);return p.length/3-1;};
 // Two slopes (with overhang), two gable ends.
 const a=v(-.5-o,-.06,-.5-o),b=v(.5+o,-.06,-.5-o),c=v(.5+o,1,0),d=v(-.5-o,1,0);idx.push(a,c,b,a,d,c);
 const e=v(-.5-o,-.06,.5+o),f=v(.5+o,-.06,.5+o),g=v(.5+o,1,0),hh=v(-.5-o,1,0);idx.push(e,f,g,e,g,hh);
 const g1=v(-.5,0,-.5),g2=v(-.5,0,.5),g3=v(-.5,.94,0);idx.push(g1,g2,g3);
 const g4=v(.5,0,-.5),g5=v(.5,0,.5),g6=v(.5,.94,0);idx.push(g4,g6,g5);
 let geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setIndex(idx);
 geo=geo.toNonIndexed();geo.computeVertexNormals();
 geo.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count*2),2));
 return geo;
}
/** Unit hip roof (a square pyramid scaled to the footprint), or a frustum of one: the sloped
 * lower roof around a stepped-back upper floor (top: the opening's half-size). */
function hipRoof(top=0){
 const g=new THREE.CylinderGeometry(top*Math.SQRT2,Math.SQRT1_2,1,4,1,top>0).rotateY(Math.PI/4).translate(0,.5,0);
 const n=g.toNonIndexed();g.dispose();n.computeVertexNormals();return n;
}

type Tex=(name:string)=>THREE.Texture;
const SCALE_GLSL=`vec3 hsScale=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));`;
const SEED_GLSL=`hsSeed=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);`;
// The scan's detail without its own colour: the instance colour is the paint.
const NORM=`#include <map_fragment>
   #ifdef USE_MAP
   { vec3 avg=textureLod(map,vMapUv,12.).rgb;diffuseColor.rgb=diffuseColor.rgb/max(sampledDiffuseColor.rgb,1e-3)*mix(sampledDiffuseColor.rgb,sampledDiffuseColor.rgb/max(avg,.05)*.8,.85); }
   #endif`;

/** Walls: lap siding or plaster, with windows, doors, trim, and shade under the eaves. */
export function wallMaterial(tex:Tex,style:HouseStyle){
 const siding=!!style.siding;
 const m=siding?new THREE.MeshStandardMaterial({roughness:.82,color:0xffffff}):new THREE.MeshStandardMaterial({map:tex(style.wall+'_diff'),normalMap:tex(style.wall+'_nor'),roughnessMap:tex(style.wall+'_rough'),roughness:1,color:0xffffff});
 m.userData.coastEnv=.55;
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 hsP,hsN,hsS;varying float hsSeed;\n'+shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
   ${SCALE_GLSL} hsP=position*hsScale;hsN=normal;hsS=hsScale;${SEED_GLSL}
   #ifdef USE_MAP
   vec2 wuv=abs(normal.x)>.5?vec2(hsP.z,hsP.y):vec2(hsP.x,hsP.y);
   vMapUv=wuv/${style.wallScale.toFixed(2)};vNormalMapUv=vMapUv;vRoughnessMapUv=vMapUv;
   #endif`);
  shader.fragmentShader=`varying vec3 hsP,hsN,hsS;varying float hsSeed;
float hsHash(float n){return fract(sin(n*91.7+hsSeed*317.)*43758.5453);}
float hsWin,hsGlass,hsBoard;
`+shader.fragmentShader.replace('#include <map_fragment>',NORM).replace('#include <color_fragment>',`#include <color_fragment>
   hsWin=0.;hsGlass=0.;hsBoard=1.;
   if(abs(hsN.y)<.5){
    float along=abs(hsN.x)>.5?hsP.z:hsP.x;float span=abs(hsN.x)>.5?hsS.z:hsS.x;
    float px=max(fwidth(along),fwidth(hsP.y));
    ${siding?`// Lap siding: 20 cm boards, the shadow line under each lap, faint board-to-board paint variation.
    { float bh=.2,v=hsP.y/bh,f=fract(v);float sh=smoothstep(.0,.09+px/bh,f);
      float far=smoothstep(.02,.08,px);
      hsBoard=mix(mix(.6,1.,sh)*(.97+.03*f),.9,far);
      diffuseColor.rgb*=hsBoard*(.97+.04*hsHash(floor(v)+floor((along+span)*.25)*13.)); }`:''}
    // Windows: each house its own bay width and window height; the sea side has sliding doors below.
    float bay=mix(2.6,3.6,hsSeed),fl=3.05;
    float bi=floor((along+span*.5)/bay);vec2 cell=vec2(fract((along+span*.5)/bay),fract((hsP.y-.35)/fl));float storey=floor((hsP.y-.35)/fl);
    bool inWall=storey>=0.&&hsP.y<hsS.y-.45&&abs(along)<span*.5-.6;
    bool sea=hsN.z< -.5;bool slider=sea&&storey<.5;
    float wx=slider?.08:mix(.18,.3,hsHash(bi+storey*7.));
    float y0=slider?.02:mix(.22,.3,hsSeed),y1=slider?.8:mix(.74,.82,hsSeed);
    bool skip=!sea&&hsHash(bi*3.1+storey)<.25;
    float cpx=max(fwidth(along)/bay,fwidth(hsP.y)/fl);
    float fr=smoothstep(wx-cpx,wx+cpx,cell.x)*smoothstep(1.-wx+cpx,1.-wx-cpx,cell.x)*smoothstep(y0-cpx,y0+cpx,cell.y)*smoothstep(y1+cpx,y1-cpx,cell.y);
    float t=.03;
    float gl=smoothstep(wx+t-cpx,wx+t+cpx,cell.x)*smoothstep(1.-wx-t+cpx,1.-wx-t-cpx,cell.x)*smoothstep(y0+t-cpx,y0+t+cpx,cell.y)*smoothstep(y1-t+cpx,y1-t-cpx,cell.y);
    // Mullions: one upright (sliders: two panes), and a transom on tall windows.
    float mw=.012+cpx;gl*=smoothstep(mw*.5,mw,abs(cell.x-.5));
    if(!slider)gl*=smoothstep(mw*.5,mw,abs(cell.y-mix(y0,y1,.62)));
    // The sill: a narrow shadowed ledge under the window.
    float sill=(1.-smoothstep(.0,.012+cpx,abs(cell.y-y0+.015)))*step(wx-.02,cell.x)*step(cell.x,1.-wx+.02);
    if(inWall&&!skip){
     vec3 frameC=vec3(.92,.92,.89);
     diffuseColor.rgb=mix(diffuseColor.rgb,frameC,fr);diffuseColor.rgb*=1.-.45*sill*(1.-fr);
     // Glass: dark (the room behind), darker below a drawn blind on some, lit by the sky's reflection.
     float blind=hsHash(bi*5.3+storey*2.)<.35?smoothstep(.62,.6,cell.y):0.;
     vec3 room=mix(vec3(.035,.04,.045),vec3(.12,.11,.1),.35+.4*cell.y);room=mix(room,vec3(.7,.68,.6),blind*.6);
     diffuseColor.rgb=mix(diffuseColor.rgb,room,gl);hsGlass=gl;hsWin=fr;
    }
    // Corner boards and the fascia line.
    {float trim=max(smoothstep(span*.5-.12-px,span*.5-.12+px,abs(along)),smoothstep(hsS.y-.2-px,hsS.y-.2+px,hsP.y));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.92,.89),trim*mix(1.,.5,smoothstep(.1,.4,px)));}
    // Front door on the street side, ground floor.
    float mid=abs(along)/max(span,1.);if(hsN.z>.5&&mid<.05&&hsP.y<2.15&&hsP.y>.05)diffuseColor.rgb=mix(vec3(.28,.19,.12),vec3(.18,.24,.26),step(.5,hsSeed));
    // Shade: under the eaves (the overhang hides the sky), and the ground's contact.
    diffuseColor.rgb*=mix(.62,1.,smoothstep(.0,.45,hsP.y))*mix(1.,.72,smoothstep(hsS.y-1.1,hsS.y-.1,hsP.y));
   }`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=mix(roughnessFactor,.04,hsGlass);`)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   ${siding?`// Each lap board tilts out at its foot: its face looks slightly down.
   if(abs(hsN.y)<.5&&hsGlass<.5){vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);float f=fract(hsP.y/.2);normal=normalize(normal-up*.16*smoothstep(.1,.25,f)*(1.-smoothstep(.02,.08,max(fwidth(hsP.y),.0))));}`:''}`);
 };
 m.customProgramCacheKey=()=>'house-walls-v4-'+style.wall+(siding?'-siding':'');
 return m;
}
/** Roof cladding mapped down the slope in metres: shingles (the scan) or standing-seam metal, some with solar panels. */
export function roofMaterial(tex:Tex,style:HouseStyle,{panels=false}={}){
 const m=new THREE.MeshStandardMaterial({map:tex(style.roof+'_diff'),normalMap:tex(style.roof+'_nor'),roughnessMap:tex(style.roof+'_rough'),roughness:1,side:THREE.DoubleSide,color:0xffffff});
 m.userData.coastEnv=.6;
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 rfP,rfN;varying float hsSeed;\n'+shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
   ${SCALE_GLSL} vec3 rp=position*hsScale;rfP=rp;rfN=normalize(normal/hsScale);${SEED_GLSL}
   vMapUv=vec2(rp.x,length(rp.yz))/${style.roofScale.toFixed(2)};vNormalMapUv=vMapUv;vRoughnessMapUv=vMapUv;`);
  shader.fragmentShader=`varying vec3 rfP,rfN;varying float hsSeed;float rfMetal,rfPanel;
`+shader.fragmentShader.replace('#include <map_fragment>',NORM+`
   // Standing-seam metal on about half the houses: ribs every 45 cm running down the slope.
   rfMetal=step(.5,fract(hsSeed*7.3));rfPanel=0.;
   vec2 sl=abs(rfN.x)>abs(rfN.z)?vec2(rfP.z,rfP.y):vec2(rfP.x,rfP.y); // across the slope, up it
   if(rfMetal>.5&&rfN.y>.2){float px=fwidth(sl.x)/.45;float s=fract(sl.x/.45);float rib=1.-smoothstep(.0,.06+px,abs(s-.5)-.44);
    diffuseColor.rgb=diffuse*mix(1.,1.18,rib*(1.-smoothstep(.15,.5,px)));} // flat paint, no shingles
   ${panels?`// Solar panels: a block of dark cells on one slope of some roofs.
   if(rfN.y>.2&&rfN.z< -.3&&fract(hsSeed*13.1)<.32){vec2 c=vec2(rfP.x,rfP.y*2.);
    vec2 q=abs(c-vec2(0.,mix(1.8,2.6,fract(hsSeed*5.))));float inP=step(q.x,mix(1.6,3.2,fract(hsSeed*3.)))*step(q.y,1.3);
    vec2 g=fract(c/vec2(1.,1.65));float grid=step(.03,g.x)*step(.03,g.y);
    rfPanel=inP;diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.55,.56,.58),vec3(.03,.045,.08),grid),inP);}`:''}`)
  .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=mix(roughnessFactor,.42,rfMetal);roughnessFactor=mix(roughnessFactor,.12,rfPanel);`)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   if(rfMetal>.5)normal=normalize(mix(normal,nonPerturbedNormal,.85)); // smooth metal between the ribs`);
 };
 m.customProgramCacheKey=()=>'house-roof-v3-'+style.roof+(panels?'-pv':'');
 return m;
}
/** A balustrade: top rail, bottom rail and slender balusters (cut out), white. */
function railMaterial(){
 const m=new THREE.MeshStandardMaterial({color:0xeeebe3,roughness:.6,side:THREE.DoubleSide});
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 rlP;\n'+shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>\n ${SCALE_GLSL} rlP=vec2(position.x*hsScale.x,position.y*hsScale.y);`);
  shader.fragmentShader='varying vec2 rlP;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
   { float far=smoothstep(.03,.1,fwidth(rlP.x));
     bool rails=rlP.y>.88||rlP.y<.1;
     bool bal=abs(fract(rlP.x/.13)-.5)<mix(.16,.5,far*.6);
     if(!rails&&!bal)discard; }`);
 };
 m.customProgramCacheKey=()=>'house-rail-v1';
 m.userData.coastDepth=new THREE.MeshDepthMaterial({side:THREE.DoubleSide}); // (the shadow keeps the rail solid: its balusters are finer than a texel)
 return m;
}

export function buildHouses(houses:HouseSpec[],tex:Tex,style:HouseStyle,geometries:THREE.BufferGeometry[],materials:THREE.Material[]){
 const group=new THREE.Group();group.name='Houses (OSM footprints)';
 if(!houses.length)return group;
 const box=new THREE.BoxGeometry(1,1,1).translate(0,.5,0),roofG=gableRoof(),post=new THREE.CylinderGeometry(.5,.5,1,6).translate(0,.5,0);geometries.push(box,roofG,post);
 const wallM=wallMaterial(tex,style),roofM=roofMaterial(tex,style,{panels:style.pitch>0}),deckM=new THREE.MeshStandardMaterial({color:0x8a7a66,roughness:.85}),trimM=new THREE.MeshStandardMaterial({color:0xece8de,roughness:.7}),railM=railMaterial();
 materials.push(wallM,roofM,deckM,trimM,railM,railM.userData.coastDepth as THREE.Material);
 const Y=new THREE.Vector3(0,1,0),q=new THREE.Quaternion(),m=new THREE.Matrix4(),c=new THREE.Color();
 // Two-storey homes step their upper floor back from the sea, over a sloped lower roof; roofs are hip or gable.
 const hipG=hipRoof(),skirtG=hipRoof(.36);geometries.push(hipG,skirtG);
 const isHip=(h:HouseSpec)=>style.pitch>0&&(Math.sin(h.x*12.9898+h.z*78.233)*43758.5453%1+1)%1<.5;
 const twoStorey=houses.filter(h=>h.h>5),hip=houses.filter(isHip),gable=houses.filter(h=>!isHip(h));
 const walls=new THREE.InstancedMesh(box,wallM,houses.length),uppers=new THREE.InstancedMesh(box,wallM,Math.max(1,twoStorey.length)),skirts=new THREE.InstancedMesh(style.pitch>0?skirtG:box,roofM,Math.max(1,twoStorey.length));
 const roofs=new THREE.InstancedMesh(style.pitch>0?roofG:box,roofM,Math.max(1,gable.length)),hips=new THREE.InstancedMesh(hipG,roofM,Math.max(1,hip.length)),fascia=new THREE.InstancedMesh(box,trimM,houses.length);
 let ui=0,gi=0,hi=0;
 // Balconies one above the other on the taller homes (a deck and rail per tier).
 const tiers=(h:HouseSpec)=>h.h>8?[3.05,6.15]:h.h>5?[3.05]:[.05];
 const lanai=houses.filter(h=>h.lanai),nTier=lanai.reduce((n,h)=>n+tiers(h).length,0),rail=new THREE.InstancedMesh(box,railM,Math.max(1,nTier)),deck=new THREE.InstancedMesh(box,deckM,Math.max(1,nTier)),lroof=new THREE.InstancedMesh(box,roofM,Math.max(1,lanai.length)),posts=new THREE.InstancedMesh(post,trimM,Math.max(1,lanai.length*3));
 houses.forEach((h,i)=>{
  q.setFromAxisAngle(Y,-h.angle);
  // Long side along local x: the gable ridge follows it.
  const long=h.w>=h.d,rot=long?q.clone():q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Y,Math.PI/2)),W=long?h.w:h.d,D=long?h.d:h.w;
  const two=h.h>5,lowH=two?3.25:h.h;
  m.compose(new THREE.Vector3(h.x,h.base-.5,h.z),rot,new THREE.Vector3(W,lowH+.5,D));walls.setMatrixAt(i,m);walls.setColorAt(i,c.setHex(h.wall));
  // The roofed volume: the whole house, or its stepped-back upper floor.
  let cx=h.x,cz=h.z,RW=W,RD=D;
  if(two){const fwd=new THREE.Vector3(0,0,1).applyQuaternion(rot),side=new THREE.Vector3(1,0,0).applyQuaternion(rot),k=Math.sin(h.x*3.7+h.z*1.3);
   // Two-storey homes step the upper floor back; the three-storey beachfront ones rise straight
   // behind their stacked balconies.
   const tall=h.h>8;
   if(!tall){RW=W*(.62+.14*Math.abs(k));RD=D*.74;const o=new THREE.Vector3(h.x,0,h.z).addScaledVector(fwd,D*.13).addScaledVector(side,(W-RW)*.5*k);cx=o.x;cz=o.z;}
   m.compose(new THREE.Vector3(cx,h.base+lowH,cz),rot,new THREE.Vector3(RW,h.h-lowH,RD));uppers.setMatrixAt(ui,m);uppers.setColorAt(ui,c.setHex(h.wall));
   // The lower roof slopes up from deep eaves to the upper floor's walls.
   if(tall)m.makeScale(0,0,0);
   else if(style.pitch>0)m.compose(new THREE.Vector3(h.x,h.base+lowH-.12,h.z),rot,new THREE.Vector3(W+1.,Math.min(1.1,Math.min(W,D)*.12),D+1.));
   else m.compose(new THREE.Vector3(h.x,h.base+lowH-.04,h.z),rot,new THREE.Vector3(W+.9,.22,D+.9));
   skirts.setMatrixAt(ui,m);skirts.setColorAt(ui,c.setHex(h.roof));ui++;}
  const rise=Math.min(RW,RD)*style.pitch*(isHip(h)?1.5:1);
  if(isHip(h)){m.compose(new THREE.Vector3(cx,h.base+h.h-.06,cz),rot,new THREE.Vector3(RW+1.1,rise,RD+1.1));hips.setMatrixAt(hi,m);hips.setColorAt(hi++,c.setHex(h.roof));}
  else{if(style.pitch>0)m.compose(new THREE.Vector3(cx,h.base+h.h,cz),rot,new THREE.Vector3(RW,rise,RD));
   else m.compose(new THREE.Vector3(cx,h.base+h.h-.05,cz),rot,new THREE.Vector3(RW+1.2,.35,RD+1.2)); // flat slab, deep eaves
   roofs.setMatrixAt(gi,m);roofs.setColorAt(gi++,c.setHex(h.roof));}
  m.compose(new THREE.Vector3(cx,h.base+h.h-.28,cz),rot,new THREE.Vector3(RW+.25,.3,RD+.25));fascia.setMatrixAt(i,m);
 });
 let ti=0;
 lanai.forEach((h,i)=>{
  const long=h.w>=h.d,W=long?h.w:h.d,D=long?h.d:h.w,ang=-h.angle+(long?0:Math.PI/2);q.setFromAxisAngle(Y,ang);
  // Lanai on the seaward side (local -z after the ridge rotation); taller homes stack balconies.
  const fwd=new THREE.Vector3(0,0,-1).applyQuaternion(q),side=new THREE.Vector3(1,0,0).applyQuaternion(q),depth=2.6,ctr=new THREE.Vector3(h.x,0,h.z).addScaledVector(fwd,D/2+depth/2);
  for(const up of tiers(h)){
   m.compose(ctr.clone().setY(h.base+up),q,new THREE.Vector3(W*.7,.25,depth));deck.setMatrixAt(ti,m);
   m.compose(ctr.clone().addScaledVector(fwd,depth/2-.05).setY(h.base+up+.25),q,new THREE.Vector3(W*.7,1,.06));rail.setMatrixAt(ti++,m);}
  m.compose(ctr.clone().setY(h.base+(h.h>5?h.h-.3:2.7)),q,new THREE.Vector3(W*.75,.14,depth+.4));lroof.setMatrixAt(i,m);lroof.setColorAt(i,c.setHex(h.roof));
  for(let k=0;k<3;k++){const p=ctr.clone().addScaledVector(fwd,depth/2-.15).addScaledVector(side,(k-1)*W*.33);m.compose(p.setY(h.base),q,new THREE.Vector3(.16,h.h>5?h.h-.3:2.7,.16));posts.setMatrixAt(i*3+k,m);}
 });
 for(const [mesh,name] of [[walls,'walls'],[uppers,'upper floors'],[skirts,'skirt roofs'],[hips,'hip roofs'],[roofs,'roofs'],[fascia,'fascia'],[deck,'lanai decks'],[rail,'balcony rails'],[lroof,'lanai roofs'],[posts,'lanai posts']] as const){
  if((mesh===deck||mesh===lroof||mesh===posts||mesh===rail)&&!lanai.length||(mesh===uppers||mesh===skirts)&&!twoStorey.length||mesh===hips&&!hip.length||mesh===roofs&&!gable.length)continue;mesh.name='Houses: '+name;mesh.frustumCulled=false;group.add(mesh);}
 return group;
}

/** Lifeguard tower: a raised hut with a wraparound window band, ramp and legs. */
export function lifeguardTower(color:number,geometries:THREE.BufferGeometry[],materials:THREE.Material[]){
 const g=new THREE.Group();g.name='Lifeguard tower';
 const paint=new THREE.MeshStandardMaterial({color,roughness:.6,emissive:color,emissiveIntensity:.18}),wood=new THREE.MeshStandardMaterial({color:0xd8d0c0,roughness:.85}),glass=new THREE.MeshStandardMaterial({color:0x1a2630,roughness:.1,metalness:.2}),roof=new THREE.MeshStandardMaterial({color:0xe8e4da,roughness:.5});
 materials.push(paint,wood,glass,roof);
 const add=(geo:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number,sx=1,sy=1,sz=1,rx=0)=>{geometries.push(geo);const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.x=rx;m.castShadow=true;g.add(m);return m;};
 const B=()=>new THREE.BoxGeometry(1,1,1);
 for(const [x,z] of [[-1.3,-1.1],[1.3,-1.1],[-1.3,1.1],[1.3,1.1]])add(B(),wood,x,1.4,z,.22,2.8,.22);
 add(B(),wood,0,2.85,0,3.4,.2,3);           // deck
 add(B(),paint,0,4.05,0,3,2.2,2.6);         // hut
 add(B(),glass,0,4.35,-1.31,2.6,.8,.04);    // seaward window band
 add(B(),glass,1.51,4.35,0,.04,.8,2.1);add(B(),glass,-1.51,4.35,0,.04,.8,2.1);
 add(B(),roof,0,5.25,0,3.6,.18,3.2);        // roof
 add(B(),wood,0,1.45,2.9,1.1,.12,3.6,-.72); // ramp
 add(B(),paint,0,5.45,0,.9,.25,.9);         // light box
 return g;
}
