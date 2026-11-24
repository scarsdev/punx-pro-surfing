import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {NAGI_DOMAINS,NAGI_PARAMETERS,NAGI_SIZE,nagiDispersion,nagiParametersForWind,nagiSignificantHeight,nagiSpectra,nagiSpectralDensity,nagiWhitecapGain} from './nagi-ocean-spectrum';
import {createNagiOcean,createNagiOceanUniforms} from './nagi-ocean';
import {createNagiPrograms,NAGI_SWELL_LINE} from './nagi-ocean-shader';
import {seaFoamOnSheetGLSL} from './wave-body-foam';
import {isWaterModel,usesClearwater,usesNagiOcean,usesRealSea,waterModelChosen,waterModelFromQuery} from './clearwater-spectrum';
import {createClearwaterUniforms} from './clearwater-detail';
import {createOpenOceanUniforms} from './open-ocean';
import {createWater,createLightingUniforms} from './water';

const knots=(kn:number)=>kn*1852/3600;

test('D is a fourth water model: photographic C with the NAGI open ocean',()=>{
 assert.equal(waterModelFromQuery(new URLSearchParams('waterModel=d')),'d');
 assert.equal(waterModelChosen(new URLSearchParams('waterModel=d')),true);
 // (An unknown letter falls back to A: since E (web-ocean) exists, F is the unknown one.)
 assert.equal(waterModelFromQuery(new URLSearchParams('waterModel=f')),'a');
 assert.ok(isWaterModel('d')&&!isWaterModel('f'));
 assert.ok(usesClearwater('d')&&usesRealSea('d')&&usesNagiOcean('d'));
 for(const m of ['a','b','c','e'] as const)assert.equal(usesNagiOcean(m),false);
 assert.ok(usesRealSea('c')&&!usesRealSea('b'));
});
test('NAGI spectra are deterministic, finite and split across the 1024 m, 96 m and 9 m cascades',()=>{
 const a=nagiSpectra(),b=nagiSpectra();
 assert.equal(NAGI_SIZE,256);assert.deepEqual([...NAGI_DOMAINS],[1024,96,9]);
 assert.equal(a.length,3);
 for(let i=0;i<a.length;i++){
  assert.deepEqual(a[i].data,b[i].data);assert.equal(a[i].data.length,NAGI_SIZE**2*4);
  assert.ok(a[i].data.every(Number.isFinite)&&a[i].frequency.every(Number.isFinite));
  assert.ok(a[i].variance>0);
  if(i>0)assert.equal(a[i].lower,a[i-1].upper,'each cascade starts where the longer one stops');
 }
 assert.throws(()=>nagiSpectra(NAGI_PARAMETERS,30),/power of two/);
});
test('dispersion is quantised so the sea repeats exactly over its period',()=>{
 const unit=2*Math.PI/NAGI_PARAMETERS.period;
 for(const k of [0,.001,.1,1,10,100]){const w=nagiDispersion(k);assert.ok(w>=0&&Number.isFinite(w));assert.ok(Math.abs(w/unit-Math.round(w/unit))<1e-9);}
});
test('the wind sea grows with the wind; a light wind keeps a modest background sea running shoreward',()=>{
 const at=(windSpeed:number)=>nagiSpectralDensity(.1,.12,1024,1e-9,.5,{...NAGI_PARAMETERS,windSpeed});
 assert.ok(at(5)>0&&at(17.5)>at(5));
 const calm=nagiParametersForWind(0,0),bluebird=nagiParametersForWind(0,-knots(3));
 for(const p of [calm,bluebird]){assert.ok(Math.abs(p.windDirection-Math.PI/2)<.05,'background sea runs toward shore (+z)');assert.equal(p.windSpeed,7);}
 const windy=nagiParametersForWind(0,-knots(22)),storm=nagiParametersForWind(knots(32),0);
 assert.ok(Math.abs(windy.windDirection+Math.PI/2)<1e-9,'a strong offshore wind takes over the heading');
 assert.ok(Math.abs(storm.windDirection)<1e-9);
 assert.ok(storm.peakWavelength>windy.peakWavelength&&windy.peakWavelength>bluebird.peakWavelength);
 assert.ok(bluebird.shortWaves<.5&&windy.shortWaves===1,'short chop needs a local wind');
 const hs=(windX:number,windZ:number)=>nagiSignificantHeight(nagiSpectra(nagiParametersForWind(windX,windZ)));
 const glassy=hs(0,-knots(3)),gale=hs(knots(32),0);
 assert.ok(glassy>.25&&glassy<.5,`bluebird open water stays gentle (Hs ${glassy.toFixed(2)} m)`);
 assert.ok(gale>2.5&&gale<4,`storm sea (Hs ${gale.toFixed(2)} m)`);
 assert.ok(Number.isFinite(nagiParametersForWind(NaN,Infinity).windSpeed));
 // Whitecaps: none on a glassy day, rising steeply with the wind.
 assert.equal(nagiWhitecapGain(0,-knots(3)),0);assert.equal(nagiWhitecapGain(0,knots(8)),0);
 const caps=[22,32,55].map(kn=>nagiWhitecapGain(0,knots(kn)));
 assert.ok(caps[0]>0&&caps[1]>caps[0]&&caps[2]>caps[1]&&caps[2]<=2.2);
 assert.equal(nagiWhitecapGain(NaN,0),0);
});

