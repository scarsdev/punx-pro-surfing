import test from 'node:test';
import assert from 'node:assert/strict';
import {SURFERS,SURFER_IDS,GOOFY_SURFER_IDS,surferProfile,heatRivals} from './surf-roster';
import {newSurfHeat,restoreSurfHeat,recordHeatWave,advanceSurfHeat,heatStandings} from './surf-heat';
import {moveSurferSelection,createSelectPadInput} from './player-select-input';
import {createHeatVersusGate} from './heat-versus-state';
import {averageJudgeCards} from './surf-wave-judging';
test('each of the eight selectable surfers gets their own identity and unique heat rivals',()=>{
 assert.equal(SURFERS.length,8);assert.equal(new Set(SURFER_IDS).size,8);
 for(const s of SURFERS){const heat=newSurfHeat('cloudbreak',3,7,s.id);assert.equal(heat.entrants[0].name,s.name);assert.equal(heat.entrants[0].surferId,s.id);assert.equal(new Set(heat.entrants.map(e=>e.surferId)).size,4);assert.equal(heatRivals(s.id,3).some(r=>r.id===s.id),false);}
 assert.equal(surferProfile('unknown').id,'kelly-slater');
});
test('roster stance metadata marks the three goofy surfers and keeps the rest natural',()=>{
 const goofy=['gabriel-medina','bobby-martinez','harry-bryant'] as const;
 assert.deepEqual([...GOOFY_SURFER_IDS],goofy);
 for(const id of SURFER_IDS)assert.equal(surferProfile(id).stance,goofy.includes(id as typeof goofy[number])?'goofy':'natural',id);
});
test('selection survives heat saves, including wave results and shuffled identities',()=>{
 const heat=newSurfHeat('jbay',2,7,'gabriel-medina');recordHeatWave(heat,averageJudgeCards([8,9,9,9,10]),'one');advanceSurfHeat(heat,43);
 const restored=restoreSurfHeat(JSON.stringify(heat))!;assert.ok(restored);assert.equal(restored.entrants[0].surferId,'gabriel-medina');assert.deepEqual(restored.entrants,heat.entrants);assert.deepEqual(heatStandings(restored),heatStandings(heat));
 const bad=JSON.parse(JSON.stringify(heat));bad.entrants[1].surferId=bad.entrants[0].surferId;assert.equal(restoreSurfHeat(JSON.stringify(bad)),null);
});
test('old heats without surfer IDs migrate without discarding scores',()=>{
 const heat=newSurfHeat('jbay',3);recordHeatWave(heat,averageJudgeCards([6,7,7,7,8]),'legacy');
 const old=JSON.parse(JSON.stringify(heat));old.entrants.forEach((e:any)=>delete e.surferId);old.entrants[0].name='You';old.entrants[1].name='Kai';
 const restored=restoreSurfHeat(JSON.stringify(old))!;assert.equal(restored.entrants[0].surferId,'kelly-slater');assert.equal(restored.entrants[0].waves[0].score,7);
});
test('grid navigation wraps horizontally and vertically',()=>{
 assert.equal(moveSurferSelection(0,-1,0),3);assert.equal(moveSurferSelection(3,1,0),0);assert.equal(moveSurferSelection(1,0,-1),5);assert.equal(moveSurferSelection(6,0,1),2);
 // With the select screen's third row of locked places, down goes through it and wraps back.
 assert.equal(moveSurferSelection(6,0,1,3),10);assert.equal(moveSurferSelection(10,0,1,3),2);assert.equal(moveSurferSelection(1,0,-1,3),9);
});
test('controller must release confirm on entry, then moves with repeat and confirms once per press',()=>{
 const input=createSelectPadInput();const pad={axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))};
 pad.buttons[0].pressed=true;assert.equal(input.read(pad,0).confirm,false);pad.buttons[0].pressed=false;input.read(pad,10);
 pad.axes[0]=1;assert.equal(input.read(pad,20).dx,1);assert.equal(input.read(pad,100).dx,0);assert.equal(input.read(pad,400).dx,1);
 pad.buttons[0].pressed=true;assert.equal(input.read(pad,410).confirm,true);assert.equal(input.read(pad,420).confirm,false);
 input.reset();assert.equal(input.read(pad,430).confirm,false);
});
test('opening or cancelling selection does not consume the heat intro gate',()=>{
 const gate=createHeatVersusGate(),heat=newSurfHeat('cloudbreak',1);assert.equal(gate.pending(heat),true);assert.equal(gate.pending(heat),true);assert.equal(heat.elapsed,0);assert.equal(gate.claim(heat),true);assert.equal(gate.pending(heat),false);
});
