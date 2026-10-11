import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crestEmission,createCrestSpray,lipSprayAnchor,createBarrelSpit,barrelSpitEvent} from './crest-spray';
import {defaults,peelPosition,waveLifecycle,sampleTravellingWave} from './wave';

test('spray originates on the falling outside tip, not the crest roof',()=>{
 for(const height of [2,4.2,6])for(const time of [8.2,9,15]){
  const s={...defaults,height},x=peelPosition(waveLifecycle(time,s).peelTime,s)-2;
  const anchor=lipSprayAnchor(x,time,s),tip=sampleTravellingWave(x,4/7,time,s),roof=sampleTravellingWave(x,5/7,time,s);
  assert.deepEqual(anchor,tip);
  assert.ok(anchor[1]<roof[1]-.3,'emitter follows the lowered leading lip');
 }
});

test('feathering starts before impact but excludes offshore swell and collapsed bore',()=>{
 const s=defaults,t=8.2,p=peelPosition(waveLifecycle(t,s).peelTime,s);
 assert.equal(crestEmission(p,0,s),0);
 assert.ok(crestEmission(p-2,t,s)>.1);
 assert.equal(crestEmission(p+30,t,s),0);
 assert.ok(crestEmission(p-60,t,s)>.1);
 assert.equal(crestEmission(p-60,12,s),0);
});
test('shoulder feathers softly for thirty metres and launch stays stronger',()=>{
 for(const height of [2,4.2,6]){
  const s={...defaults,height},t=12,p=peelPosition(waveLifecycle(t,s).peelTime,s);
  assert.ok(crestEmission(p+18,t,s)>0&&crestEmission(p+18,t,s)<crestEmission(p,t,s));
  assert.ok(crestEmission(p,t,s)>crestEmission(p-3,t,s),'launch peaks before final descent');
  assert.ok(crestEmission(p-3,t,s)>.5);
 }
});
test('crest spray is pooled, finite, deterministic and freezes with the timeline',()=>{
 const spray=createCrestSpray();spray.update(8.2,defaults,900);
 const pos=spray.mesh.geometry.attributes.position;
 const before=Array.from(pos.array);
 assert.ok(before.every(Number.isFinite));
 assert.ok(Array.from(spray.mesh.geometry.attributes.sprayAlpha.array).some(a=>a>0));
 spray.update(8.2,defaults,900);assert.deepEqual(Array.from(pos.array),before);
 spray.update(8.4,defaults,900);assert.notDeepEqual(Array.from(pos.array),before);
 spray.update(0,defaults,900);assert.ok(Array.from(spray.mesh.geometry.attributes.sprayAlpha.array).every(a=>a===0));
 spray.mesh.geometry.dispose();spray.mesh.material.dispose();
});

test('cached launches preserve direct timeline sampling after playback, rewind and setting changes',()=>{
 const reused=createCrestSpray();
 const cases=[
  {time:12,s:defaults,enhanced:true,wind:[0,0] as const},
  {time:12.016,s:defaults,enhanced:true,wind:[0,0] as const},
  {time:12.033,s:defaults,enhanced:true,wind:[3,-2] as const},
  {time:34.7,s:defaults,enhanced:true,wind:[0,0] as const},
  {time:12.016,s:defaults,enhanced:true,wind:[0,0] as const},
  {time:12.016,s:{...defaults,height:6},enhanced:true,wind:[0,0] as const},
  {time:12.016,s:{...defaults,height:6},enhanced:false,wind:[0,0] as const},
 ];
 for(const c of cases){
  const fresh=createCrestSpray();
  reused.update(c.time,c.s,900,c.wind,c.enhanced);fresh.update(c.time,c.s,900,c.wind,c.enhanced);
  for(const name of ['position','sprayAlpha','spraySize']){
   const actual=reused.mesh.geometry.attributes[name].array,expected=fresh.mesh.geometry.attributes[name].array;
   for(let i=0;i<actual.length;i++)assert.ok(Math.abs(actual[i]-expected[i])<1e-5,`${name}[${i}] at ${c.time}s`);
  }
  fresh.mesh.geometry.dispose();fresh.mesh.material.dispose();
 }
 reused.mesh.geometry.dispose();reused.mesh.material.dispose();
});

test('normal-barrel impact wash remains visible between intermittent spit events',()=>{
 const spit=createBarrelSpit();
 let t=12;while(barrelSpitEvent(t).strength>0)t+=.1;
 spit.update(t,defaults,900);
 assert.ok(spit.mesh.visible,'parent must not hide continuous wash between spit events');
 assert.equal(spit.mesh.geometry.drawRange.count,0,'old intermittent spray remains off');
 const clouds=spit.mesh.children[0] as import('three').Mesh<import('three').InstancedBufferGeometry>;
 assert.ok(clouds.visible,'normal waves enable detailed interior wash');
 const state=clouds.geometry.attributes.cloudState.array;
 let active=0;const variants=new Set<number>();
 for(let i=144;i<342;i++)if(state[i*4+2]>.01){active++;variants.add(state[i*4+3]);}
 assert.ok(active>20,'the renderer receives active detailed splash sheets');assert.ok(variants.size>=4);
 const frozen=Array.from(state);spit.update(t,defaults,900);assert.deepEqual(Array.from(state),frozen);
 spit.update(0,defaults,900);assert.equal(spit.mesh.visible,false,'no pre-impact clouds');
 spit.dispose();
});

test("Lowers' crumbling lip throws spray off its edge around the curl, no other break's does",async()=>{
 // (The user, Oct 2026: "add the spray coming off the lip too" — the Trestles clips.)
 const {lipCrumbleEmission,LIP_CRUMBLE_SPRAY}=await import('./crest-spray');
 const {createBreakProfile}=await import('./break-profile');
 const {ridingDefaults,breakDistance}=await import('./wave');
 const at=(id:'lowers'|'pipeline'|'snapper')=>{
  const s={...ridingDefaults,profile:createBreakProfile(id,1)},time=40,peel=peelPosition(waveLifecycle(time,s).peelTime,s);
  let near=0,far=0;
  for(let x=peel-40;x<=peel+40;x+=.5){const d=breakDistance(x,waveLifecycle(time,s).peelTime,s),e=lipCrumbleEmission(x,time,s);
   if(d>=LIP_CRUMBLE_SPRAY.window[0]+4&&d<=LIP_CRUMBLE_SPRAY.window[1]-3)near=Math.max(near,e);else if(d<LIP_CRUMBLE_SPRAY.window[0]||d>LIP_CRUMBLE_SPRAY.window[1])far=Math.max(far,e);}
  return {near,far};
 };
 const lowers=at('lowers');assert.ok(lowers.near>.3,`sprays at the curl (${lowers.near})`);assert.equal(lowers.far,0,'none away from it');
 for(const id of ['pipeline','snapper'] as const)assert.equal(at(id).near,0,id);
});
