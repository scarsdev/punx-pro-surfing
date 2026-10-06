import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,breakPosition,breakProgress,sampleBreak,breakRecipe,breakPeelPosition,breakPeelTime,SECOND_REEF_HEIGHT,type BreakId,type BreakSection} from './break-profile';
import {breakOpportunities,breakCueAt,cueFormation} from './break-cues';
import {ridingDefaults,defaults,sampleWave,sampleTravellingWave,peelPosition,waveLifecycle,localWaveSettings,waveOpportunity,impactAge,type WaveSettings} from './wave';
import {faceContact} from './surf-contact';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {startV4Ride} from './surf-line-demo';
import {createBarrelState,stepBarrel} from './surf-barrel';
import {leadingLipActivity} from './arcade-crest';
import {PerspectiveCamera,Vector3} from 'three';
import {SurfCameraRig,type SurfCameraInput} from './surf-camera';
const ids:BreakId[]=['cloudbreak','jbay'];
const originTime=(s:WaveSettings)=>40/(s.waveSpeed/3.6)+29/s.speed;
const at=(s:WaveSettings,q:number,offset=0)=>originTime(s)+breakPeelTime(s.profile!,breakPosition(s.profile!,q)+offset,s.speed);
const near=(a:number,b:number,e=1e-8)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);

