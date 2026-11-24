import test from 'node:test';
import assert from 'node:assert/strict';
import {SECRET_TAPE,SECRET_TAPES,SECRET_TAPES_KEY,findTape,placeTape,readTapes,tapeAt,tapeHit,type TapeRider} from './secret-tapes';
import {LADDER_TIERS,TIERS} from './career-ladder';

const memory=()=>{const data=new Map<string,string>();return {getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}};};
const rider=(over:Partial<TapeRider>={}):TapeRider=>({x:0,u:.2,grounded:true,airHeight:0,inBarrel:false,tubeTime:0,superAir:false,...over});

test('a secret tape at every stop of the career, the barrelling breaks in the tube, the air breaks up top, Waimea in its closeout',()=>{
 assert.equal(SECRET_TAPES.length,LADDER_TIERS.reduce((n,t)=>n+TIERS[t].venues.length,0));
 assert.equal(new Set(SECRET_TAPES.map(t=>t.id)).size,SECRET_TAPES.length);
 assert.equal(tapeAt('ripper','snapper')?.hide,'deep-tube');assert.equal(tapeAt('ct','snapper')?.hide,'super-air','a second visit hides it the other way');
 assert.equal(tapeAt('grom','lowers')?.hide,'super-air');assert.equal(tapeAt('ct','waimea')?.hide,'closeout-tube');
 assert.equal(tapeAt('ct','teahupoo')?.hide,'deep-tube');
});

test('laid in the hardest place the wave has: its last barrel, its last air section, its end',()=>{
 const deep=placeTape(tapeAt('ct','teahupoo')!,{startX:0,endX:500,barrel:[30,120,300],air:[200],barrels:true});
 assert.deepEqual([deep.hide,deep.x,deep.spot],['deep-tube',300,'barrel']);
 const noTube=placeTape(tapeAt('ct','teahupoo')!,{startX:0,endX:500,air:[200,350],barrels:true});
 assert.deepEqual([noTube.hide,noTube.x,noTube.spot],['super-air',350,'peak'],'no barrel on this wave: up top instead');
 const air=placeTape(tapeAt('grom','lowers')!,{startX:0,endX:500,barrels:false});assert.equal(air.x,460,'no air section: off the end section');
 const close=placeTape(tapeAt('ct','waimea')!,{startX:0,endX:500,barrels:true});assert.equal(close.x,500-SECRET_TAPE.closeoutMargin);
 assert.equal(deep.char,'tape');
});

test('very hard to take: the deep tube only after holding the barrel, deep; up top only in a super air',()=>{
 const deep=placeTape(tapeAt('ripper','jbay')!,{startX:0,endX:500,barrel:[300],barrels:true});
 assert(tapeHit(deep,rider({x:302,u:.19,inBarrel:true,tubeTime:SECRET_TAPE.tubeSeconds+.1})));
 assert(!tapeHit(deep,rider({x:302,u:.19,inBarrel:true,tubeTime:1})),'just ducking in');
 assert(!tapeHit(deep,rider({x:302,u:.23,inBarrel:true,tubeTime:4})),'up by the lip, not deep');
 assert(!tapeHit(deep,rider({x:302,u:.19,inBarrel:false,tubeTime:4})));
 const top=placeTape(tapeAt('grom','duranbah')!,{startX:0,endX:500,air:[200],barrels:false});
 assert(tapeHit(top,rider({x:203,grounded:false,airHeight:3,superAir:true})));
 assert(!tapeHit(top,rider({x:203,grounded:false,airHeight:6})),'an ordinary air');
 const close=placeTape(tapeAt('ct','waimea')!,{startX:0,endX:500,barrels:true});
 assert(tapeHit(close,rider({x:close.x+3,inBarrel:true})));assert(!tapeHit(close,rider({x:close.x})));
});

test('each surfer finds his own, once; the store keeps only real tapes',()=>{
 const storage=memory(),tape=tapeAt('qs','beran')!;
 assert.equal(findTape(storage,'cletus-rawlins',tape),true);assert.equal(findTape(storage,'cletus-rawlins',tape),false);
 assert.deepEqual(readTapes(storage,'cletus-rawlins'),['qs:beran']);assert.deepEqual(readTapes(storage,'spike-dooley'),[]);
 storage.setItem(SECRET_TAPES_KEY,'{"cletus-rawlins":["qs:beran","fake","qs:beran"],"nobody":["qs:beran"]}');
 assert.deepEqual(readTapes(storage,'cletus-rawlins'),['qs:beran']);
});
