import assert from 'node:assert/strict';
import {test} from 'node:test';
import {breakPeelTime,breakPosition,createBreakProfile,setBreakVariant} from './break-profile';
import {ridingDefaults,travellingWaveColumn,sampleTravellingWaveAt,type TravellingWaveColumn,type WaveSettings} from './wave';
import {suckReefTop,suckShelfHeads,suckShelfHeight,suckShelfLine,SUCK_SHELF} from './suck-shelf';
import {reefSeabedHeight} from './reef-draw';
import {sampleReef} from './reef-topography';

/** A Nias wave (the user, Oct 27 2026: "make it very shallow but not out fo the water"), and the clock as the curl
 * reaches wave x. */
function nias(height:number,variant:number){
 const p=createBreakProfile('nias',1);setBreakVariant(p,variant);
 const s:WaveSettings={...ridingDefaults,height,profile:p};
 return {p,s,curlAt:(x:number)=>40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(p,x,s.speed)};
}
/** The water's surface over wave-space z in one column, from its forewater to its trough (sea level shoreward of it). */
function waterOver(c:TravellingWaveColumn,z:number){
 let prev=sampleTravellingWaveAt(c,0);if(z>=prev[2])return prev[1];
 for(let i=1;i<=40;i++){const q=sampleTravellingWaveAt(c,i/40/7);if(z>=q[2])return prev[1]+(q[1]-prev[1])*(z-prev[2])/(q[2]-prev[2]);prev=q;}
 return Infinity;
}

test('the suck drains the trough deep over the ledge; the very shallow reef in front of it and its heads stay under water',()=>{
 for(const height of [3,5,7])for(const variant of [1,4]){
  const {p,s,curlAt}=nias(height,variant),heads=suckShelfHeads(p);
  let deepest=0;
  for(const x of [65,75,85])for(const lead of [-20,-10,0,6]){
   const c=travellingWaveColumn(x,curlAt(x+lead),s),trough=sampleTravellingWaveAt(c,1/7);
   if(lead===0)deepest=Math.min(deepest,trough[1]);
   for(let ahead=0;ahead<=40;ahead+=.5){
    const z=trough[2]+ahead,top=suckReefTop(p,x,z);if(top===-Infinity)continue;
    assert.ok(waterOver(c,z)>top+.05,`${height} m wave ${variant} x ${x} (curl ${lead} m on): the reef ${ahead} m in front of the trough stays under water`);
   }
   for(const h of heads)if(Math.abs(h.x-x)<1.6&&h.z>trough[2])assert.ok(waterOver(c,h.z)>h.top+.05,`${height} m wave ${variant}: a coral head out of the water at ${h.x.toFixed(0)}`);
  }
  if(height>=5)assert.ok(deepest<-2.5,`${height} m wave ${variant}: still drains well below sea level (${deepest.toFixed(2)} m)`);
  setBreakVariant(p,0);
 }
});

test('very shallow: the reef ~0.8 m under the surface just in front of the trough, deep water under the trough itself',()=>{
 const c=SUCK_SHELF.nias!;
 for(const variant of [1,4,9]){
  const {p,s,curlAt}=nias(5,variant);
  for(const x of [60,70,80]){
   const col=travellingWaveColumn(x,curlAt(x),s),trough=sampleTravellingWaveAt(col,1/7)[2];
   assert.ok(Math.abs(suckShelfLine(p,x)-col.crest)<.5,`wave ${variant} x ${x}: the line is the crest as the curl gets there`);
   assert.equal(suckShelfHeight(p,x,trough),-Infinity,`wave ${variant} x ${x}: deep under the trough`);
   const flat=suckShelfHeight(p,x,suckShelfLine(p,x)+c.edge+10);
   assert.ok(flat>-1.3&&flat<-.3,`wave ${variant} x ${x}: the flat ${flat.toFixed(2)} m under the surface`);
  }
  assert.ok(suckShelfHeads(p).length>=20&&suckShelfHeads(p).every(h=>h.top<-.2),'its coral heads are under the surface at rest');
  setBreakVariant(p,0);
 }
});

test('the draw sees the shelf (reef-draw.ts); the freight train drains deep over water',()=>{
 const {p,s,curlAt}=nias(5,1);
 assert.ok(reefSeabedHeight(p,75,suckShelfLine(p,75)+28)>-1.3,'the shelf is the bed the draw reads');
 let deep=0,n=0;
 for(let x=130;x<=260;x+=10,n++){
  const c=travellingWaveColumn(x,curlAt(x),s),trough=sampleTravellingWaveAt(c,1/7);
  const bed=sampleReef('nias',x,trough[2],p.length);
  if(trough[1]<-2.5)deep++;
  assert.ok(trough[1]>(bed.floor??bed.height)+.5,`x ${x}: over water, not the reef`);
 }
 assert.ok(deep>=n*.8,`the freight train drains well below sea level along it (${deep}/${n})`);
 // A big fat paddle-in out of deep water, and the bay's deep channel it fizzles out into.
 for(const q of [-.05,0])assert.ok(sampleReef('nias',breakPosition(p,q),suckShelfLine(p,75),p.length).height<-6,`deep under the paddle-in at ${q}`);
 for(const q of [.9,1])assert.ok(sampleReef('nias',breakPosition(p,q),suckShelfLine(p,75)+100,p.length).height<-10,`deep water at ${q}`);
});
