import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CLOSEOUTS,TEAHUPOO_FINISH,teahupooEndBowlStart,breakPeelPosition,breakPeelTime,breakPosition,breakProgress,closeoutAhead,closeoutAt,closeoutFinish,closeoutSections,closeoutStartX,createBreakProfile,parseWaveMoods,sampleBreak,setBreakVariant,setWaveMoodOverride,type BreakId} from './break-profile';
import {barrelDimensions,localWaveSettings,peelPosition,ridingDefaults,waveColumn,waveLifecycle,waveLineSections} from './wave';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {shoalExtent} from './line-sections';
import {waveQuality} from './wave-quality';

test('Skeleton Bay occasionally ends a wave in a closeout, after a good ride; other breaks only on a close-outish wave (wave-quality.ts), unvaried waves never',()=>{
 const p=createBreakProfile('skeleton-bay',3);let closed=0;
 assert.deepEqual(closeoutSections(p),[],'no variant: as authored');
 for(let v=1;v<=300;v++){
  setBreakVariant(p,v);const c=closeoutSections(p);
  assert.ok(c.length<=1,'a closeout ends the wave: there is never a second');
  if(c.length){
   closed++;const len=(c[0].end-c[0].start)*p.length;
   assert.ok(len>=CLOSEOUTS.length[0]-1e-6&&len<=CLOSEOUTS.length[1]+1e-6,`${len} m`);
   assert.ok(c[0].start>=CLOSEOUTS.window[0]&&c[0].start<=CLOSEOUTS.window[1],'never before 40% of the wave');
  }
 }
 assert.ok(closed>60&&closed<150,`occasional: ${closed} of 300 waves close out`);
 setBreakVariant(p,0);
 // (Pipeline forks, so it is never close-outish.)
 for(const id of ['pipeline','jbay','snapper'] as BreakId[]){const q=createBreakProfile(id,3);for(let v=1;v<=40;v++){setBreakVariant(q,v);assert.equal(closeoutSections(q).length,waveQuality(v)==='closeout'&&id!=='pipeline'?1:0,`${id} wave ${v}`);}setBreakVariant(q,0);}
});

test('Teahupoʻo\'s end bowl closes out on every wave, just past the final air, in front of the tower (user: "a close out end section"; made round only driving hard ahead of it: teahupoo-shoulder.test.ts)',()=>{
 for(const seed of [1,2,9])for(const length of [130,200,600]){const p=createBreakProfile('teahupoo',seed,length);
  for(const v of [0,1,7,23]){setBreakVariant(p,v);
   const c=closeoutSections(p);assert.equal(c.length,1,`${seed} ${length} #${v}: one end bowl`);
   assert.ok(c[0].start>TEAHUPOO_FINISH.apex&&c[0].start<1,'after the final air\'s apex, before the ride\'s end');
   assert.equal(closeoutAt(p,TEAHUPOO_FINISH.apex),0,'the air\'s ramp untouched');
   assert.equal(closeoutAt(p,.5),0,'the barrel stays open');assert.equal(closeoutAt(p,1),1,'shut at the ride\'s end');
   // Once the peel has run into it and past a rider, the wave is over, but not with him in the tube: it carries him on
   // through (break-profile.ts TEAHUPOO_SPIT, teahupoo-dry-reef.test.ts).
   const x=breakPosition(p,teahupooEndBowlStart(length));
   assert.equal(closeoutFinish(p,x+3,x+1,true),'riding');assert.equal(closeoutFinish(p,x+3,x+1,false),'over');
   assert.equal(closeoutFinish(p,x-6,x-10,true),'riding','before it');
  }setBreakVariant(p,0);}
});

test('Beran Island closes out only now and then, an anomaly (user: "only on 2-3% of all waves"), only down the reef past the trench',()=>{
 const p=createBreakProfile('beran',1);let closed=0;
 for(let v=1;v<=1200;v++){
  setBreakVariant(p,v);const c=closeoutSections(p);
  assert.ok(c.length<=1);
  if(c.length){closed++;assert.ok(c[0].start>=.62&&c[0].start<=.9,`wave ${v}: at ${c[0].start.toFixed(2)}`);}
 }
 setBreakVariant(p,0);
 assert.ok(closed>=12&&closed<=50,`about one in forty: ${closed} of 1200`);
});

