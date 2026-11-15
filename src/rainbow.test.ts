import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_CONFIG,BREAK_IDS,rideWaveVariant} from './break-profile';
import {waveCharacterHash} from './break-pacing';
import {SKY_TIMES,breakSkySun,type SkyTime} from './sun-position';
import {lightingPresets} from './water';
import {RAINBOW,RAINBOW_SPECTRUM,rainbowAngle,rainbowHash,rainbowLight,rainbowOverride,rainbowPlacement,waterIndex,waveHasRainbow} from './rainbow';

// (The six asked for first, and Angourie.)
const SIX=['snapper','teahupoo','cloudbreak','temae','pipeline','sunset','angourie'] as const;

test('the rainbow breaks are the ones asked for, all real breaks',()=>{
 assert.deepEqual([...RAINBOW.breaks].sort(),[...SIX].sort());
 for(const id of RAINBOW.breaks)assert.ok((BREAK_IDS as readonly string[]).includes(id),id);
});

test('about one wave in five gets a rainbow at those breaks, over random, consecutive and shared-heat variants',()=>{
 let state=12345;const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 for(const id of SIX){
  let hits=0;const n=20000;
  for(let i=0;i<n;i++)if(waveHasRainbow(id,rideWaveVariant({},random)))hits++;
  assert.ok(Math.abs(hits/n-.2)<.012,`${id}: ${hits/n}`);
 }
 let consecutive=0;for(let v=1;v<=50000;v++)if(waveHasRainbow('snapper',v))consecutive++;
 assert.ok(Math.abs(consecutive/50000-.2)<.01,`consecutive ${consecutive/50000}`);
 // An async heat's ten shared waves for every seed.
 let shared=0,total=0;
 for(let seed=0;seed<997;seed++)for(let wave=0;wave<10;wave++){total++;if(waveHasRainbow('pipeline',rideWaveVariant({shared:true,waveIndex:wave,seed})))shared++;}
 assert.ok(Math.abs(shared/total-.2)<.015,`shared ${shared/total}`);
});

test('none at the other breaks, none without a wave variant, never NaN',()=>{
 for(const id of BREAK_IDS){
  if((SIX as readonly string[]).includes(id))continue;
  for(let v=1;v<=3000;v++)assert.equal(waveHasRainbow(id,v),false,`${id} ${v}`);
 }
 for(const id of SIX){
  assert.equal(waveHasRainbow(id,0),false);assert.equal(waveHasRainbow(id,undefined),false);assert.equal(waveHasRainbow(id,NaN),false);
 }
 assert.equal(waveHasRainbow(undefined,123),false);
 assert.equal(rideWaveVariant({test:true}),0); // test rides and demos carry variant 0: never a rainbow
});

test('the roll is deterministic (a replay or a shared heat sees the same sky) and the same at every one of the six',()=>{
 for(let v=1;v<5000;v++){
  const h=rainbowHash(v);assert.equal(rainbowHash(v),h);assert.ok(h>=0&&h<1);
  const at=waveHasRainbow('snapper',v);for(const id of SIX)assert.equal(waveHasRainbow(id,v),at);
 }
 // Large random variants (up to 0x7ffffffe) hash in range too.
 for(const v of [0x7ffffffe,0x7fffffff,2**33+5])assert.ok(rainbowHash(v)>=0&&rainbowHash(v)<1);
});

test('the roll is unrelated to the wave\'s character hash',()=>{
 // In each fifth of the character circle, still about one in five; and no correlation between the two.
 const buckets=new Array(5).fill(0),hits=new Array(5).fill(0);let sx=0,sy=0,sxx=0,syy=0,sxy=0;const n=100000;
 for(let v=1;v<=n;v++){
  const c=waveCharacterHash(v),r=rainbowHash(v),b=Math.min(4,Math.floor(c*5));buckets[b]++;if(r<RAINBOW.chance)hits[b]++;
  sx+=c;sy+=r;sxx+=c*c;syy+=r*r;sxy+=c*r;
 }
 for(let b=0;b<5;b++)assert.ok(Math.abs(hits[b]/buckets[b]-.2)<.012,`bucket ${b}: ${hits[b]/buckets[b]}`);
 const corr=(sxy/n-sx/n*sy/n)/Math.sqrt((sxx/n-(sx/n)**2)*(syy/n-(sy/n)**2));
 assert.ok(Math.abs(corr)<.02,`correlation ${corr}`);
 // Back-to-back takeoffs (rideWaveVariant keeps their characters apart) still roll freely.
 let state=99;const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 let both=0,first=0,prev=false;for(let i=0;i<20000;i++){const now=waveHasRainbow('temae',rideWaveVariant({},random));if(prev){first++;if(now)both++;}prev=now;}
 assert.ok(Math.abs(both/first-.2)<.03,`after a rainbow wave: ${both/first}`);
});

