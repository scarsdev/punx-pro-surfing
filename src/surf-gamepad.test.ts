import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSurfGamepad,stickAxis,type SurfPad} from './surf-gamepad';
// Mutable fixture (SurfPad exposes read-only buttons); tests press buttons in place.
const pad=()=>({index:2,id:'test standard pad',connected:true,mapping:'standard',axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false as boolean,value:0}))}) satisfies SurfPad;
test('L2 + R2 catches one next wave per full release in both plans, grounded or airborne',()=>{
 for(const plan of ['classic','flow'] as const)for(const airborne of [false,true])for(const first of [6,7]){
  const p=pad(),reader=createSurfGamepad(),read=()=>reader.read([p],true,airborne,plan);
  read();p.buttons[first]={pressed:true,value:1};assert.equal(read().restart,false);
  p.buttons[first===6?7:6]={pressed:true,value:1};
  const chord=read();assert.equal(chord.restart,true);
  assert.equal(chord.pump,0);assert.equal(chord.crouch,0);assert.equal(chord.aerial,false);
  for(let frame=0;frame<120;frame++)assert.equal(read().restart,false);
  p.buttons[6]={pressed:false,value:0};assert.equal(read().restart,false);
  p.buttons[6]={pressed:true,value:1};assert.equal(read().restart,false,'one trigger release must not rearm');
  p.buttons[6]=p.buttons[7]={pressed:false,value:0};read();
  p.buttons[6]=p.buttons[7]={pressed:true,value:1};assert.equal(read().restart,true);
 }
});
test('next-wave chord ignores light trigger noise, blur and held triggers on reconnect',()=>{
 const p=pad(),reader=createSurfGamepad();reader.read([p]);
 p.buttons[6]=p.buttons[7]={pressed:false,value:.3};assert.equal(reader.read([p]).restart,false);
 p.buttons[6]=p.buttons[7]={pressed:false,value:.8};assert.equal(reader.read([p]).restart,true);
 p.buttons[6]=p.buttons[7]={pressed:false,value:.3};reader.read([p]);
 p.buttons[6]=p.buttons[7]={pressed:false,value:.8};assert.equal(reader.read([p]).restart,false);
 reader.read([],true);assert.equal(reader.read([p]).restart,false);
 p.buttons[6]=p.buttons[7]={pressed:false,value:0};reader.read([p]);
 p.buttons[6]=p.buttons[7]={pressed:true,value:1};assert.equal(reader.read([p],false).restart,false);
 assert.equal(reader.read([p],true).restart,false,'focus does not turn a held chord into a press');
 p.buttons[6]=p.buttons[7]={pressed:false,value:0};reader.read([p]);
 p.buttons[6]=p.buttons[7]={pressed:true,value:1};assert.equal(reader.read([p]).restart,true);
});
test('individual triggers retain Classic compression and Flow tuck/pump',()=>{
 for(const plan of ['classic','flow'] as const)for(const trigger of [6,7]){
  const p=pad(),reader=createSurfGamepad();reader.read([p],true,false,plan);
  p.buttons[trigger]={pressed:true,value:1};const input=reader.read([p],true,false,plan);
  assert.equal(input.restart,false);
  assert.equal(input.crouch,plan==='classic'?Number(trigger===7):Number(trigger===6));
  assert.equal(input.pump,plan==='flow'?Number(trigger===7):0);
 }
});
test('stick dead zone removes drift and preserves full analogue range',()=>{
 for(const v of [0,.1,-.15,NaN])assert.equal(stickAxis(v),0);
 assert.equal(stickAxis(1),1);assert.equal(stickAxis(-1),-1);
 assert.ok(stickAxis(.6)>stickAxis(.3));
});
test('standard pad axes independently map rail, foot loading and R2 compression',()=>{
 const p=pad();p.axes=[-.7,.8];p.buttons[7].value=.6;
 const input=createSurfGamepad().read([null,p]);
 assert.ok(input.rail>0&&input.foreAft>0&&input.crouch>0);assert.ok(input.active);
 p.axes=[.7,.8];const opposite=createSurfGamepad().read([p]);
 assert.equal(opposite.rail,-input.rail);
 assert.equal(opposite.foreAft,input.foreAft);assert.equal(opposite.crouch,input.crouch);
});
test('R3 clicks never restart or interrupt either control plan (they only report the tube stance switch); Options still pauses on press',()=>{
 const rest=(r:ReturnType<ReturnType<typeof createSurfGamepad>['read']>)=>{const {tubeStance:_t,active:_a,...others}=r;return others;};
 for(const plan of ['classic','flow'] as const)for(const airborne of [false,true]){
  const p=pad(),reader=createSurfGamepad();p.axes=[.5,-.4,.8,-.6];p.buttons[3].pressed=airborne;
  const before=reader.read([p],true,airborne,plan);
  for(const pressed of [true,true,false,true]){
   p.buttons[11].pressed=pressed;
   const r=reader.read([p],true,airborne,plan);
   assert.deepEqual(rest(r),rest(before),'Stick clicks leave steering and tricks intact');assert.equal(r.tubeStance,pressed);
  }
  reader.read([p],false,airborne,plan);assert.equal(reader.read([p],true,airborne,plan).restart,false);
  reader.read([],true,airborne,plan);assert.equal(reader.read([p],true,airborne,plan).restart,false);
  p.buttons[9].pressed=true;assert.equal(reader.read([p],true,airborne,plan).pause,true);
  assert.equal(reader.read([p],true,airborne,plan).pause,false);
 }
});
test('blur and disconnect neutralize controls; unmapped devices fail safely',()=>{
 const p=pad(),reader=createSurfGamepad();p.axes=[1,1];p.buttons[3].pressed=true;
 const blurred=reader.read([p],false);assert.equal(blurred.rail,0);assert.equal(blurred.restart,false);
 assert.equal(reader.read([p],true).restart,false,'held button after focus is not a new press');
 assert.equal(reader.read([]).connected,false);
 p.mapping='';assert.equal(reader.read([p]).active,false);
});
test('KS face buttons stay independent and Cross never restarts the ride',()=>{
 const p=pad(),reader=createSurfGamepad();
 p.buttons[0].pressed=true;p.buttons[1].pressed=true;p.buttons[2].pressed=true;
 for(let i=0;i<3;i++){
  const input=reader.read([p]);assert.equal(input.crouch,1);assert.equal(input.power,1);assert.equal(input.grab,1);assert.equal(input.restart,false);assert.ok(input.active);
 }
 const blur=reader.read([p],false);assert.equal(blur.power,0);assert.equal(blur.grab,0);assert.equal(blur.crouch,0);
 p.buttons.forEach(b=>b.pressed=false);
 const released=reader.read([p]);assert.equal(released.power,0);assert.equal(released.grab,0);assert.equal(released.crouch,0);
});

