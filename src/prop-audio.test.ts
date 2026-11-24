import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {PROP_LOOPS,SKI_PITCH,VOICE_HEARD,createPropAudio,propLevel,voiceLevel,type PropAudioView} from './prop-audio';
import {AUDIO_EVENTS} from './audio-allocations';

function mixer(){
 const calls:string[]=[],loops=new Map<string,{gain:number;rate:number;event?:string}>();
 return {calls,loops,
  startLoop(key:string,_url:string,gain:number,event?:string,rate=1){calls.push(`start ${key}`);loops.set(key,{gain,rate,event});return true;},
  setLoop(key:string,gain:number,rate=1){const l=loops.get(key);if(l){l.gain=gain;l.rate=rate;}},
  stopLoop(key:string){calls.push(`stop ${key}`);loops.delete(key);}};
}
const view=(o:Partial<PropAudioView>={}):PropAudioView=>({dt:1/60,active:true,listener:new T.Vector3(),jetskis:[],kayaks:[],dinghies:[],boats:[],dolphins:[],whales:[],orcas:[],...o});
const at=(x:number,z=0)=>{const o=new T.Object3D();o.position.set(x,0,z);o.updateMatrixWorld();return o;};

test('a prop is loud close by, falls off with distance and is gone past its range',()=>{
 for(const loop of Object.values(PROP_LOOPS)){
  assert.equal(propLevel(0,loop.near,loop.far),1);assert.equal(propLevel(loop.far,loop.near,loop.far),0);
  assert.ok(propLevel(loop.near*2,loop.near,loop.far)<propLevel(loop.near,loop.near,loop.far));
 }
});

test('each kind is one loop from its own audio slot, started once, eased while it plays and faded out when the ride stops',()=>{
 const m=mixer(),audio=createPropAudio(m),drone=at(10),boat=at(60);
 audio.update(view({drone,boats:[boat]}));audio.update(view({drone,boats:[boat]}));
 assert.deepEqual(m.calls,['start prop:drone','start prop:boat']);
 assert.equal(m.loops.get('prop:drone')?.event,'sfx:drone-loop');assert.equal(m.loops.get('prop:boat')?.event,'sfx:boat-loop');
 const near=m.loops.get('prop:drone')!.gain;drone.position.x=40;drone.updateMatrixWorld();audio.update(view({drone,boats:[boat]}));
 assert.ok(m.loops.get('prop:drone')!.gain<near,'quieter further off');
 audio.update(view({active:false,drone,boats:[boat]}));assert.equal(m.loops.size,0,'paused or off the wave: silent');
 for(const loop of Object.values(PROP_LOOPS))assert.ok(AUDIO_EVENTS.some(e=>e.id===loop.event&&e.defaultClip===loop.clip),loop.event);
});

test('a hidden prop is not heard, and the safety ski revs up as it races in',()=>{
 const m=mixer(),audio=createPropAudio(m),ski=at(20),parent=new T.Group();parent.add(ski);parent.visible=false;
 audio.update(view({ski}));assert.equal(m.loops.has('prop:ski'),false);
 parent.visible=true;audio.update(view({ski}));const idle=m.loops.get('prop:ski')!.rate;assert.ok(Math.abs(idle-SKI_PITCH.idle)<.01);
 for(let i=0;i<120;i++){ski.position.x-=.25;ski.updateMatrixWorld();audio.update(view({ski}));}
 assert.ok(m.loops.get('prop:ski')!.rate>idle+.2,'15 m/s in: higher');
});

test('the wildlife is heard seen or not: a whale under the water before it breaches still calls, and goes quiet when it has gone',()=>{
 const m=mixer(),audio=createPropAudio(m),whale=at(80,-40),pod=at(15);whale.visible=false;
 audio.update(view({whales:[whale],dolphins:[pod]}));
 assert.equal(m.loops.get('prop:whale')?.event,'sfx:whale-song');assert.equal(m.loops.get('prop:dolphins')?.event,'sfx:dolphin-calls');
 audio.update(view({whales:[],dolphins:[]}));assert.equal(m.loops.size,0);
});

test("the hurdles are heard as you near them: the kayakers' paddles up over the drone close in, the dinghy's outboard",()=>{
 const m=mixer(),audio=createPropAudio(m),kayak=at(10),dinghy=at(40),drone=at(5);
 audio.update(view({drone,kayaks:[kayak],dinghies:[dinghy]}));
 assert.equal(m.loops.get('prop:kayak')?.event,'sfx:kayak-loop');assert.equal(m.loops.get('prop:dinghy')?.event,'sfx:dinghy-loop');
 assert.ok(m.loops.get('prop:kayak')!.gain>m.loops.get('prop:drone')!.gain,'10 m off, the paddles are louder than the drone at 5 m');
 kayak.position.x=90;kayak.updateMatrixWorld();audio.update(view({drone,kayaks:[kayak],dinghies:[dinghy]}));
 assert.equal(m.loops.has('prop:kayak'),false,'out of earshot');assert.equal(m.loops.has('prop:dinghy'),true);
});

test('a voice on the water is full beside the surfer, quieter the further off, unheard past its range',()=>{
 assert.equal(voiceLevel(0),1);assert.equal(voiceLevel(VOICE_HEARD.near),1);
 for(let d=VOICE_HEARD.near;d<VOICE_HEARD.far;d+=5)assert.ok(voiceLevel(d+5)<voiceLevel(d),`quieter at ${d+5} m than ${d} m`);
 // The safety ski shadowing him (surf-crew.ts): heard, but under half, till it comes in; riding along with him, full.
 assert.ok(voiceLevel(Math.hypot(12+15*.7,18))<.5&&voiceLevel(Math.hypot(12+15*.7,18))>.3);assert.equal(voiceLevel(Math.hypot(6,7)),1);
 assert.equal(voiceLevel(VOICE_HEARD.far),0);
});
