import * as T from 'three';
import {effectLight} from './effect-light';
import {LIP_FAN,type CarveSprayEmit} from './surf-carve-spray';
import {SPRAY_LANDING,type FaceProfile} from './surf-spray-landing';

/** The see-through curtain a carve throws (the classic console surf game style).
 * Each step a strip of water leaves the tail rail, root at the rail and tip
 * thrown furthest; it then flies, drags and falls in world space on its own.
 * Neighbouring strips join into one sheet, so the curtain is real thrown
 * water, never rebuilt from the path (which folded and tore before). */
export const CURTAIN_COLUMNS=220,CURTAIN_ROWS=9,CURTAIN_STEP=1/50;
/** Strips over which each end of a curtain fades in (0.1 s of carve at 50 strips/s). */
const FEATHER=5;
/** `face`: where a landing curtain comes down (surf-spray-landing.ts). */
export function createSprayCurtain(face?:FaceProfile){
 const C=CURTAIN_COLUMNS,K=CURTAIN_ROWS,V=C*K;
 const origin=new Float32Array(C*3),vel=new Float32Array(V*3),born=new Float32Array(C).fill(-1e9),life=new Float32Array(C),strength=new Float32Array(C),seq=new Int32Array(C).fill(-9);
 // A strip's time in the air (its life adds the fade where it can land), and each vertex landed on the face:
 // where (u up it, x along it), when, and how strong it was as it hit.
 const flight=new Float32Array(C),landable=new Uint8Array(C),landU=new Float32Array(V).fill(-1),landX=new Float32Array(V),landAt=new Float32Array(V),landA=new Float32Array(V);
 const pos=new Float32Array(V*3),uv=new Float32Array(V*2),alpha=new Float32Array(V);
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('uv',new T.BufferAttribute(uv,2).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('aAlpha',new T.BufferAttribute(alpha,1).setUsage(T.DynamicDrawUsage));
 const index=new T.BufferAttribute(new Uint32Array((C-1)*(K-1)*6),1).setUsage(T.DynamicDrawUsage);geometry.setIndex(index);
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{effectLight},
  vertexShader:`attribute float aAlpha;varying vec2 vUv;varying float vA;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);
   // Fade out right at the lens: a sheet wrapping the camera reads as a flat pane, not spray.
   vA=aAlpha*smoothstep(1.2,4.5,-mv.z);gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform vec3 effectLight;varying vec2 vUv;varying float vA;
   float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
   void main(){
    // Fine streaks run root-to-tip (the direction the water was thrown).
    float streak=n(vec2(vUv.y*70.,vUv.x*2.))*.6+n(vec2(vUv.y*190.,vUv.x*4.))*.4;
    float lines=smoothstep(.45,.9,streak);
    float tip=smoothstep(.55,.95,vUv.x)*(1.-smoothstep(.92,1.,vUv.x));
    float root=smoothstep(0.,.15,vUv.x);
    float a=vA*root*(1.-smoothstep(.85,1.,vUv.x))*(.18+.55*lines+.35*tip);
    if(a<.008)discard;
    vec3 c=mix(vec3(.80,.90,.95),vec3(1.),.4+.6*lines)*effectLight;
    gl_FragColor=vec4(c,a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});
 material.allowOverride=false;
 const mesh=new T.Mesh(geometry,material);mesh.name='Carve spray curtain';mesh.frustumCulled=false;mesh.renderOrder=5;mesh.visible=false;
 let next=0,clock=0,carry=0,count=0,run=0;const side=new T.Vector3(),up=new T.Vector3(0,1,0),v=new T.Vector3(),seaward=new T.Vector3(0,0,-1);
 function emit(e:CarveSprayEmit){
  const i=next;next=(next+1)%C;
  const load=Math.min(1.8,e.load),s=e.side||1;
  side.crossVectors(e.tangent,e.normal).normalize().multiplyScalar(s);
  origin[i*3]=e.point.x+side.x*.12;origin[i*3+1]=e.point.y+side.y*.12+.03;origin[i*3+2]=e.point.z+side.z*.12;
  for(let k=0;k<K;k++){
   const fan=Math.min(1,e.fan??0),f=k/(K-1),throwOut=(1.2+load*6)*(.15+f)*(1+LIP_FAN.throw*fan),lift=(1+load*4.2)*(.2+f*1.1)*(1+LIP_FAN.lift*fan);
   // Spread (a cutback's): each strip fanned from toward the tail to toward the nose, root to tip, so the
   // curtain opens wide all through the turn, not only where the board's own turning spreads it.
   if(e.spread){const a=(f-.5)*e.spread;side.crossVectors(e.tangent,e.normal).normalize().multiplyScalar(s*Math.cos(a)).addScaledVector(e.tangent,Math.sin(a));}
   v.copy(e.tangent).multiplyScalar(e.speed*(.35*(1-.4*f)-LIP_FAN.back*fan*f)).addScaledVector(e.fanAim??up,LIP_FAN.speed*.95*fan*(.3+f)).addScaledVector(seaward,LIP_FAN.speed*.03*fan*(.2+f)).addScaledVector(side,throwOut).addScaledVector(e.normal,lift*.55).addScaledVector(up,lift*.5);
   if(e.carry)v.add(e.carry);
   vel[(i*K+k)*3]=v.x;vel[(i*K+k)*3+1]=v.y;vel[(i*K+k)*3+2]=v.z;
  }
  const fan=Math.min(1,e.fan??0);
  born[i]=clock;flight[i]=(.9+.5*Math.min(1,load))*(1+LIP_FAN.life*fan);landable[i]=e.land?1:0;life[i]=flight[i]+(e.land?SPRAY_LANDING.fade:0);
  for(let k=0;k<K;k++)landU[i*K+k]=-1;strength[i]=Math.min(.75+LIP_FAN.opacity*fan,.25+.4*load+LIP_FAN.opacity*fan);seq[i]=run;
 }
 function reset(){born.fill(-1e9);seq.fill(-9);landU.fill(-1);run+=2;count=0;mesh.visible=false;geometry.setDrawRange(0,0);}
 return {mesh,material,reset,
  update(dt:number,e:CarveSprayEmit|undefined){
   if(!(dt>0)||!Number.isFinite(dt))return;dt=Math.min(dt,.1);clock+=dt;
   if(e&&e.load>.18&&e.speed>3){carry+=dt;while(carry>=CURTAIN_STEP){carry-=CURTAIN_STEP;emit(e);run++;}}else{carry=0;run+=2;}
   count=0;let live=false;
   for(let i=0;i<C;i++){
    const a=clock-born[i],L=life[i],u=a/L,F=flight[i];
    for(let k=0;k<K;k++){
     const j=i*K+k,f=k/(K-1);
     if(u<0||u>=1){alpha[j]=0;continue;}
     uv[j*2]=f;uv[j*2+1]=(seq[i]*.37)%97;
     if(landU[j]>=0){
      // Landed: held on the face (it rides it like the wake), fading.
      const q=(clock-landAt[j])/SPRAY_LANDING.fade;
      if(q>=1||!face?.ready){alpha[j]=0;continue;}
      face.at(landU[j],landX[j],v);pos[j*3]=v.x;pos[j*3+1]=v.y;pos[j*3+2]=v.z;
      alpha[j]=landA[j]*(1-q);live=true;continue;
     }
     if(a>=F){alpha[j]=0;continue;}
     // Drag-limited flight: x = v (1-e^-ct)/c, plus gravity.
     const c=.9+1.2*f,ec=Math.exp(-c*a),d=(1-ec)/c;
     pos[j*3]=origin[i*3]+vel[j*3]*d;pos[j*3+1]=origin[i*3+1]+vel[j*3+1]*d-4.4*a*a;pos[j*3+2]=origin[i*3+2]+vel[j*3+2]*d;
     alpha[j]=strength[i]*Math.min(1,a*12)*Math.pow(1-a/F,1.4);live=true;
     // Falling back onto the face: that part of the sheet lands there.
     if(landable[i]&&face?.ready&&a>SPRAY_LANDING.minFlight&&vel[j*3+1]*ec-8.8*a<0){
      const lu=face.landing(pos[j*3],pos[j*3+1],pos[j*3+2]);
      if(lu>=0){landU[j]=lu;landX[j]=pos[j*3];landAt[j]=clock;landA[j]=alpha[j];}
     }
    }
   }
   // Feather both ends of every sheet over a few strips: a full-strength first or
   // last strip left a hard straight edge (a flat panel across the barrel roof).
   const alive=(i:number)=>clock-born[i]>=0&&clock-born[i]<life[i];
   for(let i=0;i<C;i++){
    if(!alive(i))continue;let before=0,after=0;
    for(let s=1;s<=FEATHER;s++){const p=(i-s+C)%C;if(seq[p]!==seq[i]-s||!alive(p))break;before++;}
    for(let s=1;s<=FEATHER;s++){const n=(i+s)%C;if(seq[n]!==seq[i]+s||!alive(n))break;after++;}
    const edge=Math.min(1,(Math.min(before,after)+.5)/(FEATHER+.5));
    for(let k=0;k<K;k++)alpha[i*K+k]*=edge*edge*(3-2*edge);
   }
   // Join only strips thrown on consecutive steps of one continuous carve.
   const idx=index.array as Uint32Array;
   for(let i=0;i<C;i++){
    const n=(i+1)%C;if(seq[n]!==seq[i]+1)continue;
    if(clock-born[i]>=life[i]||clock-born[n]>=life[n])continue;
    for(let k=0;k<K-1;k++){const a=i*K+k,b=n*K+k;idx[count++]=a;idx[count++]=b;idx[count++]=a+1;idx[count++]=a+1;idx[count++]=b;idx[count++]=b+1;}
   }
   index.needsUpdate=true;geometry.setDrawRange(0,count);
   for(const k of ['position','uv','aAlpha'])geometry.attributes[k].needsUpdate=true;
   mesh.visible=live&&count>0;
  },
  get triangles(){return count/3;},
  dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();}};
}
