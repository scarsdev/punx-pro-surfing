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
export interface HouseSpec {x:number;z:number;base:number;w:number;d:number;h:number;angle:number;wall:number;roof:number;lanai:boolean;
 /** A band of colour round a tower's top floor (Rainbow Bay's cream tower with the yellow crown). */
 crown?:number}
/** pitch 0 = modern flat roof (slab with deep eaves). */
export interface HouseStyle {wall:string;roof:string;roofScale:number;wallScale:number;pitch:number;
 /** A photographed door texture (panelled) for the front and garage doors. */
 door?:string}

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

/** Walls: a photographed cladding (plank siding or plaster, Poly Haven CC0) in the house's paint, with
 * windows that have depth (the reveal's shadow, the sky in the glass, louvred jalousies, curtains),
 * photographed panel doors and garage doors on the street side, dirt runs under the sills, and shade
 * under the eaves and at the ground. */
export function wallMaterial(tex:Tex,style:HouseStyle){
 const m=new THREE.MeshStandardMaterial({map:tex(style.wall+'_diff'),normalMap:tex(style.wall+'_nor'),roughnessMap:tex(style.wall+'_rough'),roughness:1,color:0xffffff,normalScale:new THREE.Vector2(1.2,1.2)});
 m.userData.coastEnv=.55;
 const door=style.door?tex(style.door+'_diff'):undefined;
 m.onBeforeCompile=shader=>{
  if(door)shader.uniforms.tDoor={value:door};
  shader.vertexShader='varying vec3 hsP,hsN,hsS;varying float hsSeed;\n'+shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
   ${SCALE_GLSL} hsP=position*hsScale;hsN=normal;hsS=hsScale;${SEED_GLSL}
   vec2 wuv=abs(normal.x)>.5?vec2(hsP.z,hsP.y):vec2(hsP.x,hsP.y);
   // Each house's cladding starts at its own offset (no two walls repeat the same boards).
   vMapUv=(wuv+hsSeed*vec2(7.3,3.1))/${style.wallScale.toFixed(2)};vNormalMapUv=vMapUv;vRoughnessMapUv=vMapUv;`);
  shader.fragmentShader=`varying vec3 hsP,hsN,hsS;varying float hsSeed;
${door?'uniform sampler2D tDoor;':''}
float hsHash(float n){return fract(sin(n*91.7+hsSeed*317.)*43758.5453);}
float hsN1(float x){float i=floor(x),f=fract(x);return mix(hsHash(i),hsHash(i+1.),f*f*(3.-2.*f));}
float hsWin,hsGlass,hsDoor;
`+shader.fragmentShader.replace('#include <map_fragment>',NORM).replace('#include <color_fragment>',`#include <color_fragment>
   hsWin=0.;hsGlass=0.;hsDoor=0.;
   if(abs(hsN.y)<.5){
    float along=abs(hsN.x)>.5?hsP.z:hsP.x;float span=abs(hsN.x)>.5?hsS.z:hsS.x;
    float px=max(fwidth(along),fwidth(hsP.y));
    // Paint ages unevenly: broad tonal drift across the wall.
    diffuseColor.rgb*=.95+.08*hsN1(along*.35+hsSeed*20.)*hsN1(hsP.y*.5+3.);
    // The wall's facing in view space, for the glass's Fresnel.
    vec3 vN=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));float vFace=abs(dot(vN,normalize(vViewPosition)));
    // Windows: each house its own bay width and window height; the sea side has sliding doors below.
    float bay=mix(2.6,3.6,hsSeed),fl=3.05;
    float bi=floor((along+span*.5)/bay);vec2 cell=vec2(fract((along+span*.5)/bay),fract((hsP.y-.35)/fl));float storey=floor((hsP.y-.35)/fl);
    bool inWall=storey>=0.&&hsP.y<hsS.y-.45&&abs(along)<span*.5-.6;
    bool sea=hsN.z< -.5,street=hsN.z>.5;bool slider=sea&&storey<.5;
    float wx=slider?.08:mix(.18,.3,hsHash(bi+storey*7.));
    float y0=slider?.02:mix(.22,.3,hsSeed),y1=slider?.8:mix(.74,.82,hsSeed);
    // Street side, ground floor: the front door and (on some houses) a garage door take the bays.
    float doorX=span*.5-1.4-hsSeed*1.2,gW=2.6,gX=-span*.5+.9+gW*.5;bool garage=hsSeed>.45&&span>9.;
    bool doorZone=street&&storey<.5&&(abs(along-doorX)<1.1||garage&&abs(along-gX)<gW*.5+.5);
    bool skip=!sea&&hsHash(bi*3.1+storey)<.25||doorZone||hsS.y>11.;
    float cpx=max(fwidth(along)/bay,fwidth(hsP.y)/fl);
    float fr=smoothstep(wx-cpx,wx+cpx,cell.x)*smoothstep(1.-wx+cpx,1.-wx-cpx,cell.x)*smoothstep(y0-cpx,y0+cpx,cell.y)*smoothstep(y1+cpx,y1-cpx,cell.y);
    float t=.03;
    float gl=smoothstep(wx+t-cpx,wx+t+cpx,cell.x)*smoothstep(1.-wx-t+cpx,1.-wx-t-cpx,cell.x)*smoothstep(y0+t-cpx,y0+t+cpx,cell.y)*smoothstep(y1-t+cpx,y1-t-cpx,cell.y);
    float mw=.012+cpx;float glPane=gl*smoothstep(mw*.5,mw,abs(cell.x-.5));
    if(!slider)glPane*=smoothstep(mw*.5,mw,abs(cell.y-mix(y0,y1,.62)));
    float sill=(1.-smoothstep(.0,.014+cpx,abs(cell.y-y0+.016)))*step(wx-.025,cell.x)*step(cell.x,1.-wx+.025);
    if(inWall&&!skip){
     vec3 frameC=vec3(.9,.9,.87);
     // The window's own coordinates inside the frame (0..1) and its size in metres.
     vec2 wq=vec2((cell.x-wx-t)/(1.-2.*(wx+t)),(cell.y-y0-t)/(y1-y0-2.*t));vec2 wm=vec2((1.-2.*(wx+t))*bay,(y1-y0-2.*t)*fl);
     // Behind the glass: a dim room, or curtains (cream, white, faded blue) part drawn.
     float room=hsHash(bi*5.3+storey*2.);
     vec3 inside=mix(vec3(.03,.032,.035),vec3(.1,.09,.08),.3+.5*wq.y);
     if(room<.4){float drawn=step(abs(wq.x-.5),mix(.15,.42,hsHash(bi+9.)));vec3 cloth=room<.13?vec3(.78,.76,.7):room<.27?vec3(.62,.66,.68):vec3(.7,.62,.5);inside=mix(cloth*(.7+.3*sin(wq.x*wm.x*22.)*.5+.15),inside,drawn);}
     // Hawaiian jalousies on some houses: louvred glass slats, each catching the sky on its top edge.
     bool jal=!slider&&fract(hsSeed*11.3)<.38;
     float slat=jal?fract(wq.y*wm.y/.11):0.;
     // The sky in the glass (Fresnel), brighter at the top; the reveal's shadow along the top and one side.
     float fres=.04+.96*pow(1.-vFace,5.);
     // What the glass mirrors: the sky above a dark band of trees and the houses opposite, the
     // horizon wavering a little from pane to pane (old glass, slightly bowed).
     float hz=.42+.08*sin(bi*2.3+storey)+.03*sin(wq.x*7.+bi);
     vec3 refl=mix(vec3(.06,.08,.06),mix(vec3(.62,.72,.82),vec3(.36,.5,.66),smoothstep(hz,1.,wq.y)),smoothstep(hz-.03,hz+.03,wq.y));
     vec3 glass=inside*(1.-fres)+refl*mix(.22,.9,fres)*(jal?mix(.6,1.4,smoothstep(.55,.95,slat)):1.);
     float reveal=1.-.6*(smoothstep(.86,1.,wq.y)+smoothstep(.12,0.,wq.x)*.6)*(1.-smoothstep(.15,.4,cpx*8.));
     if(jal)glass*=mix(.75,1.,smoothstep(.0,.2,slat));
     diffuseColor.rgb=mix(diffuseColor.rgb,frameC,fr);diffuseColor.rgb*=1.-.45*sill*(1.-fr);
     diffuseColor.rgb=mix(diffuseColor.rgb,glass*reveal,glPane);hsGlass=glPane;hsWin=fr;
    }
    // Dirt run-off below each window, fading down the wall.
    if(inWall&&!skip&&cell.x>wx&&cell.x<1.-wx){float below=y0-cell.y;diffuseColor.rgb*=1.-.12*smoothstep(0.,.02,below)*(1.-smoothstep(.02,.22,below))*(.6+.4*hsN1(along*9.));}
    ${door?`// Doors: the photographed panel door, painted, in its frame.
    // (Both door lookups for every wall pixel: a mip-mapped lookup inside a per-pixel branch has no
    // defined derivatives.)
    float dW=.95,dH=2.1;vec2 dq=vec2((along-doorX)/dW+.5,hsP.y/dH);
    float dLum=dot(texture2D(tDoor,vec2(dq.x*.5+.25,dq.y)).rgb,vec3(.2126,.7152,.0722)),gLum=dot(texture2D(tDoor,vec2((along-gX)/gW+.5,hsP.y/2.15)).rgb,vec3(.2126,.7152,.0722));
    if(street&&hsP.y<2.25){
     float inDoor=step(0.,dq.x)*step(dq.x,1.)*step(dq.y,1.);
     float inGar=garage?step(abs(along-gX),gW*.5)*step(hsP.y,2.15):0.;
     vec3 paintC=hsSeed<.3?vec3(.86,.86,.82):hsSeed<.6?vec3(.3,.2,.13):vec3(.18,.26,.3);
     // The photo's light and shade only (its mean luminance is .03): the colour is the paint's.
     if(inDoor>.5){diffuseColor.rgb=paintC*clamp(dLum/.03,.25,1.8);hsDoor=1.;}
     else if(inGar>.5){diffuseColor.rgb=vec3(.86,.86,.83)*clamp(gLum/.03,.25,1.6);hsDoor=1.;}
     // Door and garage casings.
     float cas=max(step(abs(along-doorX),dW*.5+.1)*step(dW*.5,abs(along-doorX))*step(hsP.y,dH+.1),step(dH,hsP.y)*step(hsP.y,dH+.1)*step(abs(along-doorX),dW*.5+.1));
     if(garage)cas=max(cas,step(abs(along-gX),gW*.5+.12)*step(gW*.5,abs(along-gX))*step(hsP.y,2.27)+step(2.15,hsP.y)*step(abs(along-gX),gW*.5+.12));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9,.9,.87),clamp(cas,0.,1.));
    }`:`float mid=abs(along)/max(span,1.);if(street&&mid<.05&&hsP.y<2.15&&hsP.y>.05)diffuseColor.rgb=mix(vec3(.28,.19,.12),vec3(.18,.24,.26),step(.5,hsSeed));`}
    // Apartment towers (the tall upper volume): a balcony slab at every floor, its shadow under it,
    // a glass balustrade and the glazing behind, slender piers between the units. The slabs are
    // 3 m apart, so the tower reads as apartments at any distance.
    if(hsS.y>11.){
     // Gold Coast apartments: white concrete balcony slabs and piers, pale glass balustrades,
     // glazing set back behind them reflecting the sky, the slab's shadow on the glass below it.
     float tf=hsP.y/3.05,fy=fract(tf),tpx=fwidth(tf),uw=mix(4.2,6.,hsSeed),ux=fract((along+span*.5)/uw),upx=fwidth((along+span*.5)/uw);
     // (Deep balconies: from the water the slab edges and the pale glass balustrades carry the tower,
     // white with fine dark bands; the glazing shows only in the strip set back under each slab.)
     float slab=1.-smoothstep(.28-tpx,.28+tpx,fy),rail=smoothstep(.28-tpx,.28+tpx,fy)*(1.-smoothstep(.62-tpx,.62+tpx,fy));
     float pier=1.-smoothstep(.06-upx,.06+upx,min(ux,1.-ux)),shade=smoothstep(.8-tpx,.95+tpx,fy);
     // White and cream concrete (a tall block takes the palette's paler paints); a vivid paint stays as it
     // is, the balconies' parapets too (Rainbow Bay's gold tower).
     #ifdef USE_COLOR
      vec3 paintC=vColor.rgb;
     #else
      vec3 paintC=diffuseColor.rgb;
     #endif
     float pmx=max(paintC.r,max(paintC.g,paintC.b)),vivid=smoothstep(.55,.65,(pmx-min(paintC.r,min(paintC.g,paintC.b)))/max(pmx,1e-3));
     vec3 wallC=mix(max(diffuseColor.rgb,vec3(.86,.85,.82)),paintC*(.93+.08*hsN1(along*.35+hsSeed*20.)),vivid);
     // (Its parapets are taller and its glazing deep in shadow under them: the paint carries the facade.)
     rail=max(rail,vivid*smoothstep(.28-tpx,.28+tpx,fy)*(1.-smoothstep(.78-tpx,.78+tpx,fy)));
     // (The glass carries the sky it faces: a shaded facade under a bright sky reads pale, not dark.)
     vec3 glazing=mix(mix(vec3(.26,.32,.39),vec3(.56,.64,.72),.3+.45*fy),wallC*.42,.4*vivid);
     vec3 tw=mix(glazing,mix(mix(vec3(.84,.9,.92),wallC,.3),wallC*.94,vivid),rail*.92);tw=mix(tw,wallC,pier);tw=mix(tw,wallC*1.06,slab);tw*=1.-.3*shade*(1.-slab)*(1.-pier);
     float tfar=smoothstep(.25,.6,tpx);tw=mix(tw,mix(wallC,vec3(.66,.73,.78),.16),tfar); // (far off: white concrete with a hint of glass)
     diffuseColor.rgb=mix(diffuseColor.rgb,tw,step(1.,hsP.y)*(1.-step(hsS.y-.4,hsP.y)));hsGlass=max(hsGlass,(1.-rail)*(1.-slab)*(1.-pier)*.5);
    }
    // Corner boards and the fascia line.
    {float trim=max(smoothstep(span*.5-.12-px,span*.5-.12+px,abs(along)),smoothstep(hsS.y-.2-px,hsS.y-.2+px,hsP.y));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9,.9,.87),trim*mix(1.,.5,smoothstep(.1,.4,px)));}
    // Shade: under the eaves (the overhang hides the sky), and the ground's contact and splash.
    diffuseColor.rgb*=mix(.62,1.,smoothstep(.0,.45,hsP.y))*mix(1.,.72,smoothstep(hsS.y-1.1,hsS.y-.1,hsP.y));
   }`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=mix(roughnessFactor,.05,hsGlass);roughnessFactor=mix(roughnessFactor,.55,hsDoor);`)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   // Glass and the painted trim are smooth: the cladding's grain stops at the frame.
   normal=normalize(mix(normal,nonPerturbedNormal,max(hsGlass,hsWin)));`);
 };
 m.customProgramCacheKey=()=>'house-walls-v13-'+style.wall+(style.door??'');
 return m;
}
/** Roof cladding mapped down the slope in metres: shingles (the scan) or standing-seam metal, some with solar panels. */
export function roofMaterial(tex:Tex,style:HouseStyle,{panels=false,metal=true}={}){
 const m=new THREE.MeshStandardMaterial({map:tex(style.roof+'_diff'),normalMap:tex(style.roof+'_nor'),roughnessMap:tex(style.roof+'_rough'),roughness:1,side:THREE.DoubleSide,color:0xffffff});
 m.userData.coastEnv=.6;
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 rfP,rfN;varying float hsSeed;\n'+shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
   ${SCALE_GLSL} vec3 rp=position*hsScale;rfP=rp;rfN=normalize(normal/hsScale);${SEED_GLSL}
   vMapUv=vec2(rp.x,length(rp.yz))/${style.roofScale.toFixed(2)};vNormalMapUv=vMapUv;vRoughnessMapUv=vMapUv;`);
  shader.fragmentShader=`varying vec3 rfP,rfN;varying float hsSeed;float rfMetal,rfPanel;
`+shader.fragmentShader.replace('#include <map_fragment>',NORM+`
   // Standing-seam metal on about half the houses: ribs every 45 cm running down the slope.
   rfMetal=${metal?'step(.5,fract(hsSeed*7.3))':'0.'};rfPanel=0.;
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
 m.customProgramCacheKey=()=>'house-roof-v4-'+style.roof+(panels?'-pv':'')+(metal?'-m':'');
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
 const group=new THREE.Group();group.name='Houses (OSM footprints)';group.userData.dryLand=true; // (no spray reaches it: left out of the soft-particle depth pass)
 if(!houses.length)return group;
 const box=new THREE.BoxGeometry(1,1,1).translate(0,.5,0),roofG=gableRoof(),post=new THREE.CylinderGeometry(.5,.5,1,6).translate(0,.5,0);geometries.push(box,roofG,post);
 // Standing-seam metal and solar panels on some shingle roofs; thatch and corrugated iron stay as they are.
 const shingles=style.roof==='grey_roof_01';
 const wallM=wallMaterial(tex,style),roofM=roofMaterial(tex,style,{panels:style.pitch>0&&shingles,metal:shingles}),deckM=new THREE.MeshStandardMaterial({color:0x8a7a66,roughness:.85}),trimM=new THREE.MeshStandardMaterial({color:0xece8de,roughness:.7}),railM=railMaterial();
 materials.push(wallM,roofM,deckM,trimM,railM,railM.userData.coastDepth as THREE.Material);
 const Y=new THREE.Vector3(0,1,0),q=new THREE.Quaternion(),m=new THREE.Matrix4(),c=new THREE.Color();
 // Two-storey homes step their upper floor back from the sea, over a sloped lower roof; roofs are hip or gable.
 const hipG=hipRoof(),skirtG=hipRoof(.36);geometries.push(hipG,skirtG);
 const isHip=(h:HouseSpec)=>style.pitch>0&&(Math.sin(h.x*12.9898+h.z*78.233)*43758.5453%1+1)%1<.5;
 const twoStorey=houses.filter(h=>h.h>5),hip=houses.filter(isHip),gable=houses.filter(h=>!isHip(h));
 const walls=new THREE.InstancedMesh(box,wallM,houses.length),uppers=new THREE.InstancedMesh(box,wallM,Math.max(1,twoStorey.length)),skirts=new THREE.InstancedMesh(style.pitch>0?skirtG:box,roofM,Math.max(1,twoStorey.length));
 const roofs=new THREE.InstancedMesh(style.pitch>0?roofG:box,roofM,Math.max(1,gable.length)),hips=new THREE.InstancedMesh(hipG,roofM,Math.max(1,hip.length)),fascia=new THREE.InstancedMesh(box,trimM,houses.length);
 let ui=0,gi=0,hi=0;
 const towerSlabs:{m:THREE.Matrix4;c:number}[]=[],towerGlass:THREE.Matrix4[]=[];
 // (A vivid paint: as the wall shader tells it, by the paint's saturation.)
 const pc=new THREE.Color(),vivid=(hex:number)=>{pc.setHex(hex);const mx=Math.max(pc.r,pc.g,pc.b);return mx>0&&(mx-Math.min(pc.r,pc.g,pc.b))/mx>.6;};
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
  // Apartment towers: a balcony slab right round every floor (3.05 m, on the facade's bands) and its
  // glass balustrade, so the tower has the stacked white balconies of the Gold Coast blocks, with
  // real shadow on the glass under each slab. A tower in a vivid paint has painted slabs and solid
  // parapets; a crown is a band of its colour right round the top floor.
  if(h.h>11){const slabC=vivid(h.wall)?h.wall:0xffffff;
   for(let y=lowH+3.05;y<h.h-1.4;y+=3.05){const at=new THREE.Vector3(cx,h.base+y-.24,cz);
    towerSlabs.push({m:m.compose(at,rot,new THREE.Vector3(RW+3.2,.24,RD+3.2)).clone(),c:slabC});
    const fwd=new THREE.Vector3(0,0,1).applyQuaternion(rot),side=new THREE.Vector3(1,0,0).applyQuaternion(rot);
    for(const sg of [-1,1])for(const b of [m.compose(at.clone().addScaledVector(fwd,sg*(RD/2+1.55)).setY(h.base+y),rot,new THREE.Vector3(RW+3.1,1.05,.05)).clone(),
     m.compose(at.clone().addScaledVector(side,sg*(RW/2+1.55)).setY(h.base+y),rot,new THREE.Vector3(.05,1.05,RD+3.1)).clone()])
     if(slabC===0xffffff)towerGlass.push(b);else towerSlabs.push({m:b,c:slabC});}
   if(h.crown!==undefined)towerSlabs.push({m:m.compose(new THREE.Vector3(cx,h.base+h.h-3.15,cz),rot,new THREE.Vector3(RW+3.3,3,RD+3.3)).clone(),c:h.crown});}
 });
 if(towerSlabs.length){
  const slabs=new THREE.InstancedMesh(box,trimM,towerSlabs.length),glassM=new THREE.MeshStandardMaterial({color:0xd4e4ea,roughness:.08,transparent:true,opacity:.42,depthWrite:false});materials.push(glassM);
  const glass=new THREE.InstancedMesh(box,glassM,Math.max(1,towerGlass.length));towerSlabs.forEach((t,k)=>{slabs.setMatrixAt(k,t.m);slabs.setColorAt(k,c.setHex(t.c));});towerGlass.forEach((t,k)=>glass.setMatrixAt(k,t));
  slabs.name='Houses: tower balconies';glass.name='Houses: tower balustrades';slabs.frustumCulled=glass.frustumCulled=false;glass.userData.noCoastShadow=true;group.add(slabs);if(towerGlass.length)group.add(glass);}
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
