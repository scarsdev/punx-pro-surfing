import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3,Box3} from 'three';
import {createSuperAirFlames} from './surf-super-air-effects';
import {airFireEarned} from './air-drama';
import {createAirSmoke,SMOKE_LIFE} from './air-smoke';

const flight=(fireScale?:number,superAir=false)=>({superAir:superAir?{waveOrdinal:1}:null,phase:'flight' as const,velocity:[8,6,1] as [number,number,number],fireScale});
const extent=(f:ReturnType<typeof createSuperAirFlames>)=>{const b=new Box3().setFromBufferAttribute(f.mesh.geometry.attributes.position as never);return b.getSize(new Vector3()).length();};
const deg=(d:number)=>d*Math.PI/180;

test('fire is earned in the air: 540 degrees of rotation or two tricks/grabs, not height',()=>{
 assert.equal(airFireEarned({scoringSpin:deg(360),moves:[]}),0,'a plain 360');
 assert.equal(airFireEarned({scoringSpin:0,moves:[{kind:'grab'}]}),0,'a single grab');
 assert.equal(airFireEarned({scoringSpin:0,moves:[{kind:'special',turns:1}]}),0,'a single backflip (360)');
 assert(airFireEarned({scoringSpin:deg(540),moves:[]})>0,'a 540');
 assert(airFireEarned({scoringSpin:deg(-200),moves:[{kind:'special',turns:1}]})>0,'flip plus spin past 540');
 assert(airFireEarned({scoringSpin:0,moves:[{kind:'grab'},{kind:'grab'}]})>0,'two grabs');
 const two=airFireEarned({scoringSpin:0,moves:[{kind:'grab'},{kind:'special',turns:1}]}),lots=airFireEarned({scoringSpin:deg(900),moves:[{kind:'grab'},{kind:'special',turns:2},{kind:'grab'}]});
 assert(lots>two&&lots<=.8,'grows with the stack, never a super-air fire');
});
test('an earned standard-air fire is smaller and fainter than the super air one',()=>{
 const small=createSuperAirFlames(),full=createSuperAirFlames(),none=createSuperAirFlames(),q=new Quaternion(),o=new Vector3();
 small.update(flight(.6),o,q,2);full.update(flight(undefined,true),o,q,2);none.update(flight(0),o,q,2);
 assert.equal(small.mesh.visible,true);assert.equal(none.mesh.visible,false);
 assert(extent(small)<extent(full)*.85);
 assert(small.mesh.material.uniforms.uAlpha.value<1);assert.equal(full.mesh.material.uniforms.uAlpha.value,1);
 small.dispose();full.dispose();none.dispose();
});
test('smoke streams off the burning board, lingers along the path, and fades after',()=>{
 const smoke=createAirSmoke(),q=new Quaternion(),board=new Vector3(),alpha=()=>Array.from(smoke.mesh.geometry.attributes.aAlpha.array as Float32Array);
 smoke.update(false,0,board,q,0);assert.equal(smoke.mesh.visible,false);
 for(let i=1;i<=60;i++){board.set(i*.2,i*.05,0);smoke.update(true,.6,board,q,i/60);}
 assert.equal(smoke.mesh.visible,true);const puffs=alpha().filter(a=>a>0).length;assert(puffs>30,String(puffs));
 const p=smoke.mesh.geometry.attributes.position;let spread=0;for(let i=0;i<p.count;i++)if(alpha()[i]>0)spread=Math.max(spread,Math.abs(p.getX(i)-board.x));
 assert(spread>4,'a trail behind the flight, not a cloud on the board');
 smoke.update(false,0,board,q,1+SMOKE_LIFE*.5);assert.equal(smoke.mesh.visible,true,'lingers after the fire goes out');
 smoke.update(false,0,board,q,1+SMOKE_LIFE+.1);assert.equal(smoke.mesh.visible,false,'then clears');
 smoke.update(true,.6,board,q,5);smoke.update(true,.6,board,q,.5);assert(alpha().every(a=>a===0)||!smoke.mesh.visible,'rewind clears');
 smoke.dispose();smoke.dispose();
});