/** A Skeleton Bay wave whose own roll closes out, and its closeout (break progress). */
function naturalCloseout(){
 const p=createBreakProfile('skeleton-bay',1);
 for(let v=1;v<200;v++){setBreakVariant(p,v);const c=closeoutSections(p)[0];if(c&&c.start<.8)return {p,v,c};}
 throw Error('no closeout rolled');
}
test('the wave shuts down from the closeout to its end: a tall vertical wall, a thick short lip, the peel through it in about a second, nothing reforming',()=>{
 const {p,v,c}=naturalCloseout(),s={...ridingDefaults,profile:p};
 try{
  const x0=breakPosition(p,c.start),x1=breakPosition(p,c.end),mid=(x0+x1)/2,before=x0-40;
  const inside=sampleBreak(p,breakProgress(p,mid)),outside=sampleBreak(p,breakProgress(p,before));
  assert.equal(inside.closeout,1);assert.equal(outside.closeout,undefined);
  assert.ok(inside.wall>.99&&inside.steepness>.99,'the wall stands up vertical');
  for(const q of [c.end+.02,c.end+.08,.98])if(q>c.end)assert.equal(closeoutAt(p,q),1,'it stays shut: the wave does not reform');
  // Against the same spot on a wave that rolled no closeout.
  const a=localWaveSettings(s,mid);let w=v+1;for(;w<400;w++){setBreakVariant(p,w);if(!closeoutSections(p).length)break;}
  const b=localWaveSettings(s,mid);setBreakVariant(p,v);
  assert.ok(a.height>b.height*1.08&&a.thickness>b.thickness*1.2,`taller, a thick lip (${b.height.toFixed(2)}→${a.height.toFixed(2)} m, ${b.thickness.toFixed(2)}→${a.thickness.toFixed(2)} m)`);
  const cross=breakPeelTime(p,x1,s.speed)-breakPeelTime(p,x0,s.speed);
  assert.ok(cross<2&&cross>.3,`the lip comes down along ${Math.round(x1-x0)} m in ${cross.toFixed(2)} s`);
  for(let t=0;t<120;t+=.05)assert.ok(breakPeelPosition(p,t+.05,s.speed)>breakPeelPosition(p,t,s.speed),'never reverses');
  assert.ok(Math.abs(closeoutAhead(p,before)-40)<1e-6,'warned 40 m out');
  assert.equal(closeoutStartX(p),x0);
  const start=40/(s.waveSpeed/3.6)+29/s.speed,t=start+breakPeelTime(p,mid+5,s.speed),st=waveLifecycle(t,s);
  assert.ok(Number.isFinite(waveColumn(mid,st.peelTime,s,st.breaking,st.reef).reach));
 }finally{setBreakVariant(p,0);}
});

test('when the closeout reaches the rider the wave is over: swallowed in the tube, ridden out otherwise',()=>{
 const {p}=naturalCloseout(),x=closeoutStartX(p);
 try{
  assert.equal(closeoutFinish(p,x-5,x-20,true),'riding','the peel has not reached the closeout');
  assert.equal(closeoutFinish(p,x+10,x+30,false),'riding','the closeout has not reached a rider ahead yet');
  assert.equal(closeoutFinish(p,x+2,x-8,true),'swallowed','still in the tube when it shuts');
  assert.equal(closeoutFinish(p,x+2,x-8,false),'over','out of the tube: the wave is simply over');
  assert.equal(closeoutFinish(p,x+31,x+30,false),'over','it reaches a rider who ran ahead');
  const q=createBreakProfile('skeleton-bay',1);assert.equal(closeoutFinish(q,1e4,0,true),'riding','no closeout, no end');
  assert.equal(closeoutFinish(undefined,1e4,0,true),'riding');
 }finally{setBreakVariant(p,0);}
});

