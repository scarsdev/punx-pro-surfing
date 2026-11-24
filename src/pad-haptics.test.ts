import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HAPTIC_EFFECTS,HAPTIC_EVENTS,HAPTIC_HOLDS,HAPTIC_LEVELS,HAPTICS_STORAGE_KEY,createPadHaptics,hapticEffect,hapticGate,holdEffect,landingFeel,readHapticSettings,
 type HapticPad,type HapticRide} from './pad-haptics';
import {createTailFlair} from './surf-tail-flair';

const energy=(event:Parameters<typeof hapticEffect>[0],amount=1)=>hapticEffect(event,amount,'high').reduce((sum,p)=>sum+p.duration*(p.strong+p.weak),0);
const peakOf=(event:Parameters<typeof hapticEffect>[0],amount=1)=>Math.max(...hapticEffect(event,amount,'high').map(p=>Math.max(p.strong,p.weak)));

test('every event has a short dual-rumble pattern inside the motors\' range, never a constant buzz',()=>{
 for(const event of HAPTIC_EVENTS){
  const pulses=hapticEffect(event,1,'high');
  assert.ok(pulses.length>=1,event);
  for(const p of pulses){
   assert.ok(p.strong>=0&&p.strong<=1&&p.weak>=0&&p.weak<=1,`${event} magnitudes in 0..1`);
   assert.ok(p.duration>=20&&p.duration<=300,`${event}: each rumble short (${p.duration} ms)`);
  }
  const end=Math.max(...pulses.map(p=>p.delay+p.duration));
  assert.ok(end<=1000,`${event} done within a second (${end} ms)`);
  // Pulses of a pattern take turns (playEffect replaces what is playing, so they never overlap).
  pulses.slice(1).forEach((p,i)=>assert.ok(p.delay>=pulses[i].delay+pulses[i].duration,`${event} pulse ${i+1} after pulse ${i}`));
 }
 for(const kind of Object.keys(HAPTIC_HOLDS) as (keyof typeof HAPTIC_HOLDS)[]){const h=holdEffect(kind,1,'high');assert.ok(h.strong<=.5&&h.weak<=.2,`${kind} hold stays faint`);}
});

test('the table ranks the moments the way they feel',()=>{
 assert.ok(peakOf('wipeout')===1&&peakOf('lip-clip')===1,'wipeouts and lip clips hit hardest');
 for(const e of HAPTIC_EVENTS.filter(e=>e!=='wipeout'))assert.ok(energy('wipeout')>=energy(e),`wipeout outweighs ${e}`);
 assert.ok(energy('landing-sketchy',.5)>energy('landing',.5),'a sketchy landing is a heavier thud than a clean one');
 assert.ok(energy('landing',1)>energy('landing',0)&&peakOf('landing',1)>peakOf('landing',0),'bigger airs land bigger');
 assert.ok(energy('wipeout',1)>energy('wipeout',0),'worse wipeouts rumble more');
 assert.ok(energy('stacked')<energy('gnarly')&&energy('gnarly')<energy('crazy'),'stack callouts grow with the tier');
 assert.ok(energy('menu-move')<energy('menu-confirm'),'a menu move is a lighter tick than a confirm');
 assert.ok(energy('combo-letter')<energy('combo-complete'));
 assert.ok(hapticEffect('reentry')[0].weak>hapticEffect('reentry')[0].strong&&hapticEffect('reentry')[0].duration<=80,'a lip hit is a sharp snap: the small fast motor, short');
 assert.ok(energy('rhythm-hit')<energy('rhythm-perfect'),'a perfect beat beats a plain hit');
 for(const e of HAPTIC_EVENTS)assert.equal(HAPTIC_EFFECTS[e].channel,e.startsWith('menu-')?'menu':'ride',`${e} channel`);
});

test('VIBRATION STRENGTH scales every rumble, and the settings save',()=>{
 for(const e of HAPTIC_EVENTS){
  const [low,med,high]=(['low','medium','high'] as const).map(level=>hapticEffect(e,1,level)[0]);
  assert.ok(low.strong<=med.strong&&med.strong<=high.strong&&low.weak<med.weak+1e-9&&med.weak<=high.weak,e);
 }
 assert.ok(HAPTIC_LEVELS.low<HAPTIC_LEVELS.medium&&HAPTIC_LEVELS.medium<HAPTIC_LEVELS.high);
 const store=new Map<string,string>(),storage={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v);}};
 assert.deepEqual(readHapticSettings(storage),{on:true,level:'medium'},'default: on, medium');
 store.set(HAPTICS_STORAGE_KEY,'{"on":"yes","level":"max"}');assert.deepEqual(readHapticSettings(storage),{on:true,level:'medium'},'junk falls back');
 store.set(HAPTICS_STORAGE_KEY,'not json');assert.deepEqual(readHapticSettings(storage),{on:true,level:'medium'});
 const h=createPadHaptics({pads:()=>[],storage});h.set({on:false,level:'low'});
 assert.deepEqual(readHapticSettings(storage),{on:false,level:'low'});
 assert.deepEqual(createPadHaptics({pads:()=>[],storage}).settings,{on:false,level:'low'},'a new session reads it back');
});

