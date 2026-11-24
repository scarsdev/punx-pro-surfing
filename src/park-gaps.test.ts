import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GAP_IDS,PARK_GAP,PARK_GAPS,PARK_GAP_KEY,createParkGaps,foundGaps,parkSpots,recordGap,turnKind,type ParkGapEvent,type ParkRider,type ParkSpot} from './park-gaps';
import {BREAK_IDS,breakPosition,closeoutSections,createBreakProfile,setBreakVariant} from './break-profile';
import {LINE_SECTIONS,lineSectionKind,shoalExtent,type LineSection} from './line-sections';
import {startDynamicRide} from './surf-dynamics';
import {SECTION_AIR,stepAerial,tryAerialLaunch} from './surf-aerial';
import {breakDistance,ridingDefaults,waveLifecycle,waveLineSections,type WaveSettings} from './wave';

const SPOTS:ParkSpot[]=[{kind:'ramp',x0:50,x1:62},{kind:'closeout',x0:70,x1:95},{kind:'gutter',x0:100,x1:125},
 {kind:'spine',x0:130,x1:170,mid:150},{kind:'barrel',x0:178,x1:205},{kind:'hollow',x0:210,x1:236},{kind:'wedge',x0:240,x1:260}];
const DT=1/30;
const at=(x:number,o:Partial<ParkRider>={}):ParkRider=>({x,grounded:true,inBarrel:false,riding:true,...o});
type Banked={kind:string;name:string;status:string};
/** A wave's park, ridden: each step a rider and what banked then; the gaps made. */
function ride(steps:readonly (readonly [ParkRider,Banked[]?,number?])[],spots=SPOTS){
 const g=createParkGaps();g.begin(spots);const out:ParkGapEvent[]=[];
 for(const [r,banked,dt] of steps)out.push(...g.step(r,banked??[],dt??DT));
 return {g,gaps:out.map(e=>e.gap),events:out};
}
/** An air launched at `from`, landed at `to`, banked there (or bailed). */
const air=(from:number,to:number,status='banked'):[ParkRider,Banked[]?][]=>[[at(from-1)],[at(from,{grounded:false})],[at((from+to)/2,{grounded:false})],[at(to),[{kind:'air',name:'Straight air',status}]]];
/** A turn started at `x` (its tail flair), banked a few metres on. */
const turn=(x:number,name:string,id=1):[ParkRider,Banked[]?][]=>[[at(x,{flair:{id,mode:'snap'}})],[at(x+3,{flair:{id,mode:'snap'}})],[at(x+5),[{kind:'turn',name,status:'banked'}]]];

test('each of the park\'s obstacles has its move, and making it there is its gap',()=>{
 assert.deepEqual(ride(air(46,58)).gaps,['backwash-boost'],'an air off the ramp, launched just short of it');
 assert.deepEqual(ride(air(134,156)).gaps,['spine-transfer'],'off the spine\'s first wedge, landed past the dip on its second');
 assert.deepEqual(ride(air(134,146)).gaps,['wedge-launch'],'landed short of the dip: an air off a wedge');
 assert.deepEqual(ride(air(244,255)).gaps,['wedge-launch']);
 assert.deepEqual(ride(air(66,94)).gaps,['section-gap'],'over the closeout section, landed on the face beyond');
 assert.deepEqual(ride(air(66,82)).gaps,[],'landed in its whitewater: no gap');
 assert.deepEqual(ride(turn(72,'Frontside floater')).gaps,['lip-slide']);
 assert.deepEqual(ride(turn(80,'Vertical snap')).gaps,['section-smash']);
 assert.deepEqual(ride(turn(245,'Backside fin blast')).gaps,['wedge-smash']);
 assert.deepEqual(ride(turn(135,'Backside floater')).gaps,['wedge-float']);
 assert.deepEqual(ride(turn(108,'Frontside cutback')).gaps,['gutter-carve']);
 assert.deepEqual(ride(turn(40,'Frontside cutback')).gaps,[],'a cutback out of the gutter is just a cutback');
 assert.deepEqual(ride(turn(108,'Vertical snap')).gaps,[],'a snap in a gutter is no gap');
 assert.deepEqual(ride([[at(180,{inBarrel:true})],[at(200,{inBarrel:true})],[at(208),[{kind:'barrel',name:'Barrel',status:'banked'}]]]).gaps,['sandbank-slot']);
 assert.deepEqual(ride([[at(212)],[at(224)],[at(237)]]).gaps,['speed-run'],'the fast bank ridden end to end');
 assert.deepEqual(ride([[at(222)],[at(237)]]).gaps,[],'come into it halfway: not ridden end to end');
 for(const id of GAP_IDS)assert.ok(PARK_GAPS[id].name&&PARK_GAPS[id].points>0&&PARK_GAPS[id].flow>0,id);
});

