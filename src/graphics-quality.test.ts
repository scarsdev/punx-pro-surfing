import test from 'node:test';
import assert from 'node:assert/strict';
import {AUTO_RESOLUTION,GRAPHICS_DEFAULT,GRAPHICS_STORAGE,GRAPHICS_TIERS,createAutoResolution,createGraphicsQuality,readGraphicsQuality,saveGraphicsQuality} from './graphics-quality';

test('lower settings never draw more, or run more passes, than higher ones',()=>{
 const {low,medium,high}=GRAPHICS_TIERS;
 for(const [lo,hi] of [[low,medium],[medium,high]]){
  assert.ok(lo.pixelRatio<=hi.pixelRatio&&lo.transmission<=hi.transmission);
  assert.ok(lo.screenRefraction||!hi.screenRefraction,'never a second scene draw below a setting that skips it');
  assert.ok(!lo.softParticles||hi.softParticles);assert.ok(!lo.liveReflections||hi.liveReflections);assert.ok(!lo.roughDiffuse||hi.roughDiffuse);assert.ok(!lo.coastGi||hi.coastGi);assert.ok(!lo.deepSets||hi.deepSets);
  assert.ok(lo.backFaces<=hi.backFaces);assert.ok(lo.underwaterLife<=hi.underwaterLife);
 }
 assert.deepEqual(high,{pixelRatio:1.5,screenRefraction:true,transmission:1,softParticles:true,liveReflections:true,roughDiffuse:true,coastGi:true,deepSets:true,backFaces:1,underwaterLife:1},'HIGH: full density, every effect');
 assert.ok(high.screenRefraction&&medium.screenRefraction&&low.screenRefraction,'every setting draws the scene once (the owner compared HIGH both ways)');
});

test('the choice is remembered; ?quality= overrides it for one visit; the default otherwise',()=>{
 const store=new Map<string,string>(),storage={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>void store.set(k,v)};
 assert.equal(readGraphicsQuality(storage,new URLSearchParams()),GRAPHICS_DEFAULT);
 saveGraphicsQuality(storage,'low');assert.equal(store.get(GRAPHICS_STORAGE),'low');
 assert.equal(readGraphicsQuality(storage,new URLSearchParams()),'low');
 assert.equal(readGraphicsQuality(storage,new URLSearchParams('quality=high')),'high');
 assert.equal(readGraphicsQuality(storage,new URLSearchParams('quality=ultra')),'low','unknown values are ignored');
 assert.equal(readGraphicsQuality(undefined,new URLSearchParams()),GRAPHICS_DEFAULT);
});

/** Runs AUTO for `seconds` of frames whose interval and busy time follow from its ratio. */
function run(auto:ReturnType<typeof createAutoResolution>,seconds:number,cost:(ratio:number,lowPasses:boolean)=>{interval:number;busy:number},t0=0){
 let t=t0;const end=t0+seconds*1000;
 while(t<end){const {interval,busy}=cost(auto.ratio,auto.lowPasses);t+=interval;auto.frame(t,busy);}
 return t;
}
const vsync=(ms:number)=>Math.ceil(ms/(1000/60)-1e-9)*(1000/60); // a 60 Hz screen

test('AUTO lowers the pixel ratio while the GPU is behind, and settles where it keeps 60 fps',()=>{
 const auto=createAutoResolution(.75,()=>1.5,1.5);
 // GPU time grows with pixels: 30 ms at ratio 1.5 (3 ms fixed + 12 ms per unit of ratio squared).
 run(auto,30,r=>{const gpu=3+12*r*r;return {interval:vsync(gpu),busy:gpu*.9};});
 assert.ok(auto.ratio<1.1&&auto.ratio>=.75,`settled at ${auto.ratio}`);
 assert.ok(3+12*auto.ratio**2<=1000/60*AUTO_RESOLUTION.slow,'fast enough');
});

test('AUTO goes back up when frames have room to spare',()=>{
 const auto=createAutoResolution(.75,()=>1.5,.75);
 run(auto,30,r=>({interval:vsync(4+2*r),busy:4+2*r}));
 assert.equal(auto.ratio,1.5);
});