test('the gate: OFF and a hidden tab stop everything, pause and replays stop only the ride',()=>{
 const on={on:true,level:'medium'} as const,off={on:false,level:'medium'} as const;
 assert.equal(hapticGate(on,'ride',{hidden:false,suppressed:false}),true);
 assert.equal(hapticGate(on,'ride',{hidden:false,suppressed:true}),false,'paused / replay: no ride rumble');
 assert.equal(hapticGate(on,'menu',{hidden:false,suppressed:true}),true,'the pause menu still ticks');
 assert.equal(hapticGate(on,'menu',{hidden:true,suppressed:false}),false);
 assert.equal(hapticGate(on,'ride',{hidden:true,suppressed:false}),false);
 assert.equal(hapticGate(off,'menu',{hidden:false,suppressed:false}),false);
 assert.equal(hapticGate(off,'ride',{hidden:false,suppressed:false}),false);
});

function rig(pad:Partial<HapticPad>|null={}){
 const calls:{type:string;params:Record<string,number>}[]=[],timers:{at:number;run:()=>void}[]=[];let clock=0,hidden=false,resets=0;
 const actuator={playEffect:(type:string,params:Record<string,number>)=>{calls.push({type,params});return Promise.resolve('complete');},reset:()=>{resets++;return Promise.resolve('complete');}};
 const full:HapticPad|null=pad&&{connected:true,mapping:'standard',id:'DualSense Wireless Controller',vibrationActuator:actuator,...pad};
 const h=createPadHaptics({pads:()=>[full],now:()=>clock,hidden:()=>hidden,
  schedule:(run,ms)=>{const t={at:clock+ms,run};timers.push(t);return t;},cancel:t=>{const i=timers.indexOf(t as never);if(i>=0)timers.splice(i,1);}});
 const due=()=>{for(const t of timers.filter(t=>t.at<=clock).sort((a,b)=>a.at-b.at)){timers.splice(timers.indexOf(t),1);t.run();}};
 // Time runs on in 5 ms ticks; a stall jumps it with no tick between.
 const advance=(ms:number)=>{const end=clock+ms;while(clock<end){clock=Math.min(end,clock+5);due();}};
 const stall=(ms:number)=>{clock+=ms;due();};
 return {h,calls,advance,stall,setHidden:(v:boolean)=>{hidden=v;},resets:()=>resets,get clock(){return clock;}};
}

test('pulses go to the pad as dual-rumble; a pattern plays out on time; no pad or no actuator stays silent',()=>{
 const r=rig();
 assert.equal(r.h.pulse('gnarly'),true);
 assert.equal(r.calls.length,1);assert.equal(r.calls[0].type,'dual-rumble');
 assert.deepEqual(Object.keys(r.calls[0].params).sort(),['duration','startDelay','strongMagnitude','weakMagnitude']);
 r.advance(400);assert.equal(r.calls.length,3,'all three GNARLY pulses');
 const expected=hapticEffect('gnarly',1,'medium');
 assert.deepEqual(r.calls.map(c=>[c.params.strongMagnitude,c.params.weakMagnitude,c.params.duration]),expected.map(p=>[p.strong,p.weak,p.duration]));
 for(const silent of [rig(null),rig({vibrationActuator:null}),rig({mapping:''}),rig({connected:false})]){
  assert.doesNotThrow(()=>{silent.h.pulse('wipeout');silent.h.menu({dx:1,dy:0,confirm:false,back:false});silent.h.frame(16,false);});
  assert.equal(silent.h.pulse('landing'),false);assert.equal(silent.calls.length,0);
 }
 // Firefox's older actuator list.
 const pulses:number[][]=[];const ff=rig({vibrationActuator:undefined,hapticActuators:[{pulse:(v:number,d:number)=>{pulses.push([v,d]);return Promise.resolve(true);}}]});
 assert.equal(ff.h.pulse('popup'),true);assert.deepEqual(pulses,[[hapticEffect('popup')[0].strong,hapticEffect('popup')[0].duration]]);
 // A browser that refuses the effect never throws into the game.
 const refusing=rig({vibrationActuator:{playEffect:()=>Promise.reject(new Error('NotSupportedError'))}});
 assert.doesNotThrow(()=>refusing.h.pulse('snap'));
});

