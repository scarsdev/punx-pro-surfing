import test from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,breakPosition,breakPeelTime,sampleBreak} from './break-profile';
import {defaults,sampleWave} from './wave';

const planWobble=(x:number,time:number)=>.65*Math.sin(x*.09)+.16*Math.sin(x*.31-time*.35);
test('rounded Teahupoo crowns stay on the shoulder crest line throughout opening',()=>{
 for(const seed of [1,2,7])for(const height of [2,4.2,6]){
  const profile=createBreakProfile('teahupoo',seed),s={...defaults,height,profile};
  const peel=breakPosition(profile,.5),time=breakPeelTime(profile,peel,s.speed);
  for(let distance=-40;distance<=4;distance+=.25)for(const u of [2/7,5/7]){
   const x=peel-distance,p=sampleWave(x,u,time,s);
   assert.ok(Math.abs(p[2]-planWobble(x,time))<1e-8,`crest dogleg: seed${seed}, height${height}, distance${distance}, u${u}`);
  }
 }
});
test('oval floor and apron remain closed and tangent during the shoulder transition',()=>{
 const profile=createBreakProfile('teahupoo',1),s={...defaults,profile};
 const peel=breakPosition(profile,.5),time=breakPeelTime(profile,peel,s.speed),e=1e-7;
 for(const distance of [-16,-12,-8,-4,0,4]){
  const x=peel-distance;
  for(let join=1;join<7;join++){
   const a=sampleWave(x,join/7-e,time,s),b=sampleWave(x,join/7+e,time,s);
   assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<.001,`gap at ${distance}, join${join}`);
  }
  if(distance>=0){
   const a=sampleWave(x,1/7-e,time,s),p=sampleWave(x,1/7,time,s),b=sampleWave(x,1/7+e,time,s);
   const l=[(p[1]-a[1])/e,(p[2]-a[2])/e],r=[(b[1]-p[1])/e,(b[2]-p[2])/e];
   assert.ok(Math.hypot(l[0]-r[0],l[1]-r[1])<.001,'floor tangent must not kink');
  }
 }
});
test('final Teahupoo shoulder blends continuously instead of switching oval sections at a box threshold',()=>{
 for(const seed of [1,7]){
  const profile=createBreakProfile('teahupoo',seed),s={...defaults,profile};
  // Locate the old hard gate exactly, then straddle it at a fixed clock.
  let lo=.83,hi=.89;
  for(let i=0;i<50;i++){const mid=(lo+hi)/2;if(sampleBreak(profile,mid).box>.7)lo=mid;else hi=mid;}
  const samples=[(lo+hi)/2];for(let q=.83;q<=.90;q+=.0005)samples.push(q);
  for(const q of samples){
   const x=breakPosition(profile,q),time=breakPeelTime(profile,x,s.speed),e=1e-5;
   for(const u of [1/7,.19,.24,2/7,.35,5/7,.8]){
    const a=sampleWave(x-e,u,time,s),b=sampleWave(x+e,u,time,s);
    assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<.001,`section switch at ${q}/${u}`);
   }
  }
 }
});
