import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_ORIGIN,BREAK_IDS,breakFinishProgress,breakPeelTime,breakPosition,closeoutAt,closeoutFinish,closeoutStartX,createBreakProfile,sampleBreak} from './break-profile';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {CREST_BEND,crestBendFor,crestBendOffset,ridingDefaults,peelPosition,sampleTravellingWave,travellingWaveColumn,waveLifecycle} from './wave';
import {lineupState} from './lineup-waves';

const s={...ridingDefaults,profile:createBreakProfile('teahupoo',2)},c=s.waveSpeed/3.6;
/** Mid-ride: the moment, the curl's column, and the cross-section `a` m down the line from it. */
function at(travel:number){
 const t=travel/c,peel=peelPosition(waveLifecycle(t,s).peelTime,s);
 const section=(a:number)=>[...Array(701)].map((_,j)=>sampleTravellingWave(peel+a,j/700,t,s));
 return {t,peel,section};
}
/** The crest's top, and the face's mean angle (degrees) from a tenth of its height up to the top. */
function shape(points:[number,number,number][]){
 let top=0,ti=0;points.forEach((p,j)=>{if(p[1]>points[ti][1])ti=j;});top=points[ti][1];
 let li=0;for(let j=0;j<=ti;j++)if(points[j][1]<points[li][1])li=j;
 const base=points[li][1]+.1*(top-points[li][1]);let j=li;while(points[j][1]<base)j++;
 return {top,z:points[ti][2],angle:Math.atan2(top-base,Math.abs(points[ti][2]-points[j][2]))*180/Math.PI};
}

test('Teahupoʻo\'s crest runs on from the thick lip into the shoulder in one curve (user: "has to be blended so it passes as reasonably real from thick lip to wave shoulder")',()=>{
 for(const travel of [110,160]){const {t,peel,section}=at(travel);
  assert.ok(travellingWaveColumn(peel,t,s).column.crest.th>1.2,'still the heavy lip at the curl');
  let previous=shape(section(-6)).top;
  // It used to drop 1.3 m within 4 m where the lip began, ~10 m ahead of the curl.
  for(let a=-5;a<=60;a++){const top=shape(section(a)).top;assert.ok(Math.abs(top-previous)<.12,`${travel}: the crest steps ${(top-previous).toFixed(2)} m at ${a} m ahead`);previous=top;}
  assert.ok(shape(section(50)).top<shape(section(0)).top-1,'easing down the shoulder');
 }
});

test('Teahupoʻo\'s shoulder fills out close to the curl (user: "the wall doesnt really extend like a point even 50m out its fuller")',()=>{
 for(const travel of [110,160]){const {section}=at(travel);
  for(const a of [40,50,60])assert.ok(shape(section(a)).angle<36,`${travel}: a full face ${a} m ahead (${shape(section(a)).angle.toFixed(0)}°)`);
  assert.ok(shape(section(16)).angle>42,`${travel}: still standing up beside the pocket (${shape(section(16)).angle.toFixed(0)}°)`);
 }
});