test('pause, replays, OFF and a hidden tab hold the ride back; the menus still tick in the pause menu',()=>{
 const r=rig();
 r.h.frame(0,true);assert.equal(r.h.pulse('landing'),false,'paused');
 r.h.menu({dx:0,dy:1,confirm:false,back:false});assert.equal(r.calls.length,1,'menu tick while paused');
 r.h.frame(16,false);r.advance(100);assert.equal(r.h.pulse('landing'),true,'resumed');
 // A pattern in progress stops when the game pauses: its later pulses never come.
 r.advance(1000);const before=r.calls.length;r.h.pulse('wipeout');r.h.frame(r.clock+10,true);r.advance(1000);
 assert.equal(r.calls.length,before+1,'only the first wipeout pulse got out');assert.ok(r.resets()>0,'the motors were stopped');
 r.h.frame(r.clock,false);r.setHidden(true);r.h.frame(r.clock+16,false);
 assert.equal(r.h.pulse('menu-confirm'),false,'hidden tab');r.setHidden(false);
 r.h.set({on:false});r.h.frame(r.clock+32,false);assert.equal(r.h.pulse('menu-confirm'),false,'OFF');
 r.h.set({on:true,level:'low'});r.advance(1000);r.h.pulse('popup');
 assert.equal(r.calls.at(-1)!.params.strongMagnitude,hapticEffect('popup',1,'low')[0].strong,'LOW strength reaches the pad');
});

test('a pattern\'s later pulse that comes late (a stalled tab) is dropped, never played stale',()=>{
 const r=rig();r.h.pulse('wipeout');r.advance(240);assert.equal(r.calls.length,2,'on time');
 // The next two come due while the page is stalled for 3 s.
 const stalled=r.calls.length;
 r.stall(3000);
 assert.equal(r.calls.length,stalled,'its last pulses never came out late');
});

test('a smaller effect never cuts a bigger one still playing',()=>{
 const r=rig();
 r.h.pulse('wipeout');r.advance(100);
 assert.equal(r.h.pulse('menu-move'),false);assert.equal(r.h.pulse('combo-letter'),false);
 r.advance(300);assert.equal(r.calls.length,2,'the wipeout\'s second pulse still came');
 r.advance(1000);assert.equal(r.h.pulse('combo-letter'),true,'after it, ticks play again');
});

function ride():HapticRide&{tailFlair:ReturnType<typeof createTailFlair>}{
 return {takeoff:{phase:'paddling'},reason:'',bank:0,speed:8,tailFlair:createTailFlair(),
  aerial:{phase:'grounded',landings:0,height:0,impact:0,landingAngle:0},barrel:{inside:false,depth:0,lastExit:null},blowout:{active:false,age:0,id:0}};
}
const events=(r:ReturnType<typeof rig>)=>r.h.log.map(e=>e.event);

test('the ride observer: landings sized by the air, blowouts, spits and lip clips once each',()=>{
 const r=rig(),m=ride(),step=(dt=1/60)=>{r.h.rideStep(m,dt);r.advance(dt*1000);r.h.frame(r.clock,false);};
 step();assert.deepEqual(events(r),[],'a new ride is read without firing');
 // (The takeoff steps apart from the ride in main.ts, which pulses 'popup' as he pops: the observer leaves it be.)
 m.takeoff!.phase='popup';step();m.takeoff!.phase='riding';step();assert.deepEqual(events(r),[]);
 // A clean 3 m air.
 m.aerial.phase='flight';for(const h of [1,2,3,2.5,1])(m.aerial.height=h,step());
 m.aerial.phase='landing';m.aerial.landings=1;m.aerial.landingAngle=.1;m.aerial.impact=3;m.aerial.height=0;step();
 assert.equal(events(r).at(-1),'landing');
 const clean=r.h.log.at(-1)!;assert.ok(clean.strong>hapticEffect('landing',0)[0].strong,'sized by its 3 m');
 m.aerial.phase='grounded';step();r.advance(1000);
 // A sketchy one: 35 degrees off the line.
 m.aerial.phase='flight';m.aerial.height=1;step();m.aerial.phase='landing';m.aerial.landings=2;m.aerial.landingAngle=.6;step();
 assert.equal(events(r).at(-1),'landing-sketchy');m.aerial.phase='grounded';step();r.advance(1000);
 // The tube: a blowout's blast (not its wind-up), then spat out.
 m.barrel.inside=true;m.barrel.depth=.6;m.blowout={active:true,age:-.4,id:1};step();
 assert.notEqual(events(r).at(-1),'blowout','the warning is not the blast');
 m.blowout.age=.01;step();m.blowout.age=.1;step();
 assert.equal(events(r).filter(e=>e==='blowout').length,1);
 r.advance(1000);m.barrel.inside=false;m.blowout.active=false;m.barrel.lastExit={id:4,spat:true};step();step();
 assert.equal(events(r).filter(e=>e==='spit').length,1);
 m.barrel.lastExit={id:5};step();assert.equal(events(r).filter(e=>e==='spit').length,1,'a plain exit is no spit');
 r.advance(1000);m.reason='Landed on the barrel lip — wipeout.';for(let i=0;i<3;i++)r.h.frame(r.clock+i*16,false,undefined,m.reason);
 assert.equal(events(r).filter(e=>e==='lip-clip').length,1,'the lip clip once, as the ride ends');
 r.h.frame(r.clock+64,false,undefined,'');r.advance(1000);r.h.frame(r.clock,false,undefined,'Pulled off');
 assert.equal(events(r).filter(e=>e==='lip-clip').length,1,'other endings are no lip clip');
 r.advance(1000);r.h.frame(r.clock,false,{active:true,impact:false,severity:.8});r.h.frame(r.clock+16,false,{active:true,impact:true,severity:.8});r.h.frame(r.clock+32,false,{active:true,impact:true,severity:.8});
 assert.equal(events(r).filter(e=>e==='wipeout').length,1,'the wipeout once, at the impact');
});

