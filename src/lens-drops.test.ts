import test from 'node:test';
import assert from 'node:assert/strict';

// The drops' map is drawn on a canvas: enough of one for node, and a 16:9 screen.
const ctx={createImageData:(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},fillRect(){},drawImage(){},globalAlpha:1,fillStyle:''};
Object.assign(globalThis,{innerWidth:1600,innerHeight:900});
(globalThis as {document?:unknown}).document??={createElement:()=>({width:0,height:0,getContext:()=>ctx})};
const {createLensDrops,LENS_DROPS}=await import('./lens-drops');
const run=(drops:ReturnType<typeof createLensDrops>,seconds:number)=>{for(let t=0;t<seconds;t+=1/60)drops.update(1/60);};

test('like rain on a windshield: drops that touch run together into one, keeping their water',()=>{
 const drops=createLensDrops();drops.place(.5,.3,.008);drops.place(.508,.3,.008);
 drops.update(1/60);
 assert.equal(drops.drops.length,1,'gathered');
 assert.ok(Math.abs(drops.drops[0].r-Math.hypot(.008,.008))<.0005,'their water together');
});

test('a heavy drop runs down, sweeping up the drops in its path and leaving beads behind; small ones cling',()=>{
 const drops=createLensDrops();
 drops.place(.3,.1,.03);drops.place(.3,.45,.01);drops.place(1.2,.4,.012);
 const [runner,inPath,clinging]=drops.drops,start=runner.r;
 run(drops,1.2);
 assert.ok(runner.y>.2,`running down (${runner.y.toFixed(2)})`);
 assert.ok(drops.drops.some(d=>d!==runner&&Math.abs(d.x-runner.x)<.03&&d.y<runner.y),'left beads behind it');
 for(let t=0;t<3&&drops.drops.includes(inPath);t+=1/60)drops.update(1/60);
 assert.ok(!drops.drops.includes(inPath),'swept up the drop in its path');
 assert.ok(runner.y>.38&&runner.r<start+.004,'down to it, its water spent on the beads as it went');
 assert.ok(drops.drops.includes(clinging)&&Math.abs(clinging.y-.4)<.01,'a small one clings where it is');
});

test('a splash wets the glass; then it all runs off or dries and the lens is clear',()=>{
 const drops=createLensDrops();drops.splash(1,.5);
 assert.ok(drops.wet>.7&&drops.sheet>.9,'wet, a sheet washing down');
 run(drops,.5);assert.ok(drops.on&&drops.drops.length>10);
 run(drops,LENS_DROPS.longest+1);assert.equal(drops.drops.length,0);assert.equal(drops.on,false);assert.ok(drops.wet<.01);
});

test('water thrown at the lens lands when it gets there, not before',()=>{
 const drops=createLensDrops();drops.splash(1,0,2.5);
 run(drops,2.4);assert.equal(drops.on,false);assert.equal(drops.drops.length,0);assert.equal(drops.wet,0);
 run(drops,.2);assert.ok(drops.on&&drops.drops.length>10&&drops.wet>.5);
 drops.splash(1,0,1);drops.clear();run(drops,1.5);assert.equal(drops.drops.length,0,'a wiped lens forgets what was coming');
});

test('coming up out of the water: the water drains off down the picture, leaving drops behind its edge, then spray lands now and then',()=>{
 const drops=createLensDrops(),U=LENS_DROPS.surfaced;drops.surface();drops.update(0);
 assert.ok(drops.on&&drops.drain&&drops.sheet>.99&&drops.wet>.99,'wet through, draining');
 assert.ok(drops.drops.every(d=>d.age<0),'none showing yet: still under the water on the glass');
 run(drops,U.drainSeconds*.5);
 const showing=drops.drops.filter(d=>d.age>=0);
 assert.ok(showing.length>20,`left behind the edge (${showing.length})`);
 const edge=drops.sheetAt;assert.ok(showing.filter(d=>d.y>edge).length<=4,'only above the water still draining off (but for spray landing)');
 run(drops,U.drainSeconds*.6);assert.equal(drops.sheet,0);assert.equal(drops.drain,false,'drained');
 // (Spray still coming down off the wave lands on it now and then.)
 const before=drops.drops.length;let landed=0;
 for(let t=0;t<U.drizzleSeconds;t+=1/60){const n=drops.drops.length;drops.update(1/60);if(drops.drops.length>n)landed++;}
 assert.ok(landed>=2,`spray landing (${landed}, from ${before})`);
 drops.clear();run(drops,1);assert.equal(drops.drops.length,0,'a wiped lens: no more spray landing');
});
