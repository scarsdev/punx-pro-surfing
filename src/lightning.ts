import * as T from 'three';

// Lightning in a storm sky (after ABYSSAL's Lightning.js: github.com/Token-Gremlin/natural-disasters, MIT).
// A strike is a recursively displaced channel with forks, plus a few spider branches crawling along the cloud base,
// drawn as camera-facing additive ribbons (a white-hot core with a blue edge) bright enough for the glare to bloom. Its
// return strokes (1-4, each dimmer) make the bolt stutter. The sky and the scene take one smoothed flash instead, so
// large areas never strobe: the cloud deck lights up round the bolt (weather-sky.ts, which the water's reflections read
// too) and so do the fill light and the environment. Thunder follows at the speed of sound.
// Strikes land out where the camera looks, 3-9 km off, and are drawn scaled in toward the camera (inside the far plane)
// at the same angular size, so the scenery in front still hides them.

export const LIGHTNING={
 /** Strikes a minute at full rain (Cyclonic); Storm's lighter rain brings fewer. */perMinute:6,
 /** Flashes inside the deck a minute, with no bolt to see. */sheetPerMinute:8,
 /** How far off strikes land (m), and how far either side of where the camera looks (radians). */near:3000,far:9000,spread:.7,
 /** The flash's colour (linear), its light on the cloud deck (sky radiance), and its boost to the scene's fill light and
  * environment, for a strike at `near`. */
 colour:[.74,.82,1] as readonly number[],sky:.55,fill:2.2,environment:.8,
 /** Speed of sound (m/s): thunder's delay. */sound:343,
};
const MAX_SEGMENTS=1024,SLOTS=3;

type Segment={a:T.Vector3;b:T.Vector3;fade:number};
type Bolt={segments:Segment[];strokes:{at:number;dur:number;amp:number}[];born:number;end:number;centre:T.Vector3;distance:number;slot:number};

/** How often a weather strikes (a second): only storm skies, more in heavier rain. */
export function lightningRate(clouds:string,rain:number,o=LIGHTNING){return clouds==='storm'?o.perMinute*(.55+.45*Math.min(1,Math.max(0,rain)))/60:0;}

/** A strike's channel from `top` (in the cloud base) to `ground`: recursive midpoint displacement with dead-end forks
 * (the classic bolt), and `crawl` spider branches along the base. */
export function growStrike(top:T.Vector3,ground:T.Vector3,crawl:number,random=Math.random){
 const out:Segment[]=[],perp=new T.Vector3(),up=new T.Vector3();
 const grow=(a:T.Vector3,b:T.Vector3,jitter:number,depth:number,fade:number)=>{
  if(out.length>=MAX_SEGMENTS-8)return;
  if(depth>5||a.distanceTo(b)<40){out.push({a:a.clone(),b:b.clone(),fade});return;}
  const dir=b.clone().sub(a).normalize(),mid=a.clone().add(b).multiplyScalar(.5);
  perp.set(-dir.z,0,dir.x);if(perp.lengthSq()<1e-6)perp.set(1,0,0);perp.normalize();up.crossVectors(dir,perp);
  mid.addScaledVector(perp,(random()-.5)*jitter).addScaledVector(up,(random()-.5)*jitter);
  const side=perp.clone(),lift=up.clone();
  grow(a,mid,jitter*.55,depth+1,fade);grow(mid,b,jitter*.55,depth+1,fade);
  if(depth<3&&random()<.42){
   const len=a.distanceTo(b)*(.35+random()*.45);
   const fork=dir.clone().addScaledVector(side,(random()-.5)*1.5).addScaledVector(lift,(random()-.5)*1.5).normalize();
   grow(mid,mid.clone().addScaledVector(fork,len),jitter*.5,depth+2,fade*.5);
  }
 };
 const height=top.y-ground.y;
 grow(top,ground,height*.42,0,1);
 for(let i=0;i<crawl;i++){
  const a=random()*Math.PI*2,len=height*(.5+random());
  const from=new T.Vector3(top.x,top.y-height*random()*.05,top.z);
  grow(from,new T.Vector3(top.x+Math.cos(a)*len,top.y-height*(.02+random()*.06),top.z+Math.sin(a)*len),len*.3,2,.3);
 }
 return out;
}

/** The bolt's brightness `age` seconds in: each return stroke rises fast and decays with a flicker. */
export function strokeEnvelope(strokes:readonly {at:number;dur:number;amp:number}[],age:number){
 let amp=0;
 for(const s of strokes){const u=(age-s.at)/s.dur;if(u>=0&&u<=1)amp=Math.max(amp,s.amp*Math.pow(1-u,1.7)*(.75+.25*Math.sin(u*61)));}
 return amp;
}
/** The sky's and scene's smoothed flash for a bolt: up in 30 ms, held through its strokes, then a 0.2 s fall. */
export function flashEnvelope(start:number,end:number,age:number){
 if(age<start)return 0;
 return Math.min(1,(age-start)/.03)*(age<=end?1:Math.exp(-(age-end)/.2));
}