test('Square changes role in the air and restores power on landing; L2 does not select tricks',()=>{
 const p=pad(),reader=createSurfGamepad();p.axes=[0,-1,0,0];p.buttons[2].pressed=true;
 const face=reader.read([p]);assert.equal(face.power,1);assert.equal(face.trick.id,'mctwist');
 assert.equal(face.trick.held,true,'retain the raw hold for the launch press-edge guard');
 assert.match(face.status,/POWER TURN/);assert.doesNotMatch(face.status,/FLIP \/ SPIN/);
 const air=reader.read([p],true,true);assert.equal(air.power,0);assert.equal(air.trick.id,'mctwist');
 assert.match(air.status,/FLIP \/ SPIN/);assert.doesNotMatch(air.status,/POWER TURN/);
 const landed=reader.read([p],true,false);assert.equal(landed.power,1);assert.equal(landed.trick.id,'mctwist');
 p.buttons[2].pressed=false;p.buttons[6]={pressed:true,value:1};p.axes=[0,0,0,-1];
 const l2=reader.read([p],true,true);assert.equal(l2.trick.held,false);assert.equal(l2.trick.id,null);assert.equal(l2.active,false);
 for(const input of [reader.read([p],false,true),reader.read([],true,true)]){
  assert.equal(input.power,0);assert.equal(input.trick.held,false);
 }
});

test('air direction selects tricks without yaw; shoulders spin independently of the trick button',()=>{
 const p=pad(),reader=createSurfGamepad();p.axes=[.8,0,-1,0];
 assert.equal(reader.read([p],true,true).rail,0);
 p.buttons[2].pressed=true;
 const special=reader.read([p],true,true);assert.equal(special.trick.id,'varial');assert.equal(special.rail,0);
 p.buttons[2].pressed=false;assert.equal(reader.read([p],true,true).rail,0,'release cannot introduce a spin');
 p.buttons[4].pressed=true;assert.equal(reader.read([p],true,true).rail,-1);
 p.buttons[2].pressed=true;assert.equal(reader.read([p],true,true).rail,-1,'spin remains available during a trick');
 p.buttons[4].pressed=false;p.buttons[5].pressed=true;assert.equal(reader.read([p],true,true).rail,1);
 p.buttons[5].pressed=false;p.axes=[0,0,1,-1];
 assert.equal(reader.read([p],true,true).trick.id,null,'right stick does not select tricks');
 p.axes=[.8,0];const face=reader.read([p]);assert.ok(face.rail<0);assert.equal(face.power,1);
});

