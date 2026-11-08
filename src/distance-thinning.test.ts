import test from 'node:test';
import assert from 'node:assert/strict';
import {DISTANCE_THINNING,keptShare,placementHash,thinScattered,type ScatteredPiece} from './distance-thinning';

const forest=(distance:number,n=20000):ScatteredPiece[]=>Array.from({length:n},(_,i)=>{
 const a=i*2.399963,r=distance+(i%97)*.37;return {x:Math.cos(a)*r,z:Math.sin(a)*r,width:6,height:10};});
const area=(list:{width:number;height:number}[])=>list.reduce((s,p)=>s+p.width*p.height,0);

test('every piece stays within reach of the surf',()=>{
 const near=forest(DISTANCE_THINNING.near*.9,500);
 assert.equal(thinScattered(near,p=>p,[0,0]).length,near.length);
 assert.ok(thinScattered(near,p=>p,[0,0]).every(k=>k.widen===1));
});

test('far off, fewer pieces cover as much ground, and none grows taller or past its aspect cap',()=>{
 const far=forest(DISTANCE_THINNING.near*3);
 const kept=thinScattered(far,p=>p,[0,0]);
 assert.ok(kept.length<far.length*.7,`thinned: ${kept.length} of ${far.length}`);
 const after=area(kept.map(({item,widen})=>({width:item.width*widen,height:item.height})));
 assert.ok(Math.abs(after/area(far)-1)<.03,`ground covered within 3%: ${(after/area(far)).toFixed(3)}`);
 for(const {item,widen} of kept)assert.ok(item.width*widen<=item.height*DISTANCE_THINNING.maxAspect+1e-9,'no blob wider than the cap');
});

test('never thinned past what widening can make up for',()=>{
 // (A crown already as wide as the cap allows is never thinned, however far.)
 assert.equal(keptShare(1e5,12.5,10),1);
 assert.ok(keptShare(1e5,6,10)>=6/12.5-1e-9);
 assert.ok(keptShare(DISTANCE_THINNING.near*2,6,10)<=.5+1e-9,'about half per doubling of distance');
});

test('the same pieces survive in any order, and off keeps them all',()=>{
 const far=forest(5000,3000),key=(p:ScatteredPiece)=>`${p.x},${p.z}`;
 const a=new Set(thinScattered(far,p=>p,[0,0]).map(k=>key(k.item)));
 const b=new Set(thinScattered([...far].reverse(),p=>p,[0,0]).map(k=>key(k.item)));
 assert.deepEqual([...a].sort(),[...b].sort());
 assert.equal(thinScattered(far,p=>p,[0,0],{...DISTANCE_THINNING,enabled:false}).length,far.length);
 const h=placementHash(12.34,-56.78);assert.ok(h>=0&&h<1);assert.equal(h,placementHash(12.34,-56.78));
});
