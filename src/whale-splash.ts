import * as T from 'three';
import {followLight} from './effect-light';

/**
 * A whale's white water (the user, Oct 24 2026: "Fix whale splash animation its terrible atm": it was a few faint soft
 * discs and a hard white ring on the water; then, of round clumps: "we dont need the cauliflowers ... They dont look like
 * what happens when a whale splashes"). Water thrown, not clouds: bursting out, it sheets water off itself in jets round
 * its body; crashing back down on its side it throws a column of jets up along its length and a crown of them out round
 * it, a burst of spray, all of it streaking as it flies (each drawn out along its own motion, as a camera's shutter
 * catches flying water) and raining back down; a thin mist hangs a moment; it leaves a patch of boiling white foam on the
 * water and a ripple.
 * Each splash is drawn from its age alone (each particle's flight in closed form: thrown, dragged, falling back), so a
 * replay or a scrub draws it the same; a splash's `seed` picks its particles.
 */
export const WHALE_SPLASH={
 /** The landing: `jets` of white water (along the body `length` m: a `column` thrown `up` m/s, the rest a crown thrown
  * `out` m/s and `crownUp`), their width (m; the column's wider: a wall of white water); fine `spray` and its droplets'
  * width; `mist` (m across); how long it lasts (s). */
 land:{jets:200,column:.35,length:12,up:[13,23] as const,out:[7,15] as const,crownUp:[7,13] as const,jet:[.6,1.4] as const,columnJet:[1.2,2.6] as const,
  spray:280,sprayUp:[9,24] as const,sprayOut:[5,17] as const,droplet:[.16,.38] as const,mist:6,mistSize:[14,26] as const,seconds:6},
 /** Bursting out: water sheeting off it in jets round its body as it rises, a little spray and mist. */
 launch:{jets:70,length:8,up:[8,15] as const,out:[2,6] as const,jet:[.6,1.6] as const,spray:80,sprayUp:[7,16] as const,
  sprayOut:[3,10] as const,droplet:[.16,.36] as const,mist:3,mistSize:[9,16] as const,seconds:3.6},
 /** Foam left on the water (m across as it lands and at its widest, its long axis along the body; s), and the ripple
  * running out from it (m; s). (The user's breach clips, Oct 24 2026: a field of white water far wider than the whale,
  * staying a while.) */
 foam:{land:[16,42] as const,launch:[7,16] as const,seconds:10,ripple:[18,56] as const,rippleSeconds:6},
 gravity:9.8,
 /** Air drag on each (1/s): jets break up and slow, droplets fly, mist hangs. */drag:{jet:.38,spray:.22,mist:1.4},
 /** The blast as it hits (the user, Oct 24 2026: "add back some explosive mist and spray like a bomb going off but make
  * sure the individual cauliflowers are not added back"): fine spray shot out all round, fast and low (m/s; its rise as
  * a share of its speed; its droplets' width, m; how long, s), and a cloud of mist blasting out and hanging: many large
  * faint soft puffs (m across, as they start and grown to; m/s out; how solid each; drag, /s) that only ever show as
  * one cloud, never a clump. For the landing, and the burst out (less). (The user's clips: a wall of white water
  * thrown out low and wide along the surface as it hits, the curtain rising behind it.) */
 blast:{land:{spray:150,speed:[16,34] as const,rise:[.12,.85] as const,droplet:[.1,.24] as const,seconds:[.8,1.6] as const,
   cloud:56,size:[7,13] as const,grown:2.6,out:[8,24] as const,alpha:.13,drag:2.6,cloudSeconds:4.5},
  launch:{spray:50,speed:[10,22] as const,rise:[.3,.9] as const,droplet:[.1,.2] as const,seconds:[.6,1.2] as const,
   cloud:14,size:[5,9] as const,grown:2.2,out:[5,12] as const,alpha:.08,drag:2.6,cloudSeconds:3}},
 /** How long a streak a flying jet or droplet draws (s of its flight: a camera's shutter). */shutter:{jet:.14,spray:.08},
 /** A jet breaks up as it slows: gone to spray by this speed (m/s), whole from this one. */breakUp:[3.5,10] as const,
} as const;
export type WhaleSplashKind='land'|'launch';
/** How long a splash shows anything (s): its foam outlasts its white water. */
export const whaleSplashSeconds=(kind:WhaleSplashKind)=>Math.max(WHALE_SPLASH[kind].seconds,WHALE_SPLASH.foam.seconds);

