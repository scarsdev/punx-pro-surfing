import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {SECTION_CUE,closeoutSeconds,createSectionCue,sectionsAhead,type SectionAhead} from './section-cue';
import {SurfCameraRig,type SurfCameraInput} from './surf-camera';
import {GameCameraRig,type GameCameraInput} from './game-camera';
import {defaults,sampleTravellingWave,waveLineSections,type WaveSettings} from './wave';
import {createBreakProfile,setBreakVariant} from './break-profile';
import {AUDIO_EVENTS} from './audio-allocations';

test('the cue turns toward a section as it comes, holds on it while it comes, and hands the view back as the rider gets there',()=>{
 // (The user, Oct 2026: "cameras arent turning towards closeout section smartly yet": it eased back while it was still coming.)
 const c=SECTION_CUE,cue=createSectionCue(),dt=1/60;
 const at=(due:number,showing=true):SectionAhead[]=>[{id:'section@100',kind:'section',x:100,due,showing}];
 assert.equal(cue.step(0,at(c.sectionLead+.5)),undefined,'not yet');
 assert.equal(cue.step(.1,at(2,false)),undefined,'not before it is about to pitch');
 assert.equal(cue.step(.2,at(c.sectionLead-.1)),'section','starts: its sound plays');
 let t=.2,last=0;
 const due0=c.sectionLead-.1,due=(t:number)=>due0-(t-.2);
 const run=(until:number)=>{for(;t<until;t+=dt){assert.equal(cue.step(t,at(due(t))),undefined);assert.ok(Math.abs(cue.weight-last)<.05,`smooth at ${t.toFixed(2)}`);last=cue.weight;}};
 run(.2+c.turn+.05);
 assert.ok(cue.weight>.99,'turned to it');assert.equal(cue.x,100);
 run(.2+due0-c.release-.05);
 assert.ok(cue.weight>.99,'still on it while it comes');
 run(.2+due0-c.release/2);
 assert.ok(cue.weight<.75&&cue.weight>.25,'handing the view back as the rider gets near');
 run(.2+due0+.02);
 assert.ok(cue.weight<.02,'back in the usual frame as they get there');
 run(t+c.fade);
 assert.equal(cue.weight,0);
 // Once is enough: the same section never cues again, the next one does.
 assert.equal(cue.step(t+1,at(2)),undefined);
 assert.equal(cue.step(t+1.1,[{id:'backdoor@160',kind:'backdoor',x:160,due:2,showing:true}]),'backdoor');
 // A wipeout (nothing coming any more) lets go too.
 cue.step(t+3,[]);assert.ok(cue.weight>=0);for(let k=0;k<60;k++)cue.step(t+3+k*dt,[]);assert.equal(cue.weight,0);
 cue.reset();assert.equal(cue.step(0,at(2)),'section','a new ride starts afresh');
});

test('a closeout cues earlier than a section, and the nearest thing coming goes first',()=>{
 const cue=createSectionCue();
 assert.equal(cue.step(0,[{id:'closeout',kind:'closeout',x:300,due:SECTION_CUE.closeoutLead-.1,showing:true},{id:'section@200',kind:'section',x:200,due:SECTION_CUE.sectionLead+.5,showing:true}]),'closeout');
 const other=createSectionCue();
 assert.equal(other.step(0,[{id:'closeout',kind:'closeout',x:300,due:3,showing:true},{id:'section@200',kind:'section',x:200,due:2,showing:true}]),'section');
});

test('what is coming: a wave\'s sections breaking down the line ahead of the rider, not those behind',()=>{
 assert.equal(closeoutSeconds(10,defaults),Infinity,'the open-ocean wave has none');
 assert.deepEqual(sectionsAhead(10,defaults,0,8),[]);
 // A Temae wave with sections down the line (its seabed's shoals, by the wave's variant).
 const profile=createBreakProfile('temae',1);let s:WaveSettings|undefined;
 for(let n=1;n<40&&!s;n++){setBreakVariant(profile,n);const t={...defaults,profile};if(waveLineSections(t).length)s=t;}
 assert.ok(s,'some wave breaks on its shoals');
 const sec=waveLineSections(s!)[0],early=sec.onset-SECTION_CUE.pitch-1,ahead=sectionsAhead(early,s!,sec.peak-30,10).find(a=>a.kind===sec.kind);
 assert.ok(ahead,'ahead of the rider: coming');
 assert.ok(Math.abs(ahead!.due-3)<1e-9,'due as the rider gets there at their speed');
 assert.equal(ahead!.showing,false,'not showing well before it pitches');
 assert.equal(sectionsAhead(sec.onset-SECTION_CUE.pitch/2,s!,sec.peak-30,10).find(a=>a.id===ahead!.id)!.showing,true,'about to pitch');
 assert.equal(sectionsAhead(sec.onset,s!,sec.peak+10,10).find(a=>a.id===ahead!.id),undefined,'behind the rider: gone');
 assert.ok(sectionsAhead(sec.onset,s!,sec.peak-30,.5).find(a=>a.id===ahead!.id)!.due<=30/SECTION_CUE.slowest,'a stalled rider is judged at a walking pace');
});

