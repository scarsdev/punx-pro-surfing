import test from 'node:test';
import assert from 'node:assert/strict';
import {SESSION_CONDITIONS_DEFAULTS,normalizeSessionConditions,sessionWaveSet,sessionHazardAt,sampleSessionCurrent} from './surf-session-conditions';
import {defaults,ridingDefaults,sampleTravellingWave,localWaveSettings,resolveSessionWaveSettings,type WaveSettings} from './wave';
import {createBreakProfile} from './break-profile';
import {faceContact} from './surf-contact';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {SURF_STEP,createSurfClock} from './surf-motion';

test('absent and neutral conditions preserve existing geometry and contact exactly',()=>{
 for(const profile of [undefined,createBreakProfile('jbay'),createBreakProfile('teahupoo')]){
  const a={...defaults,profile},b={...a,conditions:SESSION_CONDITIONS_DEFAULTS};
  for(const t of [4,16,26])for(const x of [-30,20,80])for(const u of [.08,.19,.26,.43,.62,.78])assert.deepEqual(sampleTravellingWave(x,u,t,b),sampleTravellingWave(x,u,t,a));
  assert.deepEqual(faceContact(30,.205,26,a),faceContact(30,.205,26,b));
 }
});
test('size, period, direction, tide and wind all change the shared riding surface',()=>{
 const base={...ridingDefaults,profile:createBreakProfile('jbay',7)};
 const original=sampleTravellingWave(65,.21,16,base);
 for(const input of [{swellSize:1.3},{swellPeriod:18},{swellDirection:35},{tide:-.8},{wind:'onshore' as const,windStrength:.8}]){
  const wave={...base,conditions:normalizeSessionConditions(input)};
  const p=sampleTravellingWave(65,.21,16,wave);
  assert.ok(Math.hypot(...p.map((v,i)=>v-original[i]))>.015,JSON.stringify(input));
  assert.deepEqual(faceContact(65,.21,16,wave).position.toArray(),p,'contact uses the exact visible surface');
 }
 const low=localWaveSettings({...base,conditions:normalizeSessionConditions({tide:-1})},65),high=localWaveSettings({...base,conditions:normalizeSessionConditions({tide:1})},65);
 assert.ok(low.throw>high.throw&&low.hollow>high.hollow&&low.incomingSteepness>high.incomingSteepness);
});
test('a resolved snapshot is idempotent and serializable for deterministic replay',()=>{
 const source={...ridingDefaults,conditions:normalizeSessionConditions({seed:381,waveIndex:4,tide:-.5,swellPeriod:17,wind:'onshore',windStrength:.6,variability:.8}),profile:createBreakProfile('cloudbreak',38)};
 const s=resolveSessionWaveSettings(source),again=resolveSessionWaveSettings(s);
 assert.equal(s,again);assert.deepEqual(sampleTravellingWave(40,.23,18,source),sampleTravellingWave(40,.23,18,s));
 // Store the unmodified recipe + immutable conditions, not a second application
 // of already resolved scalar values. Seek order must not affect any sample.
 const copy=JSON.parse(JSON.stringify(source)),resolvedCopy=JSON.parse(JSON.stringify(s));
 assert.deepEqual(sampleTravellingWave(41,.21,19,s),sampleTravellingWave(41,.21,19,resolvedCopy));
 const calmAgain=resolveSessionWaveSettings({...resolvedCopy,conditions:SESSION_CONDITIONS_DEFAULTS});
 assert.deepEqual(sampleTravellingWave(41,.21,19,calmAgain),sampleTravellingWave(41,.21,19,{...source,conditions:undefined}));
 for(const time of [19,5,21,13,19])assert.deepEqual(sampleTravellingWave(41,.21,time,source),sampleTravellingWave(41,.21,time,copy));
});
test('restoring a mutable main settings recipe and changing break invalidates resolved cache',()=>{
 const conditions=normalizeSessionConditions({tide:-1,swellSize:1.4});
 const settings:WaveSettings={...ridingDefaults,profile:createBreakProfile('jbay'),conditions};
 Object.assign(settings,resolveSessionWaveSettings(settings));sampleTravellingWave(30,.2,17,settings);
 Object.assign(settings,settings.conditionRecipe);delete settings.conditionRecipe;delete settings.conditionKey;
 settings.profile=createBreakProfile('teahupoo');
 const expected=resolveSessionWaveSettings({...ridingDefaults,profile:settings.profile,conditions});
 assert.equal(resolveSessionWaveSettings(settings).height,expected.height);
 assert.deepEqual(sampleTravellingWave(30,.2,17,settings),sampleTravellingWave(30,.2,17,expected));
 // Moving a resolved point recipe to a slab must recompute tide response,
 // including when its condition identity and serialized marker are retained.
 const point=resolveSessionWaveSettings({...ridingDefaults,profile:createBreakProfile('jbay'),conditions});
 point.profile=settings.profile;
 assert.equal(resolveSessionWaveSettings(point).throw,expected.throw);
 // Fresh forecast replaces all raw scalar fields in the same long-lived object.
 Object.assign(settings,ridingDefaults);delete settings.conditionRecipe;delete settings.conditionKey;
 settings.conditions=normalizeSessionConditions({swellSize:.8,swellPeriod:9});
 const forecast=resolveSessionWaveSettings({...ridingDefaults,profile:settings.profile,conditions:settings.conditions});
 assert.deepEqual(sampleTravellingWave(30,.2,17,settings),sampleTravellingWave(30,.2,17,forecast));
});
test('seeded closing sets reshape shared local geometry and leave other sections open',()=>{
 const conditions=Array.from({length:20},(_,waveIndex)=>normalizeSessionConditions({seed:4,waveIndex,variability:1}));
 const c=conditions.find(c=>sessionWaveSet(c).closeout>.6)!;assert.ok(c);
 const h=sessionHazardAt(0,c),wave={...defaults,conditions:c};
 assert.ok(sessionHazardAt(h.closeoutCentre,c).closeout>.6);
 const closed=localWaveSettings(wave,h.closeoutCentre),open=localWaveSettings(wave,h.closeoutCentre+100);
 assert.ok(closed.hollow<open.hollow&&closed.height>open.height);
 assert.ok(conditions.some(c=>sessionWaveSet(c).closeout===0),'not every wave closes out');
});
test('rip channels exert bounded live forces and stay continuous at cell edges',()=>{
 const conditions=normalizeSessionConditions({seed:2,currentStrength:1}),wave={...defaults,conditions};
 let x=0,max=0;for(let p=0;p<240;p++){const f=sampleSessionCurrent(p,.12,26,conditions);if(f.rip>max){max=f.rip;x=p;}}
 assert.ok(max>.7);assert.ok(sampleSessionCurrent(x,.12,26,conditions).z<-1);assert.equal(sampleSessionCurrent(x,.27,26,conditions).rip,0);
 const run=(s:WaveSettings)=>{const m=startDynamicRide(26,s);m.x=x;m.u=.12;m.heading=m.course=0;m.velocityAlong=8;m.velocityAcross=0;stepDynamicRide(m,0,SURF_STEP,26,s);return m;};
 const still=run(defaults),current=run(wave);assert.ok(Math.abs(current.velocityAcross-still.velocityAcross)>1e-5);
 for(const edge of [0,240,480])assert.ok(Math.abs(sampleSessionCurrent(edge-.0001,.12,26,conditions).z-sampleSessionCurrent(edge+.0001,.12,26,conditions).z)<.0001);
});
test('conditions and quiver remain deterministic through fixed-step render cadence and pause',()=>{
 const s={...defaults,equipment:'gun' as const,conditions:normalizeSessionConditions({seed:4,swellPeriod:14,wind:'onshore',windStrength:.3,currentStrength:.5})};
 const run=(hz:number)=>{const m=startDynamicRide(26,s),clock=createSurfClock();for(let i=0;i<hz;i++)clock.advance(1/hz,()=>stepDynamicRide(m,.2,SURF_STEP,26+m.age,s));return m;};
 assert.deepEqual(run(30),run(144));const m=run(60),copy=structuredClone(m);stepDynamicRide(m,1,0,27,s);assert.deepEqual(m,copy);
});
test('invalid condition input is bounded and cannot poison shared geometry',()=>{
 const c=normalizeSessionConditions({swellSize:Infinity,swellPeriod:-30,tide:NaN,swellDirection:600,seed:NaN,wind:'bad' as any});
 assert.equal(c.swellSize,1);assert.equal(c.swellPeriod,6);assert.equal(c.tide,0);assert.equal(c.swellDirection,60);assert.equal(c.wind,'calm');
 assert.ok(sampleTravellingWave(20,.2,12,{...defaults,conditions:c}).every(Number.isFinite));
});
