import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HAZARD_COUNTDOWN,hazardCountdown} from './hazard-countdown';
import type {Encounter,Species} from './wildlife';

const at=(species:Species,x:number,extra:Partial<Encounter>={}):Encounter=>({id:1,species,x,u:.2,speed:0,age:0,warned:false,dwell:0,done:false,rewarded:false,hit:false,members:[],breach:-1,...extra});

test('every hurdle and the shark is counted down from 100 m out (user, Oct 2026)',()=>{
 for(const species of ['kayak','dinghy','shark','jetski','loneski','kook'] as const){
  assert.equal(HAZARD_COUNTDOWN[species]!.within,100,species);
  assert.equal(hazardCountdown([at(species,201)],100),undefined,`${species}: not yet`);
  const t=hazardCountdown([at(species,199)],100)!;
  assert.equal(t.species,species);assert.ok(Math.abs(t.metres-99)<1e-9);assert.ok(t.share>.98&&t.share<1);
 }
});

test('it counts down to the nearest one ahead, and stops once it is passed or beaten',()=>{
 const kayak=at('kayak',130),shark=at('shark',150);
 assert.equal(hazardCountdown([shark,kayak],100)!.species,'kayak','the nearer of the two');
 assert.equal(hazardCountdown([shark,kayak],125)!.metres,5);
 assert.equal(hazardCountdown([shark,kayak],100)!.metres,30);
 assert.equal(hazardCountdown([at('kayak',99)],100),undefined,'passed');
 assert.equal(hazardCountdown([at('kayak',120,{done:true})],100),undefined,'aired, sprayed or hit');
 assert.equal(hazardCountdown([at('dolphins',110),at('turtle',105),at('jellyfish',103)],100),undefined,'friends and bluebottles are not counted');
});