const vertexShader=`
attribute vec3 aStart,aEnd;attribute float aWidth;attribute vec2 aLife;
uniform float boltIntensity[${SLOTS}];uniform vec3 boltCentre[${SLOTS}];uniform float reach,haze,pixelAngle,cloudBase;
varying vec2 vUv;varying float vIntensity;
void main(){
 int bi=int(aLife.x+.5);
 float intensity=boltIntensity[bi]*aLife.y;
 // Scaled in toward the eye to sit inside the far plane: the same angle, and the same width in pixels.
 float dist=length(boltCentre[bi]-cameraPosition),k=min(1.,reach/max(dist,1.));
 vec3 a=cameraPosition+(aStart-cameraPosition)*k,b=cameraPosition+(aEnd-cameraPosition)*k,seg=b-a;
 vec3 side=cross(seg,cameraPosition-(a+b)*.5);side/=max(length(side),1e-6);
 // Widths in pixels (the glare blooms the rest), whatever the distance.
 float w=aWidth*pixelAngle*dist*k*step(.001,intensity);
 vUv=position.xy;
 // Out of the cloud base: the channel above it is hidden in the deck.
 float y=mix(aStart.y,aEnd.y,position.y);
 vIntensity=intensity*mix(.35,1.,exp(-dist*haze*dist*haze))*(1.-smoothstep(cloudBase-90.,cloudBase+30.,y));
 gl_Position=projectionMatrix*viewMatrix*vec4(a+seg*position.y+side*(position.x*w),1.);
}`;
const fragmentShader=`
uniform vec3 colour;varying vec2 vUv;varying float vIntensity;
void main(){
 float r=abs(vUv.x);
 gl_FragColor=vec4((vec3(1.,.98,.95)*exp(-r*r*9.)+colour*exp(-r*r*2.5)*.18)*vIntensity*36.,1.);
}`;

/** The flash's targets: the lighting uniforms the sky reads (weather-sky.ts), the fill light, the scene. */
type FlashTargets={uniforms:{lightningFlash:{value:T.Vector4};lightningDir:{value:T.Vector3}};fill:T.Light;scene:T.Scene};