/** A splash's own random numbers: the same `seed` and particle, the same throw. */
function hash(seed:number,i:number,k:number){let h=Math.imul(seed^0x9e3779b9,0x85ebca6b)^Math.imul(i+1,0xc2b2ae35)^Math.imul(k+7,0x27d4eb2f);
 h^=h>>>15;h=Math.imul(h,0x2c1b3c6d);h^=h>>>12;h=Math.imul(h,0x297a2d39);h^=h>>>15;return (h>>>0)/4294967296;}
const between=(r:readonly [number,number],t:number)=>r[0]+(r[1]-r[0])*t;
const ease=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
/** A particle thrown at (h out, v up) m/s with drag k, after t s: how far out and up it is (m), and how fast it's going
 * out and up (m/s). */
function flight(h:number,v:number,k:number,t:number):[number,number,number,number]{
 const g=WHALE_SPLASH.gravity,f=Math.exp(-k*t),e=1-f;return [h/k*e,(v+g/k)/k*e-g/k*t,h*f,(v+g/k)*f-g/k];
}

/** The foam on the water: solid boiling white in the middle, broken up toward a soft edge (no lace: the user dislikes
 * foam nets on the water); and the ripple's soft ring. */
function decalTexture(ripple:boolean){
 const size=256,canvas=document.createElement('canvas');canvas.width=canvas.height=size;const g=canvas.getContext('2d')!,c=size/2;
 if(ripple){const grad=g.createRadialGradient(c,c,c*.7,c,c,c);grad.addColorStop(0,'rgba(255,255,255,0)');grad.addColorStop(.55,'rgba(255,255,255,.9)');grad.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=grad;g.fillRect(0,0,size,size);}
 else{
  let s=11;const r=()=>{s=(s*16807)%2147483647;return s/2147483647;};
  const core=g.createRadialGradient(c,c,0,c,c,c*.62);core.addColorStop(0,'rgba(255,255,255,1)');core.addColorStop(.7,'rgba(255,255,255,.95)');core.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=core;g.fillRect(0,0,size,size);
  for(let i=0;i<60;i++){const a=r()*Math.PI*2,d=c*(.25+r()*.55),x=c+Math.cos(a)*d,y=c+Math.sin(a)*d,rad=c*(.08+r()*.16),grad=g.createRadialGradient(x,y,0,x,y,rad);
   grad.addColorStop(0,'rgba(255,255,255,.95)');grad.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=grad;g.fillRect(x-rad,y-rad,rad*2,rad*2);}
 }
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.NoColorSpace;return t;
}