test('only made moves count: a bailed air, or one launched nowhere near an obstacle, is no gap',()=>{
 assert.deepEqual(ride(air(46,58,'bailed')).gaps,[]);
 assert.deepEqual(ride(air(20,30)).gaps,[]);
 assert.deepEqual(ride(air(46-PARK_GAP.lead-2,50)).gaps,[],'launched too far short of the ramp');
 assert.deepEqual(ride(turn(72,'Bottom turn')).gaps,[],'a bottom turn is no move for a section');
 // A wipeout with an air under way: nothing, and its launch forgotten.
 const steps:[ParkRider,Banked[]?][]=[[at(45)],[at(46,{grounded:false})],[at(50,{riding:false})],[at(70)],[at(72),[{kind:'air',name:'Straight air',status:'banked'}]]];
 assert.deepEqual(ride(steps).gaps,[]);
});

test('gaps one after another are a line: each pays more than the last, up to a cap; a pause or a wipeout ends it',()=>{
 const s=(x:number,dt=DT):[ParkRider,Banked[]?,number?]=>[at(x),[],dt];
 // Ramp, then the closeout floated, then the gutter carved: each within the line's seconds of the last.
 const line=ride([...air(46,58),s(60,1.5),...turn(72,'Frontside floater',1),s(100,1.5),...turn(108,'Frontside cutback',2)]);
 assert.deepEqual(line.gaps,['backwash-boost','lip-slide','gutter-carve']);
 assert.deepEqual(line.events.map(e=>e.chain),[1,2,3]);
 const m=line.events.map(e=>e.multiplier);assert.ok(m[0]===1&&m[1]>m[0]&&m[2]>m[1],`${m}`);
 assert.ok(Math.min(PARK_GAP.most,1+PARK_GAP.step*9)===PARK_GAP.most,'capped');
 // Too long between: a new line.
 const apart=ride([...air(46,58),s(60,PARK_GAP.chain+1),...turn(72,'Frontside floater')]);
 assert.deepEqual(apart.events.map(e=>e.chain),[1,1]);
 // A wipeout ends it.
 const wiped=ride([...air(46,58),[at(60,{riding:false})],[at(61)],...turn(72,'Frontside floater')]);
 assert.deepEqual(wiped.events.map(e=>e.chain),[1,1]);
 // The same gap again on one wave pays less.
 const again=ride([...turn(72,'Frontside floater',1),s(74,PARK_GAP.chain+1),...turn(80,'Frontside floater',2)]);
 assert.deepEqual(again.events.map(e=>e.repeat),[false,true]);
 assert.ok(again.events[1].multiplier<again.events[0].multiplier);
 assert.equal(again.g.made.get('lip-slide'),2);
});

test('a turn is read by its name as the scorer gives it',()=>{
 for(const n of ['Frontside floater','Backside floater'])assert.equal(turnKind(n),'floater');
 for(const n of ['Frontside cutback','Backside speed carve','Power carve','Roundhouse cutback'])assert.equal(turnKind(n),'carve',n);
 for(const n of ['Vertical snap','Tail blast','Frontside re-entry','Backside fin blast to tailslide','Frontside snap to tail release','Tail flair','Backside closeout turn'])assert.equal(turnKind(n),'lip',n);
 for(const n of ['Bottom turn','Barrel','Straight air'])assert.equal(turnKind(n),undefined,n);
});

const dbah=(seed=1):WaveSettings=>({...ridingDefaults,height:2,profile:createBreakProfile('duranbah',seed)});
test('the obstacles to surf are the wave\'s own: its sections that break, its banks short of where it shuts down',()=>{
 const s=dbah(),p=s.profile!;
 assert.deepEqual(parkSpots(s),[],'no wave, no park');
 const kinds:Record<string,number>={};let spines=0;
 for(let v=1;v<=120;v++){
  setBreakVariant(p,v);
  const spots=parkSpots(s),secs=waveLineSections(s),close=closeoutSections(p)[0],end=close?breakPosition(p,close.start):Infinity;
  for(let i=1;i<spots.length;i++)assert.ok(spots[i].x0>=spots[i-1].x1,`wave ${v}: in order, apart`);
  // Every section the wave breaks on is one of its obstacles.
  for(const o of secs){const [a,b]=shoalExtent(o.shoal);assert.ok(spots.some(sp=>sp.x0<=a+1e-6&&sp.x1>=b-1e-6),`wave ${v}: its ${o.kind} at ${a.toFixed(0)} is an obstacle`);}
  for(const sp of spots){
   kinds[sp.kind]=(kinds[sp.kind]??0)+1;
   if(sp.kind==='gutter'||sp.kind==='hollow')assert.ok(sp.x0<end&&sp.x1<=end+1e-6,`wave ${v}: its ${sp.kind} before it shuts down`);
   if(sp.kind==='spine'){spines++;assert.ok(sp.mid!>sp.x0&&sp.mid!<sp.x1);assert.equal(secs.filter(o=>{const [a,b]=shoalExtent(o.shoal);return a<sp.x1&&b>sp.x0;}).length,2,`wave ${v}: a spine is two wedges`);}
  }
 }
 setBreakVariant(p,0);
 for(const k of ['wedge','ramp','spine','closeout','barrel','gutter','hollow'])assert.ok((kinds[k]??0)>=20,`${k}: ${kinds[k]??0} in 120 waves`);
 assert.ok(spines>0);
 for(const id of BREAK_IDS){
  if(id==='duranbah')continue;const o:WaveSettings={...ridingDefaults,height:3,profile:createBreakProfile(id,1)};
  for(const v of [1,4]){setBreakVariant(o.profile!,v);assert.deepEqual(parkSpots(o),[],id);}
  setBreakVariant(o.profile!,0);
 }
});

