import * as THREE from 'three';

/**
 * Realistic buildings from OSM footprints (oriented boxes): scanned wall and
 * roof textures (Poly Haven, CC0) mapped in metres, gable roofs with eaves,
 * framed windows and a door, and covered lanais on the beachfront homes.
 * Everything is instanced; per-instance colour tints the painted walls/roofs.
 */
export interface HouseSpec {x:number;z:number;base:number;w:number;d:number;h:number;angle:number;wall:number;roof:number;lanai:boolean}
/** pitch 0 = modern flat roof (slab with a parapet and overhanging eave). */
export interface HouseStyle {wall:string;roof:string;roofScale:number;wallScale:number;pitch:number}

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

type Tex=(name:string)=>THREE.Texture;
const SCALE_GLSL=`vec3 hsScale=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));`;

/** Painted plank or plaster walls with framed windows, a door and a darker base. */
export function wallMaterial(tex:Tex,style:HouseStyle){
 const m=new THREE.MeshStandardMaterial({map:tex(style.wall+'_diff'),normalMap:tex(style.wall+'_nor'),roughnessMap:tex(style.wall+'_rough'),roughness:1,color:0xffffff});
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 hsP,hsN,hsS;\n'+shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
   ${SCALE_GLSL} hsP=position*hsScale;hsN=normal;hsS=hsScale;
   // Texture in metres on each wall (planks run horizontally).
   vec2 wuv=abs(normal.x)>.5?vec2(hsP.z,hsP.y):vec2(hsP.x,hsP.y);
   vMapUv=wuv/${style.wallScale.toFixed(2)};vNormalMapUv=vMapUv;vRoughnessMapUv=vMapUv;`);
  shader.vertexShader='varying float hsSeed;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n hsSeed=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);');
  shader.fragmentShader='varying vec3 hsP,hsN,hsS;varying float hsSeed;\nfloat hsHash(float n){return fract(sin(n*91.7+hsSeed*317.)*43758.5453);}\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   #ifdef USE_MAP
   // Keep the scan's detail but not its own colour: the instance colour is the paint.
   { vec3 avg=textureLod(map,vMapUv,12.).rgb;diffuseColor.rgb=diffuseColor.rgb/max(sampledDiffuseColor.rgb,1e-3)*mix(sampledDiffuseColor.rgb,sampledDiffuseColor.rgb/max(avg,.05)*.8,.85); }
   #endif`).replace('#include <color_fragment>',`#include <color_fragment>
   if(abs(hsN.y)<.5){
    float along=abs(hsN.x)>.5?hsP.z:hsP.x;float span=abs(hsN.x)>.5?hsS.z:hsS.x;
    // Windows: each house its own bay width; some bays blank; white frames, dark glass.
    float bay=mix(2.5,4.3,hsSeed),fl=3.05;
    float bi=floor((along+span*.5)/bay);vec2 cell=vec2(fract((along+span*.5)/bay),fract((hsP.y-.35)/fl));float storey=floor((hsP.y-.35)/fl);
    bool inWall=storey>=0.&&hsP.y<hsS.y-.5&&abs(along)<span*.5-.7;
    bool sea=hsN.z< -.5; // the ocean side (the lanai side)
    float wide=sea&&storey<.5?.12:mix(.26,.34,hsHash(bi+storey*7.));
    float frame=step(wide,cell.x)*step(cell.x,1.-wide)*step(sea&&storey<.5?.04:.3,cell.y)*step(cell.y,sea&&storey<.5?.78:.76);
    float glass=step(wide+.035,cell.x)*step(cell.x,1.-wide-.035)*step(sea&&storey<.5?.07:.34,cell.y)*step(cell.y,sea&&storey<.5?.75:.72);
    float mull=1.-step(.49,cell.x)*step(cell.x,.51);
    bool skip=!sea&&hsHash(bi*3.1+storey)<.28;
    // Anti-aliased: edges soften by the pixel footprint, and small windows fade to their average tone.
    float px=max(fwidth(along)/bay,fwidth(hsP.y)/fl);
    float bx0=sea&&storey<.5?.04:.3,bx1=sea&&storey<.5?.78:.76;
    float fr=smoothstep(wide-px,wide+px,cell.x)*smoothstep(1.-wide+px,1.-wide-px,cell.x)*smoothstep(bx0-px,bx0+px,cell.y)*smoothstep(bx1+px,bx1-px,cell.y);
    float gl=smoothstep(wide+.035-px,wide+.035+px,cell.x)*smoothstep(1.-wide-.035+px,1.-wide-.035-px,cell.x)*smoothstep(bx0+.03-px,bx0+.03+px,cell.y)*smoothstep(bx1-.03+px,bx1-.03-px,cell.y);
    gl*=mix(1.,smoothstep(.0,.02+px,abs(cell.x-.5)),1.-smoothstep(.05,.15,px));
    vec3 glassC=vec3(.07,.1,.13)+vec3(.2,.26,.32)*pow(cell.y,2.),win=mix(vec3(.93,.93,.9),glassC,gl);
    float far=smoothstep(.12,.4,px);win=mix(win,mix(vec3(.93,.93,.9),glassC,.6),far);
    if(inWall&&!skip)diffuseColor.rgb=mix(diffuseColor.rgb,win,fr*mix(1.,.7,far));
    // Corner boards and a fascia line under the eave.
    {float tp=fwidth(along)+fwidth(hsP.y);float trim=max(smoothstep(span*.5-.14-tp,span*.5-.14+tp,abs(along)),smoothstep(hsS.y-.22-tp,hsS.y-.22+tp,hsP.y));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.93,.9),trim*mix(1.,.5,smoothstep(.1,.4,tp)));}
    // Door near the middle of the long face, ground floor.
    float mid=abs(along)/max(span,1.);if(hsN.z>.5&&mid<.06&&hsP.y<2.2&&hsP.y>.05)diffuseColor.rgb=vec3(.32,.22,.15);
    // Base course and a soft ground contact.
    diffuseColor.rgb*=mix(.62,1.,smoothstep(.0,.55,hsP.y));
   }`).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*.16; // sky fill on shaded walls').replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   if(abs(hsN.y)<.5&&diffuseColor.r<.3&&diffuseColor.b>diffuseColor.r)roughnessFactor=.08; // glass
