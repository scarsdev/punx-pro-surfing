import type * as T from 'three';
import {travellingWaveColumn,sampleTravellingWaveAt,type WaveSettings} from './wave';

/** Thrown spray coming back down onto the face (the player, Oct 13: splash down
 * onto the wave face and fade out over 1-2 seconds like a wake). The face's
 * cross-section at the rider, sampled each frame from the trough to the crest
 * (it changes slowly along the wave), tells a falling droplet or curtain vertex
 * when it has reached the water. Landed, it is held on the face by its wave
 * coordinates (x along the wave, u up the face), so it rides the face as the
 * wake does instead of hanging where it fell while the wave runs on.
 * Samples across the face (trough to crest u), how long landed spray takes to
 * fade (s; droplets: their own, shorter), how high it lies off the water (m),
 * and how long a throw flies before it can land (s: off the rail it starts on
 * the water). */
export const SPRAY_LANDING={samples:36,trough:.04,crest:.3,fade:1.5,dropletFade:.7,above:.04,minFlight:.12};
export type FaceProfile=ReturnType<typeof createFaceProfile>;
export function createFaceProfile(){
 const L=SPRAY_LANDING,N=L.samples,xs=new Float32Array(N),ys=new Float32Array(N),zs=new Float32Array(N);
 let ready=false,dir=1,top=N;
 const uAt=(i:number)=>L.trough+(L.crest-L.trough)*i/(N-1);
 return {
  get ready(){return ready;},
  clear(){ready=false;},
  /** Sample the face at wave-local x now. */
  update(x:number,time:number,s:WaveSettings){
   const column=travellingWaveColumn(x,time,s);
   for(let i=0;i<N;i++){const p=sampleTravellingWaveAt(column,uAt(i));xs[i]=p[0]-x;ys[i]=p[1];zs[i]=p[2];}
   // Only as far as the face keeps leaning back: past where it starts to pitch over, the crest.
   let crest=0;for(let i=1;i<N;i++)if(ys[i]>ys[crest])crest=i;
   dir=Math.sign(zs[crest]-zs[0])||1;top=crest+1;
   for(let i=1;i<=crest;i++)if((zs[i]-zs[i-1])*dir<=0){top=i;break;}
   top=Math.max(2,top);ready=true;
  },
  /** Where on the face (u) a point has come down onto it, or -1 while it is
   * still above the water. Thrown over the crest it never lands: it falls away
   * behind the wave. (It used to land on the crest at once, even still high in
   * the air, and lie along the lip for the whole fade: a straight white line of
   * "foam" on the lip after a cutback's spray, then gone; the user, Oct 2026.) */
  landing(px:number,py:number,pz:number){
   if(!ready)return -1;
   const w=(pz-zs[0])*dir;
   if(w<=0)return py<=ys[0]?uAt(0):-1;
   for(let i=0;i<top-1;i++){
    const w1=(zs[i+1]-zs[0])*dir;if(w>w1)continue;
    const w0=(zs[i]-zs[0])*dir,t=w1>w0?(w-w0)/(w1-w0):0;
    return py<=ys[i]+(ys[i+1]-ys[i])*t?uAt(i)+(uAt(i+1)-uAt(i))*t:-1;
   }
   return -1;
  },
  /** The point on the face at u, x along the wave, lying just off the water. */
  at(u:number,x:number,out:T.Vector3){
   const f=Math.min(top-1.0001,Math.max(0,(u-L.trough)/(L.crest-L.trough)*(N-1))),i=Math.floor(f),t=f-i;
   return out.set(x+xs[i]+(xs[i+1]-xs[i])*t,ys[i]+(ys[i+1]-ys[i])*t+L.above,zs[i]+(zs[i+1]-zs[i])*t);
  }};
}
