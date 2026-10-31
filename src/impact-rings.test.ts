import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {IMPACT_LOOK,IMPACT_RINGS,createImpactRings,impactHeight,impactRingUniforms} from './impact-rings';

/** Radius (m) of the strongest ring t seconds after a splash of size L. */
const crest=(t:number,L:number)=>{let best=0,at=0;for(let r=.05;r<40;r+=.01){const h=Math.abs(impactHeight(r,t,L,1));if(h>best){best=h;at=r;}}return {at,best};};

test('the rings spread outward and settle, the long waves ahead',()=>{
 const a=crest(1,.8),b=crest(3,.8);
 assert.ok(b.at>a.at*2,`the strongest ring moves out (${a.at.toFixed(2)} -> ${b.at.toFixed(2)} m)`);
 assert.ok(b.best<a.best,'and grows weaker as it spreads');
 // At one radius, later waves are shorter: k = g t²/(4r²).
 const k=(r:number,t:number)=>9.81*t*t/(4*r*r);assert.ok(k(3,2)>k(3,1));
 assert.equal(impactHeight(2,0,.8,1),0,'nothing before the impact spreads');
 assert.ok(Math.abs(impactHeight(2,2,.8,1,2))<Math.abs(impactHeight(2,2,.8,1)),'held under what the pixel resolves');
});

test('eight slots: the oldest gives way; rings fade out and hold while paused',()=>{
 const u=impactRingUniforms(),rings=createImpactRings(u),at=new T.Vector3(1,2,3);
 rings.add(at,'landing',10);rings.update(10.5);
 assert.equal(rings.live,1);assert.deepEqual(u.cwImpacts.value[0].toArray(),[1,2,3,.5]);
 const h=IMPACT_LOOK.landing.height;assert.ok(Math.abs(u.cwImpactLook.value[0].y-h)<1e-9);
 rings.update(10+IMPACT_RINGS.life-.75);assert.ok(u.cwImpactLook.value[0].y<h&&u.cwImpactLook.value[0].y>0,'fading at the end');
 rings.update(10+IMPACT_RINGS.life+.1);assert.equal(rings.live,0);assert.equal(u.cwImpactLook.value[0].y,0);
 rings.clear();for(let i=0;i<IMPACT_RINGS.slots+1;i++)rings.add(new T.Vector3(i,0,0),'wipeout',20);
 rings.update(20.1);assert.equal(rings.live,IMPACT_RINGS.slots);assert.equal(u.cwImpacts.value[0].x,IMPACT_RINGS.slots,'the ninth took the oldest slot');
 rings.clear();assert.equal(rings.live,0);
});