`);
 };
 m.customProgramCacheKey=()=>'house-walls-v3-'+style.wall;
 return m;
}
/** Roof cladding (corrugated iron or clay tiles) mapped down the slope in metres. */
export function roofMaterial(tex:Tex,style:HouseStyle){
 const m=new THREE.MeshStandardMaterial({map:tex(style.roof+'_diff'),normalMap:tex(style.roof+'_nor'),roughnessMap:tex(style.roof+'_rough'),roughness:1,side:THREE.DoubleSide,color:0xffffff});
 m.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
   ${SCALE_GLSL} vec3 rp=position*hsScale;
   vMapUv=vec2(rp.x,length(rp.yz))/${style.roofScale.toFixed(2)};vNormalMapUv=vMapUv;vRoughnessMapUv=vMapUv;`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   #ifdef USE_MAP
   // Keep the scan's detail but not its own colour: the instance colour is the paint.
   { vec3 avg=textureLod(map,vMapUv,12.).rgb;diffuseColor.rgb=diffuseColor.rgb/max(sampledDiffuseColor.rgb,1e-3)*mix(sampledDiffuseColor.rgb,sampledDiffuseColor.rgb/max(avg,.05)*.8,.85); }
   #endif`);
 };
 m.customProgramCacheKey=()=>'house-roof-v2-'+style.roof;
 return m;
}

