import * as T from 'three';
import {createBeachDressing} from './beach-dressing';
import {createTavaruaCoastalWater} from './tavarua-coastal-water';
import {buildTavaruaEvent} from './tavarua-event';
import {createTavaruaWildlife} from './tavarua-wildlife';
import {buildTavaruaBoats} from './tavarua-boats';
import {tavaruaPalmGeometry} from './tavarua-palms';
import {tavaruaBeachHeight} from './tavarua-island';
import {createTavaruaRestaurants} from './tavarua-restaurants';
import type {FinishVenueKit} from './finish-venue-kit';

/** Resort beach kit: pale sand, low hip-roof bures and open timber verandas. */
export function buildTavaruaFinishResort(kit:FinishVenueKit){
 const {part,box,rod,sign}=kit,base=tavaruaBeachHeight(0,0),ground=(x:number,z:number)=>tavaruaBeachHeight(x,z)-base;
 const beachDetails=createBeachDressing('cloudbreak',ground);kit.root.add(beachDetails.root);
 const groundParts:number[]=[],colours:number[]=[],indices:number[]=[],nx=150,nz=110;
 const sand=new T.Color(0xfff1d1),wet=new T.Color(0xe6d5b5),green=new T.Color(0x507944);
 for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
  const x=-150+i*2,z=-38+j*2.05,h=tavaruaBeachHeight(x,z),y=h-base;
  groundParts.push(x,y,z);const grass=T.MathUtils.smoothstep(z,12,28)*T.MathUtils.smoothstep(h,1.8,3.5);
  const c=wet.clone().lerp(sand,T.MathUtils.smoothstep(h,-.3,1.2)).lerp(green,grass);c.multiplyScalar(.97+.03*Math.sin(x*11+z*5));colours.push(c.r,c.g,c.b);
  if(i<nx&&j<nz){const a=i*(nz+1)+j,b=a+nz+1;indices.push(a,a+1,b,b,a+1,b+1);}
 }
 const terrain=new T.BufferGeometry();terrain.setAttribute('position',new T.Float32BufferAttribute(groundParts,3));terrain.setAttribute('color',new T.Float32BufferAttribute(colours,3));terrain.setIndex(indices);terrain.computeVertexNormals();
 // The terrain has its own colour material and is disposed by the scene kit.
 const coastalActive={value:0};
 const terrainMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.98});
 terrainMaterial.onBeforeCompile=shader=>{
  shader.uniforms.coastalActive=coastalActive;
  shader.vertexShader='varying vec3 beachPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n beachPoint=position;');
  shader.fragmentShader='uniform float coastalActive;varying vec3 beachPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   if(coastalActive>.5&&beachPoint.y<${(-base-.12).toFixed(5)})discard;
   float grain=fract(sin(dot(floor(beachPoint.xz*70.),vec2(12.9898,78.233)))*43758.5453);
   diffuseColor.rgb*=.90+.10*grain;`);
 };terrainMaterial.customProgramCacheKey=()=> 'tavarua-sand-grain-coastal-v2';const mesh=new T.Mesh(terrain,terrainMaterial);mesh.name='Tavarua pale sand and planted island';mesh.receiveShadow=true;kit.root.add(mesh);
 const sun=new T.DirectionalLight(0xffedce,2.8);sun.position.set(-28,44,20);sun.target.position.set(-4,0,0);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-42,right:42,top:34,bottom:-34,near:1,far:120});sun.shadow.normalBias=.025;sun.shadow.bias=-.00012;kit.root.add(sun,sun.target);
 const surf=createTavaruaRestaurants();kit.root.add(surf.root);
 let coastalEnabled=true,coastalRoot:T.Group|undefined,breakerMaterial:T.ShaderMaterial|undefined;
 const syncWater=()=>{const active=coastalEnabled&&!!coastalRoot;coastalActive.value=active?1:0;if(coastalRoot)coastalRoot.visible=active;surf.setCoastalWater(active,active?breakerMaterial:undefined);};
 const coastal=createTavaruaCoastalWater(kit.root,water=>{coastalRoot=water.root;breakerMaterial=water.createBreakerMaterial(base);syncWater();});
 const wildlife=createTavaruaWildlife();kit.root.add(wildlife.root);buildTavaruaBoats(kit);const event=buildTavaruaEvent(kit);
 // Each prop is grounded on the same beach shape as the surfer.
 function hipRoof(x:number,y:number,z:number,w:number,d:number){
  const v=[-w/2,0,-d/2,w/2,0,-d/2,w/2,0,d/2,-w/2,0,d/2,-w*.28,2.1,0,w*.28,2.1,0];
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex([0,4,1,1,4,5,1,5,2,2,5,3,3,5,4,3,4,0]);g.computeVertexNormals();g.translate(x,y,z);part(g,0x94afa8,[0,0,0]);
  for(let i=0;i<=28;i++){const xx=-w/2+i*w/28,peak=2.1*Math.min(1,(w/2-Math.abs(xx))/(w*.22));for(const side of [-1,1])rod([x+xx,y,z+side*d/2],[x+xx,y+peak,z],.012,0x7f9690);}
 }
 function bure(x:number,z:number,w:number=8,d:number=7){
  const y=ground(x,z);box([w,.28,d+2],[x,y+.25,z-.6],0x9a7851);box([w,2.7,d],[x,y+1.75,z],0xc9b38e);
  hipRoof(x,y+3.15,z,w+1.5,d+2.5);
  for(const sx of [-1,1]){box([1.4,1.3,.08],[x+sx*w*.27,y+1.95,z-d/2-.05],0x275f65);box([1.7,.10,.22],[x+sx*w*.27,y+1.25,z-d/2-.06],0xf1e2c5);}
  box([1.15,2.25,.10],[x,y+1.47,z-d/2-.06],0x745039);
  for(const sx of [-1,1])rod([x+sx*w*.45,y,z-d/2-1.2],[x+sx*w*.45,y+3.05,z-d/2-1.2],.065,0xe6d9b8);
  for(let k=0;k<3;k++)box([2.5,.16,.55],[x,y-.03+k*.14,z-d/2-2.15+k*.45],0xb9a17a);
 }
 // Twin hip-roof villa from the supplied coastal aerial: open raised timber
 // verandas, wraparound rails, pale walls and green-grey metal roofs.
 function villaWing(x:number,z:number,w:number,d:number,upper:boolean){
  const y=ground(x,z),floor=y+.65;
  box([w,.28,d],[x,floor,z],0xa78b65);box([w-2,2.75,d-2],[x,floor+1.52,z+.45],0xe6d6ae);
  for(const dx of [-w/2+.3,w/2-.3])for(const dz of [-d/2+.3,d/2-.3])rod([x+dx,y,z+dz],[x+dx,floor+3.15,z+dz],.12,0x947356);
  for(const xx of [-w*.33,0,w*.33]){box([1.7,2.15,.10],[x+xx,floor+1.25,z-d/2+.90],0x294f54);box([.08,2.3,.11],[x+xx,floor+1.26,z-d/2+.82],0xecdec1);}
  for(const edge of [-1,1]){
   rod([x-w/2,floor+1,z+edge*d/2],[x+w/2,floor+1,z+edge*d/2],.05,0xe7d5b1);
   for(let i=0;i<=12;i++)rod([x-w/2+i*w/12,floor,z+edge*d/2],[x-w/2+i*w/12,floor+1,z+edge*d/2],.027,0x916e4c);
  }
  for(const xx of [-w*.30,0,w*.30]){
   box([1.65,1.95,.08],[x+xx,floor+1.35,z+d/2-1.04],0x315e63);
   box([.08,2.08,.10],[x+xx,floor+1.35,z+d/2-1.10],0xf1e5c9);
   box([1.83,.09,.10],[x+xx,floor+.34,z+d/2-1.10],0xf1e5c9);
  }
  for(const zz of [-d*.24,d*.24])box([.10,1.9,1.45],[x+w/2-1.04,floor+1.35,z+zz],0x30585b);
  for(let j=0;j<13;j++)box([w-2,.035,.02],[x,floor+.22+j*.20,z+d/2-1.02],0xc8b58e);
  for(let i=0;i<14;i++)box([w,.02,.07],[x,floor+.16,z-d/2+i*d/14],0x876347);
  if(upper){
   box([w,.22,d],[x,floor+3.2,z],0xab8b5f);box([w-2,2.3,d-3],[x,floor+4.45,z+.6],0xe3d5ae);
   for(const xx of [-w/2+.3,0,w/2-.3])rod([x+xx,floor+3.2,z-d/2+.15],[x+xx,floor+5.6,z-d/2+.15],.09,0x887054);
   for(let i=0;i<12;i++)rod([x-w/2+i*w/11,floor+3.2,z-d/2],[x-w/2+i*w/11,floor+4.2,z-d/2],.032,0x9c7955);
   rod([x-w/2,floor+4.2,z-d/2],[x+w/2,floor+4.2,z-d/2],.07,0xd6c19d);
   hipRoof(x,floor+5.75,z,w+2,d+2);
  }else hipRoof(x,floor+3.1,z,w+2,d+2);
  for(let i=0;i<5;i++)box([2.1,.14,.45],[x+2,y+i*.13,z-d/2-2.0+i*.38],0xd9c5a0);
 }
 villaWing(-19,6,11,9,false);villaWing(-23,16,12,10,true);
 for(const [x,z] of [[-45,18],[-38,39],[23,38],[42,40]])bure(x,z,9,8);
 const welcome=sign('TAVARUA  /  ISLAND LIFE',8,.65,[-19,ground(-19,6)+3.2,1.4],'#237d72','#fff6da');
 welcome.rotation.y=0;
 // Board racks, resort loungers, parasols and colourful pennants.
 for(const side of [-1,1]){
  const x=side*17,z=8,y=ground(x,z);
  for(let i=0;i<4;i++){const g=new T.SphereGeometry(1,12,7);g.scale(.30,1.04,.065);g.rotateZ(side*.12);part(g,[0xf4b860,0x64c3b7,0xe17d67,0xffe4af][i],[x+i*.56*side,y+1.05,z]);}
  for(const dz of [-.3,.3])rod([x-.4,y+.45,z+dz],[x+side*2.2,y+.45,z+dz],.055,0x806142);
  for(let i=0;i<3;i++){const xx=side*(23+i*3),zz=11+(i%2)*3,yy=ground(xx,zz);box([.85,.16,1.9],[xx,yy+.42,zz],0xe6d4a5);const back=new T.BoxGeometry(.85,.10,.70);back.rotateX(-.5);part(back,0xf0e2bc,[xx,yy+.63,zz+.80]);}
  const ux=side*26,uz=11,uy=ground(ux,uz);rod([ux,uy,uz],[ux,uy+3.0,uz],.055,0x856447);part(new T.ConeGeometry(2.4,.8,12),0xeabf77,[ux,uy+3.0,uz]);
 }
 for(const side of [-1,1]){
  const x=side*8.4,z=-1,y=ground(x,z);rod([x,y,z],[x,y+4.2,z],.045,0xc7aa77);
  const banner=sign('TAVARUA',1.0,2.8,[x,y+2.5,z],side<0?'#df784c':'#148b86','#fff5d6');banner.rotation.y=0;
 }
 const palm=tavaruaPalmGeometry();
 const palmSpots:number[][]=[[-6.8,-10,.90],[6.8,-10,.94],[-7,-1,.77],[7,-1,.79],[-3.8,5,.78],[3.8,5,.81],[-10,-1,1.05],[-31,0,1.55],[-36,12,1.7],[11,0,1.10],[28,13,1.5],[-13,22,1.6],[-8,34,1.55]];
 for(let i=0;i<42;i++){const angle=i*2.39996;const x=-42+Math.sin(angle)*(12+i%6*3),z=12+Math.floor(i/6)*7;palmSpots.push([x,z,1.35+(i%5)*.10]);}
 palmSpots.forEach(([x,z,scale],i)=>{
  const at=[x,ground(x,z),z];for(const [g,c] of [[palm.trunk,0x947451],[palm.fronds,i%3?0x398242:0x5a994b],[palm.coconuts,0x929754]] as const){const copy=g.clone();copy.scale(scale,scale,scale);copy.rotateY(i*2.4);part(copy,c,at);}
 });
 Object.values(palm).forEach(g=>g.dispose());
 // Dense broadleaf understory hides the rigid ground boundary behind the bures.
 for(let i=0;i<160;i++){const a=i*2.39996,x=-27+Math.sin(a)*(13+(i%9)*3.5),z=20+(i%8)*7.0,y=ground(x,z);if(x>-15&&x<27&&z<48)continue;const g=new T.SphereGeometry(1,12,9);g.scale(1.6+(i%4)*.4,1.3+(i%3)*.4,1.8);part(g,i%3?0x3c6338:0x547840,[x,y+1.3,z]);}
 // Lagoon boats and the distant island ridgeline visible in the photograph.
 const ridgeVertices:number[]=[],ridgeIndex:number[]=[];
 for(let i=0;i<=180;i++){
  const x=-1100+i*12,fade=Math.sin(i/180*Math.PI)**.8;
  const y=(12+Math.sin(i*.073)**2*17+Math.sin(i*.231+.4)**2*8+Math.sin(i*.57)**2*2)*fade;
  ridgeVertices.push(x,-base-3,-1350,x,y-base,-1320+Math.sin(i*.13)*10,x,-base-3,-1280);
  if(i<180){const a=i*3,b=a+3;ridgeIndex.push(a,b,a+1,b,b+1,a+1,a+1,b+1,a+2,b+1,b+2,a+2);}
 }
 const ridge=new T.BufferGeometry();ridge.setAttribute('position',new T.Float32BufferAttribute(ridgeVertices,3));ridge.setIndex(ridgeIndex);ridge.computeVertexNormals();const ridgeMat=new T.MeshBasicMaterial({color:0x7099af,side:T.DoubleSide});const ridgeMesh=new T.Mesh(ridge,ridgeMat);kit.root.add(ridgeMesh);
 return {prepare(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,t:number){if(coastalEnabled)coastal.prepare(renderer,scene,camera,t);},setCoastalEnabled(enabled:boolean){coastalEnabled=enabled;syncWater();},get waterDiagnostics(){return {...coastal.diagnostics,enabled:coastalEnabled};},update(t:number){surf.update(t);wildlife.update(t);event.update(t);},dispose(){beachDetails.dispose();coastal.dispose();sun.dispose();wildlife.dispose();surf.dispose();ridge.dispose();ridgeMat.dispose();terrain.dispose();terrainMaterial.dispose();}};
}
