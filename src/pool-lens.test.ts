import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as T from 'three';
import {CINE_LENS,CINE_LENS_GLSL,advanceCineLens,createCineLens} from './cine-lens';
import {POOL_DOF_GATHER,POOL_DOF_PREFILTER,POOL_LENS,POOL_LENS_GLSL,advancePoolLens,holdPoolLens,poolBlurAmount,poolBlurFrom,poolFilmedGrain} from './pool-lens';
import {createClearwaterGlare} from './clearwater-glare';

const glareSource=readFileSync(new URL('./clearwater-glare.ts',import.meta.url),'utf8');

// The user (Nov 5 2026): "can we also add a very strong DOF blur and grain to the wave pool stage as the trees and
// building are very close and pixelated - this might help hide the shortcomings in our games tree models etc".
const blur=(depth:number,focus:number)=>poolBlurAmount(depth,poolBlurFrom(focus));

test('the rider, his board and the wave round him stay sharp at any camera distance; so does all in front of him',()=>{
 for(const focus of [1,8,14,25,40,70]){
  const f=Math.max(focus,POOL_LENS.minFocus);
  for(const depth of [.5,2,f*.5,f-3,f,f+3])assert.equal(blur(depth,focus),0,`${depth} m with the rider ${focus} m off`);
 }
});

test("POV's eye is on the rider: the board under him and the wave ahead stay sharp, the land still melts",()=>{
 for(const depth of [1,4,10,16])assert.equal(blur(depth,.8),0,`${depth} m ahead`);
 assert.ok(blur(60,.8)>.9,'the land 60 m off');
});

test('the land behind him, 30-80 m off, melts into a heavy blur, and the farther the more',()=>{
 for(const focus of [8,14,25,40]){
  assert.ok(blur(focus+30,focus)>=.6,`30 m behind a rider ${focus} m off: ${blur(focus+30,focus).toFixed(2)}`);
  assert.ok(blur(focus+60,focus)>=.9,`60 m behind a rider ${focus} m off: ${blur(focus+60,focus).toFixed(2)}`);
  assert.equal(blur(5000,focus),1,'the far fields and the sky');
  let last=0;for(let d=focus;d<focus+400;d+=2){const b=blur(d,focus);assert.ok(b>=last&&b<=1);last=b;}
 }
 assert.ok(POOL_LENS.radius>=.02&&POOL_LENS.radius<=.027,'strong, a long lens\'s blur, but a third short of the .035 the user found a tad too much');
});

test('the lens eases in at the wave pool and out away from it, holds while paused, and minds the Film Grain and Depth Of Field switches',()=>{
 const lens=createCineLens();
 assert.deepEqual({dof:lens.dof,grainAll:lens.grainAll},{dof:0,grainAll:0},'off to begin with: every other break unchanged');
 for(let n=0;n<120;n++)advancePoolLens(lens,true,30,1/60);
 assert.ok(lens.dof>.99&&Math.abs(lens.grainAll-POOL_LENS.grain)<.002,'eased all the way in');
 assert.equal(lens.dofFrom,poolBlurFrom(30));
 const before={...lens};advancePoolLens(lens,false,30,0);assert.deepEqual(lens,before,'paused: no change');
 advancePoolLens(lens,false,30,1/60);assert.ok(lens.dof<1&&lens.dof>.9,'eases out, no pop');
 for(let n=0;n<240;n++)advancePoolLens(lens,false,30,1/60);assert.deepEqual({dof:lens.dof,grainAll:lens.grainAll},{dof:0,grainAll:0},'all the way off');
 const noGrain=createCineLens(),noDof=createCineLens();
 for(let n=0;n<120;n++){advancePoolLens(noGrain,true,30,1/60,false,true);advancePoolLens(noDof,true,30,1/60,true,false);}
 assert.ok(noGrain.grainAll===0&&noGrain.dof>.99);assert.ok(noDof.dof===0&&Math.abs(noDof.grainAll-POOL_LENS.grain)<.005);
 // A replay's frame takes it at once.
 const replay=holdPoolLens(createCineLens(),20);assert.deepEqual({dof:replay.dof,grainAll:replay.grainAll,dofFrom:replay.dofFrom},{dof:1,grainAll:POOL_LENS.grain,dofFrom:poolBlurFrom(20)});
 // It leaves the filmed views' own lens alone.
 const filmed=createCineLens();for(let n=0;n<120;n++){advanceCineLens(filmed,true,1/60);advancePoolLens(filmed,true,30,1/60);}
 assert.ok(Math.abs(filmed.vignette-CINE_LENS.vignette)<.01&&Math.abs(filmed.grain-CINE_LENS.grain)<.01&&Math.abs(filmed.soften-CINE_LENS.soften)<.02);
});