function surfInput(cue:number,h=-1,ahead=40):SurfCameraInput{
 const settings={...defaults,height:4.2},time=26,x=12;
 return {rider:new Vector3(...sampleTravellingWave(x,.19,time,settings)),crest:new Vector3(...sampleTravellingWave(x+3,5/7,time,settings)),
  ahead:new Vector3(...sampleTravellingWave(x+8,.24,time,settings)),lip:new Vector3(...sampleTravellingWave(x+3,3/7,time,settings)),
  sectionAt:new Vector3(...sampleTravellingWave(x+ahead,SECTION_CUE.u,time,settings)),sectionCue:cue,
  height:4.2,speed:8,course:0,line:.19,airHeight:0,handedness:h,aspect:16/9,fov:48,style:'action'};
}
const gameInput=(i:SurfCameraInput):GameCameraInput=>({...i,shore:new Vector3(0,5,200),shoulder:new Vector3(30,.1,20),time:20});
const yaw=(position:Vector3,target:Vector3,h:number)=>Math.atan2((position.x-target.x)*h,position.z-target.z);
const project=(position:Vector3,target:Vector3,fov:number,aspect:number,p:Vector3,h:number)=>{
 const c=new PerspectiveCamera(fov,aspect,.1,3000);c.position.copy(position);c.lookAt(target);c.updateMatrixWorld();
 return new Vector3(p.x*h,p.y,p.z).project(c);
};
const framed=(q:Vector3)=>Math.abs(q.x)<.95&&Math.abs(q.y)<.95&&q.z<1;

test('the automatic camera swings round behind the rider toward the section, keeping the rider in frame',()=>{
 for(const h of [-1,1]){
  const plain=new SurfCameraRig(),cued=new SurfCameraRig(),b=surfInput(1,h);
  plain.update(surfInput(0,h),0,true);cued.update(b,0,true);
  assert.ok(yaw(cued.position,cued.target,h)<yaw(plain.position,plain.target,h)-.3,`turned round behind (${h})`);
  assert.ok(cued.target.x*h>plain.target.x*h+2,'aimed down the line toward it');
  assert.ok(framed(project(cued.position,cued.target,b.fov,b.aspect,b.rider,h)),'the rider still in frame');
  // In the tube the barrel framing keeps the lens.
  const tube=new SurfCameraRig(),tube0=new SurfCameraRig();tube.update({...surfInput(1,h),tube:1},0,true);tube0.update({...surfInput(0,h),tube:1},0,true);
  assert.ok(tube.position.distanceTo(tube0.position)<1e-6,'not in the tube');
  // A closeout standing up behind a rider who ran on past it: it looks back over their shoulder.
  const back=new SurfCameraRig(),behind=surfInput(1,h,-22);back.update(behind,0,true);
  assert.ok(yaw(back.position,back.target,h)>yaw(plain.position,plain.target,h)+.3,`swung round ahead, looking back (${h})`);
  assert.ok(framed(project(back.position,back.target,behind.fov,behind.aspect,behind.rider,h)));
 }
});

