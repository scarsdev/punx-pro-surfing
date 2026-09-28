import * as T from 'three';
import {createFinishCrowd,type Guest} from './finish-crowd';
import {createFinishDolphins} from './finish-dolphins';
import type {FinishSummary} from './ride-finish';

// Registered to the user's screenshot, using the clean original gallery image.
// These UVs preserve its crop, horizon, villa and Restaurants' actual reef angle.
export const TAVARUA_REFERENCE={aspect:2926/2258,crop:[.06908463,.05503398,.86355786,.94373081] as const};
export function referenceViewport(width:number,height:number){
 const h=Math.min(height,width/TAVARUA_REFERENCE.aspect),w=h*TAVARUA_REFERENCE.aspect;
 return {x:(width-w)/2,y:(height-h)/2,width:w,height:h};
}
export function createTavaruaPhotoFinish(){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,.5,-.5,.01,30);camera.position.z=10;
 const clock={value:0},motion={value:1},map=new T.TextureLoader().load('/finish/tavarua-villa-reference.avif',()=>ready=true);map.colorSpace=T.SRGBColorSpace;
 let ready=false,scoreKey='';const ownedGeometries:T.BufferGeometry[]=[],ownedMaterials:T.Material[]=[],ownedTextures:T.Texture[]=[map];
 const crop=TAVARUA_REFERENCE.crop;
 const backgroundMaterial=new T.ShaderMaterial({depthWrite:false,uniforms:{photo:{value:map},photoCrop:{value:new T.Vector4(...crop)},clock,motion},
 vertexShader:'varying vec2 photoUV;void main(){photoUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform sampler2D photo;uniform vec4 photoCrop;uniform float clock,motion;varying vec2 photoUV;
 float band(float y,float a,float b,float feather){return smoothstep(a-feather,a,y)*(1.-smoothstep(b,b+feather,y));}
 float coast(float x){
  if(x<.10)return mix(.475,.503,x/.10);
  if(x<.30)return mix(.503,.543,(x-.10)/.20);
  if(x<.40)return mix(.543,.628,(x-.30)/.10);
  if(x<.55)return mix(.628,.664,(x-.40)/.15);
  if(x<.66)return mix(.664,.703,(x-.55)/.11);
  if(x<.72)return mix(.703,.760,(x-.66)/.06);
  return 1.2;
 }
 void main(){
  vec2 p=vec2(photoUV.x,1.-photoUV.y),q=p;
  // Only the sea is displaced. The villa, sand silhouette and skyline stay registered.
  float sea=band(p.y,.397,coast(p.x)-.007,.006);
  sea=max(sea,smoothstep(.73,.76,p.x)*smoothstep(.40,.42,p.y));
  float lowerShore=mix(1.02,.775,clamp((p.x-.40)/.31,0.,1.));
  sea=max(sea,smoothstep(lowerShore+.012,lowerShore+.025,p.y)*smoothstep(.40,.45,p.x));
  float nearWater=smoothstep(.42,.9,p.y);
  q.x+=sin(p.y*490.+clock*.9)*sin(p.x*160.-clock*.6)*.00055*sea*nearWater*motion;
  q.y+=sin(p.x*360.+clock*.8)*.00035*sea*nearWater*motion;
  // The feather line remains at its photographed angle. A small travelling
  // highlight rides the existing foam; no new horizontal wave rows are drawn.
  float rail=.443+p.x*.021;
  float reef=exp(-pow((p.y-rail)/.0028,2.))*(1.-smoothstep(.42,.57,p.x));
  float pulse=.5+.5*sin(p.x*58.-clock*2.1);
  float foamBand=exp(-pow((p.y-rail)/.008,2.))*(1.-smoothstep(.50,.58,p.x));
  float drift=sin(clock*.45+p.x*8.)*.0055*foamBand*motion;
  q+=vec2(drift,drift*.021);
  vec2 sampleUV=vec2(photoCrop.x+q.x*photoCrop.z,1.-(photoCrop.y+q.y*photoCrop.w));
  vec3 c=texture2D(photo,sampleUV).rgb;
  c+=reef*pulse*.028*motion;
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`});
 const backGeo=new T.PlaneGeometry(TAVARUA_REFERENCE.aspect,1),back=new T.Mesh(backGeo,backgroundMaterial);back.position.z=-4;scene.add(back);ownedGeometries.push(backGeo);ownedMaterials.push(backgroundMaterial);
 const ceremony=new T.Group();ceremony.position.set((.545-.5)*TAVARUA_REFERENCE.aspect,.5-.855,.2);ceremony.scale.setScalar(.019);ceremony.rotation.set(.64,-.18,.24);scene.add(ceremony);
 const guests:Guest[]=[];const skins=[0xbb855c,0xe7bd9a,0x81563d,0x543928];
 for(let i=0;i<18;i++){
  const side=i%2?-1:1;guests.push({x:side*(2.2+(i%3)*.55),z:-1.7+Math.floor(i/2)*.45,y:0,role:i%7===0?'crew':i%4===0?'bikini':i%6===0?'pro':'fan',seed:i+3,skin:skins[i%4],shirt:[0xeeba65,0x17a8ac,0xf08c85,0xeee0b9][i%4]});
 }
 for(let i=0;i<3;i++)guests.push({x:(i-1)*1.35,z:-2.3,y:0,role:'judge',seed:i+40,skin:skins[i%4],shirt:0xffe8c3});
 for(const side of [-1,1])guests.push({x:side*4.3,z:.8,y:0,role:'camera',seed:59,skin:skins[1],shirt:0x296f76});
 const crowd=createFinishCrowd(guests);ceremony.add(crowd.root);
 const timber=new T.MeshStandardMaterial({color:0xb49465,roughness:.8}),teal=new T.MeshStandardMaterial({color:0x168586,roughness:.7});ownedMaterials.push(timber,teal);
 function box(w:number,h:number,d:number,x:number,y:number,z:number,mat:T.Material){const g=new T.BoxGeometry(w,h,d),m=new T.Mesh(g,mat);ownedGeometries.push(g);m.position.set(x,y,z);ceremony.add(m);return m;}
 box(4.8,.12,.7,0,.88,-1.85,teal);for(const x of [-2,2])box(.07,.9,.45,x,.43,-1.85,timber);
 for(const side of [-1,1]){const x=side*4.3;box(.28,.22,.43,x,1.5,1.14,teal);for(const dx of [-.20,.20]){const leg=box(.035,1.4,.035,x+dx,.7,1.15,timber);leg.rotation.z=dx;}}
 const shadowGeo=new T.CircleGeometry(.3,16);shadowGeo.rotateX(-Math.PI/2);ownedGeometries.push(shadowGeo);
 const shadowMat=new T.MeshBasicMaterial({color:0x524e42,transparent:true,opacity:.25,depthWrite:false});ownedMaterials.push(shadowMat);
 for(const g of [...guests,{x:0,z:0}]){const m=new T.Mesh(shadowGeo,shadowMat);m.position.set(g.x+.09,.01,g.z+.1);ceremony.add(m);}
 const heroAnchor=new T.Group();ceremony.add(heroAnchor);
 const boardGeo=new T.SphereGeometry(1,18,10);boardGeo.scale(.29,.045,1.02);ownedGeometries.push(boardGeo);const board=new T.Mesh(boardGeo,new T.MeshStandardMaterial({color:0xfff2ce,roughness:.4}));board.position.set(.8,.06,.6);board.rotation.y=.6;ownedMaterials.push(board.material);ceremony.add(board);
 const cards:T.Mesh[]=[],cardCanvases:HTMLCanvasElement[]=[],cardMaps:T.CanvasTexture[]=[];
 for(let i=0;i<3;i++){
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=160;cardCanvases.push(canvas);const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;cardMaps.push(tex);ownedTextures.push(tex);
  const mat=new T.MeshBasicMaterial({map:tex,side:T.DoubleSide});ownedMaterials.push(mat);const geo=new T.PlaneGeometry(.8,.5);ownedGeometries.push(geo);const card=new T.Mesh(geo,mat);card.position.set((i-1)*1.35,1.2,-2.0);ceremony.add(card);cards.push(card);
 }
 const dolphinAnchor=new T.Group();dolphinAnchor.position.set((.82-.5)*TAVARUA_REFERENCE.aspect,.5-.72,.3);dolphinAnchor.scale.setScalar(.011);dolphinAnchor.rotation.x=.64;scene.add(dolphinAnchor);
 const dolphins=createFinishDolphins(0);dolphins.root.position.z=22;dolphinAnchor.add(dolphins.root);
 scene.add(new T.HemisphereLight(0xd7f3ff,0xc5a578,2.4));const sun=new T.DirectionalLight(0xffefd8,2.6);sun.position.set(-3,5,5);scene.add(sun);
 const previousPosition=new T.Vector3(),previousScale=new T.Vector3(),previousQuaternion=new T.Quaternion();
 function render(renderer:T.WebGLRenderer,actor:T.Object3D|undefined,age:number,summary:FinishSummary,reducedMotion=false){
  const size=renderer.getSize(new T.Vector2()),frame=referenceViewport(size.x,size.y);camera.left=-size.x/size.y*.5;camera.right=-camera.left;camera.top=.5;camera.bottom=-.5;camera.updateProjectionMatrix();
  const framing=frame.height/size.y;scene.scale.setScalar(framing);clock.value=age;motion.value=reducedMotion?0:1;
  const reveal=T.MathUtils.smoothstep(age,8,9.8);crowd.update(reducedMotion?10:age,reveal);dolphins.update(reducedMotion?0:age);
  const key=summary.cards.join(':');if(key!==scoreKey){scoreKey=key;cardCanvases.forEach((canvas,i)=>{const ctx=canvas.getContext('2d')!;ctx.fillStyle='#0c5663';ctx.fillRect(0,0,256,160);ctx.strokeStyle='#f6ddb4';ctx.lineWidth=7;ctx.strokeRect(4,4,248,152);ctx.fillStyle='#fff7cf';ctx.font='bold 105px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(summary.cards[i].toFixed(1),128,86);cardMaps[i].needsUpdate=true;});}
  cards.forEach((card,i)=>{card.visible=age>=8+i*.6;card.position.y=1.2+.8*reveal;});
  const parent=actor?.parent;
  if(actor){previousPosition.copy(actor.position);previousScale.copy(actor.scale);previousQuaternion.copy(actor.quaternion);heroAnchor.add(actor);actor.position.set(.1,0,0);actor.quaternion.identity();}
  const oldColor=renderer.getClearColor(new T.Color()),oldAlpha=renderer.getClearAlpha();renderer.setClearColor(0x041c29,1);renderer.render(scene,camera);renderer.setClearColor(oldColor,oldAlpha);
  if(actor&&parent){parent.add(actor);actor.position.copy(previousPosition);actor.scale.copy(previousScale);actor.quaternion.copy(previousQuaternion);actor.updateMatrixWorld(true);}
  return frame;
 }
 return {get ready(){return ready;},render,dispose(){crowd.dispose();dolphins.dispose();ownedGeometries.forEach(g=>g.dispose());ownedMaterials.forEach(m=>m.dispose());ownedTextures.forEach(t=>t.dispose());scene.clear();}};
}
