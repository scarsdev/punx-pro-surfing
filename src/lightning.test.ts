import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {LIGHTNING,createLightning,flashEnvelope,growStrike,lightningRate,strokeEnvelope} from './lightning';

const seeded=(seed=7)=>()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};

test('only a storm sky strikes, and heavier rain strikes more',()=>{
 assert.equal(lightningRate('overcast',1),0);assert.equal(lightningRate('scattered',0),0);
 assert.ok(lightningRate('storm',1)>lightningRate('storm',.78)&&lightningRate('storm',.78)>0);
 assert.ok(lightningRate('storm',1)<=LIGHTNING.perMinute/60+1e-9);
});

test('a strike is one channel from the cloud base to the ground, with forks',()=>{
 const top=new T.Vector3(0,750,-5000),ground=new T.Vector3(120,0,-5000),segments=growStrike(top,ground,1,seeded());
 assert.ok(segments.length>16,`${segments.length} segments`);
 assert.ok(segments[0].a.distanceTo(top)<1e-6,'starts in the cloud');
 assert.ok(segments.some(s=>s.b.distanceTo(ground)<1e-6),'reaches the ground');
 assert.ok(segments.some(s=>s.fade<1),'dimmer forks');
});

test('return strokes stutter and fade; the sky\'s flash is one smooth pulse',()=>{
 const strokes=[{at:0,dur:.05,amp:1},{at:.12,dur:.05,amp:.62}];
 assert.equal(strokeEnvelope(strokes,-.01),0);assert.equal(strokeEnvelope(strokes,.08),0,'dark between strokes');
 assert.ok(strokeEnvelope(strokes,.125)<=.62&&strokeEnvelope(strokes,.125)>0);
 assert.equal(flashEnvelope(0,.17,.08),1,'held through the strokes');
 assert.ok(flashEnvelope(0,.17,.5)<.2&&flashEnvelope(0,.17,.5)>0,'then falls');
});

test('a strike draws its bolt, and the flash lights the sky and scene only while the main view draws',()=>{
 const uniforms={lightningFlash:{value:new T.Vector4()},lightningDir:{value:new T.Vector3()}},fill=new T.HemisphereLight(0xffffff,0x000000,1.2),scene=new T.Scene();
 const lightning=createLightning({uniforms,fill,scene},seeded(3)),camera=new T.PerspectiveCamera(50,16/9,.1,4000);
 const thunder:number[]=[];lightning.onThunder=gain=>thunder.push(gain);
 lightning.strike(camera,700,0);lightning.update(.01,camera,0,700,0,.0003);
 assert.ok((lightning.mesh.geometry as T.InstancedBufferGeometry).instanceCount>16&&lightning.mesh.visible);
 assert.ok(lightning.flash>0);
 let during=0,fillDuring=0;
 lightning.lit(()=>{during=uniforms.lightningFlash.value.x;fillDuring=fill.intensity;});
 assert.ok(during>0&&fillDuring>1.2);
 assert.equal(uniforms.lightningFlash.value.x,0,'nothing else drawn (the water probe) catches it');assert.equal(fill.intensity,1.2);
 for(let t=0;t<30;t+=.1)lightning.update(.1,camera,0,700,0,.0003);
 assert.equal(thunder.length,1,'its thunder, at the speed of sound');
 assert.equal(lightning.bolts,0);assert.equal(lightning.mesh.visible,false);
});
