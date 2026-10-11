import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_PACING,PACING_DEFAULTS,pacingLayout} from './break-pacing';
import {BREAK_CONFIG,breakTongues,createBreakProfile,setBreakVariant} from './break-profile';
import {TONGUE,setTongueMode,tongueDistance,tongueSpit,tongueWeight} from './tongue-rebarrel';
import {barrelDimensions,breakDistance,peelPosition,ridingDefaults,type WaveSettings} from './wave';

const closure=16;
test('a tongue leaves the pocket and the mouth alone',()=>{
 for(let d=-40;d<=closure-TONGUE.lead;d+=.25)assert.equal(tongueDistance(d,1,closure),d);
});
test('a tongue never folds the surface: distance behind the curl keeps climbing',()=>{
 for(const w of [.25,.5,1]){
  let last=-Infinity;
  for(let d=0;d<=120;d+=.05){const v=tongueDistance(d,w,closure);assert.ok(v>last,`w ${w} d ${d.toFixed(2)}`);last=v;}
 }
});
test('at full strength the foam ball is held back by the whole extension, and a column past the usual closure reads as open tube',()=>{
 const far=closure+TONGUE.extend*2+5;
 assert.ok(Math.abs(far-tongueDistance(far,1,closure)-TONGUE.extend)<1e-9);
 assert.ok(tongueDistance(closure+6,1,closure)<closure);
 // (Where the tube now starts to close: most of the extension behind where it did.)
 let at=closure;while(tongueDistance(at,1,closure)<closure)at+=.1;
 assert.ok(at-closure>TONGUE.extend*.6,`the closure moved ${(at-closure).toFixed(1)} m`);
 assert.equal(tongueDistance(closure+6,0,closure),closure+6);
});
test('a tongue ramps in, holds and lets go inside its window, and spits as it lets go',()=>{
 const win={start:100,end:170};
 assert.equal(tongueWeight([win],95),0);assert.equal(tongueWeight([win],175),0);
 assert.equal(tongueWeight([win],135),1);
 assert.ok(tongueWeight([win],108)>0&&tongueWeight([win],108)<1);
 assert.ok(tongueWeight([win],165)>0&&tongueWeight([win],165)<1);
 assert.equal(tongueSpit([win],140,5).strength,0);
 assert.ok(tongueSpit([win],win.end-TONGUE.rampOut+1,5).strength>0);
});
const tongueBreaks=(Object.keys(BREAK_PACING) as (keyof typeof BREAK_PACING)[]).filter(id=>BREAK_PACING[id]!.stretches.some(s=>s.tongue));
test('tongues are rolled only on live waves, inside their own stretches, after the tube has formed',()=>{
 assert.ok(tongueBreaks.length>0);
 try{
  setTongueMode('always');
  for(const id of tongueBreaks){
   const length=BREAK_CONFIG[id].length;
   assert.deepEqual(pacingLayout(id,length,7,0).tongues,[],`${id}: the authored wave has none`);
   for(let v=1;v<=20;v++){
    const layout=pacingLayout(id,length,7,v);
    for(const t of layout.tongues){
     const home=layout.stretches.find(s=>s.stretch.tongue&&t.from>=s.from+PACING_DEFAULTS.tongue.after/length-1e-9&&t.to<=s.to+1e-9);
     assert.ok(home,`${id} wave ${v}: tongue ${t.from.toFixed(3)}-${t.to.toFixed(3)} sits in a tongue stretch`);
    }
   }
  }
 }finally{setTongueMode('rolled');}
});
test('tongues have their own dice: the rest of every wave is the same with them as without',()=>{
 try{
  for(const id of tongueBreaks)for(let v=1;v<=10;v++){
   const length=BREAK_CONFIG[id].length;
   setTongueMode('off');const off=pacingLayout(id,length,3,v);
   setTongueMode('always');const on=pacingLayout(id,length,3,v);
   assert.deepEqual({...on,tongues:[]},{...off,tongues:[]},`${id} wave ${v}`);
  }
 }finally{setTongueMode('rolled');}
});
test('rolled, a tongue comes up on about its stretch\'s share of waves',()=>{
 const id='pipeline',length=BREAK_CONFIG[id].length,chance=BREAK_PACING[id]!.stretches[0].tongue!.chance;
 let hits=0;const n=300;
 for(let v=1;v<=n;v++){const l=pacingLayout(id,length,11,v);if(l.tongues.some(t=>t.from<l.stretches[1].from))hits++;}
 assert.ok(Math.abs(hits/n-chance)<.1,`${hits}/${n} against ${chance}`);
});
test('while a tongue holds, the water that should be closing behind the curl is open tube; after it, it closes as before',()=>{
 try{
  setTongueMode('always');
  const s:WaveSettings={...ridingDefaults,height:4,profile:createBreakProfile('pipeline',5)};
  setBreakVariant(s.profile!,3);
  const win=breakTongues(s.profile!)[0];assert.ok(win,'a tongue on this wave');
  const timeAt=(x:number)=>{let lo=-50,hi=400;for(let i=0;i<60;i++){const m=(lo+hi)/2;if(peelPosition(m,s)<x)lo=m;else hi=m;}return (lo+hi)/2;};
  const hold=timeAt((win.start+win.end)/2),after=timeAt(win.end+20);
  // A column 6 m past where the tube there would start to close (its own closure: sections size the tube).
  const column=(t:number)=>{let x=peelPosition(t,s)-20;for(let i=0;i<8;i++)x=peelPosition(t,s)-barrelDimensions(s,x).closure-6;return x;};
  const x=column(hold),xAfter=column(after),close=barrelDimensions(s,x).closure;
  // (Compared with the same wave, tongues off: shoal leads down the line move both alike.)
  const held=breakDistance(x,hold,s);
  setTongueMode('off');const plain=breakDistance(x,hold,s),plainAfter=breakDistance(xAfter,after,s);
  setTongueMode('always');const heldAfter=breakDistance(xAfter,after,s);
  assert.ok(plain>=close,'without the tongue it is closing');
  assert.ok(held<close,`with it, open tube (${held.toFixed(1)} < ${close.toFixed(1)})`);
  assert.equal(heldAfter,plainAfter);
 }finally{setTongueMode('rolled');}
});
