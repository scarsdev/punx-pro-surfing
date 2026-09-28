import test from 'node:test';
import assert from 'node:assert/strict';
import {createSurfGamepad} from './surf-gamepad';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {ridingDefaults as settings} from './wave';
const axis=(v:number)=>v===0?0:Math.sign(v)*(.15+.85*Math.pow(Math.min(1,Math.abs(v)),1/1.3));
// Since progressive-stall (10 Sep) and barrel-tail-stall (27 Sep), stick-back is a deliberate analog tail stall even while steering:
// turn inputs keep the stick off the tail, and the old diagonal-back replay now shows that stall by design.
function replay(diagonalBack=false){
 const time=40/(settings.waveSpeed/3.6)+29/settings.speed,m=startDynamicRide(time,settings);
 const reader=createSurfGamepad(),pad={index:0,id:'regression',mapping:'standard',connected:true,axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 let phase=0,carves=0,min=Infinity,stall=0;
 for(let i=0;i<1440&&!m.reason;i++){
  if(phase===0&&m.u<.17)phase=1;
  if(phase===1&&m.heading>.52)phase=2;
  if(phase===2&&m.u>.224){phase=3;carves++;}
  if(phase===3&&m.heading<-.4)phase=0;
  const target=[-.48,.8,.8,-.65][phase],rail=Math.max(-1,Math.min(1,(target-m.heading)*2.5-m.yawRate*.65));
  pad.axes=[axis(-rail),axis(phase===1||phase===3?(diagonalBack?.7:0):-.22)];
  pad.buttons[7]={pressed:phase===1||phase===3,value:phase===1||phase===3?.85:0};pad.buttons[2]={pressed:phase===3,value:phase===3?1:0};
  const input=reader.read([pad]);
  stepDynamicRide(m,input.rail,1/120,time+m.age,settings,input.crouch,input.foreAft,input.power,input.grab,0,undefined,{stall:input.stall,armDrag:0});
  min=Math.min(min,m.speed);stall=Math.max(stall,m.barrel.stall);
 }
 return {carves,min,stall,reason:m.reason};
}
test('real gamepad turn inputs carry speed through linked carves without accidental barrel braking',t=>{
 const current=replay(),old=replay(true);t.diagnostic(JSON.stringify({current,old}));
 assert.equal(current.stall,0);assert.equal(current.reason,'');assert.ok(current.carves>=3);assert.ok(current.min>7.5);
 // The 27 Sep tail stall brakes immediately, so the collapsed ride now ends (caught at ~.56 stall) before winding past .6.
 assert.ok(old.stall>.5);assert.ok(old.min<3,'pulling the stick back while turning reproduces the tail-stall speed collapse');
});