test('Teahupoʻo\'s shoulder keeps its size down the line and into the pass, filling out instead (user: "it doesnt need to reduce to tiny it just needs to fillout on the outer shoulder")',()=>{
 const top=(x:number,t:number)=>Math.max(...[...Array(401)].map((_,j)=>sampleTravellingWave(x,j/400,t,s)[1]));
 const when=(peel:number)=>{let t=0;while(peelPosition(waveLifecycle(t,s).peelTime,s)<peel)t+=.05;return t;};
 // Mid-ride: 100 m ahead it held only 60% of the swell's height (falling to 30% by 130 m).
 let t=when(120);assert.ok(top(220,t)>.75*s.height,`mid-ride, 100 m ahead (${top(220,t).toFixed(2)} m)`);
 // At the end bowl: past the reef's corner it shrank to ~1 m within 20 m.
 const end=breakPosition(s.profile,1);t=when(end-35);
 assert.ok(top(end+25,t)>.6*s.height&&top(end+65,t)>.45*s.height,`into the pass (${top(end+25,t).toFixed(2)}, ${top(end+65,t).toFixed(2)} m)`);
 for(let x=end-20;x<end+110;x+=5)assert.ok(top(x,t)-top(x+5,t)<.9,`no cliff at ${x} m (${top(x,t).toFixed(2)} → ${top(x+5,t).toFixed(2)})`);
 // Once the curl has run into the deep pass, the water behind it backs off: the pass never breaks big.
 t=when(end+90);const behind=travellingWaveColumn(end+55,t,s).column.h,ahead=travellingWaveColumn(end+100,t,s).column.h;
 assert.ok(behind<.6*ahead,`backed off behind the curl (${behind.toFixed(2)} m behind, ${ahead.toFixed(2)} m ahead)`);
});

test('Teahupoʻo\'s crest runs down its end in one smooth curve: up into the bowl, away into the pass (user: "make it one smooth curve not three consecutive bends")',()=>{
 // The final air's ramp, the bowl closing out and the pass each set their own height: a dip, a step up, then a drop.
 const h=[...Array(181)].map((_,i)=>sampleBreak(s.profile,.7+i*.005).height);
 let turns=0,way=0;for(let i=1;i<h.length;i++){const d=Math.sign(Math.round((h[i]-h[i-1])*1e4));if(d&&way&&d!==way)turns++;if(d)way=d;}
 assert.equal(turns,1,`one crest, rising then falling (${turns} turns)`);
 // The bowl opens again into the pass over tens of metres, not 8.
 const end=1.1,metres=(q:number)=>q*s.profile.length;let open=end;while(closeoutAt(s.profile,open)>.02)open+=.001;
 assert.ok(metres(open-end)>30,`reopens over ${metres(open-end).toFixed(0)} m`);
});

test('Teahupoʻo\'s crest bends round toward land through the West Bowl and on into the channel (user: "it bends around"; "not toward land"?)',()=>{
 const b=crestBendFor('teahupoo',s.profile.length)!,end=breakPosition(s.profile,1);
 for(const travel of [110,160]){const t=travel/c,bend=(x:number)=>travellingWaveColumn(x,t,s).bend;
  for(const x of [BREAK_ORIGIN,end+b.from-30,end+b.from])assert.ok(bend(x)===0,`${travel}: straight along the reef (${x} m)`);
  // The barrel bends through the West Bowl, the last 200 m of the ride (user: "extend the bending barrel section much
  // more ... super bendy super hollow"), turning harder and harder ("more and more bending toward beach") but smoothly
  // ("bend quite hard and unsmooth towards the end"): ~25° 100 m short of the ride's end, ~55° at 50 m, ~70° by the end.
  const angle=(x:number)=>Math.atan((bend(x+1)-bend(x-1))/2)*180/Math.PI;
  assert.ok(angle(end-150)<10&&angle(end-100)>18&&angle(end-100)<35&&angle(end-50)>45&&angle(end-50)<62&&angle(end)>63&&angle(end+40)>68,`turning ${angle(end-150).toFixed(0)}°, ${angle(end-100).toFixed(0)}°, ${angle(end-50).toFixed(0)}°, ${angle(end).toFixed(0)}°, ${angle(end+40).toFixed(0)}°`);
  assert.ok(bend(end)>120&&bend(end)<200&&bend(end+40)>bend(end)+40,`${travel}: by the ride's end the crest stands ${bend(end).toFixed(1)} m in toward land, and wraps on`);
  // Across the crest the face keeps its shape: each cross-section stretched by 1/cos of the turn.
  const col=travellingWaveColumn(end+60,t,s);assert.ok(Math.abs(col.stretch-1/Math.cos(angle(end+60)*Math.PI/180))<.05,`stretched ${col.stretch.toFixed(2)}x`);
  // A smooth curve: its angle changes by under 1° a metre.
  for(let x=end+b.from-10;x<end+120;x++){const turn=Math.atan(bend(x+2)-bend(x+1))-Math.atan(bend(x+1)-bend(x));assert.ok(Math.abs(turn)<Math.PI/180,`${travel}: turns ${(turn*180/Math.PI).toFixed(1)}° at ${x} m`);}
 }
 assert.ok(Math.abs(crestBendOffset(b,b.from+b.ramp+10)-crestBendOffset(b,b.from+b.ramp)-10*Math.tan(b.angle))<1e-9,'past the ramp, a straight line at its angle');
 // Set by the reef, as each wave breaks on it: the set's lines out the back come in straight (their bent ends swung in
 // across the ridden wave, a cut-off seam).
 const t=110/c,state=lineupState(s,-1,t-12);
 assert.ok(travellingWaveColumn(end+40,t-12,s,state).bend===0&&travellingWaveColumn(end+40,t-12,s,state).stretch===1,'the set wave behind');
});