test('the follow cameras swing round behind the rider toward the section too',()=>{
 for(const preset of ['follow-close','follow-medium','lip-follow'] as const)for(const h of [-1,1]){
  const plain=new GameCameraRig(),cued=new GameCameraRig(),b=gameInput(surfInput(1,h));
  plain.update(preset,gameInput(surfInput(0,h)),0);cued.update(preset,b,0);
  assert.ok(yaw(cued.position,cued.target,h)<yaw(plain.position,plain.target,h)-.3,`${preset} turned round (${h})`);
  assert.ok(framed(project(cued.position,cued.target,cued.fov,b.aspect,b.rider,h)),`${preset}: the rider still in frame`);
  // One behind the rider is left alone (they would have to turn right round).
  const a=new GameCameraRig(),c=new GameCameraRig();a.update(preset,gameInput(surfInput(0,h)),0);c.update(preset,gameInput(surfInput(1,h,-22)),0);
  assert.ok(a.position.distanceTo(c.position)<1e-6);
 }
});

test('every chase camera keeps the rider and the section ahead in frame together as it comes',()=>{
 // Follows, Lip follow and Down the line: the follows only nudged their aim before.
 for(const preset of ['follow-close','follow-medium','lip-follow','line-follow'] as const)for(const h of [-1,1])for(const ahead of [25,40]){
  const b=gameInput(surfInput(1,h,ahead)),cued=new GameCameraRig();cued.update(preset,b,0);
  for(const p of [b.rider,b.sectionAt!])assert.ok(framed(project(cued.position,cued.target,cued.fov,b.aspect,p,h)),`${preset} ${ahead} m: rider and section in frame (${h})`);
 }
});

test('the drones favour the rider as a section comes: they lean toward it, in closer, never backing off',()=>{
 // (The user, Oct 2026: "make the drone favour the rider more ... get closer in to the surfer".)
 for(const preset of ['drone-follow','drone-close'] as const)for(const h of [-1,1])for(const ahead of [25,40]){
  const plain=new GameCameraRig(),cued=new GameCameraRig(),b=gameInput(surfInput(1,h,ahead));
  plain.update(preset,gameInput(surfInput(0,h,ahead)),0);cued.update(preset,b,0);
  assert.ok(framed(project(cued.position,cued.target,cued.fov,b.aspect,b.rider,h)),`${preset}: the rider in frame (${h})`);
  assert.ok(cued.target.x*h>plain.target.x*h+1,`${preset}: it looks toward the section (${h})`);
  // (Never backed off; the high drone leans in, the close one is already down at its floor over the crest.)
  assert.ok(cued.position.distanceTo(b.rider)<=plain.position.distanceTo(b.rider)+1e-6,`${preset}: not backed off (${h})`);
  if(preset==='drone-follow')assert.ok(cued.position.distanceTo(b.rider)<plain.position.distanceTo(b.rider)-2,`in closer (${h})`);
  assert.ok(cued.fov<=SECTION_CUE.drone.lens+1e-9,`${preset}: the lens opens a little at most`);
 }
});

test('the beach cameras pan toward the section and zoom out until it and the rider share the frame',()=>{
 for(const preset of ['beach-follow','beach-filmer'] as const)for(const h of [-1,1]){
  // Far up the beach through a long lens, as at Temae: the section 40 m down the line is out of the frame.
  const make=(cue:number)=>({...gameInput(surfInput(cue,h)),shore:new Vector3(300,4,700),lensFloor:.7,shoreCuts:true});
  const settle=(cue:number)=>{const r=new GameCameraRig(),i=make(cue);for(let n=0;n<240;n++){i.time+=1/60;r.update(preset,i,n?1/60:0);}return {r,i};};
  const plain=settle(0),cued=settle(1);
  assert.ok(!framed(project(plain.r.position,plain.r.target,plain.r.fov,plain.i.aspect,plain.i.sectionAt!,h)),`${preset}: out of frame without the cue`);
  assert.ok(cued.r.fov>plain.r.fov*1.5,`${preset}: zoomed out (${plain.r.fov.toFixed(2)} -> ${cued.r.fov.toFixed(2)})`);
  for(const p of [cued.i.rider,cued.i.sectionAt!])assert.ok(framed(project(cued.r.position,cued.r.target,cued.r.fov,cued.i.aspect,p,h)),`${preset}: rider and section both in frame (${h})`);
  assert.ok(cued.r.position.distanceTo(plain.r.position)<1e-6,`${preset}: still on its tripod`);
 }
});

test('the warnings are sounds you can assign',()=>{
 for(const id of ['sfx:closeout-incoming','sfx:section-incoming']){
  const e=AUDIO_EVENTS.find(a=>a.id===id);
  assert.ok(e&&e.category==='Ride & effects'&&/Silent until/.test(e.note??''),id);
 }
});
