import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferenceTurn,stepReferenceTurn,referenceTurnPose,sampleReferenceTurn,TURN_DURATION} from './reference-turn';
test('normal, power and grab have distinct motion paths and zero-weight endpoints',()=>{
 for(const kind of ['normal','power','grab'] as const){
  assert.equal(sampleReferenceTurn(kind,0).weight,0);assert.equal(sampleReferenceTurn(kind,TURN_DURATION).weight,0);
  const samples=Array.from({length:193},(_,i)=>sampleReferenceTurn(kind,i/120));
  assert.ok(Math.min(...samples.map(p=>p.pelvis[1]))<.41);
  assert.ok(Math.max(...samples.slice(45,85).map(p=>p.pelvis[1]))>.36);
  for(const p of samples)assert.ok([p.weight,p.fold,p.twist,...p.pelvis,...p.hands.flat()].every(Number.isFinite));
 }
 assert.ok(sampleReferenceTurn('power',.64).twist>sampleReferenceTurn('normal',.64).twist+.2);
 assert.ok(sampleReferenceTurn('grab',.64).pelvis[1]<sampleReferenceTurn('normal',.64).pelvis[1]-.1);
});
test('Square starts powered gesture from neutral steering, holds do not loop it, pause is inert',()=>{
 const s=createReferenceTurn(),input={rail:0,power:1,grab:0,u:.18,speed:8};
 stepReferenceTurn(s,input,1/120);assert.equal(s.kind,'power');assert.equal(s.active,true);
 const paused=structuredClone(s);stepReferenceTurn(s,input,0);assert.deepEqual(s,paused);
 for(let i=0;i<400;i++)stepReferenceTurn(s,input,1/120);
 assert.equal(s.active,false);assert.equal(referenceTurnPose(s),undefined);
 stepReferenceTurn(s,{...input,power:0},1/120);stepReferenceTurn(s,input,1/120);assert.equal(s.active,true);
});
test('Circle has priority and button/reversal interruption crossfades without a pose reset',()=>{
 const s=createReferenceTurn(),input={rail:.7,power:0,grab:0,u:.18,speed:8};
 for(let i=0;i<60;i++)stepReferenceTurn(s,input,1/120);
 const before=referenceTurnPose(s)!;
 stepReferenceTurn(s,{...input,power:1,grab:1},1/120);
 const after=referenceTurnPose(s)!;assert.equal(s.kind,'grab');
 assert.ok(Math.abs(after.weight-before.weight)<.01);
 assert.ok(Math.abs(after.pelvis[1]-before.pelvis[1])<.001);
 for(let i=0;i<40;i++)stepReferenceTurn(s,{...input,power:1,grab:1},1/120);
 stepReferenceTurn(s,{...input,rail:-.7,power:1,grab:1},1/120);assert.equal(s.side,-1);
});

test('upper-face entry and same-rail recommit restart through a continuous crossfade',()=>{
 const s=createReferenceTurn(),input={rail:.7,power:1,grab:0,u:.18,speed:8};
 for(let i=0;i<60;i++)stepReferenceTurn(s,input,1/120);
 const before=referenceTurnPose(s)!;
 stepReferenceTurn(s,{...input,u:.23},1/120);
 assert.equal(s.time,1/120);assert.equal(s.kind,'power');
 assert.ok(Math.abs(referenceTurnPose(s)!.pelvis[1]-before.pelvis[1])<.001);
 for(let i=0;i<30;i++)stepReferenceTurn(s,{...input,u:.23},1/120);
 assert.ok(s.time>.24,'Holding the face must not continuously reset the clock');
 stepReferenceTurn(s,{...input,rail:0,u:.23},1/120);
 stepReferenceTurn(s,{...input,u:.23},1/120);
 assert.equal(s.time,1/120,'Same-side fresh engagement must be retained');
});
