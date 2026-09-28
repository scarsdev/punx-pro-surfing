import {barrelDimensions,impactAge,localWaveSettings,peelPosition,sampleTravellingWave,smooth,waveLifecycle,type WaveSettings} from './wave';
import {windDrift} from './wind';

// Spatially staggered, seeded impact events. These are render-only: no rider
// force, collision or scoring inputs are derived from them.
export const INTERIOR_BURSTS=22;
export const INTERIOR_LOBES=9;
export const INTERIOR_SURGE_COUNT=INTERIOR_BURSTS*INTERIOR_LOBES;
const random=(n:number)=>{const v=Math.sin(n*91.317+41.19)*43758.5453;return v-Math.floor(v);};

/** Distance behind the active landing edge, in metres. The clear exit gives
 * way to increasingly energetic rebound, rather than fading out behind it. */
export function interiorSurgeEnergy(behind:number,depth:number){
 return smooth(0,5,behind)*(.18+.82*smooth(4,depth*.85,behind));
}
export function interiorSurgeClock(burst:number,time:number,seed=0){
 const period=2.7+random(burst+seed*113+4)*2.1;
 const phase=time/period+random(burst+seed*19+71),cycle=Math.floor(phase);
 return {period,cycle,age:(phase-cycle)*period,launch:(cycle-random(burst+seed*19+71))*period};
}
export function interiorSurgeBirth(burst:number,launch:number,s:WaveSettings){
 const seed=s.secret?.seed??s.profile?.seed??0,k=burst+seed*97,pocket=peelPosition(waveLifecycle(launch,s).peelTime,s);
 const b=barrelDimensions(s,pocket),q=(burst+.35+random(k)*.3)/INTERIOR_BURSTS;
 const behind=(s.secret?10.5:Math.min(6,b.depth*.27))+q*b.depth*(s.secret?.82:.60),x=pocket-b.contact-behind;
 const lip=sampleTravellingWave(x,3/7,launch,s),floor=sampleTravellingWave(x,1/7,launch,s);
 const h=localWaveSettings(s,x).height,scale=s.secret?1:h/12;
 const energy=interiorSurgeEnergy(behind/scale,b.depth/scale);
 const event=Math.floor(launch*1.7),power=.7+random(k+event*37)*.55;
 return {x,pocket,z:lip[2],floorZ:floor[2],h,energy,power,behind,landed:smooth(.12,.45,impactAge(x,launch,s)),seed:k+event*31};
}
export function interiorSurgeParticle(index:number,time:number,s:WaveSettings,birth?:ReturnType<typeof interiorSurgeBirth>){
 const burst=Math.floor(index/INTERIOR_LOBES),lobe=index%INTERIOR_LOBES;
 const clock=interiorSurgeClock(burst,time,s.secret?.seed??s.profile?.seed),p=birth??interiorSurgeBirth(burst,clock.launch,s);
 const r=random(p.seed+lobe*31),q=random(p.seed+lobe*71+3),mist=lobe>=7,wash=lobe>=3&&lobe<7;
 const a=clock.age/clock.period,age=clock.age,energy=p.energy,power=p.power;
 const scale=s.secret?Math.sqrt(p.h/12):p.h/12,swell=1-Math.exp(-age*3.8);
 const rise=(1.2+energy*4.4)*power*scale;
 // Wet cores launch from the strike, arch into the tube, then collapse. The
 // low lobes roll beneath them; fine aerosol is carried further down the tube.
 const lift=Math.max(0,rise*age-(1.4+q*.65)*age*age);

 const inward=(wash?.5:mist?1.4:.8)+energy*(wash?1.5:2.2);
 const travel=inward*age/(1+age*.38)*power*scale;
 const z=p.z+s.waveSpeed/3.6*age-.4*scale-travel+(r-.5)*.8*scale;
 const y=(wash?.28+Math.sin(Math.min(Math.PI,age*1.5))*.55: .4+lift*(mist?.8:1)+q*.6)*scale;
 const width=(.72+random(p.seed+lobe*43+5)*.56)*(wash?3.8+age*.9:2.2+swell*3.2+age*.5)*( .7+energy*.5)*scale;
 const height=(.70+random(p.seed+lobe*61+8)*.6)*(wash?1.05+energy*.8:mist?2.3+swell*1.4:2.3+swell*3.5)*(.7+energy*.5)*scale;
 // The whole expanding sheet must trail the strike, not just its centre.
 // Fast spit used to outrun the peeling lip and explode under unbroken water.
 // Rebound now decelerates within the already-landed section of the tube.
 const radius=Math.hypot(width,height)*.5,margin=1.5*(s.secret?1:scale)+radius;
 const lag=random(p.seed+lobe*23+1)*3.5*(s.secret?1:scale);
 const room=Math.max(0,p.behind+lag-margin),forward=(10+energy*17)*(.75+r*.5);
 const travelX=room*(1-Math.exp(-forward*age/Math.max(.1,room)));
  // Ordinary breaks have section-dependent peel speed. Advect with the
 // actual current pocket rather than assuming the secret set's linear travel.
 const pocket=peelPosition(waveLifecycle(time,s).peelTime,s);
 const advection=s.secret?s.speed*age:pocket-p.pocket;
 const x=Math.min(p.x+advection-lag+travelX,pocket-barrelDimensions(s).contact-margin);
 const landed=p.landed*smooth(.02,.10,impactAge(x+radius,time,s));
 const envelope=smooth(0,.055,a)*(1-smooth(wash?.5:.38,.95,a))*landed;
 const alpha=envelope*(mist?.065:wash?.86:.90)*(.3+energy*.7)/(1+age*age*(mist?.2:.12));
 return {x,y,z,width,height,angle:(r-.5)*(wash?.48:1.0)+Math.sin(age*(.6+q))*(wash?.07:.18),variant:Math.floor(random(p.seed+lobe*47+11)*5),
  alpha,age,seed:p.seed+lobe*7,drift:windDrift(age,mist?.22:.07),core:!mist,energy,burst};
}
