import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_CONFIG,breakPacingLayout,breakPosition,createBreakProfile,sampleBreak} from './break-profile';
import {SNAPPER_SUPERBANK} from './break-pacing';
import {pastSnapperPoint,pullOffOffered,pullOffPrompted,PULL_OFF} from './pull-off';
import {FEATURE_PROFILES} from './coast-profiles';
import {REAL_COASTS} from './real-coast';

// Snapper's wave runs on past the point down the Superbank to Kirra (the user, Nov 2 2026: "so the surfer can if they
// choose to surf all the way to kirra beach and well past (250m past) kirra big groyne to whats known as kirra bakery").
const p=createBreakProfile('snapper',1),at=(m:number)=>sampleBreak(p,m/p.length);

test('Snapper\'s ride runs on to Kirra: its point as it was, then Coolangatta, the Big Groyne and Kirra Beach',()=>{
 assert.equal(BREAK_CONFIG.snapper.length,SNAPPER_SUPERBANK.length);assert.equal(p.length,SNAPPER_SUPERBANK.length);
 assert.ok(SNAPPER_SUPERBANK.point<SNAPPER_SUPERBANK.groyne&&SNAPPER_SUPERBANK.groyne<SNAPPER_SUPERBANK.length);
 // The point's stretches at the metres they always had (its old 546 m ride's shares), the Superbank's after them.
 const stretches=breakPacingLayout(p)!.stretches.map(s=>[s.stretch.label.split(' · ')[0],+(s.from*p.length).toFixed(1)]);
 assert.deepEqual(stretches,[['Behind the rock',0],['Sand point',54.6],['Shallow sandbank',109.2],['Sand point',163.8],['Slow and fat',354.9],['Jacks up',409.5],
  ['Coolangatta',SNAPPER_SUPERBANK.point],['Kirra',SNAPPER_SUPERBANK.groyne-44],['Kirra',SNAPPER_SUPERBANK.groyne+16]]);
 assert.ok(at(650).label.startsWith('Coolangatta'),at(650).label);
 assert.ok(at(SNAPPER_SUPERBANK.groyne-10).label.startsWith('Kirra · the Big Groyne')&&at(SNAPPER_SUPERBANK.groyne-10).hollow>.95,'it jacks up into a barrel beside the groyne');
 assert.ok(at(SNAPPER_SUPERBANK.length-60).label.startsWith('Kirra · the long tube')&&at(SNAPPER_SUPERBANK.length-60).hollow>.95,'and runs on down Kirra Beach in the tube');
 // (Past the groyne it slows, the line following the beach in: real-coast.ts swellTurn.)
 assert.ok(at(SNAPPER_SUPERBANK.length-60).pace<at(650).pace,'slower down Kirra Beach than along Coolangatta');
});

test('past the point he may pull off whenever he likes, prompted as he passes it and at the end',()=>{
 const point=breakPosition(p,SNAPPER_SUPERBANK.point/SNAPPER_SUPERBANK.length),end=breakPosition(p,1),pace=6;
 assert.ok(!pullOffOffered(p,point-40,pace),'not on the point');
 for(const x of [point+1,point+100,breakPosition(p,SNAPPER_SUPERBANK.groyne/SNAPPER_SUPERBANK.length),end-80])assert.ok(pullOffOffered(p,x,pace),`offered at ${x}`);
 assert.ok(pullOffPrompted(p,point+pace*(PULL_OFF.superbank-1),pace),'prompted riding past the point');
 assert.ok(!pullOffPrompted(p,point+pace*(PULL_OFF.superbank+20),pace),'not all the way down Coolangatta');
 assert.ok(pullOffPrompted(p,end-pace*(PULL_OFF.lead-1),pace),'and at the end, as everywhere');
 const jbay=createBreakProfile('jbay',1);assert.ok(!pastSnapperPoint(jbay,breakPosition(jbay,.9))&&!pullOffOffered(jbay,breakPosition(jbay,.5),pace),'only at Snapper');
});

test('Kirra\'s Big Groyne stands out from the point: ~200 m of armoured rock to the north-east, a path along its crest',()=>{
 const groyne=FEATURE_PROFILES.snapper.walls!.find(w=>w.head)!;assert.ok(groyne,'built as a breakwall with a head');
 const k=111320,[a,b]=[groyne.path[0],groyne.path[groyne.path.length-1]],north=(b[0]-a[0])*k,east=(b[1]-a[1])*k*Math.cos(a[0]*Math.PI/180);
 const length=Math.hypot(north,east)+groyne.top/2+groyne.flank*groyne.crest,bearing=Math.atan2(east,north)*180/Math.PI;
 assert.ok(Math.abs(length-205)<15,`its length out to its head's foot (${length.toFixed(0)} m; OSM's outline ~196 m)`);
 assert.ok(Math.abs(bearing-51)<4,`bearing ${bearing.toFixed(0)}`);
 assert.ok(groyne.crest>=3.5&&groyne.walk>=3&&groyne.top+2*groyne.flank*groyne.crest>15,'tall and broad, a path along its top');
 assert.equal(REAL_COASTS.snapper!.swellTurn,24,'the coast turned so the line runs past its tip');
});