test('the review override reads ?rainbow=1|0 only',()=>{
 assert.equal(rainbowOverride(new URLSearchParams('rainbow=1')),true);
 assert.equal(rainbowOverride(new URLSearchParams('rainbow=0')),false);
 assert.equal(rainbowOverride(new URLSearchParams('')),undefined);
 assert.equal(rainbowOverride(new URLSearchParams('rainbow=maybe')),undefined);
});

test('its radii come from water\'s dispersion: primary ~42 deg red outside, secondary ~51 deg reversed',()=>{
 // Red (656 nm) and violet (405 nm) against the textbook 42.3 / 40.6 and 50.4 / 53.5 deg.
 assert.ok(Math.abs(rainbowAngle(waterIndex(656.3),1)-42.35)<.15);
 assert.ok(Math.abs(rainbowAngle(waterIndex(404.7),1)-40.65)<.2);
 assert.ok(Math.abs(rainbowAngle(waterIndex(656.3),2)-50.4)<.25);
 assert.ok(Math.abs(rainbowAngle(waterIndex(404.7),2)-53.5)<.3);
 for(let i=1;i<RAINBOW_SPECTRUM.length;i++){
  const a=RAINBOW_SPECTRUM[i-1],b=RAINBOW_SPECTRUM[i];
  assert.ok(b.nm>a.nm&&b.primary>a.primary,'primary: longer wavelengths further out');
  assert.ok(b.secondary<a.secondary,'secondary: reversed');
 }
 const red=RAINBOW_SPECTRUM[RAINBOW_SPECTRUM.length-1],violet=RAINBOW_SPECTRUM[0];
 const width=red.primary-violet.primary;assert.ok(width>1.3&&width<2.2,`primary band ${width} deg`);
 assert.ok(red.primary>41.8&&red.primary<42.6);assert.ok(red.secondary>50&&violet.secondary<54);
 // The band shares sum to white.
 for(let c=0;c<3;c++)assert.ok(Math.abs(RAINBOW_SPECTRUM.reduce((t,b)=>t+b.rgb[c],0)-1)<1e-9);
});

test('its colours run red on the outside to violet inside, reversed in the secondary, with Alexander\'s dark band',()=>{
 // Where each channel peaks across the primary (deg from the centre): red outermost, then green, then blue.
 const peak=(c:number,from:number,to:number)=>{let best=from,max=-1;for(let t=from;t<=to;t+=.02){const v=rainbowLight(t).rgb[c];if(v>max){max=v;best=t;}}return best;};
 const r1=peak(0,39.5,43),g1=peak(1,39.5,43),b1=peak(2,39.5,43);
 assert.ok(r1>g1&&g1>b1,`primary r ${r1} g ${g1} b ${b1}`);
 const r2=peak(0,49.5,52.4),g2=peak(1,49.5,53),b2=peak(2,51.6,54.5);
 assert.ok(r2<g2&&g2<b2,`secondary r ${r2} g ${g2} b ${b2}`);
 // Saturated: the red edge is mostly red, the blue side mostly blue.
 const edge=rainbowLight(r1).rgb,inner=rainbowLight(b1).rgb;
 assert.ok(edge[0]>3*edge[2]&&edge[0]>1.5*edge[1],`red edge ${edge}`);
 assert.ok(inner[2]>2*inner[0],`violet side ${inner}`);
 // The primary is brighter than the secondary; inside the bow brighter than Alexander's band; the band dims the sky.
 const lum=(t:number)=>{const c=rainbowLight(t).rgb;return .2126*c[0]+.7152*c[1]+.0722*c[2];};
 let p=0,s=0;for(let t=39;t<43;t+=.02)p=Math.max(p,lum(t));for(let t=49.5;t<55;t+=.02)s=Math.max(s,lum(t));
 assert.ok(s<p*.5&&s>p*.1,`secondary ${s} against ${p}`);
 assert.ok(lum(36)>lum(46)+.05,'brighter inside than in Alexander\'s band');
 assert.ok(rainbowLight(46).shade>.05&&rainbowLight(30).shade<rainbowLight(46).shade,'Alexander\'s band darkens');
 assert.ok(lum(46)<.005&&lum(10)<.03,'nothing in the band or near the centre');
});

