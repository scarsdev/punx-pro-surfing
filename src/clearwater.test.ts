import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {clearwaterSpectrum,CLEARWATER_PATCH,defaultWaterModel,waterModelChosen,waterModelFromQuery} from './clearwater-spectrum';
import {createClearwaterDetail,createClearwaterUniforms} from './clearwater-detail';
import {createReefUniforms} from './reef-optics';
import {createWater,createSky,createLightingUniforms} from './water';
import {createClearwaterGlare,clearwaterGlareVisibility} from './clearwater-glare';

test('B is opt-in and independent of water art and graphics selection',()=>{
 for(const q of ['','water=5','graphics=4','waterModel=invalid','waterModel=a'])assert.equal(waterModelFromQuery(new URLSearchParams(q)),'a');
 assert.equal(waterModelFromQuery(new URLSearchParams('water=1&graphics=4&waterModel=b')),'b');
 assert.equal(waterModelFromQuery(new URLSearchParams('waterModel=c')),'c');
 // No choice in the URL: the caller's default (C with the realistic coast).
 assert.equal(waterModelFromQuery(new URLSearchParams('water=5'),'c'),'c');assert.equal(waterModelFromQuery(new URLSearchParams('waterModel=a'),'c'),'a');
 assert.equal(waterModelChosen(new URLSearchParams('')),false);assert.equal(waterModelChosen(new URLSearchParams('waterModel=b')),true);
 assert.equal(defaultWaterModel('real'),'c');for(const s of ['toon','photo','3d'])assert.equal(defaultWaterModel(s),'a');
});
test('spectrum is deterministic, conjugate paired, finite and has the intended slope energy',()=>{
 const n=32,a=clearwaterSpectrum(n);assert.deepEqual(a,clearwaterSpectrum(n));let energy=0;
 for(let z=0;z<n;z++)for(let x=0;x<n;x++){
  const i=(z*n+x)*4,j=(((n-z)%n)*n+(n-x)%n)*4;
  for(let c=0;c<4;c++)assert.ok(Number.isFinite(a[i+c]));
  assert.equal(a[i+2],a[j]);assert.equal(a[i+3],-a[j+1]);
  const k2=((x<n/2?x:x-n)**2+(z<n/2?z:z-n)**2)*(2*Math.PI/CLEARWATER_PATCH)**2;
  energy+=2*k2*(a[i]**2+a[i+1]**2);
 }
 assert.ok(Math.abs(Math.sqrt(energy)-.078)<1e-7);
 assert.throws(()=>clearwaterSpectrum(30),/power of two/);
});
test('A allocates no simulation and an unsupported B falls back without touching renderer state',()=>{
 let caps=0,removed=0;
 const renderer={domElement:{addEventListener(){},removeEventListener(){removed++;}},getContext:()=>({isContextLost:()=>false}),extensions:{has(){caps++;return false;}}} as unknown as T.WebGLRenderer;
 const u=createClearwaterUniforms(),reef=createReefUniforms(),original=u.cwSurface.value;
 const detail=createClearwaterDetail(renderer,u,reef,{value:new T.Vector3(0,1,0)},{value:new T.Vector2()});
 detail.prepare(0,new T.PerspectiveCamera());assert.equal(caps,0);assert.equal(detail.diagnostics.targets,0);
 detail.setModel('b');detail.prepare(0,new T.PerspectiveCamera());assert.equal(detail.diagnostics.state,'fallback');assert.equal(u.cwEnabled.value,0);assert.equal(u.cwSurface.value,original);
 detail.prepare(1,new T.PerspectiveCamera());assert.equal(caps,1);
 detail.setModel('a');assert.equal(detail.diagnostics.state,'original');assert.equal(detail.diagnostics.error,'');
 detail.dispose();detail.dispose();assert.equal(removed,1);reef.reefMap.value.dispose();
});
test('candidate is shared optical state; material and gameplay style remain unchanged when switching',()=>{
 const lighting=createLightingUniforms(),u=createClearwaterUniforms();
 const a=createWater(lighting),b=createWater(lighting,u),ocean=createWater(lighting,u);
 assert.equal(a.surfaceStyle.value,b.surfaceStyle.value);assert.equal(a.material.transmission,b.material.transmission);
 const compile=(water:ReturnType<typeof createWater>)=>{
  const shader={uniforms:T.UniformsUtils.clone(T.ShaderLib.physical.uniforms),vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader};
  water.material.onBeforeCompile(shader as never,{} as T.WebGLRenderer);return shader;
 };
 const sa=compile(a),sb=compile(b),so=compile(ocean);
 assert.ok(!sa.fragmentShader.includes('cwHighlight'));
 const body=(source:string)=>source.slice(source.indexOf('   vec3 reflected=skyRadiance'),source.indexOf('   #ifdef USE_TRANSMISSION',source.indexOf('   vec3 reflected=skyRadiance'))).trim();
 const originalBody=body(sa.fragmentShader).replace('vec3 opticalWater=','opticalWater=');
 assert.ok(sb.fragmentShader.includes(originalBody),'B must retain the entire original A colour calculation unchanged');
 assert.ok(sb.fragmentShader.indexOf('uniform vec4 reefShape')<sb.fragmentShader.indexOf('vec3 cwWater('),'reef declarations must precede the B light transport function');
 assert.ok(!sb.fragmentShader.includes('const float PI='),'avoid Three shader macro collisions');
 assert.ok(sb.fragmentShader.includes('cwNormal(N,waterWorld,cwCoord,cwMicro.xy)'));
 assert.ok(sb.vertexShader.includes('vSurfaceDistance=surfaceDistance;'));
 assert.ok(!sb.fragmentShader.includes('vec2 cwCoord=vec2(waterWorld.x,waterWorld.z+waterWorld.y)'),'the projected mapping folds on a steep face');
 assert.equal(sb.uniforms.cwEnabled,so.uniforms.cwEnabled);assert.equal(sb.uniforms.cwEnabled,u.cwEnabled);
 assert.equal(sb.uniforms.cwEnabled.value,0);u.cwEnabled.value=1;assert.equal(so.uniforms.cwEnabled.value,1);
 const sky=createSky(lighting,u);assert.equal(sky.material.uniforms.cwSkyEnabled,u.cwEnabled);
 sky.geometry.dispose();sky.material.dispose();
 assert.equal(b.surfaceStyle.value,1);assert.equal(b.material.transmission,0);
 for(const water of [a,b,ocean]){water.material.dispose();water.reef.reefMap.value.dispose();}u.cwSurface.value.dispose();
});