test('the gaps found at the break are kept: NEW the first time, counted out of all of them',()=>{
 const data=new Map<string,string>(),store={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}};
 assert.deepEqual(recordGap(store,'duranbah','section-gap'),{fresh:true,found:1,total:GAP_IDS.length});
 assert.deepEqual(recordGap(store,'duranbah','section-gap'),{fresh:false,found:1,total:GAP_IDS.length});
 assert.equal(recordGap(store,'duranbah','backwash-boost').found,2);
 assert.deepEqual([...foundGaps(store,'duranbah')].sort(),['backwash-boost','section-gap']);
 assert.equal(foundGaps(store,'snapper').size,0,'each break its own');
 data.set(PARK_GAP_KEY,'{not json');
 assert.equal(foundGaps(store,'duranbah').size,0,'a broken record reads as none');
 assert.equal(recordGap(undefined,'duranbah','speed-run').fresh,true,'no storage (private mode): this session only');
});

/** The highest an air off this section gets (m above the face), launched off it as it pitches, with its kind's
 * launch lift set to `launch`. */
function peak(s:WaveSettings,sec:LineSection,launch:number|undefined){
 const [a]=shoalExtent(sec.shoal),x=a-3;
 let lo=-50,hi=500;for(let i=0;i<60;i++){const t=(lo+hi)/2;if(breakDistance(x,t,s)<-3)lo=t;else hi=t;}
 const peel=(lo+hi)/2;let t0=0,t1=400;for(let i=0;i<60;i++){const t=(t0+t1)/2;if(waveLifecycle(t,s).peelTime<peel)t0=t;else t1=t;}
 let time=(t0+t1)/2;const m=startDynamicRide(time,s),h=1.05,speed=11,dt=1/120;
 Object.assign(m,{x,u:.245,heading:h,course:h,speed,velocityAlong:speed*Math.cos(h),velocityAcross:speed*Math.sin(h)});
 Object.assign(m.aerial,{armed:true,wasHeld:false,releaseBuffer:.18,releaseCharge:.3,charge:0});
 const k=LINE_SECTIONS.kinds[sec.kind] as {launch?:number},saved=k.launch;k.launch=launch;
 try{
  assert.ok(tryAerialLaunch(m,false,dt,time,s),'it launches');let top=0;
  for(let i=0;i<900&&m.aerial.phase!=='grounded'&&m.aerial.phase!=='landing'&&m.aerial.phase!=='wipeout';i++){time+=dt;stepAerial(m,0,dt,time,s);top=Math.max(top,m.aerial.height);}
  return top;
 }finally{k.launch=saved;}
}
test('a backwash ramp is the kicker: its air the highest on the wave, about twice a lip air, a wedge\'s next',()=>{
 const ramp=lineSectionKind('ramp').launch!,wedge=lineSectionKind('wedge').launch!;
 assert.ok(ramp>wedge&&wedge>SECTION_AIR.lift,'ramp, then wedge, then a fast section\'s throw');
 assert.equal(lineSectionKind('section').launch,undefined,'the other breaks\' sections throw as they did');
 assert.equal(lineSectionKind('backdoor').launch,undefined);
 const s=dbah(),p=s.profile!;let checked=0;
 for(let v=1;v<=30&&checked<3;v++){
  setBreakVariant(p,v);const sec=waveLineSections(s).find(o=>o.kind==='ramp');if(!sec)continue;
  const plain=peak(s,sec,1),section=peak(s,sec,SECTION_AIR.lift),kicker=peak(s,sec,ramp),off=peak(s,sec,undefined);
  assert.ok(kicker>section*1.25&&kicker>plain*1.8,`wave ${v}: ${kicker.toFixed(1)} m off the ramp, ${section.toFixed(1)} off a section's throw, ${plain.toFixed(1)} a plain lip air`);
  assert.ok(Math.abs(off-section)<1e-6,'a kind without its own launch throws as a section does');
  checked++;
 }
 setBreakVariant(p,0);
 assert.equal(checked,3);
});