function mockRenderer(){
 let target:T.WebGLRenderTarget|null=null,lost=false,fail=false,float=true;
 const state={draws:0,clears:0,removed:0,disposed:0,seen:new Set<T.WebGLRenderTarget>()};
 const viewport=new T.Vector4(1,2,640,360),scissor=new T.Vector4(3,4,500,300),color=new T.Color(.1,.2,.3);let scissorTest=true,alpha=.4;
 const renderer={domElement:{addEventListener(){},removeEventListener(){state.removed++;}},extensions:{has:()=>float},capabilities:{getMaxAnisotropy:()=>8},
  getContext:()=>({isContextLost:()=>lost,checkFramebufferStatus:()=>36053,FRAMEBUFFER:36160,FRAMEBUFFER_COMPLETE:36053}),
  autoClear:false,toneMapping:T.ACESFilmicToneMapping,xr:{enabled:true},debug:{onShaderError:undefined},
  getRenderTarget:()=>target,setRenderTarget:(v:T.WebGLRenderTarget|null)=>{target=v;if(v&&!state.seen.has(v)){state.seen.add(v);v.addEventListener('dispose',()=>state.disposed++);}},getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,
  getViewport:(v:T.Vector4)=>v.copy(viewport),setViewport:(v:T.Vector4)=>viewport.copy(v),getScissor:(v:T.Vector4)=>v.copy(scissor),setScissor:(v:T.Vector4)=>scissor.copy(v),getScissorTest:()=>scissorTest,setScissorTest:(v:boolean)=>{scissorTest=v;},
  getClearColor:(v:T.Color)=>v.copy(color),getClearAlpha:()=>alpha,setClearColor:(v:T.Color|number,a:number)=>{color.set(v);alpha=a;},clear(){state.clears++;},render(){if(fail)throw Error('test draw failure');state.draws++;}
 } as unknown as T.WebGLRenderer;
 return {renderer,state,get target(){return target;},restored:()=>target===null&&renderer.autoClear===false&&renderer.xr.enabled===true&&renderer.toneMapping===T.ACESFilmicToneMapping&&scissorTest&&alpha===.4&&viewport.equals(new T.Vector4(1,2,640,360))&&color.equals(new T.Color(.1,.2,.3)),
  set lost(v:boolean){lost=v;},set fail(v:boolean){fail=v;},set float(v:boolean){float=v;}};
}
test('D simulates only while chosen, snapshots at 30 Hz, reuses paused frames and restores render state',()=>{
 const m=mockRenderer(),u=createNagiOceanUniforms(),o=createNagiOcean(m.renderer,u),wind=new T.Vector2(0,-1.5),camera=new T.PerspectiveCamera();
 camera.position.set(0,2,0);camera.lookAt(0,0,-30);camera.updateMatrixWorld();
 o.prepare(5,wind,camera);assert.equal(m.state.draws,0);assert.equal(o.diagnostics.targets,0);assert.equal(u.noEnabled.value,0);
 o.setActive(true);o.prepare(5,wind,camera);
 // Two snapshots (3 cascades × evolve + 8 FFT stages) and four blends (three normal layers and the swell's
 // displacement); the foam history starts at its average, copied into its layer for the wave sheets.
 assert.equal(m.state.draws,2*3*9+4+1);assert.equal(u.noEnabled.value,1);assert.ok(m.restored());
 assert.ok((u.noCascades.value as T.DataArrayTexture).isRenderTargetTexture,'the water reads the simulated layers');assert.equal(u.noFoamReady.value,1);
 assert.ok(Math.abs(u.noWind.value.y-1)<.01,'the light offshore wind leaves the shoreward background sea');
 const paused=m.state.draws;o.prepare(5,wind,camera);assert.equal(m.state.draws,paused);
 o.prepare(5+1/60,wind,camera);assert.equal(m.state.draws,paused+4+2,'between snapshots: blends and one foam step, and its copy');
 o.prepare(5+1/60+.03,wind,camera);assert.equal(m.state.draws,paused+6+27+4+2);
 o.prepare(6,wind,camera,false);assert.equal(u.noEnabled.value,0);
 m.lost=true;const before=m.state.draws;o.prepare(6,wind,camera);assert.equal(m.state.draws,before);m.lost=false;
 o.setActive(false);assert.equal(o.diagnostics.targets,0);assert.equal(m.state.disposed,11);assert.equal(u.noEnabled.value,0);assert.ok(!(u.noCascades.value as T.DataArrayTexture).isRenderTargetTexture);
 o.setActive(true);m.fail=true;o.prepare(7,wind,camera);assert.equal(o.diagnostics.state,'fallback');assert.equal(u.noEnabled.value,0);assert.ok(m.restored());
 o.dispose();o.dispose();assert.equal(m.state.removed,1);
});
test('a device without float render targets keeps C water',()=>{
 const m=mockRenderer(),u=createNagiOceanUniforms(),o=createNagiOcean(m.renderer,u);m.float=false;
 o.setActive(true);o.prepare(1,new T.Vector2(),new T.PerspectiveCamera());
 assert.equal(o.diagnostics.state,'fallback');assert.equal(u.noEnabled.value,0);assert.equal(m.state.draws,0);o.dispose();
});
test('D compiles in only while chosen; the sea carries the swell, wave sheets take only the surface detail',()=>{
 const light=createLightingUniforms(),cw=createClearwaterUniforms(),oo=createOpenOceanUniforms(),no=createNagiOceanUniforms(),programs=createNagiPrograms(),nagi={uniforms:no,programs};
 const plain=createWater(light,cw),wave=createWater(light,cw,undefined,nagi),ocean=createWater(light,cw,oo,nagi);
 const compile=(w:ReturnType<typeof createWater>)=>{const s={uniforms:{} as Record<string,T.IUniform>,vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader};w.material.onBeforeCompile(s as never,{} as T.WebGLRenderer);return s;};
 // Not chosen: C's programs exactly, with the distant-ocean trial on the sea.
 const keyC=ocean.material.customProgramCacheKey(),waveC=wave.material.customProgramCacheKey();
 assert.equal(waveC,plain.material.customProgramCacheKey());
 const c=compile(ocean),cWave=compile(wave);
 assert.ok(!c.fragmentShader.includes('noSurface')&&!cWave.fragmentShader.includes('noSurface'));
 assert.ok(c.fragmentShader.includes('ooDetail(waterWorld.xz'));
 const versions=[wave,ocean,plain].map(w=>w.material.version);
 programs.set(true);
 assert.deepEqual([wave,ocean,plain].map(w=>w.material.version),[versions[0]+1,versions[1]+1,versions[2]],'switching recompiles only the D-capable water');
 assert.notEqual(ocean.material.customProgramCacheKey(),keyC);assert.notEqual(wave.material.customProgramCacheKey(),waveC);
 const a=compile(wave),b=compile(ocean);
 assert.ok(a.fragmentShader.includes('noSurface(noRest')&&b.fragmentShader.includes('noSurface(noRest'));
 assert.ok(!a.vertexShader.includes('transformed+=d'),'a wave sheet is never displaced by the open sea');
 assert.ok(b.vertexShader.includes('transformed+=d')&&b.vertexShader.includes('noBoundary-p.y'));
 // Texture units: the water already samples up to 14 of 16 (a wave sheet with the sun's shadow map, 13;
 // the sea 12 without the trial). At 16, a shadow map stopped the water compiling (Skeleton Bay showed bare sand).
 // Samplers the code reads (directly or passed to a helper), not counting their declarations.
 const sampled=(source:string)=>{const body=source.replace(/uniform (highp )?sampler2D(Array)? [^;]*;/g,'');return new Set(['noCascades','noFoam','ooLong','ooMid','ooShort'].filter(n=>new RegExp(`\\b${n}\\b`).test(body)));};
 assert.deepEqual([...sampled(a.fragmentShader)],['noCascades'],'a wave sheet adds one texture unit (its whitecap history is a layer of the cascades)');
 assert.deepEqual([...sampled(b.fragmentShader)].sort(),['noCascades','noFoam'],'the sea adds two, and drops the trial while D runs');
 for(const s of [a,b]){
  assert.ok(!s.fragmentShader.includes('const float PI='),'avoid Three shader macro collisions');
  assert.ok(s.fragmentShader.indexOf('vec3 noMask(')>s.fragmentShader.indexOf('vec2 reefUV('),'reef helpers precede the mask');
  assert.ok(s.vertexShader.indexOf('vec3 noMask(')>s.vertexShader.indexOf('vec2 reefUV('));
  assert.equal(s.vertexShader.split('uniform sampler2D reefMap;').length,2,'reef uniforms declared once');
  assert.equal(s.uniforms.noEnabled,no.noEnabled);
 }
 programs.set(true);assert.equal(ocean.material.version,versions[1]+1);
 ocean.material.dispose();programs.set(false);assert.equal(ocean.material.version,versions[1]+1,'disposed materials leave the set');
 for(const w of [plain,wave,ocean]){w.material.dispose();w.reef.reefMap.value.dispose();}
 cw.cwSurface.value.dispose();oo.ooLong.value.dispose();no.noFoam.value.dispose();no.noCascades.value.dispose();
});
test('a wave sheet\'s swell takes the open sea\'s chop, up to where the wave stands up (user, Nov 1 2026: "make the swell lines coming to shore have the same water effect as the rest of the ocean"), not its whitecaps (Nov 3: "remove this blotchy white foam froth")',()=>{
 const light=createLightingUniforms(),cw=createClearwaterUniforms(),oo=createOpenOceanUniforms(),no=createNagiOceanUniforms(),programs=createNagiPrograms(),nagi={uniforms:no,programs};
 const wave=createWater(light,cw,undefined,nagi),ocean=createWater(light,cw,oo,nagi);programs.set(true);
 const compile=(w:ReturnType<typeof createWater>)=>{const s={uniforms:{} as Record<string,T.IUniform>,vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader};w.material.onBeforeCompile(s as never,{} as T.WebGLRenderer);return s.fragmentShader;};
 const sheet=compile(wave),sea=compile(ocean);
 // The sheet's water takes the sea's chop where its surface is gentler than NAGI_SWELL_LINE's slopes.
 const cos=(deg:number)=>Math.cos(deg*Math.PI/180).toFixed(4);
 assert.ok(sheet.includes(`smoothstep(${cos(NAGI_SWELL_LINE.none)},${cos(NAGI_SWELL_LINE.full)},N.y)`),'eased in by the surface slope');
 assert.ok(NAGI_SWELL_LINE.full<NAGI_SWELL_LINE.none&&NAGI_SWELL_LINE.none<35,'a standing face keeps its own ripples');
 // Not once it breaks: round the curl a sheet's water keeps C's ripples, flat as it lies (user, Nov 2 2026, at Snapper:
 // the sea's chop under the curl glittered with the sun through the lip's curtain). The sea has no curl.
 const breaking=`*(1.-smoothstep(-${NAGI_SWELL_LINE.ahead.toFixed(1)},0.,lipState.x-vFlow.x)*lipState.y)`;
 assert.ok(sheet.includes(breaking)&&!sea.includes(breaking),'none of the sea round a breaking wave\'s curl');
 assert.ok(NAGI_SWELL_LINE.ahead>0&&NAGI_SWELL_LINE.ahead<=12,'from just ahead of the peel');
 // Not the sea's whitecaps over it: there they lay as flat white blotches over the back, the top of the face and down the
 // line, cut sharp at a trade break (user, Nov 3 2026), and over its tapering shoulder (Nov 5). Only where the sheet has
 // flattened into the sea does it take them (wave-body-foam.ts).
 assert.ok(sheet.includes(`noCapWeight=noM.y*${seaFoamOnSheetGLSL()}*`)&&sea.includes('noCapWeight=noW*'),'no caps on a sheet\'s swell');
 assert.ok(sheet.includes('noSeaFlat=1.-smoothstep(.05,.6,vFlow.z),noFlat=max(noSeaFlat,'),'its edges are the sea\'s water');
 // Its edges' whitecaps are the sea's: the same history (read from the cascades' layer, at its full resolution) and the
 // same sharpening for a trade sea, so they carry on across the seam.
 assert.ok(sheet.includes('noFoamLayer(foamUV)')&&sea.includes('texture2D(noFoam,foamUV)'));
 for(const s of [sheet,sea])assert.ok(s.includes('noCap=mix(noCap,smoothstep(.1,.24,noCap),noTradeHere);'));
 // Only the open sea's distinct caps on a sheet, not their faint veil in the surf zone, where a sheet fills the
 // near view at the takeoff and their lace made it the dearest thing in the frame (about +7 ms). Their lace is the
 // sea's, fine lace and streaks too: with the coarse lace alone a cap close by was a flat white cut-out.
 assert.ok(sheet.includes('*smoothstep(0.,.15,noOpen)')&&!sea.includes('*smoothstep(0.,.15,noOpen)'));
 for(const s of [sheet,sea])assert.ok(s.includes('noLace(uv*5.3')&&s.includes('float streaks'));
 // The layer: one texel per 2x2 block of the history, a channel each, read back in that order.
 assert.equal((no.noCascades.value as T.DataArrayTexture).image.depth,5,'the neutral layers include the history\'s');
 assert.ok(/texelFetch\(noCascades,ivec3\(i>>1,4\),0\)/.test(sheet)&&sheet.includes('s.y==0?(s.x==0?t.r:t.g):(s.x==0?t.b:t.a)'));
 for(const w of [wave,ocean]){w.material.dispose();w.reef.reefMap.value.dispose();}
 cw.cwSurface.value.dispose();oo.ooLong.value.dispose();no.noFoam.value.dispose();no.noCascades.value.dispose();
});
