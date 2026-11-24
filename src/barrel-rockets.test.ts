import test from 'node:test';
import assert from 'node:assert/strict';
import {BARREL_ROCKETS,createBarrelRockets} from './barrel-rockets';
import {BARREL_ROCKET,createBarrelState,fireBarrelRocket} from './surf-barrel';

const memory=()=>{const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v)};};
test('rockets are earned one at a time up to a full hand, spent one at a time, and kept between sessions',()=>{
 const store=memory(),r=createBarrelRockets(store);
 assert.equal(r.count,BARREL_ROCKETS.start);
 assert.equal(r.spend(),true);assert.equal(r.count,0);assert.equal(r.spend(),false);
 for(let i=0;i<BARREL_ROCKETS.max;i++)assert.equal(r.earn(),true);
 assert.equal(r.earn(),false);assert.equal(r.count,BARREL_ROCKETS.max);
 r.spend();assert.equal(createBarrelRockets(store).count,BARREL_ROCKETS.max-1);
 store.setItem(BARREL_ROCKETS.key,'junk');assert.equal(createBarrelRockets(store).count,BARREL_ROCKETS.start);
 assert.equal(createBarrelRockets().count,BARREL_ROCKETS.start);
});
test('a rocket fires only in the tube, one at a time, and clears the foam on him',()=>{
 const b=createBarrelState();
 assert.equal(fireBarrelRocket(b),false);
 b.inside=true;b.foamDanger=.9;b.danger=.9;
 assert.equal(fireBarrelRocket(b),true);assert.equal(b.rocket,BARREL_ROCKET.seconds);assert.equal(b.foamDanger,0);
 assert.equal(fireBarrelRocket(b),false);
});