test('the grain sits over the whole frame at the wave pool, one even weight at every camera, and on the background only elsewhere',()=>{
 const filmed=Object.assign(createCineLens(),{grain:CINE_LENS.grain});
 assert.equal(poolFilmedGrain(filmed),CINE_LENS.grain,'every other break: the filmed views\' grain as is');
 let last=Infinity;for(let k=0;k<=10;k++){filmed.grainAll=POOL_LENS.grain*k/10;const g=poolFilmedGrain(filmed);assert.ok(g<=last+1e-9);last=g;}
 assert.ok(Math.abs(last-Math.min(CINE_LENS.grain,POOL_LENS.grain))<1e-9,'at the pool, no heavier than its own: eased down with it, no pop');
 assert.equal(poolFilmedGrain(Object.assign(createCineLens(),{grainAll:POOL_LENS.grain})),0,'no filmed grain of its own: none added');
 assert.match(glareSource,/cineGrain\.value=lens\?poolFilmedGrain\(lens\):0/);
 assert.match(CINE_LENS_GLSL,/max\(cineGrain\*cineBackground\(depth\),cineGrainAll\)/);
 assert.ok(POOL_LENS.grain>=.06&&POOL_LENS.grain<=.09&&POOL_LENS.grain<CINE_LENS.grain,'visible over the whole frame, a third under the .12 the user found a tad too much');
});

test('the blur never takes colour from the sharp rider, and the near land keeps its smaller blur',()=>{
 assert.match(POOL_DOF_PREFILTER,/float w=a\//,'sharp pixels (a = 0) left out of the colour');
 assert.match(POOL_DOF_PREFILTER,/1\.\+dot\(c,/,'glints weighed down: no flashing discs');
 assert.match(POOL_DOF_GATHER,/min\(s\.a,centre\.a\)/,'no wider than the blur where it lands');
 assert.match(POOL_DOF_GATHER,/2\.39996323/,'golden-angle spiral');
 assert.match(POOL_LENS_GLSL,/if\(cineDof<=0\.\)return c;/,'off: the picture untouched');
});

test('the glare pass runs the lens\'s two quarter-resolution passes only while it is on, and lets them go after',()=>{
 let target:T.WebGLRenderTarget|null=null,draws=0;const sizes:string[]=[];
 const renderer={
  domElement:{addEventListener(){},removeEventListener(){}},autoClear:true,
  getDrawingBufferSize:(v:T.Vector2)=>v.set(640,360),getPixelRatio:()=>1,getRenderTarget:()=>target,
  setRenderTarget:(value:T.WebGLRenderTarget|null)=>{target=value;},getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,
  getViewport:(v:T.Vector4)=>v,setViewport(){},getScissor:(v:T.Vector4)=>v,setScissor(){},getScissorTest:()=>false,setScissorTest(){},
  getClearAlpha:()=>1,getClearColor:(c:T.Color)=>c,setClearColor(){},render:()=>{draws++;sizes.push(target?`${target.width}x${target.height}`:'screen');}
 } as unknown as T.WebGLRenderer;
 const glare=createClearwaterGlare(renderer,new T.PerspectiveCamera(50,1,.1,1000));
 const lens=createCineLens();
 glare.render(()=>{},false,undefined,lens);assert.equal(draws,0,'nothing on: the pass stands down');
 holdPoolLens(lens,20);draws=0;sizes.length=0;
 glare.render(()=>{},false,undefined,lens);
 assert.equal(draws,5);assert.deepEqual(sizes.slice(0,2),['160x90','160x90'],'prefilter and gather, a quarter of the frame');
 assert.equal(glare.diagnostics.targets,5);
 lens.dof=0;draws=0;glare.render(()=>{},true,undefined,lens);assert.equal(draws,3,'grain alone: no blur passes');
 assert.equal(glare.diagnostics.targets,3,'its targets let go');
 glare.dispose();
});
