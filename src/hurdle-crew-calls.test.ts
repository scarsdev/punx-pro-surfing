import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AUDIO_EVENTS} from './audio-allocations';

test('the bikini girl calls out only from the looks she is in, on a voice slot of her own with variations, silent till assigned',()=>{
 const models=JSON.parse(readFileSync(new URL('../public/assets/wildlife/models.json',import.meta.url),'utf8')) as Record<string,{file:string;calls?:string}|{file:string;calls?:string}[]>;
 const calling=Object.entries(models).flatMap(([species,listed])=>(Array.isArray(listed)?listed:[listed]).filter(e=>e.calls).map(e=>`${species} ${e.file.split('/').pop()} ${e.calls}`));
 assert.deepEqual(calling.sort(),['dinghy dinghy-kneel.glb sfx:bikini-girl-call','dinghy dinghy-lounge.glb sfx:bikini-girl-call','loneski jet-ski-girl.glb sfx:bikini-girl-call','loneski jet-ski-girls.glb sfx:bikini-girl-call']);
 const slot=AUDIO_EVENTS.find(e=>e.id==='sfx:bikini-girl-call');
 assert.ok(slot,'in the sound editor');assert.equal(slot.category,'Ride & effects');assert.equal(slot.variations,8);
 assert.equal((slot as {defaultClip?:string}).defaultClip,undefined,'silent until a clip is assigned');
});
