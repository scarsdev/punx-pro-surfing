import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3,Box3} from 'three';
import {createSuperAirFlames} from './surf-super-air-effects';
import {STANDARD_AIR_FIRE_APEX,standardAirFire} from './air-drama';

const flight=(fireScale?:number,superAir=false)=>({superAir:superAir?{waveOrdinal:1}:null,phase:'flight' as const,velocity:[8,6,1] as [number,number,number],fireScale});
const extent=(f:ReturnType<typeof createSuperAirFlames>)=>{const b=new Box3().setFromBufferAttribute(f.mesh.geometry.attributes.position as never);return b.getSize(new Vector3()).length();};

test('only standard airs above the apex threshold catch a little fire',()=>{
 assert.equal(standardAirFire(STANDARD_AIR_FIRE_APEX-.1),0);
 const low=standardAirFire(STANDARD_AIR_FIRE_APEX),high=standardAirFire(6);
 assert(low>0&&high>low&&high<1,'small, growing a little with height, never a super-air fire');
});
test('a standard-air fire is smaller and fainter than the super air one, and off below the threshold',()=>{
 const small=createSuperAirFlames(),full=createSuperAirFlames(),none=createSuperAirFlames(),q=new Quaternion(),o=new Vector3();
 small.update(flight(standardAirFire(5)),o,q,2);full.update(flight(undefined,true),o,q,2);none.update(flight(0),o,q,2);
 assert.equal(small.mesh.visible,true);assert.equal(none.mesh.visible,false);
 assert(extent(small)<extent(full)*.85,`${extent(small)} vs ${extent(full)}`);
 assert(small.mesh.material.uniforms.uAlpha.value<1);assert.equal(full.mesh.material.uniforms.uAlpha.value,1);
 small.dispose();full.dispose();none.dispose();
});