const DATES=[new Date(Date.UTC(2026,2,20)),new Date(Date.UTC(2026,5,21)),new Date(Date.UTC(2026,9,21)),new Date(Date.UTC(2026,11,21))];
const DAY=(Object.keys(SKY_TIMES) as SkyTime[]).filter(t=>!lightingPresets[t].night);

test('placed in the seaward sky with a leg where the cameras look, clear of a low sun, for the real sun at the six breaks',()=>{
 for(const id of SIX)for(const time of DAY)for(const date of DATES){
  const hand=BREAK_CONFIG[id].hand,sun=breakSkySun(id,hand,time,date),p=rainbowPlacement(sun,hand),at=`${id} ${time} ${date.toISOString().slice(5,10)}`;
  assert.ok(Math.abs(p.azimuth)<=RAINBOW.seawardCone+1e-9,`${at}: azimuth ${p.azimuth}`);
  assert.ok(p.elevation<0&&p.elevation>=-RAINBOW.lowestCentre-1e-9,`${at}: centre ${p.elevation}`);
  assert.ok(p.top>=22&&p.top<=42,`${at}: top ${p.top}`);
  assert.ok(p.legs[0]<p.azimuth&&p.legs[1]>p.azimuth&&p.legs[1]-p.legs[0]>70,`${at}: legs ${p.legs}`);
  const d=p.direction;assert.ok(Math.abs(Math.hypot(...d)-1)<1e-9);assert.ok(d[2]<0,`${at}: centre is seaward`);
  // At least one leg comes down to the sea in the seaward sky (within 60 deg of straight out).
  assert.ok(Math.min(Math.abs(p.legs[0]),Math.abs(p.legs[1]))<=60,`${at}: legs ${p.legs}`);
  const up=Math.asin(sun[1])*180/Math.PI,sunAz=Math.atan2(sun[0],-sun[2])*180/Math.PI;
  const apart=(a:number,b:number)=>{const g=Math.abs(a-b)%360;return g>180?360-g:g;};
  const nearLeg=Math.min(apart(p.legs[0],hand*RAINBOW.leg),apart(p.legs[1],hand*RAINBOW.leg));
  if(up<=RAINBOW.highSun[0]){
   // A low sun: never under the arch, both legs well clear of it (on the antisolar side of the sky; 40 deg where the
   // seaward cone stops it moving further from a sun setting or rising nearly straight out to sea).
   assert.ok(apart(sunAz,p.azimuth)>=p.legs[1]-p.azimuth,`${at}: the sun under the arch`);
   assert.ok(Math.min(apart(sunAz,p.legs[0]),apart(sunAz,p.legs[1]))>=40,`${at}: a leg ${Math.min(apart(sunAz,p.legs[0]),apart(sunAz,p.legs[1]))} deg from the sun`);
   // Unless that sun is near the cameras' side of the sky, a leg stays where they look.
   if(apart(sunAz,hand*RAINBOW.leg)>100)assert.ok(nearLeg<35,`${at}: near leg ${nearLeg} deg off`);
  }else if(up>=RAINBOW.highSun[1])assert.ok(nearLeg<1e-6,`${at}: high sun, near leg ${nearLeg} deg off`);
 }
});

test('a sun at the zenith: a leg where the cameras look, the arc out the front, the centre no lower than lowestCentre',()=>{
 for(const hand of [1,-1]){
  const p=rainbowPlacement([0,1,0],hand);
  assert.ok(Math.abs(p.legs[hand>0?1:0]-hand*RAINBOW.leg)<1e-9,JSON.stringify(p));
  assert.ok(Math.abs(p.azimuth)<15&&Math.abs(p.elevation+RAINBOW.lowestCentre)<1e-9,JSON.stringify(p));
 }
 // A low sun behind the beach, straight in: nearly a half circle out the front.
 const low=rainbowPlacement([0,Math.sin(.03),Math.cos(.03)]);
 assert.ok(Math.abs(low.legs[1]-RAINBOW.leg)<1e-6&&low.elevation>-2&&low.top>40,JSON.stringify(low));
});

test('no rainbow at night: only the moonlight preset is night',()=>{
 assert.deepEqual((Object.keys(lightingPresets) as (keyof typeof lightingPresets)[]).filter(t=>lightingPresets[t].night),['moonlight']);
});
