import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AUDIO_EVENTS,TRICK_VARIATIONS,audioSlug,boardChoiceEvent,boardSelectEvent,freeSurfHeightEvent,nextVariation,validateAssignments} from './audio-allocations';
import {BOARD_IDS,QUIVER} from './surf-quiver';
import {BREAK_IDS} from './break-profile';
import {MAP_ARRIVAL_AUDIO,mapAnnouncementEvent} from './map-announcement-events';
import {FREE_SURF_HEIGHTS,freeSurfHeightName} from './free-surf-height';
import {backdoorScore,scoreBarrel,scoreTailFlair,scoreTurn} from './surf-scoring';
import {createTailFlair,type TailFlairState} from './surf-tail-flair';
import {FACE_TRICKS,type FaceTrickId} from './surf-face-trick';
import {isArcMove} from './surf-arc-moves';
import {AIR_TRICKS,isChordAirTrick,type AirTrickId} from './surf-air-tricks';

const event=(id:string)=>AUDIO_EVENTS.find(e=>e.id===id);

test('every map destination has one name announcement, in the map\'s order, under Map & travel',()=>{
 const destinations=[...BREAK_IDS,'wave-pool'];
 const announcements=AUDIO_EVENTS.filter(e=>e.category==='Map & travel'&&/ · map announcement$/.test(e.name));
 assert.deepEqual(announcements.map(e=>e.id),destinations.map(mapAnnouncementEvent));
 // (The first locations keep their built-in callouts and their sound IDs, so saved recordings carry over;
 // nothing else lists those clips under a second name.)
 for(const [id,clip] of Object.entries(MAP_ARRIVAL_AUDIO)){
  const e=event(mapAnnouncementEvent(id))!;assert.equal(e.id,'sound:'+clip);assert.equal(e.defaultClip,clip);
 }
 assert.ok(!AUDIO_EVENTS.some(e=>e.category==='Map & travel'&&e.id.includes('/locations/')&&!announcements.includes(e)));
});

test('every move the scoring banks by name has its own call',()=>{
 const names=new Set<string>();
 const turn={duration:1,arc:0,bank:.5,slip:0,entrySpeed:10,exitSpeed:10,power:0,grab:0,minU:.05,maxU:.2};
 for(const power of [0,1])for(const grab of [0,1])for(const arc of [1,3])for(const [minU,maxU] of [[.02,.15],[.12,.2],[.12,.25]])
  names.add(scoreTurn({...turn,power,grab,arc,minU,maxU}).name);
 for(const mode of ['flair','blast','snap','carve360','reo','release','cutback','floater','closeout'] as TailFlairState['mode'][])
  for(const backside of [false,true])for(const extra of [0,1])for(const release of [true,false])for(const speedCarve of [false,true])
   names.add(scoreTailFlair({...createTailFlair(),mode,backside,extra,release,speedCarve,slideTime:1} as TailFlairState).name);
 // The chord's face and tube tricks, and the □ + △ turn moves (surf-face-trick.ts).
 for(const id of Object.keys(FACE_TRICKS) as FaceTrickId[])
  names.add(scoreTailFlair({...createTailFlair(),...(isArcMove(id)?{mode:'arc',arcMove:id}:{mode:'face',faceTrick:id}),slideTime:1} as TailFlairState).name);
 for(const depth of [0,1]){const barrel=scoreBarrel({duration:3,danger:0,slip:0,exitSpeed:10,clean:true,depth});names.add(barrel.name);names.add(backdoorScore(barrel,true).name);}
 const missing=[...names].filter(name=>!event('move:'+audioSlug(name)));
 assert.deepEqual(missing,[]);
 assert.ok(names.size>=50,`${names.size} names`);
});

test('every air trick has its own call, under its name in the game',()=>{
 // (aerialStep plays trick:<id> as any special begins executing, the chord airs included.)
 for(const id of Object.keys(AIR_TRICKS) as AirTrickId[]){const e=event('trick:'+id);assert.ok(e,id);assert.equal(e!.category,'Air tricks');
  if(isChordAirTrick(id))assert.equal(e!.name,AIR_TRICKS[id].name);}
});

test('a call for each wave height the Free Surf picker offers',()=>{
 // (Named as the picker shows the swell, user Oct 2026; the metres stay in the note, and the ids, so assigned calls keep.)
 for(const h of FREE_SURF_HEIGHTS){const e=event(freeSurfHeightEvent(h));assert.ok(e,`${h} m`);assert.ok(e!.name.includes(freeSurfHeightName(h)),e!.name);assert.ok(e!.note?.includes(`${h} m`));assert.equal(e!.defaultClip,undefined);}
});

test('each board in the quiver has its own selection sound, from its quiver button',()=>{
 for(const id of BOARD_IDS){
  const e=event(boardSelectEvent(id));assert.ok(e,id);assert.equal(e!.category,'Menus & buttons');assert.ok(e!.name.includes(QUIVER[id].name),e!.name);assert.equal(e!.defaultClip,undefined);
  assert.equal(boardChoiceEvent({tagName:'BUTTON',getAttribute:n=>n==='data-board'?id:null}),boardSelectEvent(id),'its quiver button');
 }
 // (Any other button or list keeps its own sound.)
 assert.equal(boardChoiceEvent({tagName:'BUTTON',getAttribute:()=>null}),undefined);
 assert.equal(boardChoiceEvent({tagName:'SELECT',value:'fish',getAttribute:()=>null}),undefined);
 assert.equal(boardChoiceEvent({tagName:'BUTTON',getAttribute:n=>n==='data-board'?'surfboard':null}),undefined);
 // The session desk's quiver buttons carry what the sounds key off (the old career's board list went with it, Oct 2026).
 const desk=readFileSync(new URL('./surf-session-desk.ts',import.meta.url),'utf8');
 assert.ok(desk.includes('b.dataset.board=id'));
});

test('each trick, move, grab and spin call takes up to four variations, shuffled, never twice running',()=>{
 const tricks=AUDIO_EVENTS.filter(e=>/^(trick|move|grab|spin):/.test(e.id)&&e.id!=='trick:super-air');
 assert.ok(tricks.length>40);
 for(const e of tricks)assert.equal(e.variations,TRICK_VARIATIONS,e.id);
 const clips=['upload:a','upload:b','upload:c','upload:d'];
 assert.deepEqual(validateAssignments({'move:frontside-cutback':{clip:clips[0],clips,shuffle:true,volume:1}})['move:frontside-cutback'].clips,clips);
 assert.throws(()=>validateAssignments({'move:frontside-cutback':{clip:clips[0],clips:[...clips,'upload:e'],shuffle:true,volume:1}}));
 let last='',seen=new Set<string>();
 for(let i=0;i<40;i++){const next=nextVariation('move:frontside-cutback',clips);assert.notEqual(next,last);last=next;seen.add(next);if(i===3)assert.equal(seen.size,4,'every take before a repeat');}
});

test('the shorebreak slam and the closeout swallow each have their own sound',()=>{
 for(const id of ['sfx:sand-slam','sfx:closeout-swallowed']){const e=event(id);assert.ok(e,id);assert.equal(e!.category,'Ride & effects');assert.match(e!.note??'',/Silent until/);}
});
