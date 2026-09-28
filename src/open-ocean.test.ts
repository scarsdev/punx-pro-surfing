import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {OCEAN_BANDS,openOceanSpectrum,distantOceanFromQuery} from './open-ocean-spectrum';
import {createOpenOcean,createOpenOceanUniforms} from './open-ocean';
import {createClearwaterUniforms} from './clearwater-detail';
import {createWater,createLightingUniforms} from './water';
import {DEFAULT_OCEAN_TUNING,oceanTuningFromQuery,writeOceanTuning,sanitizeOceanTuning} from './open-ocean-settings';

test('distant ocean is explicit opt-in, independent of water art and controls',()=>{
 for(const q of ['','water=5&waterModel=b&controls=flow','ocean=invalid'])assert.equal(distantOceanFromQuery(new URLSearchParams(q)),'current');
 assert.equal(distantOceanFromQuery(new URLSearchParams('ocean=spectral')),'spectral');
});
test('all spectral bands are finite, conjugate paired, deterministic and band limited',()=>{
 const n=128;
 for(let band=0;band<3;band++){
  const a=openOceanSpectrum(band,4,-3,n),b=OCEAN_BANDS[band];assert.deepEqual(a,openOceanSpectrum(band,4,-3,n));
  let energy=0;
  for(let z=0;z<n;z++)for(let x=0;x<n;x++){
   const i=(z*n+x)*4,j=(((n-z)%n)*n+(n-x)%n)*4;
   for(let c=0;c<4;c++)assert.ok(Number.isFinite(a[i+c]));
   assert.equal(a[i+2],a[j]);assert.equal(a[i+3],-a[j+1]);
   const k=Math.hypot(x<n/2?x:x-n,z<n/2?z:z-n)*2*Math.PI/b.length;
   const e=a[i]**2+a[i+1]**2;energy+=e;
   if(k<b.min||k>=b.max||x===n/2||z===n/2)assert.equal(e,0);
  }
  assert.ok(energy>0&&energy<1,'bounded height energy');
 }
 assert.throws(()=>openOceanSpectrum(0,1,0,30),/power of two/);
 assert.throws(()=>openOceanSpectrum(0,NaN,0),/Invalid/);
});
test('calm retains swell and wind changes the short-wave spectrum',()=>{
 const energy=(a:Float32Array)=>a.reduce((n,v,i)=>i%4<2?n+v*v:n,0);
 assert.ok(energy(openOceanSpectrum(0,0,0))>0);
 assert.ok(energy(openOceanSpectrum(2,0,0))<energy(openOceanSpectrum(2,8,0)));
 assert.notDeepEqual(openOceanSpectrum(1,5,0),openOceanSpectrum(1,0,5));
});
test('ocean tuning round trips without changing gameplay query parameters and bounds invalid values',()=>{
 const q=new URLSearchParams('break=desert-point&controls=flow');
 const tuning={...DEFAULT_OCEAN_TUNING,followWeather:false,windSpeed:12,windDirection:80,swell:1.5,fetch:150,detail:.7,gusts:1.2};
 writeOceanTuning(q,tuning);assert.deepEqual(oceanTuningFromQuery(q),tuning);
 assert.equal(q.get('break'),'desert-point');assert.equal(q.get('controls'),'flow');
 writeOceanTuning(q,{...DEFAULT_OCEAN_TUNING});assert.equal(q.toString(),'break=desert-point&controls=flow');
 const safe=sanitizeOceanTuning({windSpeed:NaN,swell:-1,fetch:Infinity,detail:90});
 assert.equal(safe.windSpeed,10);assert.equal(safe.swell,0);assert.equal(safe.fetch,40);assert.equal(safe.detail,2);
});
test('swell and fetch dials alter energy and zero wind plus zero swell is still',()=>{
 const n=128,base={...DEFAULT_OCEAN_TUNING};
 const energy=(a:Float32Array)=>a.reduce((sum,v,i)=>i%4<2?sum+v*v:sum,0);
 const a=energy(openOceanSpectrum(0,0,0,n,base));
 assert.ok(Math.abs(energy(openOceanSpectrum(0,0,0,n,{...base,swell:2}))/a-4)<1e-6);
 assert.equal(energy(openOceanSpectrum(0,0,0,n,{...base,swell:0})),0);
 assert.notDeepEqual(openOceanSpectrum(0,10,0,n,base),openOceanSpectrum(0,10,0,n,{...base,fetch:150}));
 assert.notDeepEqual(openOceanSpectrum(0,0,0,n,base),openOceanSpectrum(0,0,0,n,{...base,swellDirection:180}));
 for(let band=0;band<3;band++)for(const value of openOceanSpectrum(band,25,0,n,{...base,swell:2,fetch:300}))assert.ok(Number.isFinite(value));
});
test('only the ocean shader is extended; wave materials retain the original program',()=>{
 const light=createLightingUniforms(),cw=createClearwaterUniforms(),oo=createOpenOceanUniforms();
 const wave=createWater(light,cw),ocean=createWater(light,cw,oo);
 const compile=(w:ReturnType<typeof createWater>)=>{const s={uniforms:{},vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader};w.material.onBeforeCompile(s as never,{} as T.WebGLRenderer);return s;};
 const a=compile(wave),b=compile(ocean);
 assert.ok(!a.vertexShader.includes('ooMask'));assert.ok(!a.fragmentShader.includes('ooDetail'));
 assert.ok(b.vertexShader.includes('ooBoundary-p.y'));assert.ok(b.fragmentShader.includes('smoothstep(12.,28.,-bed)'));
 assert.notEqual(wave.material.customProgramCacheKey(),ocean.material.customProgramCacheKey());
 assert.equal(ocean.material.transmission,0);
 for(const w of [wave,ocean]){w.material.dispose();w.reef.reefMap.value.dispose();}cw.cwSurface.value.dispose();oo.ooLong.value.dispose();
});
test('simulation reuses paused frames, restores render state and releases targets on revert',()=>{
 let target:T.WebGLRenderTarget|null=null,draws=0,lost=false,removed=0,disposed=0,fail=false;
 const seen=new Set<T.WebGLRenderTarget>();
 const viewport=new T.Vector4(1,2,640,360),scissor=new T.Vector4(3,4,500,300),color=new T.Color(.1,.2,.3);
 let scissorTest=true,alpha=.4;
 const renderer={domElement:{addEventListener(){},removeEventListener(){removed++;}},extensions:{has:()=>true},capabilities:{getMaxAnisotropy:()=>8},getContext:()=>({isContextLost:()=>lost}),
  autoClear:false,toneMapping:T.ACESFilmicToneMapping,xr:{enabled:true},debug:{onShaderError:undefined},
  getRenderTarget:()=>target,setRenderTarget:(v:T.WebGLRenderTarget|null)=>{target=v;if(v&&!seen.has(v)){seen.add(v);v.addEventListener('dispose',()=>disposed++);}},getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,
  getViewport:(v:T.Vector4)=>v.copy(viewport),setViewport:(v:T.Vector4)=>viewport.copy(v),getScissor:(v:T.Vector4)=>v.copy(scissor),setScissor:(v:T.Vector4)=>scissor.copy(v),getScissorTest:()=>scissorTest,setScissorTest:(v:boolean)=>{scissorTest=v;},
  getClearColor:(v:T.Color)=>v.copy(color),getClearAlpha:()=>alpha,setClearColor:(v:T.Color,a:number)=>{color.copy(v);alpha=a;},render(){if(fail)throw Error('test draw failure');draws++;}
 } as unknown as T.WebGLRenderer;
 const u=createOpenOceanUniforms(),o=createOpenOcean(renderer,u),wind=new T.Vector2(4,2);
 o.prepare(5,wind);assert.equal(draws,0);o.setChoice('spectral');o.prepare(5,wind);
 assert.equal(draws,48);assert.equal(u.ooEnabled.value,1);const texture=u.ooLong.value;
 o.prepare(5,wind);assert.equal(draws,48);o.prepare(6,wind);assert.equal(draws,96);assert.equal(u.ooLong.value,texture);
 assert.equal(target,null);assert.equal(renderer.autoClear,false);assert.equal(renderer.xr.enabled,true);assert.equal(renderer.toneMapping,T.ACESFilmicToneMapping);assert.equal(scissorTest,true);assert.equal(alpha,.4);assert.deepEqual(viewport.toArray(),[1,2,640,360]);
 o.prepare(7,wind,false);assert.equal(draws,96);assert.equal(u.ooEnabled.value,0);
 lost=true;o.prepare(7,wind);assert.equal(draws,96);lost=false;
 o.setTuning({followWeather:false,windSpeed:10,windDirection:90,swell:2});o.prepare(6,wind);
 assert.equal(draws,144);assert.ok(Math.abs(u.ooWind.value.x)<1e-9);assert.equal(u.ooWind.value.y,10);
 o.setTuning({detail:.5,gusts:0});o.prepare(6,wind);assert.equal(draws,144);assert.deepEqual(u.ooAppearance.value.toArray(),[.5,0]);
 o.setChoice('current');assert.equal(disposed,5);assert.equal(o.diagnostics.targets,0);
 o.setChoice('spectral');fail=true;o.prepare(8,wind);assert.equal(o.diagnostics.state,'fallback');assert.equal(u.ooEnabled.value,0);assert.equal(target,null);assert.equal(scissorTest,true);
 o.dispose();o.dispose();assert.equal(removed,1);
});
