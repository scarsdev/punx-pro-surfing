import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_ORIGIN,breakPosition,closeoutAt,createBreakProfile,sampleBreak} from './break-profile';
import {CREST_BEND,crestBendOffset,ridingDefaults,peelPosition,sampleTravellingWave,travellingWaveColumn,waveLifecycle} from './wave';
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
 t=when(end+60);const behind=travellingWaveColumn(end+30,t,s).column.h,ahead=travellingWaveColumn(end+70,t,s).column.h;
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

test('Teahupoʻo\'s crest wraps in toward land past the end of the reef, into the channel (user: "it bends around"; "not toward land"?)',()=>{
 const b=CREST_BEND.teahupoo!,end=breakPosition(s.profile,1);
 for(const travel of [110,160]){const t=travel/c,bend=(x:number)=>travellingWaveColumn(x,t,s).bend;
  for(const x of [BREAK_ORIGIN,end*.5,end+b.from])assert.ok(bend(x)===0,`${travel}: straight along the reef (${x} m)`);
  // The reef's corner (real-coast.ts reefRim: 20 m past the ride's end).
  assert.ok(bend(end+20)>10&&bend(end+20)<25,`${travel}: at the corner the crest stands ${bend(end+20).toFixed(1)} m in toward land`);
  // Turning harder and harder (user: "more and more bending toward beach"): ~45° at the corner, over 60° beyond.
  const angle=(x:number)=>Math.atan((bend(x+1)-bend(x-1))/2)*180/Math.PI;
  assert.ok(angle(end+20)>35&&angle(end+20)<55&&angle(end+60)>60,`turning ${angle(end).toFixed(0)}°, ${angle(end+20).toFixed(0)}°, ${angle(end+60).toFixed(0)}°`);
  // Across the crest the face keeps its shape: each cross-section stretched by 1/cos of the turn.
  const col=travellingWaveColumn(end+60,t,s);assert.ok(Math.abs(col.stretch-1/Math.cos(angle(end+60)*Math.PI/180))<.05,`stretched ${col.stretch.toFixed(2)}x`);
  // A curve, not a kink: its angle changes by under 2° a metre.
  for(let x=end-40;x<end+120;x++){const turn=Math.atan(bend(x+2)-bend(x+1))-Math.atan(bend(x+1)-bend(x));assert.ok(Math.abs(turn)<Math.PI/90,`${travel}: turns ${(turn*180/Math.PI).toFixed(1)}° at ${x} m`);}
 }
 assert.ok(Math.abs(crestBendOffset(b,b.from+b.ramp+10)-crestBendOffset(b,b.from+b.ramp)-10*Math.tan(b.angle))<1e-9,'past the ramp, a straight line at its angle');
 // Set by the reef: the set's waves out the back wrap there too.
 const t=110/c,state=lineupState(s,-1,t-12);
 assert.equal(travellingWaveColumn(end+40,t-12,s,state).bend,travellingWaveColumn(end+40,t,s).bend,'the set wave behind');
});
