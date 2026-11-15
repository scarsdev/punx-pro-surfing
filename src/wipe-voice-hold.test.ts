import test from 'node:test';
import assert from 'node:assert/strict';
import {WIPE_VOICE_HOLD,createWipeVoiceHold} from './wipe-voice-hold';

const frames=(hold:ReturnType<typeof createWipeVoiceHold>,seconds:number,due:boolean,talking:boolean)=>{let held=0;for(let t=0;t<seconds-1e-9;t+=1/60)if(hold.update(due,talking,1/60))held+=1/60;return held;};

test('his line still playing when the wave would end: it waits for the line, then a breath, then goes',()=>{
 const hold=createWipeVoiceHold();
 assert.equal(hold.update(false,true,1/60),false,'nothing to hold before the wave would end');
 assert.ok(Math.abs(frames(hold,1.2,true,true)-1.2)<1e-6,'held while he talks');
 const tail=frames(hold,1,true,false);
 assert.ok(Math.abs(tail-WIPE_VOICE_HOLD.tail)<1/30,`a breath after his line (${tail.toFixed(2)} s)`);
 assert.equal(hold.holding,false);assert.equal(frames(hold,1,true,true),0,'let go: another line does not hold it again');
 assert.equal(hold.update(false,false,1/60),false);assert.equal(hold.update(true,true,1/60),true,'the next wave holds afresh');
});

test('no line playing (none assigned, or it failed): the wave ends as it always has',()=>{
 const hold=createWipeVoiceHold();assert.equal(hold.update(true,false,1/60),false);assert.equal(hold.held,0);
 assert.equal(frames(hold,1,true,true),0,'a line starting after the wave ended does not hold it');
});

test('a long or broken clip never stalls the game',()=>{
 const hold=createWipeVoiceHold(),held=frames(hold,10,true,true);
 assert.ok(Math.abs(held-WIPE_VOICE_HOLD.most)<1/30,`held ${held.toFixed(2)} s at most`);
 assert.equal(hold.update(true,true,NaN),false,'a bad step is no step');
});