test('nothing forces a closeout onto a wave: not the review sections override, not another break',()=>{
 assert.deepEqual(parseWaveMoods('closeout:.4-.44'),[],'the override has no closeout kind');
 setWaveMoodOverride(parseWaveMoods('race:.2-.27,closeout:.4-.44'));
 try{
  for(const id of ['skeleton-bay'] as BreakId[]){
   const p=createBreakProfile(id,1);
   assert.equal(closeoutSections(p).length,0,`${id}: no wave, no closeout`);
   for(let q=0;q<=1;q+=.01)assert.equal(sampleBreak(p,q).closeout,undefined);
  }
  // (Teahupoʻo's end bowl is authored on every wave, the override adds nothing to it.)
  const t=createBreakProfile('teahupoo',1);assert.equal(closeoutSections(t).length,1);
  for(let q=0;q<TEAHUPOO_FINISH.apex;q+=.01)assert.equal(sampleBreak(t,q).closeout,undefined);
 }finally{setWaveMoodOverride(undefined);}
});

/** Ride Skeleton Bay's tube (Down to catch it, then hold depth like a reading
 * rider); when the closeout is called out, `escape` takes over. Ends as the
 * game does: a wipeout, or closeoutFinish once the closeout reaches the rider. */
function closeoutRide(variant:number,escape:'stay'|'straighten'){
 const s={...ridingDefaults,height:4,profile:createBreakProfile('skeleton-bay',1+variant%2,undefined,0)};
 setBreakVariant(s.profile,variant);
 try{
  // (Only waves whose closeout comes within the simulated ride: before 75% of the wave. A section down the
  // line before it is its own test of the rider, line-sections.ts: those waves are left out here.)
 const closes=closeoutSections(s.profile).some(c=>c.start<.75)&&!waveLineSections(s).some(o=>o.peak<closeoutStartX(s.profile));
  const x=breakPosition(s.profile,.14),start=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,x-8,s.speed);
  // (Nor where a section down the line breaks over the tube it catches.)
  if(waveLineSections(s).some(o=>{const [a,b]=shoalExtent(o.shoal);return a<x+60&&b>x-30;}))return {closes:false,reason:'',end:'riding',warnedAt:-1,age:0};
  const m=startDynamicRide(start,s);
  Object.assign(m,{x,u:.189,heading:0,course:0,velocityAlong:13,velocityAcross:0,speed:13});
  let rail=0,stall=1,drive=0;
  const tick=()=>stepDynamicRide(m,rail,1/60,start+m.age,s,0,stall-drive,0,0,0,undefined,{stall,drive,armDrag:0},false,undefined,undefined);
  while(m.age<5&&!m.barrel.inside&&!m.reason)tick();
  assert.ok(m.barrel.inside,'the stall catches the tube');stall=0;
  if(!closes)return {closes,reason:'',end:'riding',warnedAt:-1,age:0};
  const seen:number[]=[];let warnedAt=-1,end='riding';
  for(let n=0;m.age<80&&!m.reason;n++){
   seen.push(m.barrel.distance);
   if(warnedAt<0&&/[Cc]loseout/.test(m.barrel.cue))warnedAt=m.age;
   if(warnedAt>=0&&escape==='straighten'){rail=Math.max(-1,Math.min(1,(-1-m.heading)*2-m.yawRate*.3));stall=drive=0;}
   else if(n%3===0){
    const d=seen[Math.max(0,seen.length-16)],target=barrelDimensions(s,m.x).closure*.45;
    if(d>target+2.5){stall=0;drive=1;}else if(d<target-2.5){stall=.6;drive=0;}else if(Math.abs(d-target)<1){stall=0;drive=0;}
   }
   tick();
   end=closeoutFinish(s.profile,peelPosition(waveLifecycle(start+m.age,s).peelTime,s),m.x,m.barrel.inside);
   if(end!=='riding')break;
  }
  return {closes,reason:m.reason,end,warnedAt,age:m.age};
 }finally{setBreakVariant(s.profile,0);}
}
test('Skeleton Bay: stay in the tube and the closeout takes you; straighten out on the warning and the wave ends clean',()=>{
 let checked=0;
 // (Up to 100 waves: those with a section down the line before the closeout are left out.)
 for(let v=1;v<=100&&checked<5;v++){
  if(waveQuality(v)!=='clean')continue; // (a poor wave, wave-quality.ts: a mushy or barrel-less one may not tube)
  const stay=closeoutRide(v,'stay');if(!stay.closes)continue;
  checked++;
  assert.ok(stay.warnedAt>0,`v${v}: the closeout is called out`);
  assert.ok(!!stay.reason||stay.end==='swallowed',`v${v}: staying in the tube ends in a wipeout (${stay.reason||stay.end})`);
  assert.ok(stay.age-stay.warnedAt>2.5,`v${v}: with time to react (${(stay.age-stay.warnedAt).toFixed(1)} s)`);
  const out=closeoutRide(v,'straighten');
  assert.equal(out.reason,'',`v${v}: straightening toward the beach on the warning survives it`);
  assert.equal(out.end,'over',`v${v}: and the wave is over`);
 }
 assert.ok(checked>=4,`${checked} closeout waves checked`);
});

