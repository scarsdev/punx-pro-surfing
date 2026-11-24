import * as THREE from 'three';
import {sampleTravellingWave,waveLifecycle,type WaveSettings} from './wave';
import {createWhitewater} from './whitewater';
import {poolWedgeClaps} from './wave-pool-wedge';

/**
 * The clap of the wave pool's wedge (wave-pool-wedge.ts): where the cross wave's crossing runs into the curl, behind the
 * rider who launched off it, the two lips slam together and the water shoots straight up out of the crest in white jets, fanned a
 * little either way along the line, metres over the lip (the reels: about two to three times the wave's height), that
 * hang, fray into spray and rain back onto the whitewater. Drawn with the whitewater's own lit foam and droplets
 * (whitewater.ts), so it reads as the same water as the curl's impact beside it. Stateless: every particle's flight is a
 * function of the time since the clap, so a replay draws it again as it was.
 */
export const POOL_CLAP={
 /** Particles, and the share of them that are droplets (the rest the jets' white foam). */
 count:5200,droplets:.6,
 /** The water goes up in this many jets, fingers fanned either way along the line and a little out of the face (rad
  * either side): spiky like the curl's own impact, not one round column. */
 jets:12,lean:.42,leanOut:.2,
 /** Seconds over which the lips close in, throwing it up (the burst's spread in launch time). */
 burst:.32,
 /** How high the tallest jet goes over the lip, in multiples of the crest's height (at least `minRise` m), and how far
  * along the line either side of the clap its jets leave the crest (m). */
 rise:2.4,minRise:3,width:2.4,
 /** It goes up leaning a little shoreward with the wave (m/s). */
 carry:1.2,
 /** The foam's life (s), drag (1/s) and share of gravity (aerated water hangs); the droplets'. */
 foamLife:2.6,foamDrag:.22,foamGravity:.7,dropLife:2.4,dropDrag:.16,
 /** Sizes against the crest's height: the foam's (it swells as it goes up, by `grow`) and the droplets'. */
 foamSize:[.07,.17] as const,grow:1.7,dropSize:[.012,.03] as const,
};
const hash=(n:number)=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);};
/** Where a clap goes up from: the crest's top at its column as it happens (wave-local), cached per wave. */
type Clap={x:number;peelTime:number;origin:THREE.Vector3;height:number};
export function createPoolClapSpray(){
 const C=POOL_CLAP,N=C.count;
 // A whitewater pool of its own, its particles placed here instead of by its update (never called).
 const pool=createWhitewater({count:N,exterior:false}),points=pool.mesh,geometry=points.geometry,material=pool.material;
 const position=geometry.getAttribute('position') as THREE.BufferAttribute,size=geometry.getAttribute('foamSize') as THREE.BufferAttribute;
 const alpha=geometry.getAttribute('foamAlpha') as THREE.BufferAttribute,kind=geometry.getAttribute('foamKind') as THREE.BufferAttribute;
 const direction=geometry.getAttribute('foamDirection') as THREE.BufferAttribute;
 for(let i=0;i<N;i++)kind.setX(i,hash(i*7.13)<C.droplets?1:0);
 kind.needsUpdate=true;
 points.name='Wave pool air section clap';points.visible=false;
 let key='',claps:Clap[]=[];
 const lip=(x:number,time:number,s:WaveSettings)=>{
  // The crest's top at x: the highest point across the section.
  let best:[number,number,number]=sampleTravellingWave(x,.2,time,s);
  for(let u=.24;u<=.7;u+=.02){const p=sampleTravellingWave(x,u,time,s);if(p[1]>best[1])best=p;}
  return best;
 };
 return {
  points,material,
  /** Each frame: `time` the wave's clock (waveLifecycle), `pixelScale` the drawing buffer's height (px), and the
   * whitewater's own style (main.ts). Draws a clap from the moment it goes until it has rained down. */
  update(time:number,s:WaveSettings,pixelScale:number,mistStyle=0,enhanced=false){
   if(!s.pool||s.profile||s.secret){points.visible=false;return;}
   const swell=s.waveSpeed/3.6,k=`${s.speed}|${s.waveSpeed}|${s.height}|${s.hollow}|${s.throw}|${s.conditions?.seed}|${s.conditions?.waveIndex}`;
   if(k!==key){
    key=k;const start=40/swell+29/s.speed;
    claps=poolWedgeClaps(s).map(c=>{const t=c.peelTime+start,top=lip(c.x,t,s),base=sampleTravellingWave(c.x,0,t,s);
     return {x:c.x,peelTime:c.peelTime,origin:new THREE.Vector3(...top),height:Math.max(.5,top[1]-base[1])};});
   }
   const peel=waveLifecycle(time,s).peelTime;
   const clap=claps.find(c=>peel>=c.peelTime&&peel<c.peelTime+C.burst+Math.max(C.foamLife,C.dropLife));
   if(!clap){points.visible=false;return;}
   const age=peel-clap.peelTime,g=9.81,rise=Math.max(C.minRise,C.rise*clap.height),top=Math.sqrt(2*g*rise),h=clap.height,o=clap.origin;
   for(let i=0;i<N;i++){
    const r1=hash(i+.5),r3=hash(i*2.71+5.3),r4=hash(i*3.17+9.7),r5=hash(i*4.43+13.1),r6=hash(i*5.89+17.9);
    // Its jet: where along the clap it leaves the crest, which way it leans and how hard it goes (the middle tallest).
    const jet=Math.floor(hash(i*.731+3.3)*C.jets),j1=hash(jet*11.3+1.7),j2=hash(jet*7.9+4.1),j3=hash(jet*5.3+8.9),j4=hash(jet*3.1+2.2);
    const along=(j1-.5)*2,core=1-Math.abs(along)*.55;
    const drop=kind.getX(i)>.5,born=C.burst*(.1+.9*j4)*(.6+.4*r1),a=age-born,life=(drop?C.dropLife:C.foamLife)*(.7+.3*r6);
    if(a<0||a>=life){alpha.setX(i,0);size.setX(i,0);continue;}
    // Along a jet the water goes at a spread of speeds, so it draws out into a finger; a touch of jitter frays it.
    const lean=along*C.lean+(r4-.5)*(drop?.32:.24),leanOut=(j2-.5)*2*C.leanOut+(r5-.5)*(drop?.22:.16);
    const speed=top*(.6+.4*j3)*core*(drop?.5+.5*Math.pow(r3,.45):.35+.65*Math.pow(r3,.45));
    const vy=speed*Math.cos(lean)*Math.cos(leanOut),vx=speed*Math.sin(lean),vz=C.carry+speed*Math.sin(leanOut);
    const drag=drop?C.dropDrag:C.foamDrag,grav=g*(drop?1:C.foamGravity),fall=Math.exp(-drag*a),d=(1-fall)/drag;
    let y=o.y+vy*d-.5*grav*a*a;
    // Rained back down onto the whitewater: gone.
    if(y<o.y-h*.85){alpha.setX(i,0);size.setX(i,0);continue;}
    y=Math.max(y,o.y-h*.85);
    position.setXYZ(i,o.x+along*C.width+(r6-.5)*.5+vx*d,y,o.z+(r1-.5)*.7+vz*d);
    direction.setXYZ(i,vx*fall,vy*fall-grav*a,vz*fall);
    const fadeIn=Math.min(1,a/.05),fadeOut=1-Math.pow(a/life,drop?2.2:1.6);
    alpha.setX(i,fadeIn*fadeOut*(drop?.95:.92));
    size.setX(i,h*(drop?C.dropSize[0]+(C.dropSize[1]-C.dropSize[0])*r6:(C.foamSize[0]+(C.foamSize[1]-C.foamSize[0])*r6)*(1+(C.grow-1)*Math.min(1,a/life*1.6))));
   }
   position.needsUpdate=size.needsUpdate=alpha.needsUpdate=direction.needsUpdate=true;
   material.uniforms.pixelScale.value=pixelScale;material.uniforms.foamTime.value=time;
   material.uniforms.mistStyle.value=mistStyle;material.uniforms.enhanced.value=enhanced?1:0;
   points.visible=true;
  },
  /** The claps of the pool wave as last laid out (dev readout). */
  get claps(){return claps.map(c=>({x:+c.x.toFixed(1),peelTime:+c.peelTime.toFixed(2),height:+c.height.toFixed(2),origin:c.origin.toArray().map(v=>+v.toFixed(2))}));},
  dispose(){pool.dispose();},
 };
}