test('standard PS5 L3 is a held boolean boost and makes input active',()=>{
 const p=pad(),reader=createSurfGamepad();p.buttons[10].pressed=true;
 for(let frame=0;frame<3;frame++){
  const input=reader.read([p]);assert.equal(input.boost,true);assert.equal(input.active,true);
  assert.match(input.status,/BOOST/);
  for(const value of [input.rail,input.foreAft,input.crouch,input.power,input.grab])assert.equal(value,0);
  assert.equal(input.restart,false);assert.equal(input.pause,false);
 }
 p.buttons[10].pressed=false;
 const released=reader.read([p]);assert.equal(released.boost,false);assert.equal(released.active,false);
 assert.doesNotMatch(released.status,/BOOST/);
});

test('L3 does not conflict with face buttons, R2, sticks, restart or pause',()=>{
 const p=pad();p.axes=[.7,-.8];p.buttons[7].value=.6;
 for(const button of [0,1,2,3,9])p.buttons[button].pressed=true;
 const baseline=createSurfGamepad().read([p]);assert.equal(baseline.boost,false);
 p.buttons[10].pressed=true;const boosted=createSurfGamepad().read([p]);
 for(const key of ['rail','foreAft','crouch','power','grab','restart','pause'] as const)assert.equal(boosted[key],baseline[key]);
 assert.equal(boosted.boost,true);
 p.buttons[0].pressed=false;
 const r2=createSurfGamepad().read([p]);assert.ok(r2.crouch>0&&r2.crouch<1);assert.equal(r2.boost,true);
});

test('boost is neutral on blur, disconnect, unsupported mapping and missing L3',()=>{
 const p=pad(),reader=createSurfGamepad();p.buttons[10].pressed=true;
 assert.equal(reader.read([p],false).boost,false);
 assert.equal(reader.read([p],true).boost,true);
 assert.equal(reader.read([]).boost,false);
 p.mapping='';assert.equal(reader.read([p]).boost,false);
 p.mapping='standard';p.buttons=[];assert.equal(reader.read([p]).boost,false);
});

test('L1 and R1 independently request left/right walls, both opens both arms, neither forces crouch',()=>{
 const p=pad(),reader=createSurfGamepad();
 for(const [left,right]of [[1,0],[0,1],[1,1]]){
  p.buttons[4].pressed=!!left;p.buttons[5].pressed=!!right;p.buttons[10].pressed=true;
  const held=reader.read([p]);assert.equal(held.leftDrag,left);assert.equal(held.rightDrag,right);
  assert.equal(held.crouch,0);assert.equal(held.boost,false);assert.equal(held.grab,0);assert.ok(held.active);
  for(const released of [reader.read([p],false),reader.read([])]){
   assert.equal(released.leftDrag,0);assert.equal(released.rightDrag,0);assert.equal(released.armDrag,0);
  }
 }
});


test('Cross loads aerial and compression together; release and blur neutralize jump independently from grabs',()=>{
 const p=pad(),reader=createSurfGamepad();p.buttons[0].pressed=true;
 const held=reader.read([p]);assert.equal(held.aerial,true);assert.equal(held.crouch,1);assert.equal(held.grab,0);
 p.buttons[0].pressed=false;assert.equal(reader.read([p]).aerial,false);
 p.buttons[0].pressed=true;assert.equal(reader.read([p],false).aerial,false);assert.equal(reader.read([]).aerial,false);
});