export function createLightning(targets:FlashTargets,random=Math.random){
 const geometry=new T.InstancedBufferGeometry();
 // A quad per segment: x across, y along. (No halo quads: segment by segment they read as feathers; the glare blooms
 // the core instead.)
 geometry.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,0,0,1,0,0,1,1,0,-1,0,0,1,1,0,-1,1,0]),3));
 const attribute=(size:number)=>new T.InstancedBufferAttribute(new Float32Array(MAX_SEGMENTS*size),size).setUsage(T.DynamicDrawUsage);
 const aStart=attribute(3),aEnd=attribute(3),aWidth=attribute(1),aLife=attribute(2);
 geometry.setAttribute('aStart',aStart);geometry.setAttribute('aEnd',aEnd);geometry.setAttribute('aWidth',aWidth);geometry.setAttribute('aLife',aLife);
 geometry.instanceCount=0;
 const uniforms={boltIntensity:{value:new Array<number>(SLOTS).fill(0)},boltCentre:{value:Array.from({length:SLOTS},()=>new T.Vector3())},reach:{value:1800},haze:{value:0},pixelAngle:{value:.001},cloudBase:{value:700},colour:{value:new T.Color().fromArray(LIGHTNING.colour)}};
 const material=new T.ShaderMaterial({name:'Lightning',uniforms,vertexShader,fragmentShader,transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:true});
 const mesh=new T.Mesh(geometry,material);mesh.name='Lightning';mesh.frustumCulled=false;mesh.renderOrder=20;mesh.visible=false;
 const bolts:Bolt[]=[],thunder:{at:number;gain:number;rate:number}[]=[];
 const forward=new T.Vector3(),flashDir=new T.Vector3(0,.3,-1).normalize(),sheetDir=new T.Vector3(0,.3,-1).normalize();
 let time=0,sheet=0,flash=0,dirty=false;

 function rebuild(){
  let n=0;
  for(const bolt of bolts)for(const s of bolt.segments){
   if(n>=MAX_SEGMENTS)break;
   aStart.setXYZ(n,s.a.x,s.a.y,s.a.z);aEnd.setXYZ(n,s.b.x,s.b.y,s.b.z);
   aWidth.setX(n,2.2*(.6+.4*s.fade));aLife.setXY(n,bolt.slot,s.fade);n++; // (half-width in pixels)
  }
  for(const a of [aStart,aEnd,aWidth,aLife]){a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true;}
  geometry.instanceCount=n;dirty=false;
 }
 function strike(camera:T.Camera,base:number,ground:number){
  camera.getWorldDirection(forward);
  const yaw=Math.atan2(forward.z,forward.x)+(random()-.5)*2*LIGHTNING.spread,distance=LIGHTNING.near+random()*(LIGHTNING.far-LIGHTNING.near);
  const x=camera.position.x+Math.cos(yaw)*distance,z=camera.position.z+Math.sin(yaw)*distance,height=base*(1.02+random()*.12);
  const top=new T.Vector3(x,ground+height,z),foot=new T.Vector3(x+(random()-.5)*height*.5,ground,z+(random()-.5)*height*.5);
  const strokes:Bolt['strokes']=[],count=1+Math.floor(random()*4);let t=0;
  for(let i=0;i<count;i++){strokes.push({at:t,dur:.035+random()*.09,amp:Math.pow(.62,i)});t+=.04+random()*.11;}
  const used=new Set(bolts.map(b=>b.slot));if(used.size>=SLOTS){used.delete(bolts.shift()!.slot);}
  let slot=0;while(used.has(slot))slot++;
  bolts.push({segments:growStrike(top,foot,Math.floor(random()*2),random),strokes,born:time,end:t,centre:top.clone().lerp(foot,.6),distance,slot});
  thunder.push({at:time+distance/LIGHTNING.sound,gain:Math.min(1,Math.max(.3,LIGHTNING.near*1.2/distance)),rate:.82+.18*(LIGHTNING.near/distance)});
  dirty=true;
 }
 const api={
  mesh,
  /** Called as a strike's thunder arrives: `gain` (0..1) and `rate` (lower for a far one). */
  onThunder:undefined as undefined|((gain:number,rate:number)=>void),
  /** The smoothed flash now (about 1 for a strike at LIGHTNING.near). */
  get flash(){return flash;},
  get bolts(){return bolts.length;},
  /** Step the storm: `rate` strikes a second (lightningRate), the cloud base and sea level (m), the fog's density, the
   * drawing buffer's height (px). dt 0 (paused) holds everything. */
  update(dt:number,camera:T.PerspectiveCamera,rate:number,base:number,ground:number,haze:number,viewHeight=720){
   uniforms.reach.value=camera.far*.9;uniforms.haze.value=haze;uniforms.cloudBase.value=ground+base;
   uniforms.pixelAngle.value=2*Math.tan(T.MathUtils.degToRad(camera.fov)/2)/Math.max(1,viewHeight);
   if(dt>0){
    time+=dt;
    if(rate>0&&random()<rate*dt)strike(camera,base,ground);
    if(rate>0&&random()<rate*(LIGHTNING.sheetPerMinute/LIGHTNING.perMinute)*dt){
     camera.getWorldDirection(forward);const yaw=Math.atan2(forward.z,forward.x)+(random()-.5)*2.4;
     sheet=Math.max(sheet,.25+.4*random());sheetDir.set(Math.cos(yaw),.25,Math.sin(yaw)).normalize();
    }
    sheet*=Math.exp(-dt*5.5);
    for(let i=thunder.length-1;i>=0;i--)if(thunder[i].at<=time){const t=thunder.splice(i,1)[0];api.onThunder?.(t.gain,t.rate);}
   }
   let strongest=sheet*.45;flashDir.copy(sheetDir);
   uniforms.boltIntensity.value.fill(0);
   for(let i=bolts.length-1;i>=0;i--){
    const b=bolts[i],age=time-b.born;
    if(age>b.end+.6){bolts.splice(i,1);dirty=true;continue;}
    uniforms.boltIntensity.value[b.slot]=strokeEnvelope(b.strokes,age);uniforms.boltCentre.value[b.slot].copy(b.centre);
    const glow=flashEnvelope(0,b.end,age)*LIGHTNING.near/b.distance;
    if(glow>strongest){strongest=glow;flashDir.copy(b.centre).sub(camera.position).normalize();}
   }
   flash=strongest;
   if(dirty)rebuild();
   mesh.visible=geometry.instanceCount>0;
  },
  /** Runs `draw` with the flash on the sky, the fill light and the environment; everything else drawn (the water probe,
   * the bakes) sees none, so no flash is caught and held in a reflection. */
  lit(draw:()=>void){
   if(flash<=1e-4){draw();return;}
   const {uniforms:u,fill,scene}=targets,fillWas=fill.intensity,envWas=scene.environmentIntensity,c=LIGHTNING.colour;
   u.lightningFlash.value.set(c[0]*flash*LIGHTNING.sky,c[1]*flash*LIGHTNING.sky,c[2]*flash*LIGHTNING.sky,flash>sheet*.45+1e-4?1:.4);u.lightningDir.value.copy(flashDir);
   fill.intensity=fillWas+flash*LIGHTNING.fill;scene.environmentIntensity=envWas+flash*LIGHTNING.environment;
   try{draw();}finally{fill.intensity=fillWas;scene.environmentIntensity=envWas;u.lightningFlash.value.set(0,0,0,0);}
  },
  /** A strike now, where the camera looks (dev). */
  strike(camera:T.Camera,base=700,ground=0){strike(camera,base,ground);},
  dispose(){geometry.dispose();material.dispose();},
 };
 return api;
}