test('the held rumbles: a hard carve rumbles briefly with its rail load, the tube faintly; neither while paused',()=>{
 const r=rig(),m=ride();m.takeoff!.phase='riding';
 const step=(ms=16)=>{r.h.rideStep(m,ms/1000);r.advance(ms);r.h.frame(r.clock,false);};
 step();m.bank=.2;for(let i=0;i<10;i++)step();assert.deepEqual(events(r),[],'trim: nothing');
 m.bank=.6;for(let i=0;i<60;i++)step();
 const carve=r.h.log.filter(e=>e.event==='carve');
 assert.ok(carve.length>=3,'a hard carve rumbles');
 assert.ok(carve.at(-1)!.at-carve[0].at<=520,'for half a second at most, held as long as he likes');
 m.bank=.1;step();m.bank=.72;const n=r.h.log.length;step();step();
 assert.ok(r.h.log.length>n,'let off and loaded again: another');
 assert.ok(r.h.log.at(-1)!.strong>carve[0].strong,'rising with the rail load');
 m.bank=0;for(let i=0;i<40;i++)step();
 const tube=r.h.log.length;m.barrel.inside=true;m.barrel.depth=.8;for(let i=0;i<30;i++)step();
 const lip=r.h.log.slice(tube);assert.ok(lip.length>=3&&lip.every(e=>e.event==='barrel'&&e.weak===0&&e.strong<.2),'a faint low rumble under the lip');
 const held=r.h.log.length;r.h.rideStep(m,.016);r.h.frame(r.clock+16,true);for(let i=0;i<10;i++){r.h.rideStep(m,.016);r.advance(16);r.h.frame(r.clock,true);}
 assert.equal(r.h.log.length,held,'paused: quiet');
});

test('lip moves rumble on their SFX moment; menu intents tick by kind',()=>{
 const r=rig(),m=ride();m.takeoff!.phase='riding';
 r.h.rideStep(m,.016);r.h.rideStep(m,.016,['sfx:cutback','sfx:tailslide']);assert.deepEqual(events(r),[],'carves and slides have no move haptic');
 r.h.rideStep(m,.016,['sfx:reentry']);r.advance(500);r.h.rideStep(m,.016,['sfx:fin-blast']);r.advance(500);r.h.rideStep(m,.016,['sfx:floater-landing']);
 assert.deepEqual(events(r),['reentry','snap','floater-landing']);
 r.advance(500);r.h.menu({dx:0,dy:0,confirm:false,back:false});assert.equal(r.h.log.length,3,'no intent: nothing');
 r.h.menu({dx:0,dy:0,confirm:false,back:false,tab:1});r.advance(100);r.h.menu({dx:1,dy:0,confirm:false,back:false});r.advance(100);
 r.h.menu({dx:0,dy:0,confirm:true,back:false});r.advance(100);r.h.menu({dx:0,dy:0,confirm:false,back:true});
 assert.deepEqual(events(r).slice(3),['menu-move','menu-move','menu-confirm','menu-back']);
 assert.equal(r.h.live,true);r.h.frame(r.clock,true);assert.equal(r.h.live,false,'paused: not live');
});
