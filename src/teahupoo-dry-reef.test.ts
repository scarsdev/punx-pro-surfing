import {test} from 'node:test';
import assert from 'node:assert/strict';
import {breakPosition,closeoutFinish,closeoutStartX,createBreakProfile,setBreakVariant,TEAHUPOO_PASS,TEAHUPOO_SPIT} from './break-profile';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {aerialSurface} from './surf-aerial';
import {barrelDimensions,peelPosition,ridingDefaults,sampleTravellingWave,waveLifecycle} from './wave';
import {dryReefHeight,dryReefLine,REEF_RUN,reefRunHeading,teahupooDryReef,TEAHUPOO_DRY_REEF} from './teahupoo-dry-reef';
import {CLOSEOUT_SHORE_DEPTH} from './wave-closeout';

const wave=(seed:number,id:'teahupoo'|'pipeline'='teahupoo')=>({...ridingDefaults,profile:createBreakProfile(id,seed,undefined,0)});
const curlAt=(s:ReturnType<typeof wave>,x:number)=>{let t=0;while(peelPosition(waveLifecycle(t,s).peelTime,s)<x)t+=.02;return t;};

test('Teahupoʻo\'s end bowl carries the rider in its tube on through it under its spit, under his own control, and spits him out clean in the pass where the wave backs off, and only then is his wave over (user: "let the poor man exit so he feels special"; "i was deep in the barrel and the then the game just ended my wave and pushed surfer out into the flats")',()=>{
 for(const seed of [1,9])for(const depth of [.15,.45,.6]){
  const s=wave(seed),end=breakPosition(s.profile,1),bowl=closeoutStartX(s.profile),x=end-45,start=curlAt(s,x+3),m=startDynamicRide(start,s);
  Object.assign(m,{x,u:.189,heading:0,course:0,velocityAlong:13,velocityAcross:0,speed:13});
  // In the tube, holding `depth` of its closure (stall when near its mouth, drive when deep), till the wave is over for him.
  let stall=1,drive=0,verdict='riding',inside=false,bowled=false;const seen:number[]=[];
  for(let n=0;m.age<45&&!m.reason;n++){
   stepDynamicRide(m,0,1/60,start+m.age,s,0,stall-drive,0,0,0,undefined,{stall,drive,armDrag:0},false,undefined,undefined);
   inside||=m.barrel.inside;seen.push(m.barrel.distance);
   const peel=peelPosition(waveLifecycle(start+m.age,s).peelTime,s);bowled||=m.barrel.inside&&peel>=bowl+20;
   if(inside&&n%3===0){const d=seen[Math.max(0,seen.length-16)],target=barrelDimensions(s,m.x).closure*depth;
    if(d>target+2.5){stall=0;drive=1;}else if(d<target-2.5){stall=.6;drive=0;}else if(Math.abs(d-target)<1){stall=0;drive=0;}}
   verdict=closeoutFinish(s.profile,peel,m.x,m.barrel.inside);if(verdict!=='riding')break;
  }
  const tag=`${seed}/${depth}`;
  assert.ok(inside,`${tag}: in the tube`);assert.equal(m.reason,'',`${tag}: not wiped out`);
  assert.ok(bowled,`${tag}: still in the tube with the bowl shut 20 m on`);
  assert.equal(verdict,'over',`${tag}: the wave over for him once he's out`);
  assert.ok(m.x>=breakPosition(s.profile,TEAHUPOO_PASS.from)-2,`${tag}: let out in the pass (${(m.x-end).toFixed(1)} m past the end)`);
  assert.ok(m.barrel.lastExit?.spat&&m.barrel.completed>0&&/^Spat out!/.test(m.barrel.result),`${tag}: his barrel banked, spat out (${m.barrel.result})`);
  assert.ok(m.barrel.lastExit!.exitQuality>=TEAHUPOO_SPIT.exit,`${tag}: a clean exit`);
 }
});