test('Desert Point\'s last closeout: out of the tube is not enough, the rider must straighten toward the beach (user, Oct 2026)',()=>{
 const p=createBreakProfile('desert-point',1),x=closeoutStartX(p),q=createBreakProfile('skeleton-bay',1);
 const straight={heading:-1.1,u:.12},along={heading:0,u:.19},high={heading:-1.1,u:.25};
 assert.equal(closeoutFinish(p,x+2,x-8,false,straight),'over','straightened toward the beach: the wave is simply over');
 assert.equal(closeoutFinish(p,x+2,x-8,false,along),'caught','still riding along the face, it takes them');
 assert.equal(closeoutFinish(p,x+2,x-8,false,high),'caught','pointed at the beach but still up the face, it takes them');
 assert.equal(closeoutFinish(p,x+2,x-8,false,{...along,airborne:true}),'over','an air over it lands first, as anywhere');
 assert.equal(closeoutFinish(p,x+2,x-8,true,straight),'swallowed','in the tube it swallows them');
 assert.equal(closeoutFinish(p,x-5,x-8,false,along),'riding','not there yet');
 // Elsewhere out of the tube is still enough.
 setBreakVariant(q,0);for(let v=1;v<=60;v++){setBreakVariant(q,v);const c=closeoutStartX(q);if(Number.isFinite(c)){assert.equal(closeoutFinish(q,c+2,c-8,false,along),'over','Skeleton Bay: out of the tube is enough');break;}}
 setBreakVariant(q,0);
});

/** Ride into Desert Point's last closeout down the line, warned 45 m out (CLOSEOUTS.warn): carry on along the face, or
 * straighten toward the beach. Ends as the game does, once the closeout reaches the rider. */
function desertFinish(escape:'along'|'straighten'){
 const s={...ridingDefaults,height:3,profile:createBreakProfile('desert-point',1)},x=closeoutStartX(s.profile)+6;
 const start=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,x-50,s.speed);
 const m=startDynamicRide(start,s);
 Object.assign(m,{x,u:.19,heading:0,course:0,velocityAlong:9,velocityAcross:0,speed:9,backside:false});
 let end='riding';
 for(let i=0;i<20*60&&!m.reason;i++){
  const peel=peelPosition(waveLifecycle(start+m.age,s).peelTime,s),warned=m.x-peel<CLOSEOUTS.warn;
  const target=escape==='straighten'&&warned?-1.1:0,rail=Math.max(-1,Math.min(1,(target-m.heading)*2-m.yawRate*.3));
  stepDynamicRide(m,rail,1/60,start+m.age,s);
  end=closeoutFinish(s.profile,peelPosition(waveLifecycle(start+m.age,s).peelTime,s),m.x,m.barrel.inside,{heading:m.heading,u:m.u,airborne:m.aerial.phase!=='grounded'});
  if(end!=='riding')break;
 }
 return {end,reason:m.reason,heading:m.heading,u:m.u};
}
test('Desert Point: straighten on the warning and the wave ends clean; ride on along the face and the closeout takes you',t=>{
 const along=desertFinish('along'),straight=desertFinish('straighten');t.diagnostic(JSON.stringify({along,straight}));
 assert.equal(straight.reason,'',`straightening rides it out (${JSON.stringify(straight)})`);
 assert.equal(straight.end,'over',JSON.stringify(straight));
 assert.ok(along.end==='caught'||along.end==='swallowed',`carrying on along the face it takes you (${JSON.stringify(along)})`);
});
