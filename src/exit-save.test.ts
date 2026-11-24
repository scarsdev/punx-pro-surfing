import test from 'node:test';
import assert from 'node:assert/strict';
import {EXIT_SAVE,SAVE_BUTTONS,createExitSave,exitSaveCode,exitSaveLength,exitSaveTime,type SaveButton} from './exit-save';
import {AIR_TRICKS,createAirTrick,saveExitAir,stepAirTrick} from './surf-air-tricks';

const none={triangle:false,circle:false,cross:false,square:false};
const only=(b:SaveButton)=>({...none,[b]:true});

test('a code is 4 to 6 face buttons, never one twice running, and no longer than the air has room for',()=>{
 const lengths=new Set<number>();
 for(let seed=1;seed<400;seed++){
  const code=exitSaveCode(seed,9);lengths.add(code.length);
  assert.ok(code.length>=EXIT_SAVE.min&&code.length<=EXIT_SAVE.max);
  code.forEach((b,i)=>{assert.ok(SAVE_BUTTONS.includes(b));assert.notEqual(b,code[i-1]);});
  assert.equal(exitSaveCode(seed,.9).length,EXIT_SAVE.min);
 }
 assert.deepEqual([...lengths].sort(),[4,5,6]);
 assert.equal(exitSaveLength(6,EXIT_SAVE.retract+EXIT_SAVE.margin+EXIT_SAVE.react+5*EXIT_SAVE.perPress+.01),5);
});
test('the code pressed in order in time saves it; buttons held as the exit starts do not count',()=>{
 const s=createExitSave(),held={...none,square:true,triangle:true};
 assert.deepEqual(s.step(true,held,0,3,7),[{kind:'start'}]);
 assert.deepEqual(s.step(true,held,.02,3,7),[]);
 let t=.05;const kinds:string[]=[];
 for(const b of [...s.code]){kinds.push(...s.step(true,none,t,3,7).map(e=>e.kind));t+=.05;kinds.push(...s.step(true,only(b),t,3,7).map(e=>e.kind));t+=.05;}
 assert.equal(kinds.at(-1),'saved');assert.equal(kinds.filter(k=>k==='hit').length,s.code.length);assert.equal(s.status,'saved');
 s.step(false,none,t,0,7);assert.equal(s.status,'idle');
});
test('one wrong button, the clock or the water coming up loses it for good',()=>{
 const wrong=createExitSave();wrong.step(true,none,0,3,3);
 const bad=SAVE_BUTTONS.find(b=>b!==wrong.code[0])!;
 assert.deepEqual(wrong.step(true,only(bad),.1,3,3),[{kind:'missed',why:'wrong'}]);
 wrong.step(true,none,.15,3,3);assert.deepEqual(wrong.step(true,only(wrong.code[0]),.2,3,3),[]);assert.equal(wrong.status,'missed');
 const slow=createExitSave();slow.step(true,none,0,9,3);
 assert.deepEqual(slow.step(true,none,exitSaveTime(slow.code.length)+.01,9,3),[{kind:'missed',why:'slow'}]);
 const late=createExitSave();late.step(true,none,0,1,3);
 assert.deepEqual(late.step(true,only(late.code[0]),.1,EXIT_SAVE.retract,3),[{kind:'missed',why:'late'}]);
});
test('a saved exit runs back to the board and is caught, with no other trick started in that air',()=>{
 const t=createAirTrick(false,'auto');Object.assign(t,{id:'nose-dive',phase:'executing'});
 for(let i=0;i<30;i++)stepAirTrick(t,undefined,1/60,1,3,false,2);
 assert.equal(t.phase,'executing');const turned=t.rotation;assert.ok(turned>1);
 assert.equal(saveExitAir(t),true);assert.equal(saveExitAir(t),false);
 let last=turned;
 for(let i=0;i<60&&(t.phase as string)!=='caught';i++){stepAirTrick(t,{held:true,id:'backflip',strength:1},1/60,1,3,false,1.5);assert.ok(t.rotation<=last);last=t.rotation;}
 assert.equal(t.phase,'caught');assert.equal(t.weight,0);assert.deepEqual(t.completed,[{id:'nose-dive',turns:1,timing:'perfect'}]);
 for(let i=0;i<30;i++)stepAirTrick(t,{held:i%2===0,id:'backflip',strength:1},1/60,1,3,false,1.5);
 assert.equal(t.id,'nose-dive');assert.equal(t.phase,'caught');assert.equal(AIR_TRICKS['nose-dive'].name,'Nose Dive');
 // (The water nearer than foreseen: back on the board before it.)
 const q=createAirTrick(false,'manual');Object.assign(q,{id:'back-flop',phase:'executing'});stepAirTrick(q,undefined,.3,1,3,false,2);saveExitAir(q);
 stepAirTrick(q,undefined,1/60,1,3,false,.03);assert.equal(q.phase,'caught');
});
