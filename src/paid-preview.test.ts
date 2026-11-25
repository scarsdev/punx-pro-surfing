import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PAID_PREVIEW_KEY,paidAssignments,paidPreview,readPaidPreview} from './paid-preview';
import * as dev from './dev-audio';

const store=()=>{const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);},removeItem:(k:string)=>{m.delete(k);}};};
test('?paid=1 switches the paid preview on and it sticks; ?paid=0 switches it off; never on the audio editor',()=>{
 const s=store();
 assert.equal(readPaidPreview('','/',s),false);
 assert.equal(readPaidPreview('?paid=1','/',s),true);assert.equal(s.getItem(PAID_PREVIEW_KEY),'1');
 assert.equal(readPaidPreview('?screen=freesurf','/',s),true,'remembered');
 assert.equal(readPaidPreview('','/settings/audio/',s),false,'the editor shows the saved playlists');
 assert.equal(readPaidPreview('?paid=0','/',s),false);assert.equal(readPaidPreview('','/',s),false);
});
test('a paid user hears no saved screen playlist and nothing borrowed; the rest is kept',()=>{
 const kept=paidAssignments({
  'screen:gameplay':{clip:'upload:a',clips:['upload:a'],volume:1},
  'ui:pause':{clip:'upload:b',volume:.5},
  'sound:x':{clip:'/audio/extra/old.mp3',volume:1},
  'trick:y':{clip:'/audio/music/old.mp3',clips:['/audio/music/old.mp3','upload:c'],volume:1},
 } as never) as Record<string,{clip:string;clips?:string[]}>;
 assert.deepEqual(Object.keys(kept).sort(),['trick:y','ui:pause']);
 assert.equal(kept['trick:y'].clip,'upload:c');assert.deepEqual(kept['trick:y'].clips,['upload:c']);
});
test('off by default: tests and the normal dev game keep the music the game is developed with',()=>{
 assert.equal(paidPreview(),false);assert.ok(dev.SOUNDTRACK.some(t=>t.url.startsWith('/audio/music/')));
});
