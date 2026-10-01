import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTurnPhase} from './surf-turn-phase';

test('a turn runs load, then drive at its peak, then release as the lean comes off',()=>{
 const p=createTurnPhase(),seen:string[]=[];let maxDrive=0;
 const lean=(t:number)=>t<1.2?.65*Math.sin(Math.PI*t/1.2):0;
 for(let i=0;i<120;i++){p.update(lean(i/60),1/60);if(seen.at(-1)!==p.stage)seen.push(p.stage);maxDrive=Math.max(maxDrive,p.weights.drive);}
 assert.deepEqual(seen,['idle','load','drive','release','idle']);
 assert(maxDrive>.8);
});
test('trim and airs never start a turn; weights fade back to zero',()=>{
 const p=createTurnPhase();for(let i=0;i<60;i++)p.update(.08,1/60);assert.equal(p.stage,'idle');
 for(let i=0;i<30;i++)p.update(.6,1/60,false);assert.equal(p.stage,'idle');
 assert(p.weights.load<.01&&p.weights.drive<.01);
});
