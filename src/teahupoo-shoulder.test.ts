import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_ORIGIN,breakPosition,createBreakProfile} from './break-profile';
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

test('Teahupoʻo\'s crest wraps in toward land past the end of the reef, into the channel (user: "it bends around"; "not toward land"?)',()=>{
 const b=CREST_BEND.teahupoo!,end=breakPosition(s.profile,1);
 for(const travel of [110,160]){const t=travel/c,bend=(x:number)=>travellingWaveColumn(x,t,s).bend;
  for(const x of [BREAK_ORIGIN,end*.5,end+b.from])assert.ok(bend(x)===0,`${travel}: straight along the reef (${x} m)`);
  // The reef's corner (real-coast.ts reefRim: 20 m past the ride's end).
  assert.ok(bend(end+20)>5&&bend(end+20)<15,`${travel}: at the corner the crest stands ${bend(end+20).toFixed(1)} m in toward land`);
  assert.ok(bend(end+60)>bend(end+20)+10,'wrapping on into the pass');
  // A curve, not a kink: its angle changes by under 2° a metre.
  for(let x=end-40;x<end+120;x++){const turn=Math.atan(bend(x+2)-bend(x+1))-Math.atan(bend(x+1)-bend(x));assert.ok(Math.abs(turn)<Math.PI/90,`${travel}: turns ${(turn*180/Math.PI).toFixed(1)}° at ${x} m`);}
 }
 assert.ok(Math.abs(crestBendOffset(b,b.from+b.ramp+10)-crestBendOffset(b,b.from+b.ramp)-10*Math.tan(b.angle))<1e-9,'past the ramp, a straight line at its angle');
 // Set by the reef: the set's waves out the back wrap there too.
 const t=110/c,state=lineupState(s,-1,t-12);
 assert.equal(travellingWaveColumn(end+40,t-12,s,state).bend,travellingWaveColumn(end+40,t,s).bend,'the set wave behind');
});