test('B glare allocates lazily, restores renderer state after failure and releases on A',()=>{
 let target:T.WebGLRenderTarget|null=null,draws=0,clearAlpha=.7,scissorTest=true,removed=0;
 let observedDepth:T.Texture|null=null;
 const view=new T.Vector4(1,2,640,360),scissor=new T.Vector4(3,4,500,300),clear=new T.Color(.1,.2,.3);
 const renderer={
  domElement:{addEventListener(){},removeEventListener(){removed++;}},autoClear:false,
  // (getPixelRatio: the filmed views' grain is sized in screen points, cine-lens.ts, Oct 14.)
  getDrawingBufferSize:(v:T.Vector2)=>v.set(640,360),getPixelRatio:()=>1,getRenderTarget:()=>target,
  setRenderTarget:(value:T.WebGLRenderTarget|null)=>{target=value;},getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,
  getViewport:(v:T.Vector4)=>v.copy(view),setViewport:(v:T.Vector4)=>view.copy(v),
  getScissor:(v:T.Vector4)=>v.copy(scissor),setScissor:(v:T.Vector4)=>scissor.copy(v),
  getScissorTest:()=>scissorTest,setScissorTest:(v:boolean)=>{scissorTest=v;},
  getClearAlpha:()=>clearAlpha,getClearColor:(c:T.Color)=>c.copy(clear),
  setClearColor:(c:T.Color,alpha:number)=>{clear.copy(c);clearAlpha=alpha;},render:(mesh:T.Mesh)=>{draws++;observedDepth=(mesh.material as T.ShaderMaterial).uniforms.tDepth.value;}
 } as unknown as T.WebGLRenderer;
 const glare=createClearwaterGlare(renderer,new T.PerspectiveCamera(50,1,.1,1000));
 let sceneDraws=0;glare.render(()=>{sceneDraws++;},false);assert.equal(sceneDraws,1);assert.equal(glare.diagnostics.targets,0);assert.equal(draws,0);
 let disposals=0;
 assert.throws(()=>glare.render(()=>{
  assert.equal(target!.texture.type,T.HalfFloatType);assert.ok(target!.depthTexture instanceof T.DepthTexture);target!.addEventListener('dispose',()=>{disposals++;});
  throw new Error('scene render failed');
 },true),/scene render failed/);
 assert.equal(target,null);assert.equal(renderer.autoClear,false);assert.equal(scissorTest,true);assert.equal(clearAlpha,.7);
 glare.render(()=>{sceneDraws++;},true);assert.equal(draws,3);assert.equal(glare.diagnostics.passes,3);
 const nestedDepth=new T.DepthTexture(640,360);let lensActive=false;
 glare.render(()=>{lensActive=true;},true,()=>lensActive?nestedDepth:undefined);
 assert.equal(observedDepth,nestedDepth,'use the current air-lens depth after it renders');
 nestedDepth.dispose();
 glare.render(()=>{},false);assert.equal(disposals,1);assert.equal(glare.diagnostics.targets,0);
 glare.dispose();glare.dispose();assert.equal(removed,1);
});

// A bright wave six metres behind a rider must not bleach the foreground.
// Nearby samples on the same water sheet can still form a continuous glow.
test('glare rejects background highlights in view-space metres and retains same-surface light',()=>{
 assert.equal(clearwaterGlareVisibility(8,14),0);
 assert.equal(clearwaterGlareVisibility(8,8),1);
 assert.equal(clearwaterGlareVisibility(8,8.04),1);
 assert.equal(clearwaterGlareVisibility(8,4),1);
 assert.equal(clearwaterGlareVisibility(150,160),0);
 assert.ok(Math.abs(clearwaterGlareVisibility(8,8.12)-.5)<1e-10);
});
test('Lowers: its cobble bed is the photo of the stones on its beach, under grey-green coastal water',async()=>{
 const {existsSync}=await import('node:fs');const {clearwaterWaterGLSL}=await import('./clearwater-optics');const {REAL_COASTS}=await import('./real-coast');
 // (The user, Oct 2026: the shaded boulder circles looked bad; the water "far too tropical", should be grey/green/blue.)
 assert.ok(existsSync(new URL('../public/assets/water/cobble-bed.jpg',import.meta.url)));
 assert.match(clearwaterWaterGLSL,/cwCobbleBed\(hit\.xz/);assert.doesNotMatch(clearwaterWaterGLSL,/seabedBoulders\(hit/);
 assert.ok((REAL_COASTS.lowers?.coastal??0)>0);
 for(const id of ['pipeline','temae','snapper','beran'] as const)assert.equal(REAL_COASTS[id]?.coastal,undefined,id);
});