test('Teahupoʻo\'s reef flat comes up to 3-6 inches under the sea inside its end bowl, clear of the tube\'s line (user: "let him hit dry reef like we added in pipeline"; "even if we make it just 3-6inches deep water")',()=>{
 assert.equal(teahupooDryReef(wave(1,'pipeline')),undefined,'Teahupoʻo\'s only');
 const c=TEAHUPOO_DRY_REEF;
 for(const seed of [1,2,9]){const s=wave(seed),r=teahupooDryReef(s)!,end=breakPosition(s.profile,1);
  assert.ok(r.x0<=end-c.back&&r.x1>=end+c.on,'laid along the end bowl');
  // Its line is the tube's, where the curl reaches it.
  for(const x of [end-20,end,end+30])assert.ok(Math.abs(dryReefLine(r,x)-sampleTravellingWave(x,.19,curlAt(s,x),s)[2])<1.5,`${seed}: on the tube's line at ${(x-end).toFixed(0)} m`);
  const square=(x:number)=>Math.hypot(1,dryReefLine(r,x+.5)-dryReefLine(r,x-.5)),at=(x:number,a:number)=>dryReefHeight(r,x,dryReefLine(r,x)+a*square(x));
  for(let x=end-c.back+c.edge;x<=end+c.on-c.edge;x+=5){
   assert.equal(at(x,0),undefined,`${seed}: nothing under the tube's line at ${(x-end).toFixed(0)} m`);
   // (Anywhere on its flat: the fins dig in, CLOSEOUT_SHORE_DEPTH, and he is never on bare reef.)
   for(const a of [c.seaward+c.edge,c.seaward+c.depth/2,c.seaward+c.depth-c.edge]){const top=at(x,a)!;
    assert.ok(top>=-6*.0254&&top<=-3*.0254&&top>-CLOSEOUT_SHORE_DEPTH,`${seed}: 3-6 in under the sea in from it (${(-top/.0254).toFixed(1)} in, ${(x-end).toFixed(0)} m along, ${a} m in)`);}
   assert.ok((at(x,c.seaward-c.edge*(1+c.ragged)-1)??-Infinity)<-CLOSEOUT_SHORE_DEPTH,`${seed}: under water by the line`);
  }
 }
 // (A fresh wave on the same break, its own reef: the profile is kept from wave to wave.)
 const s=wave(1),first=teahupooDryReef(s);setBreakVariant(s.profile,7);try{assert.notEqual(teahupooDryReef(s),first);}finally{setBreakVariant(s.profile,0);}
});

test('spat out of the bowl he carves in off its line onto the reef flat and his fins catch it within two seconds, clear of the bowl\'s water',()=>{
 for(const seed of [1,9,4,17])for(const lag of [2,8]){
  const s=wave(seed),r=teahupooDryReef(s)!,bowl=closeoutStartX(s.profile),t=curlAt(s,bowl-TEAHUPOO_SPIT.lead),x=bowl-TEAHUPOO_SPIT.lead-lag;
  const p=sampleTravellingWave(x,.19,t,s),slope=(sampleTravellingWave(x+1,.19,t,s)[2]-sampleTravellingWave(x-1,.19,t,s)[2])/2;
  // From his heading along the bending crest, at the spat-out pace (main.ts beginWaveCloseout).
  let px=x,pz=p[2],caught:{age:number;across:number;water:number}|undefined;const start=-Math.atan(slope);
  for(let age=0;age<3&&!caught;age+=1/60){const h=reefRunHeading(r,x,start,age);px+=Math.cos(h)*REEF_RUN.speed/60;pz-=Math.sin(h)*REEF_RUN.speed/60;
   const water=aerialSurface(px,pz,t+age,s)?.position.y??0,ground=dryReefHeight(r,px,pz);
   if(ground!==undefined&&water<=REEF_RUN.water&&ground>water-CLOSEOUT_SHORE_DEPTH)caught={age,across:(pz-dryReefLine(r,px))/Math.hypot(1,slope),water};}
  assert.ok(caught&&caught.age<2,`${seed}/${lag}: the fins catch (${caught?.age.toFixed(2)} s)`);
  assert.ok(caught!.across>TEAHUPOO_DRY_REEF.seaward-TEAHUPOO_DRY_REEF.edge,`${seed}/${lag}: in on the reef, clear of the line (${caught!.across.toFixed(1)} m)`);
 }
});