test('when the CPU sets the pace, AUTO undoes a lowering that did not help instead of blurring the game',()=>{
 const auto=createAutoResolution(.75,()=>1.5,1.5);
 run(auto,15,()=>({interval:28,busy:27})); // 28 ms whatever the ratio
 assert.ok(auto.ratio>=1.5*(1-AUTO_RESOLUTION.step)-1e-9,`ratio ${auto.ratio}`);
});

test('a weak machine at a few fps is judged too, and far behind goes straight to the floor and LOW\'s passes',()=>{
 const auto=createAutoResolution(.75,()=>1.5,1.5);
 // 300 ms frames at ratio 1.5 (about 3 fps), GPU-bound: before, frames over 250 ms were skipped and AUTO never moved.
 const gpu=(r:number,low:boolean)=>(low?.8:1)*(4+130*r*r);
 run(auto,3,(r,low)=>({interval:vsync(gpu(r,low)),busy:gpu(r,low)*.9}));
 assert.equal(auto.ratio,.75,'one move to the lowest ratio, not ~11 s of 12% steps');
 assert.equal(auto.lowPasses,true);
});

test('still slow at the lowest ratio, AUTO takes LOW\'s passes; with room to spare it brings them back first',()=>{
 const auto=createAutoResolution(.75,()=>1.5,.75);
 run(auto,6,(_,low)=>({interval:vsync(low?15:22),busy:low?15:22}));
 assert.equal(auto.lowPasses,true,'22 ms with MEDIUM\'s passes, 15 ms with LOW\'s');
 assert.equal(auto.ratio,.75);
 const quick=createAutoResolution(.75,()=>1.5,.75);let t=run(quick,6,(_,low)=>({interval:vsync(low?15:22),busy:low?15:22}));
 t=run(quick,4,()=>({interval:vsync(6),busy:6}),t);
 assert.equal(quick.lowPasses,false,'passes first');
 run(quick,30,()=>({interval:vsync(6),busy:6}),t);
 assert.equal(quick.ratio,1.5,'then the pixel ratio');
});

test('a far-behind drop that did not help (the CPU sets the pace) is undone, passes and all',()=>{
 const auto=createAutoResolution(.75,()=>1.5,1.5);
 run(auto,8,()=>({interval:80,busy:78})); // 80 ms whatever AUTO does
 assert.equal(auto.ratio,1.5);assert.equal(auto.lowPasses,false);
});

test('under AUTO the tier follows: LOW\'s passes when it drops them, MEDIUM\'s otherwise',()=>{
 const g=createGraphicsQuality('auto',()=>2);
 assert.equal(g.tier.softParticles,true);
 let t=0;for(let i=0;i<40;i++){t+=300;if(g.frame(t,290))break;}
 assert.equal(g.tier.softParticles,false);assert.equal(g.tier.liveReflections,false);assert.equal(g.pixelRatio(),GRAPHICS_TIERS.low.pixelRatio);
});

test('AUTO stays within what the screen shows, and skips pauses and hidden-tab gaps',()=>{
 let screen=1;const auto=createAutoResolution(.75,()=>Math.min(1.5,screen),1);
 let t=run(auto,10,()=>({interval:5,busy:3}));
 assert.equal(auto.ratio,1,'a lower-density screen caps it');
 const before=auto.ratio;auto.frame(t+5000,3);auto.frame(t+5005,3);assert.equal(auto.ratio,before);
 screen=2;t=run(auto,10,()=>({interval:5,busy:3}),t+5005);
 assert.equal(auto.ratio,1.5);
});

test('the applied pixel ratio never exceeds the screen\'s; HIGH, MEDIUM and LOW are fixed',()=>{
 let screen=2;const g=createGraphicsQuality('high',()=>screen);
 assert.equal(g.pixelRatio(),1.5);screen=1;assert.equal(g.pixelRatio(),1);
 g.quality='low';assert.equal(g.pixelRatio(),.75);assert.equal(g.tier.softParticles,false);
 assert.equal(g.frame(100,40),false,'only AUTO adapts');
 g.quality='auto';assert.equal(g.tier.softParticles,true);assert.equal(g.tier.transmission,GRAPHICS_TIERS.medium.transmission);
});