test('a skilled rider makes Teahupoʻo\'s end bowl and rides on round the wrap past the tower; one cruising is closed out (user: "the surfer should be able to make it through that last super bendy last 10% of the wave if hes skilled enough. let the surfer keep going past the tower")',()=>{
 // (Teahupoʻo's 150 m past its end, round the wrap, where the wave has run out under the rider: user, "lets the wave extend
 // another 50m past the tower its fun".)
 for(const id of BREAK_IDS){const p=createBreakProfile(id,1);assert.ok(Math.abs(breakPosition(p,breakFinishProgress(p))-breakPosition(p,1)-(id==='teahupoo'?150:0))<1e-9,`${id}: where its ride finishes`);}
 const hz=60;
 // (A close race: the bowl racing shut in the bend catches one cruising on these waves; on some others a cruiser squeaks
 // round by 2-4 m. One driving makes it on every one tried, by 2.5-7 m.)
 for(const seed of [1,9]){
  const ride=(drive:number)=>{
   const w={...ridingDefaults,profile:createBreakProfile('teahupoo',seed,undefined,0)},x=breakPosition(w.profile,.55);
   const start=40/(w.waveSpeed/3.6)+29/w.speed+breakPeelTime(w.profile,x+12,w.speed),m=startDynamicRide(start,w);
   Object.assign(m,{x,u:.189,heading:0,course:0,velocityAlong:4,velocityAcross:0});
   let verdict='riding';
   for(let n=0;n<75*hz&&!m.reason&&m.x<breakPosition(w.profile,breakFinishProgress(w.profile));n++){
    stepDynamicRide(m,0,1/hz,start+n/hz,w,0,0,0,0,0,undefined,{stall:0,drive,armDrag:0});
    verdict=closeoutFinish(w.profile,peelPosition(waveLifecycle(start+n/hz,w).peelTime,w),m.x,m.barrel.inside);if(verdict!=='riding')break;
   }
   return {m,verdict,end:breakPosition(w.profile,1),bowl:closeoutStartX(w.profile)};
  };
  const cruising=ride(0),driving=ride(1);
  // (Cruising, they don't ride on past the bowl: it catches them by the reef's corner, or the barrel before it.)
  assert.ok(cruising.verdict==='over'||!!cruising.m.reason,`${seed}: cruising, they don't make it`);assert.ok(cruising.m.x<cruising.end+45,`${seed}: by the reef's corner (${(cruising.m.x-cruising.end).toFixed(0)} m past the end)`);
  assert.equal(driving.verdict,'riding',`${seed}: driving hard, they make it round`);assert.equal(driving.m.reason,'');
  assert.ok(driving.m.x>=driving.end+150,`${seed}: and ride on round the wrap past the tower to its finish (${(driving.m.x-driving.end).toFixed(0)} m past the end)`);
 }
});
