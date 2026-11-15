import test from 'node:test';import assert from 'node:assert/strict';
import {AERIAL_GRABS,selectAerialGrab,createAerialGrab,stepAerialGrab} from './surf-aerial-grabs';
import {createSurfGamepad,type SurfPad} from './surf-gamepad';
import {defaults} from './wave';import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {Vector3,Quaternion} from 'three';import {aerialSurface} from './surf-aerial';
const DT=1/120,TIME=26.125;

test('Circle plus left stick selects all eight grabs with the same directions as D-pad',()=>{
 const p:SurfPad={index:0,id:'test',connected:true,mapping:'standard',axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 const reader=createSurfGamepad();
 for(const g of AERIAL_GRABS){
  // Include imperfect cardinal pushes and partial diagonal deflections.
  p.axes=[g.x*.65+(g.x===0?.08:0),g.y*.65+(g.y===0?-.08:0)];
  p.buttons[1].pressed=false;const steering=reader.read([p]);
  assert.equal(steering.aerialGrab,null);
  p.buttons[1].pressed=true;const grabbed=reader.read([p]);
  assert.equal(grabbed.aerialGrab,g.id);assert.equal(grabbed.rail,steering.rail);assert.equal(grabbed.foreAft,steering.foreAft);
 }
 p.axes=[.1,-.1];assert.equal(reader.read([p]).aerialGrab,'indy','Stick drift retains the neutral grab');
 p.axes=[NaN,Infinity];assert.equal(reader.read([p]).aerialGrab,'indy');
 p.axes=[-1,-1];p.buttons[15].pressed=true;
 assert.equal(reader.read([p]).aerialGrab,'indy','D-pad overrides the complete stick direction');
 p.buttons[15].pressed=false;assert.equal(reader.read([p]).aerialGrab,'method');
 assert.equal(reader.read([p],false).aerialGrab,null);assert.equal(reader.read([]).aerialGrab,null);
 p.buttons[1].pressed=false;assert.equal(reader.read([p]).aerialGrab,null);
});

test('all eight Circle plus D-pad directions select distinct grabs without changing stick steering',()=>{
 const p:SurfPad={index:0,id:'test',connected:true,mapping:'standard',axes:[.7,-.2],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 const reader=createSurfGamepad(),base=reader.read([p],true,true);
 assert.equal(selectAerialGrab(false,1,1),null);assert.equal(selectAerialGrab(true,0,0),'indy');
 for(const g of AERIAL_GRABS){
  p.buttons.forEach(b=>b.pressed=false);p.buttons[1].pressed=true;
  if(g.x)p.buttons[g.x>0?15:14].pressed=true;if(g.y)p.buttons[g.y>0?13:12].pressed=true;
  const result=reader.read([p],true,true);assert.equal(result.aerialGrab,g.id);assert.equal(result.grab,1);assert.equal(result.rail,base.rail);assert.equal(result.foreAft,base.foreAft);
  p.buttons[1].pressed=false;assert.equal(reader.read([p]).aerialGrab,null);
 }
 p.buttons[1].pressed=true;assert.equal(reader.read([p],false).aerialGrab,null);assert.equal(reader.read([]).aerialGrab,null);
});
test('grab switching releases first, pause freezes, and only a visible held grab is recorded',()=>{
 const a=createAerialGrab();for(let i=0;i<40;i++)stepAerialGrab(a,'indy',true,DT);
 assert.equal(a.weight,1);assert.deepEqual(a.performed,['indy']);
 const before=structuredClone(a);stepAerialGrab(a,'nose',true,0);assert.deepEqual(a,before);
 let sawRelease=false;for(let i=0;i<60;i++){stepAerialGrab(a,'nose',true,DT);if((a.weight as number)===0)sawRelease=true;if(a.id==='nose')assert.ok(sawRelease);}
 assert.equal(a.id,'nose');assert.equal(a.weight,1);assert.deepEqual(a.performed,['indy','nose']);
 for(let i=0;i<20;i++)stepAerialGrab(a,'nose',false,DT);assert.equal(a.weight,0);assert.equal(a.id,null);
});
test('every held grab opens before magnetic lip re-entry and retains momentum after touchdown',t=>{
 let worstLipError=0,minSpeed=Infinity;
 for(const g of AERIAL_GRABS){
  const m=startDynamicRide(TIME,defaults);m.u=.202;m.heading=m.course=1.05;m.speed=8.8;m.velocityAlong=8.8*Math.cos(m.heading);m.velocityAcross=8.8*Math.sin(m.heading);
  let grabbed=false,magnet=false,precontactOpen=false;
  for(let i=0;i<500&&m.aerial.phase!=='landing'&&!m.reason;i++){
   stepDynamicRide(m,0,DT,TIME+m.age,defaults,0,0,0,0,0,{held:m.aerial.phase==='grounded'&&m.u<.234,grab:g.id});
   const a=m.aerial;if(a.grab.weight>.99)grabbed=true;
   if(a.landingAssist>.7&&a.phase==='flight'){
    magnet=true;const surface=aerialSurface(m.x,a.position[2],TIME+m.age,defaults)!;
    const up=new Vector3(0,1,0).applyQuaternion(new Quaternion(...a.orientation));assert.ok(up.dot(surface.normal)>.8,'Board eases onto the receiving lip before impact');
   }
   // (Within .3 m of the face, or the last step before it: the slam covers more than that in one step.)
   if(a.phase==='flight'&&a.velocity[1]<0&&a.height<Math.max(.3,-a.velocity[1]*DT*1.5)){assert.equal(a.grab.weight,0);precontactOpen=true;}
  }
  assert.ok(grabbed&&magnet&&precontactOpen,g.id);assert.equal(m.aerial.phase,'landing',g.id);assert.equal(m.aerial.landings,1);assert.ok(m.aerial.grab.performed.includes(g.id));
  worstLipError=Math.max(worstLipError,Math.abs(m.u-m.aerial.lipU!));minSpeed=Math.min(minSpeed,m.speed);
  assert.ok(m.speed>7,'Magnetic catch retains substantial travel speed');assert.match(m.aerial.lastResult,/Landed/);
 }
 assert.ok(worstLipError<.004,'Returns to the launch lip band, not lower down the face');t.diagnostic(JSON.stringify({worstLipParameterError:worstLipError,minLandingSpeed:minSpeed}));
});


test('held aerial Circle cannot preload a hidden rail grab through landing; release rearms it',()=>{
 const m=startDynamicRide(TIME,defaults);m.u=.202;m.heading=m.course=1.05;m.speed=8.8;m.velocityAlong=8.8*Math.cos(m.heading);m.velocityAcross=8.8*Math.sin(m.heading);
 let landed=false,recovered=false;
 for(let i=0;i<440;i++){
  stepDynamicRide(m,0,DT,TIME+m.age,defaults,0,0,0,1,0,{held:m.aerial.landings===0&&m.aerial.phase==='grounded'&&m.u<.234,grab:'indy'});
  if(m.aerial.phase==='landing')landed=true;
  if(landed){assert.equal(m.grab,0);assert.ok(m.aerial.groundGrabBlocked);}
  if(landed&&m.aerial.phase==='grounded'){recovered=true;break;}
 }
 assert.ok(landed&&recovered);
 stepDynamicRide(m,0,DT,TIME+m.age,defaults,0,0,0,0,0,{held:false,grab:null});assert.equal(m.aerial.groundGrabBlocked,false);
 for(let i=0;i<30;i++)stepDynamicRide(m,0,DT,TIME+m.age,defaults,0,0,0,1,0,{held:false,grab:'indy'});
 assert.ok(m.grab>.8,'Fresh Circle hold can grab the rail again');
});