const MAX_POINTS=3000,MAX_DECALS=16;
export function createWhaleSplash(parent:T.Object3D){
 // Each particle: where it is, how fast it's going (its streak), its width (m), how solid, a streak or a soft haze
 // (pKind 1: mist), and its own number.
 const position=new Float32Array(MAX_POINTS*3),velocity=new Float32Array(MAX_POINTS*3),size=new Float32Array(MAX_POINTS),alpha=new Float32Array(MAX_POINTS),kind=new Float32Array(MAX_POINTS),seedOf=new Float32Array(MAX_POINTS);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(position,3));g.setAttribute('pVel',new T.BufferAttribute(velocity,3));g.setAttribute('pSize',new T.BufferAttribute(size,1));
 g.setAttribute('pAlpha',new T.BufferAttribute(alpha,1));g.setAttribute('pKind',new T.BufferAttribute(kind,1));g.setAttribute('pSeed',new T.BufferAttribute(seedOf,1));
 const material=followLight(new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{pixelScale:{value:700},viewport:{value:new T.Vector2(1280,720)}},
  vertexShader:`attribute vec3 pVel;attribute float pSize,pAlpha,pKind,pSeed;uniform float pixelScale;uniform vec2 viewport;
  varying float vAlpha,vKind,vSeed,vHalfLen,vHalfWidth;varying vec2 vDir;
  void main(){
   vec4 a=modelViewMatrix*vec4(position,1.);vAlpha=pAlpha;vKind=pKind;vSeed=pSeed;vDir=vec2(0.,1.);vHalfLen=vHalfWidth=.5;
   float w=pSize*pixelScale/max(1.,-a.z);
   if(pKind>.5){gl_Position=projectionMatrix*a;gl_PointSize=clamp(w,1.,480.);return;}
   // A streak from where it was a moment ago (pVel is its motion over the shutter) to where it is, on the screen.
   vec4 b=modelViewMatrix*vec4(position-pVel,1.),ca=projectionMatrix*a,cb=projectionMatrix*b;
   vec2 d=(ca.xy/max(ca.w,.01)-cb.xy/max(cb.w,.01))*viewport*.5;float len=length(d);w=max(w,1.5);
   float span=clamp(len+w,1.,480.);
   gl_Position=projectionMatrix*mix(a,b,.5);gl_PointSize=span;
   vDir=len>.01?d/len:vec2(0.,1.);vHalfLen=.5*min(len+w,span)/span;vHalfWidth=.5*min(w,span)/span;
  }`,
  fragmentShader:`varying float vAlpha,vKind,vSeed,vHalfLen,vHalfWidth;varying vec2 vDir;
  void main(){if(vAlpha<=0.)discard;
   vec2 q=gl_PointCoord-.5;q.y=-q.y;float a;
   vec3 colour=vec3(.97,.985,1.);
   if(vKind>.5){float r=dot(q,q)*4.;a=exp(-3.2*r)*(1.-smoothstep(.5,1.,r));}
   else{
    // A jet of water: a capsule along its flight, full and rounded at its head, thinning to its tail; a bright core,
    // a little grey-blue at its edges where the light goes through it.
    float along=dot(q,vDir),across=dot(q,vec2(-vDir.y,vDir.x)),len=max(0.,vHalfLen-vHalfWidth);
    float at=clamp(along,-len,len),r=vHalfWidth*mix(.4,1.,len>0.?at/len*.5+.5:1.),d=length(vec2(along-at,across));
    if(d>r)discard;a=1.-smoothstep(r*.5,r,d);colour=mix(vec3(.8,.86,.92),colour,smoothstep(r,r*.3,d));
   }
   gl_FragColor=vec4(colour,a*vAlpha);if(gl_FragColor.a<.004)discard;
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`}));
 const points=new T.Points(g,material);points.frustumCulled=false;points.name='Whale splash';parent.add(points);
 const buffer=new T.Vector2();
 points.onBeforeRender=(renderer,_s,camera)=>{const c=camera as T.PerspectiveCamera;renderer.getDrawingBufferSize(buffer);material.uniforms.viewport.value.copy(buffer);
  if(c.isPerspectiveCamera)material.uniforms.pixelScale.value=buffer.y/(2*Math.tan(c.fov*Math.PI/360));};
 // (Lifted and drawn forward a little: the open sea's swell out there would poke through a flat patch in hard edges.)
 const decal=(map:T.Texture)=>followLight(new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-8,uniforms:{map:{value:map},opacity:{value:0}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D map;uniform float opacity;varying vec2 vUv;
  void main(){vec4 t=texture2D(map,vUv);gl_FragColor=vec4(vec3(.96,.98,1.),t.a*opacity);if(gl_FragColor.a<.004)discard;
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`}));
 const foamMap=decalTexture(false),rippleMap=decalTexture(true),plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
 const decals=Array.from({length:MAX_DECALS},(_,i)=>{const m=new T.Mesh(plane,decal(i%2?rippleMap:foamMap));m.name=i%2?'Whale splash ripple':'Whale splash foam';m.visible=false;m.renderOrder=1;m.frustumCulled=false;parent.add(m);return m;});
 let used=0,foams=0,ripples=0;
 /** A particle: at (x, y, z), its motion over the shutter (vx, vy, vz; m), its width (m), how solid, kind and number. */
 const put=(x:number,y:number,z:number,vx:number,vy:number,vz:number,s:number,a:number,k:number,n:number)=>{if(used>=MAX_POINTS||a<=.003)return;const i=used++;
  position[i*3]=x;position[i*3+1]=y;position[i*3+2]=z;velocity[i*3]=vx;velocity[i*3+1]=vy;velocity[i*3+2]=vz;size[i]=s;alpha[i]=a;kind[i]=k;seedOf[i]=n;};
 const flat=(map:'foam'|'ripple',x:number,y:number,z:number,yaw:number,w:number,l:number,o:number)=>{
  // (Foam on the even slots, ripples on the odd: each a material of its own.)
  const i=map==='foam'?foams*2:ripples*2+1;if(i>=MAX_DECALS||o<=.003)return;if(map==='foam')foams++;else ripples++;
  const m=decals[i];m.visible=true;m.position.set(x,y,z);m.rotation.set(0,yaw,0);m.scale.set(l,1,w);(m.material as T.ShaderMaterial).uniforms.opacity.value=o;
 };
 return {points,
  /** Each frame, before the splashes are added. */
  begin(){used=foams=ripples=0;for(const m of decals)m.visible=false;},
  /** A splash `age` s old at (x, y, z) on the water (the parent's frame), its body's long axis at `yaw` (a rotation
   * about y, as the whale's own), `scale` 1 a humpback's. */
  add(kind:WhaleSplashKind,x:number,y:number,z:number,yaw:number,age:number,seed:number,scale=1){
   if(!(age>=0)||age>whaleSplashSeconds(kind))return;
   const S=WHALE_SPLASH[kind],D=WHALE_SPLASH.drag,SH=WHALE_SPLASH.shutter,ax=Math.cos(yaw),az=-Math.sin(yaw);
   // Jets of white water: the column up along its body, the crown thrown out round it.
   for(let i=0;i<S.jets;i++){
    // (The column goes up over a moment, a plume rising, not one burst.)
    const column=kind==='land'&&i<S.jets*WHALE_SPLASH.land.column,r=(k:number)=>hash(seed,i,k),delay=r(0)*(column?.45:.18),t=age-delay,life=S.seconds*(.5+.4*r(1));if(t<0||t>life)continue;
    const along=(r(2)-.5)*S.length*scale,a=r(3)*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a);
    // (The column flares out as it goes up: a crown of white water, not a pillar.)
    const out=column?between(S.out,r(4))*.35:between(S.out,r(4)),up=column?between(S.up,r(5)):kind==='land'?between(WHALE_SPLASH.land.crownUp,r(5)):between(S.up,r(5));
    const [h,v,vh,vv]=flight(out*scale,up*Math.sqrt(scale),D.jet,t),off=column?0:1.5*scale,py=y+v;
    // Breaking up as it slows over the top, and gone to spray within a moment of starting to fall (falling water is rain,
    // not lumps: the fine spray carries it down).
    const k=t/life,speed=Math.hypot(vh,vv),g=WHALE_SPLASH.gravity,vUp=up*Math.sqrt(scale),top=Math.log(1+vUp*D.jet/g)/D.jet,falling=t-top;
    const fade=(1-ease(.6,1,k))*ease(0,.04,k)*ease(WHALE_SPLASH.breakUp[0],WHALE_SPLASH.breakUp[1],speed)*(1-ease(0,.5,falling));
    put(x+ax*along+ca*(h+off),py,z+az*along+sa*(h+off),ca*vh*SH.jet,vv*SH.jet,sa*vh*SH.jet,between(column?WHALE_SPLASH.land.columnJet:S.jet,r(6))*scale*(1-.65*ease(0,.4,falling)),.95*fade,0,r(7));
   }
   // Fine spray: thrown high and wide, falling as rain.
   for(let i=0;i<S.spray;i++){
    const r=(k:number)=>hash(seed,i+500,k),delay=r(0)*.12,t=age-delay,life=S.seconds*(.35+.35*r(1));if(t<0||t>life)continue;
    const a=r(2)*Math.PI*2,along=(r(3)-.5)*S.length*scale*.8,[h,v,vh,vv]=flight(between(S.sprayOut,r(4))*scale,between(S.sprayUp,r(5))*Math.sqrt(scale),D.spray,t),py=y+v;
    if(py<y-.2)continue;const k=t/life;
    put(x+ax*along+Math.cos(a)*h,Math.max(y,py),z+az*along+Math.sin(a)*h,Math.cos(a)*vh*SH.spray,vv*SH.spray,Math.sin(a)*vh*SH.spray,between(S.droplet,r(6))*scale,.85*(1-ease(.55,1,k))*ease(0,.04,k),0,r(7));
   }
   // The blast as it hits: spray shot out all round, fast and low, and a cloud of mist blasting out and hanging.
   const B=WHALE_SPLASH.blast[kind];
   for(let i=0;i<B.spray;i++){
    const r=(k:number)=>hash(seed,i+1300,k),t=age-r(0)*.06,life=between(B.seconds,r(1));if(t<0||t>life)continue;
    const a=r(2)*Math.PI*2,speed=between(B.speed,r(3))*Math.sqrt(scale),rise=between(B.rise,r(4)),[h,v,vh,vv]=flight(speed*Math.sqrt(1-rise*rise),speed*rise,D.spray*2,t),py=y+v;
    if(py<y-.2)continue;const k=t/life;
    put(x+Math.cos(a)*(h+2*scale),Math.max(y,py)+.5*scale,z+Math.sin(a)*(h+2*scale),Math.cos(a)*vh*SH.spray,vv*SH.spray,Math.sin(a)*vh*SH.spray,between(B.droplet,r(5))*scale,.9*(1-ease(.4,1,k)),0,r(6));
   }
   for(let i=0;i<B.cloud;i++){
    const r=(k:number)=>hash(seed,i+1700,k),t=age-r(0)*.1,life=B.cloudSeconds*(.75+.25*r(1));if(t<0||t>life)continue;
    // (Out from the hit in all directions, mostly low and sideways, a little up; dragged to a stop, then hanging.)
    const a=r(2)*Math.PI*2,out=between(B.out,r(3))*scale,lift=(.08+.5*r(4)*r(4))*out,e=(1-Math.exp(-B.drag*t))/B.drag,k=t/life;
    put(x+Math.cos(a)*out*e,y+1.5*scale+lift*e+t*.6,z+Math.sin(a)*out*e,0,0,0,between(B.size,r(5))*scale*(1+(B.grown-1)*ease(0,.6,k)),B.alpha*ease(0,.03,k)*(1-ease(.25,1,k)),1,0);
   }
   // A thin mist: off the white water as it goes up, hanging a moment, then gone.
   for(let i=0;i<S.mist;i++){
    const r=(k:number)=>hash(seed,i+900,k),delay=.35+r(0)*.5,t=age-delay,life=S.seconds*(.7+.2*r(1));if(t<0||t>life)continue;
    const a=r(2)*Math.PI*2,along=(r(3)-.5)*S.length*scale,[h,v]=flight(between(S.out,r(4))*.5*scale,between(S.up,r(5))*.5*Math.sqrt(scale),D.mist,t),k=t/life;
    put(x+ax*along+Math.cos(a)*h,y+Math.max(2,v+3*scale),z+az*along+Math.sin(a)*h,0,0,0,between(S.mistSize,r(6))*scale*(1+k),.14*ease(0,.15,k)*(1-ease(.3,1,k)),1,0);
   }
   // The foam left on the water, and its ripple running out.
   const F=WHALE_SPLASH.foam,fk=age/F.seconds,across=between(F[kind],ease(0,.45,fk))*scale;
   flat('foam',x,y+.35,z,yaw,across,across*(kind==='land'?1.45:1.15),(kind==='land'?.86:.72)*ease(0,.04,fk)*(1-ease(.25,1,fk)));
   const rk=age/F.rippleSeconds;if(rk<1){const reach=between(F.ripple,Math.sqrt(rk))*scale*(kind==='land'?1:.55);flat('ripple',x,y+.3,z,yaw,reach,reach*1.15,.34*(1-rk)*ease(0,.05,rk));}
  },
  /** Each frame, after the splashes: the rest of the pool hidden, the frame's drawn. */
  end(){alpha.fill(0,used);g.setDrawRange(0,Math.max(1,used));points.visible=used>0;for(const k of ['position','pVel','pSize','pAlpha','pKind','pSeed'])(g.attributes[k] as T.BufferAttribute).needsUpdate=true;},
  dispose(){points.removeFromParent();g.dispose();material.dispose();for(const m of decals){m.removeFromParent();(m.material as T.Material).dispose();}plane.dispose();foamMap.dispose();rippleMap.dispose();},
 };
}
export type WhaleSplash=ReturnType<typeof createWhaleSplash>;