test('grounded Down keeps stalling during steering, compression, power and pigdog',()=>{
 const reader=createSurfGamepad(),p=pad();p.axes=[-.8,.85];
 const a=reader.read([p]);assert.ok(a.rail>.5&&a.stall>.5);
 for(const i of [0,1,2,7]){p.buttons[i]={pressed:true,value:1};assert.equal(reader.read([p]).stall,a.stall);p.buttons[i]={pressed:false,value:0};}
});
test('D-pad Down and Up activate grounded stall and drive; aerial grab directions remain intact',()=>{
 const reader=createSurfGamepad(),p=pad();
 p.buttons[13].pressed=true;let a=reader.read([p]);assert.equal(a.stall,1);assert.equal(a.foreAft,1);assert.ok(a.active);assert.equal(a.drive,0);
 p.buttons[13].pressed=false;p.buttons[12].pressed=true;a=reader.read([p]);assert.equal(a.drive,1);assert.equal(a.foreAft,-1);assert.equal(a.stall,0);assert.ok(a.active);
 p.buttons[1].pressed=true;const air=reader.read([p],true,true);assert.equal(air.stall,0);assert.equal(air.drive,0);assert.ok(air.aerialGrab);
 for(const input of [reader.read([p],false),reader.read([])]){assert.equal(input.stall,0);assert.equal(input.drive,0);}
 p.buttons[12].pressed=false;p.axes=[.4,-.6];a=reader.read([p]);assert.ok(a.drive>0&&a.drive<1);assert.equal(a.stall,0);
});

test('entry picker exposes edge-triggered D-pad choices and Cross confirm',()=>{
 const reader=createSurfGamepad(),p=pad();
 assert.equal(reader.read([p]).entryLeft,false);
 p.buttons[14].pressed=true;assert.equal(reader.read([p]).entryLeft,true);assert.equal(reader.read([p]).entryLeft,false);
 p.buttons[14].pressed=false;p.buttons[15].pressed=true;assert.equal(reader.read([p]).entryRight,true);assert.equal(reader.read([p]).entryRight,false);
 p.buttons[15].pressed=false;p.buttons[0].pressed=true;assert.equal(reader.read([p]).entryConfirm,true);assert.equal(reader.read([p]).entryConfirm,false);
});


test('all 24 face-button directions work on D-pad and stick, including diagonals',()=>{
 const rows=[
  [0,-1,'nose','mctwist','christ'],[1,-1,'mute','kickflip-indy','rocket'],
  [1,0,'indy','varial','sean-penn'],[1,1,'stalefish','alley-oop','andrecht'],
  [0,1,'tail','backflip','cannonball'],[-1,1,'benihana','varial-sexchange','judo'],
  [-1,0,'melon','madonna','superman'],[-1,-1,'method','miller-flip','truckdriver'],
 ] as const;
 for(const [x,y,grab,flip,signature] of rows)for(const dpad of [false,true])for(const button of [1,2,3]){
  const p=pad();p.buttons[button].pressed=true;
  // D-pad wins over a conflicting stick; stick sectors tolerate cardinal jitter.
  p.axes=dpad?[-x,-y]:[x*.7+(x===0?.06:0),y*.7+(y===0?-.06:0)];
  if(dpad){if(x)p.buttons[x>0?15:14].pressed=true;if(y)p.buttons[y>0?13:12].pressed=true;}
  const input=createSurfGamepad().read([p],true,true);
  assert.equal(button===1?input.aerialGrab:input.trick.id,button===1?grab:button===2?flip:signature);
  assert.equal(input.restart,false,'Triangle must never restart an airborne trick');
  if(button!==1)assert.equal(input.rail,0,'selection must not add manual yaw');
 }
});

test('held signature cannot restart at touchdown; a fresh grounded Triangle cannot restart',()=>{
 const p=pad(),reader=createSurfGamepad();p.axes=[1,-1];p.buttons[3].pressed=true;
 assert.equal(reader.read([p],true,true).trick.id,'rocket');
 assert.equal(reader.read([p],true,false).restart,false);
 p.buttons[3].pressed=false;reader.read([p]);p.buttons[3].pressed=true;
 assert.equal(reader.read([p]).restart,false);
 p.buttons[11].pressed=true;assert.equal(reader.read([p]).restart,false);
});

test('R3 (a stick click) reports the tube stance switch in both plans and never catches the next wave',()=>{
 for(const plan of ['classic','flow'] as const){
  const p=pad(),reader=createSurfGamepad();reader.read([p],true,false,plan);
  p.buttons[11]={pressed:true,value:1};
  const r=reader.read([p],true,false,plan);
  assert.equal(r.tubeStance,true,plan);assert.equal(r.restart,false,plan);
  p.buttons[11]={pressed:false,value:0};assert.equal(reader.read([p],true,false,plan).tubeStance,false,plan);
 }
});