export function buildHouses(houses:HouseSpec[],tex:Tex,style:HouseStyle,geometries:THREE.BufferGeometry[],materials:THREE.Material[]){
 const group=new THREE.Group();group.name='Houses (OSM footprints)';
 if(!houses.length)return group;
 const box=new THREE.BoxGeometry(1,1,1).translate(0,.5,0),roofG=gableRoof(),post=new THREE.CylinderGeometry(.5,.5,1,6).translate(0,.5,0);geometries.push(box,roofG,post);
 const wallM=wallMaterial(tex,style),roofM=roofMaterial(tex,style),deckM=new THREE.MeshStandardMaterial({color:0x8a7a66,roughness:.85}),trimM=new THREE.MeshStandardMaterial({color:0xece8de,roughness:.7});
 materials.push(wallM,roofM,deckM,trimM);
 const Y=new THREE.Vector3(0,1,0),q=new THREE.Quaternion(),m=new THREE.Matrix4(),c=new THREE.Color();
 // Two-storey homes step their upper floor back from the sea, over a skirt roof; roofs are hip or gable.
 const hipG=new THREE.ConeGeometry(Math.SQRT1_2,1,4,1).rotateY(Math.PI/4);hipG.translate(0,.5,0);geometries.push(hipG);
 const isHip=(h:HouseSpec)=>style.pitch>0&&(Math.sin(h.x*12.9898+h.z*78.233)*43758.5453%1+1)%1<.5;
 const twoStorey=houses.filter(h=>h.h>5),hip=houses.filter(isHip),gable=houses.filter(h=>!isHip(h));
 const walls=new THREE.InstancedMesh(box,wallM,houses.length),uppers=new THREE.InstancedMesh(box,wallM,Math.max(1,twoStorey.length)),skirts=new THREE.InstancedMesh(box,roofM,Math.max(1,twoStorey.length));
 const roofs=new THREE.InstancedMesh(style.pitch>0?roofG:box,roofM,Math.max(1,gable.length)),hips=new THREE.InstancedMesh(hipG,roofM,Math.max(1,hip.length)),fascia=new THREE.InstancedMesh(box,trimM,houses.length);
 let ui=0,gi=0,hi=0;
 const lanai=houses.filter(h=>h.lanai),rail=new THREE.InstancedMesh(box,trimM,Math.max(1,lanai.length)),deck=new THREE.InstancedMesh(box,deckM,Math.max(1,lanai.length)),lroof=new THREE.InstancedMesh(box,roofM,Math.max(1,lanai.length)),posts=new THREE.InstancedMesh(post,trimM,Math.max(1,lanai.length*3));
 houses.forEach((h,i)=>{
  q.setFromAxisAngle(Y,-h.angle);
  // Long side along local x: the gable ridge follows it.
  const long=h.w>=h.d,rot=long?q.clone():q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Y,Math.PI/2)),W=long?h.w:h.d,D=long?h.d:h.w;
  const two=h.h>5,lowH=two?3.25:h.h;
  m.compose(new THREE.Vector3(h.x,h.base-.5,h.z),rot,new THREE.Vector3(W,lowH+.5,D));walls.setMatrixAt(i,m);walls.setColorAt(i,c.setHex(h.wall));
  // The roofed volume: the whole house, or its stepped-back upper floor.
  let cx=h.x,cz=h.z,RW=W,RD=D;
  if(two){const fwd=new THREE.Vector3(0,0,1).applyQuaternion(rot),side=new THREE.Vector3(1,0,0).applyQuaternion(rot),k=Math.sin(h.x*3.7+h.z*1.3);
   RW=W*(.62+.14*Math.abs(k));RD=D*.74;const o=new THREE.Vector3(h.x,0,h.z).addScaledVector(fwd,D*.13).addScaledVector(side,(W-RW)*.5*k);cx=o.x;cz=o.z;
   m.compose(new THREE.Vector3(cx,h.base+lowH,cz),rot,new THREE.Vector3(RW,h.h-lowH,RD));uppers.setMatrixAt(ui,m);uppers.setColorAt(ui,c.setHex(h.wall));
   m.compose(new THREE.Vector3(h.x,h.base+lowH-.04,h.z),rot,new THREE.Vector3(W+.9,.22,D+.9));skirts.setMatrixAt(ui,m);skirts.setColorAt(ui,c.setHex(h.roof));ui++;}
  const rise=Math.min(RW,RD)*style.pitch*(isHip(h)?1.5:1);
  if(isHip(h)){m.compose(new THREE.Vector3(cx,h.base+h.h-.06,cz),rot,new THREE.Vector3(RW+1.1,rise,RD+1.1));hips.setMatrixAt(hi,m);hips.setColorAt(hi++,c.setHex(h.roof));}
  else{if(style.pitch>0)m.compose(new THREE.Vector3(cx,h.base+h.h,cz),rot,new THREE.Vector3(RW,rise,RD));
   else m.compose(new THREE.Vector3(cx,h.base+h.h-.05,cz),rot,new THREE.Vector3(RW+1.2,.35,RD+1.2)); // flat slab, deep eaves
   roofs.setMatrixAt(gi,m);roofs.setColorAt(gi++,c.setHex(h.roof));}
  m.compose(new THREE.Vector3(cx,h.base+h.h-.28,cz),rot,new THREE.Vector3(RW+.25,.3,RD+.25));fascia.setMatrixAt(i,m);
 });
 lanai.forEach((h,i)=>{
  const long=h.w>=h.d,W=long?h.w:h.d,D=long?h.d:h.w,ang=-h.angle+(long?0:Math.PI/2);q.setFromAxisAngle(Y,ang);
  // Lanai on the seaward side (local -z after the ridge rotation).
  const fwd=new THREE.Vector3(0,0,-1).applyQuaternion(q),side=new THREE.Vector3(1,0,0).applyQuaternion(q),depth=2.6,ctr=new THREE.Vector3(h.x,0,h.z).addScaledVector(fwd,D/2+depth/2);
  const up=h.h>5?3.05:.05; // 2-storey homes: an upper balcony
  m.compose(ctr.clone().setY(h.base+up),q,new THREE.Vector3(W*.7,.25,depth));deck.setMatrixAt(i,m);
  m.compose(ctr.clone().addScaledVector(fwd,depth/2-.05).setY(h.base+up+.25),q,new THREE.Vector3(W*.7,1,.06));rail.setMatrixAt(i,m);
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