test('percentage coordinates support negative starts without changing the standard origin',()=>{
 for(const id of ids)for(const length of [150,360,550]){
  const p=createBreakProfile(id,1,length,-1);
  assert.equal(p.start,id==='cloudbreak'?-.4:-.2);
  for(const q of [p.start,0,.25,.5,1])near(breakProgress(p,breakPosition(p,q)),q);
  near(breakPeelPosition(p,0,10.5)+16,breakPosition(p,p.start));
 }
 assert.equal(SECOND_REEF_HEIGHT,4.5);
});
test('Cloudbreak has a slower middle wall and a broad square main barrel',()=>{
 const p=createBreakProfile('cloudbreak'),turn=sampleBreak(p,.37),tube=sampleBreak(p,.57),takeoff=sampleBreak(p,.1);
 assert.ok(turn.pace<takeoff.pace*.8&&turn.pace<tube.pace*.8);
 assert.ok(turn.pitch<.4&&tube.pitch>.95&&tube.box>.6);
 assert.ok(tube.projection>turn.projection*2&&tube.hollow>turn.hollow*3);
 assert.match(sampleBreak(p,.96).label,/Closing/);
});
test('J-Bay: turns, airs and narrow barrels, then growing sectiony barrels, then a very fast finish (user pacing)',()=>{
 const p=createBreakProfile('jbay'),at=(a:number,b:number)=>Array.from({length:41},(_,i)=>sampleBreak(p,a+(b-a)*i/40));
 const mean=(list:BreakSection[],k:'pace'|'hollow'|'projection'|'height')=>list.reduce((t,s)=>t+s[k],0)/list.length;
 const open=at(.02,.38),middle=at(.44,.78),finish=at(.84,.98);
 assert.ok(mean(open,'hollow')<mean(middle,'hollow')-.2,'the first 40% is mostly open wall');
 assert.ok(Math.max(...open.map(s=>s.projection))<1.1,'its barrels are narrow');
 // Sectiony: wide for ~10 m, then narrow for ~10 m.
 const throws=middle.map(s=>s.projection);assert.ok(Math.max(...throws)-Math.min(...throws)>.35,'middle barrels alternate wide and narrow');
 assert.ok(sampleBreak(p,.76).height>sampleBreak(p,.44).height*1.12,'the wave grows through the middle');
 assert.ok(mean(finish,'pace')>mean(open,'pace')*1.45,'the last 20% is very fast');
});
test('seed controls reproducible connected / split barrels and occasional takeoff tubes',()=>{
 const variations=new Set<string>();let takeoff=0;
 for(let seed=1;seed<=80;seed++){
  const p=createBreakProfile('cloudbreak',seed),r=breakRecipe(p);
  variations.add(String(r.singleTube));takeoff+=Number(r.takeoffTube);
  assert.ok(r.barrelEnd>=.75&&r.barrelEnd<=.9);
  assert.deepEqual(sampleBreak(p,.6),sampleBreak(createBreakProfile('cloudbreak',seed),.6));
 }
 assert.equal(variations.size,2);assert.ok(takeoff>5&&takeoff<35);
});
test('peel travel is monotone, invertible and independent of frame history',()=>{
 for(const id of ids)for(const speed of [1.6,10.5,18]){
  const p=createBreakProfile(id,7,420,-.2);let previous=-Infinity;
  for(let q=-.5;q<1.3;q+=.01){const x=breakPosition(p,q),t=breakPeelTime(p,x,speed);assert.ok(t>previous);previous=t;near(breakPeelPosition(p,t,speed),x,1e-7);}
  const x=breakPeelPosition(p,30,speed);for(let i=300;i>=0;i--)breakPeelPosition(p,i/10,speed);near(breakPeelPosition(p,30,speed),x);
 }
});
test('instantaneous peel velocity follows the same spatial pace as the shape profile',()=>{
 for(const id of ids){const p=createBreakProfile(id);for(const q of [.1,.4,.57,.82,.98]){
  const x=breakPosition(p,q),t=breakPeelTime(p,x,10.5),v=(breakPeelPosition(p,t+.001,10.5)-breakPeelPosition(p,t-.001,10.5))/.002;
  near(v,sampleBreak(p,q).pace*10.5,.2);
 }}
});
test('profile dimensions never mutate base controls and invalidate on edits',()=>{
 const s={...ridingDefaults,profile:createBreakProfile('cloudbreak')},x=breakPosition(s.profile,.57),base={...s};
 const first=localWaveSettings(s,x);sampleWave(x,.3,at(s,.57),s);assert.deepEqual(s,base);
 s.height=5;near(localWaveSettings(s,x).height/first.height,5/base.height);
 s.profile=createBreakProfile('jbay');assert.notEqual(localWaveSettings(s,x).throw,first.throw);
 assert.equal(localWaveSettings(defaults,100),defaults);assert.equal(peelPosition(8,defaults),4+8*defaults.speed);
});
test('all movement modes start at the selected percentage',()=>{
 for(const id of ids)for(const start of [0,id==='cloudbreak'?-.4:-.2]){
  const s={...ridingDefaults,height:5,profile:createBreakProfile(id,1,undefined,start)},t=originTime(s);
  near(breakProgress(s.profile,startDynamicRide(t,s).x),start);
  near(breakProgress(s.profile,startV4Ride(t,s).x),start);
 }
});
test('the moving mesh remains finite through every section and all cross-section joins',()=>{
 for(const id of ids)for(const seed of [1,2,3]){
  const s={...ridingDefaults,profile:createBreakProfile(id,seed)};
  for(let q=-.4;q<=1.1;q+=.04){const x=breakPosition(s.profile,q),time=at(s,q,2);
   for(let j=0;j<=70;j++)assert.ok(sampleTravellingWave(x,j/70,time,s).every(Number.isFinite));
   for(const u of [1/7,2/7,3/7,4/7,5/7,6/7]){
    const a=sampleTravellingWave(x,u-1e-7,time,s),b=sampleTravellingWave(x,u+1e-7,time,s);
    assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<.001,`${id}/${q}/${u}`);
   }
  }
 }
});
test('section boundaries do not teleport the surface',()=>{
 for(const id of ids){const s={...ridingDefaults,profile:createBreakProfile(id)};
  for(const q of [0,.23,.25,.27,.35,.47,.5,.53,.7,.75,.9,.94,1]){
   const x=breakPosition(s.profile,q),t=at(s,q);
   for(const u of [.18,.24,.3,.4]){const a=sampleTravellingWave(x-1e-5,u,t,s),b=sampleTravellingWave(x+1e-5,u,t,s);assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<.005);}
  }
 }
});
test('physical contact queries agree with rendered wave including wedges',()=>{
 for(const id of ids){const s={...ridingDefaults,profile:createBreakProfile(id)};
  for(const e of breakOpportunities(s.profile)){
   const x=breakPosition(s.profile,e.progress),t=at(s,e.progress,-10),u=.225,c=faceContact(x,u,t,s);
   assert.ok(c.valid);assert.deepEqual(c.position.toArray(),sampleTravellingWave(x,u,t,s));
  }
 }
});
test('the restored barrel remains rideable through turn sections and the main reef',()=>{
 const s={...ridingDefaults,profile:createBreakProfile('cloudbreak')};
 for(const [q,inside] of [[.35,true],[.57,true]] as const){const b=createBarrelState(),m={x:breakPosition(s.profile,q),u:.19,course:0,reason:''};stepBarrel(b,m,1/120,at(s,q,3),s);assert.equal(b.inside,inside);assert.equal(m.reason,'');}
});
test('lip landing age uses varying-speed travel rather than distance divided by base speed',()=>{
 const s={...ridingDefaults,profile:createBreakProfile('cloudbreak')},x=breakPosition(s.profile,.4),landing=at(s,.4,4);
 near(impactAge(x,landing+1,s),1);
});
test('wedge opportunities are seeded and J-Bay barrel hints coincide with opening peaks',()=>{
 for(const id of ids)for(const seed of [1,2,6,11]){
  const p=createBreakProfile(id,seed),events=breakOpportunities(p);
  assert.deepEqual(events,breakOpportunities(createBreakProfile(id,seed)));
  assert.ok(events.some(e=>e.kind==='air')&&events.some(e=>e.kind==='barrel'));
  // J-Bay's barrel hints mark its barrels (break-pacing.ts).
  for(const e of events){assert.ok(e.progress>=0&&e.progress<=1);if(id==='jbay'&&e.kind==='barrel')assert.ok(sampleBreak(p,e.progress).hollow>.75,`J-Bay barrel hint at ${e.progress} is on an open wall`);}
 }
});
test('animated cues grow ahead, peak at approach, and fade without abrupt spawning',()=>{
 const p=createBreakProfile('cloudbreak');for(const e of breakOpportunities(p)){
  const cue=breakCueAt(p,breakPosition(p,e.progress))!;
  assert.equal(cueFormation(cue,-40),0);assert.equal(cueFormation(cue,30),0);
  assert.ok(cueFormation(cue,-25)>0&&cueFormation(cue,-8)>cueFormation(cue,-25));
  assert.equal(cueFormation(cue,-8,0),0);
  near(cueFormation(cue,-5-1e-5),cueFormation(cue,-5+1e-5),1e-6);
 }
});
test('barrel cues lift the crest; air cues retain spray guidance without reshaping it',()=>{
 const s={...ridingDefaults,profile:createBreakProfile('cloudbreak')};
 for(const e of breakOpportunities(s.profile)){
  const x=breakPosition(s.profile,e.progress),far=at(s,e.progress,-38),close=at(s,e.progress,-8);
  const rise=sampleTravellingWave(x,2/7,close,s)[1]-sampleTravellingWave(x,2/7,far,s)[1];
  if(e.kind==='barrel')assert.ok(rise>.22);
  else assert.ok(rise<.22,'only the normal swell/shoulder motion remains at air cues');
  assert.ok(waveOpportunity(x,close,s).strength>.5);
  assert.ok(leadingLipActivity(x,close,s)>leadingLipActivity(x,far,s));
  const a=sampleTravellingWave(x,.23,close,s);sampleTravellingWave(x,.23,far,s);assert.deepEqual(sampleTravellingWave(x,.23,close,s),a);
 }
});
test('normal input drives finite movement in all sections; a cue never auto-launches',()=>{
 for(const id of ids){const s={...ridingDefaults,profile:createBreakProfile(id)};
  for(const q of [.1,.38,.57,.8,.96]){
   const t=at(s,q,-12),m=startDynamicRide(t,s);m.x=breakPosition(s.profile,q);m.u=.20;
   for(let i=1;i<=90&&!m.reason;i++)stepDynamicRide(m,i<40?.12:-.12,1/120,t+i/120,s,0,0,0,0,0);
   assert.ok([m.x,m.u,m.speed,m.heading].every(Number.isFinite));assert.equal(m.aerial.phase,'grounded');
  }
 }
});
test('brief anticipation frames both rider and wedge apex on either wave direction',()=>{
 for(const handedness of [-1,1])for(const distance of [12,18,22]){
  const i:SurfCameraInput={rider:new Vector3(100,1,70),crest:new Vector3(103,4.5,66),ahead:new Vector3(108,3,68),opportunity:new Vector3(100+distance,4.8,66),anticipation:1,height:4.5,speed:12,course:0,airHeight:0,handedness,aspect:1.4,fov:48,style:'action'};
  const rig=new SurfCameraRig();rig.update(i,0,true);
  const c=new PerspectiveCamera(i.fov,i.aspect,.1,2000);c.position.copy(rig.position);c.lookAt(rig.target);c.updateMatrixWorld();
  for(const p of [i.rider,i.rider.clone().add(new Vector3(0,1.85,0)),i.opportunity!]){const q=new Vector3(p.x*handedness,p.y,p.z).project(c);assert.ok(Math.abs(q.x)<.9&&Math.abs(q.y)<.9&&q.z<1);}
  const tube=new SurfCameraRig();tube.update({...i,tube:1},0,true);assert.ok(tube.position.x*handedness<i.rider.x-3,'barrel rear camera overrides anticipation');
 }
});
