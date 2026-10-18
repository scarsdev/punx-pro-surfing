import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {WATER_MODELS,isWaterModel,usesClearwater,usesNagiOcean,usesRealSea,usesWebOcean,waterModelFromQuery} from './clearwater-spectrum';
import {WEB_OCEAN_DEFAULTS,WEB_OCEAN_PATCHES,WEB_OCEAN_SIZE,webOceanBands,webOceanButterfly,webOceanSeaForWind} from './web-ocean-spectrum';
import {createWebOcean,createWebOceanUniforms,WEB_OCEAN_FOAM} from './web-ocean';
import {createWebOceanPrograms} from './web-ocean-shader';
import {createNagiPrograms} from './nagi-ocean-shader';
import {createNagiOceanUniforms} from './nagi-ocean';
import {createWebOceanSkyUniforms,webOceanSunVisibility,webOceanTransmittance} from './web-ocean-sky';
import {WEB_OCEAN_PICTURE,webOceanBalance,webOceanPictureGLSL} from './web-ocean-picture';
import {lightingGradeOf} from './water';
import {createClearwaterUniforms} from './clearwater-detail';
import {createOpenOceanUniforms} from './open-ocean';
import {createSky,createWater,createLightingUniforms,setWebOceanSky} from './water';

const knots=(kn:number)=>kn*1852/3600;
const angleOff=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));

test('E is a fifth water model: photographic C with web-ocean\'s open ocean, sky and picture',()=>{
 assert.deepEqual([...WATER_MODELS],['a','b','c','d','e']);
 assert.equal(waterModelFromQuery(new URLSearchParams('waterModel=e')),'e');
 assert.ok(isWaterModel('e')&&usesClearwater('e')&&usesRealSea('e')&&usesWebOcean('e')&&!usesNagiOcean('e'));
 for(const m of ['a','b','c','d'] as const)assert.equal(usesWebOcean(m),false,'only E runs web-ocean');
});
test('the six cascades split the spectrum without overlap, from a kilometre swell to millimetre ripples',()=>{
 const bands=webOceanBands();
 assert.equal(bands.length,6);assert.equal(WEB_OCEAN_SIZE,256);
 assert.ok(Math.abs(bands[0].lower-Math.PI/WEB_OCEAN_PATCHES[0])<1e-12,'the longest starts at half its fundamental');
 for(let c=1;c<bands.length;c++)assert.equal(bands[c].lower,bands[c-1].upper,'each cascade starts where the longer one stops');
 for(const b of bands){assert.ok(b.upper>b.lower);assert.ok(b.upper<=Math.PI*WEB_OCEAN_SIZE/b.patch,'below its Nyquist wavenumber');}
 assert.ok(2*Math.PI/bands[5].upper<.003,'the finest waves are a few millimetres long');
});
test('E\'s sea: web-ocean\'s own on a light day, raised and turned by a real wind or a break\'s trades',()=>{
 const calm=webOceanSeaForWind(0,0),shore=Math.PI/2;
 assert.equal(calm.windSpeed,WEB_OCEAN_DEFAULTS.windSpeed);assert.equal(calm.swellHs,WEB_OCEAN_DEFAULTS.swellHs);
 assert.ok(Math.abs(angleOff(calm.windDirection,shore)-WEB_OCEAN_DEFAULTS.windOffShore)<1e-9,'its wind sea runs 28 degrees off the shoreward swell');
 assert.ok(angleOff(calm.swellDirection,shore)<.1,'its swell runs toward the shore');
 // A left mirrors its headings, as it mirrors the wind.
 const left=webOceanSeaForWind(0,0,-1);
 assert.ok(Math.abs(Math.cos(left.windDirection)+Math.cos(calm.windDirection))<1e-9&&Math.abs(Math.sin(left.windDirection)-Math.sin(calm.windDirection))<1e-9);
 const trades=webOceanSeaForWind(knots(24),0);
 assert.ok(trades.windSpeed>12&&trades.windSpeed<13,'a 24-knot trade wind sea');
 assert.ok(angleOff(trades.windDirection,0)<1e-9,'a strong wind takes over the heading');
 assert.ok(Number.isFinite(webOceanSeaForWind(NaN,Infinity).windSpeed));
 assert.ok(WEB_OCEAN_FOAM.threshold>.5&&WEB_OCEAN_FOAM.threshold<1,'whitecaps where the surface folds well short of overturning');
});
test('the GPU\'s radix-2 passes are an inverse DFT in natural order',()=>{
 const n=16,re=Array.from({length:n},(_,i)=>Math.sin(i*1.7)+.3*Math.cos(i*.4)),im=Array.from({length:n},(_,i)=>Math.cos(i*2.3));
 let field=re.map((r,i)=>[r,im[i]]);
 for(let p=1;p<n;p*=2)field=field.map((_,j)=>{
  const b=webOceanButterfly(j,p,n),e=field[b.even],o=field[b.even+b.half],w=[Math.cos(b.angle),Math.sin(b.angle)];
  const v=[w[0]*o[0]-w[1]*o[1],w[0]*o[1]+w[1]*o[0]];
  return b.odd?[e[0]-v[0],e[1]-v[1]]:[e[0]+v[0],e[1]+v[1]];
 });
 for(let x=0;x<n;x++){
  let r=0,m=0;
  for(let k=0;k<n;k++){const a=2*Math.PI*k*x/n;r+=re[k]*Math.cos(a)-im[k]*Math.sin(a);m+=re[k]*Math.sin(a)+im[k]*Math.cos(a);}
  assert.ok(Math.abs(r-field[x][0])<1e-9&&Math.abs(m-field[x][1])<1e-9);
 }
});
test('E\'s sunlight: reddened and dimmed toward the horizon, gone below it; clouds only ever take light away',()=>{
 const high=webOceanTransmittance(Math.sin(60*Math.PI/180)),low=webOceanTransmittance(Math.sin(2*Math.PI/180));
 assert.ok(high.every(v=>v>.5&&v<1),'a high sun loses little to the hazy air');
 assert.ok(low[0]>low[1]&&low[1]>low[2],'a low sun comes through red');
 assert.ok(low[2]<high[2]*.2);
 assert.deepEqual(webOceanTransmittance(-.2),[0,0,0]);
 const sun=new T.Vector3(.3,.5,-.8).normalize();
 assert.equal(webOceanSunVisibility(sun,0,0,10),1,'a clear sky lets all of it through');
 let dimmed=false;
 for(let t=0;t<4000;t+=200){const v=webOceanSunVisibility(sun,.9,.8,t);assert.ok(v>=0&&v<=1);if(v<.9)dimmed=true;}
 assert.ok(dimmed,'a cloudy sky sometimes hides the sun');
 assert.equal(webOceanSunVisibility(sun,.6,.4,123,5,9),webOceanSunVisibility(sun,.6,.4,123,5,9));
});
test('E\'s picture: web-ocean\'s exposure, bloom and cool white balance, with valid constants',()=>{
 assert.equal(WEB_OCEAN_PICTURE.exposure,1.35);assert.equal(WEB_OCEAN_PICTURE.bloomLevels,8);
 assert.ok(WEB_OCEAN_PICTURE.warmth<0,'a cooler picture');
 const cool=webOceanBalance(lightingGradeOf('midday'));assert.ok(cool[0]<1&&cool[2]>1,'web-ocean\'s cool balance by day');
 assert.deepEqual(webOceanBalance(lightingGradeOf('golden')),[...lightingGradeOf('golden')],'golden hour keeps its warm grade, not cancelled by the cool balance');
 assert.ok(webOceanBalance(lightingGradeOf('golden'))[0]>1);
 // (A negative constant pasted after a minus once wrote "1.--0.19" and broke the whole composite.)
 assert.ok(!/[-+]-\d/.test(webOceanPictureGLSL));
});

function mockRenderer(gl:{isContextLost():boolean}){
 let target:T.WebGLRenderTarget|null=null;const state={resets:0,removed:0};
 const renderer={domElement:{addEventListener(){},removeEventListener(){state.removed++;}},getContext:()=>gl,
  getRenderTarget:()=>target,setRenderTarget:(v:T.WebGLRenderTarget|null)=>{target=v;},getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,
  getViewport:(v:T.Vector4)=>v,setViewport(){},getScissor:(v:T.Vector4)=>v,setScissor(){},getScissorTest:()=>false,setScissorTest(){},resetState(){state.resets++;}} as unknown as T.WebGLRenderer;
 return {renderer,state};
}
test('E simulates only while chosen; a device without float render targets keeps C water and gets its context back',()=>{
 let lost=false;
 const gl={isContextLost:()=>lost,getExtension:()=>null,getError:()=>0,NO_ERROR:0} as const;
 const m=mockRenderer(gl),u=createWebOceanUniforms(),o=createWebOcean(m.renderer,u),wind=new T.Vector2(0,-2),camera=new T.PerspectiveCamera();
 o.prepare(1,wind,1,camera);assert.equal(o.diagnostics.state,'off');assert.equal(m.state.resets,0,'nothing runs until chosen');
 o.setActive(true);lost=true;o.prepare(1,wind,1,camera);assert.equal(m.state.resets,0,'nothing runs on a lost context');lost=false;
 o.prepare(1,wind,1,camera);
 assert.equal(o.diagnostics.state,'fallback');assert.match(o.diagnostics.error,/float render targets/);
 assert.equal(u.eoEnabled.value,0);assert.equal(m.state.resets,1,'three gets its context state back');
 o.setActive(false);o.setActive(true);assert.equal(o.diagnostics.error,'','choosing it again retries');
 o.dispose();o.dispose();assert.equal(m.state.removed,1);
});

const compile=(w:{material:T.Material})=>{const s={uniforms:{} as Record<string,T.IUniform>,vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader};(w.material as T.MeshPhysicalMaterial).onBeforeCompile(s as never,{} as T.WebGLRenderer);return s;};
// Samplers the code reads (directly or passed to a helper), not counting their declarations.
const sampled=(source:string)=>{const body=source.replace(/uniform (highp )?sampler2D(Array)? [^;]*;/g,'');return new Set(['eoCascades','eoFoam','noCascades','noFoam','ooLong','ooMid','ooShort'].filter(n=>new RegExp(`\\b${n}\\b`).test(body)));};
test('E compiles in only while chosen: the sea carries the cascades, wave sheets take the surface; two texture units',()=>{
 const light=createLightingUniforms(),cw=createClearwaterUniforms(),oo=createOpenOceanUniforms();
 const models={uniforms:createNagiOceanUniforms(),programs:createNagiPrograms(),web:{uniforms:createWebOceanUniforms(),programs:createWebOceanPrograms()}};
 const plain=createWater(light,cw),wave=createWater(light,cw,undefined,models),ocean=createWater(light,cw,oo,models);
 const keyC=ocean.material.customProgramCacheKey(),waveC=wave.material.customProgramCacheKey();
 assert.ok(!sampled(compile(wave).fragmentShader).has('eoCascades'),'not chosen: C exactly');
 const versions=[wave,ocean,plain].map(w=>w.material.version);
 models.web.programs.set(true);
 assert.deepEqual([wave,ocean,plain].map(w=>w.material.version),[versions[0]+1,versions[1]+1,versions[2]],'switching recompiles only the E-capable water');
 assert.notEqual(ocean.material.customProgramCacheKey(),keyC);assert.notEqual(wave.material.customProgramCacheKey(),waveC);
 const a=compile(wave),b=compile(ocean);
 assert.ok(a.fragmentShader.includes('eoSurface(eoRest')&&b.fragmentShader.includes('eoSurface(eoRest'));
 assert.ok(!a.vertexShader.includes('transformed+=d'),'a wave sheet is never displaced by the open sea');
 assert.ok(b.vertexShader.includes('transformed+=d')&&b.vertexShader.includes('eoBoundary-p.y'));
 // Texture units: C's water reaches 14 of the 16 a fragment shader may use (a wave sheet with the sun's shadow map and
 // the see-through copy); E adds its cascades and its foam, so its programs sit at exactly 16. Any new sampler in the
 // water shaders would stop E's (and D's) compiling: check them in the browser (water-model-status says if E fell back).
 assert.deepEqual([...sampled(a.fragmentShader)].sort(),['eoCascades','eoFoam']);
 assert.deepEqual([...sampled(b.fragmentShader)].sort(),['eoCascades','eoFoam'],'the sea drops the distant-ocean trial while E runs');
 for(const s of [a,b]){
  assert.ok(!s.fragmentShader.includes('const float PI='),'avoid Three shader macro collisions');
  assert.ok(s.fragmentShader.indexOf('vec3 eoMask(')>s.fragmentShader.indexOf('vec2 reefUV('),'reef helpers precede the mask');
  assert.equal(s.vertexShader.split('uniform sampler2D reefMap;').length,2,'reef uniforms declared once');
  assert.equal(s.uniforms.eoEnabled,models.web.uniforms.eoEnabled);
 }
 // D and E never compile together (E wins if both were on).
 models.programs.set(true);const both=compile(ocean);
 assert.ok(both.fragmentShader.includes('eoSurface(')&&!both.fragmentShader.includes('noSurface('));
 models.programs.set(false);models.web.programs.set(false);
 assert.ok(!sampled(compile(ocean).fragmentShader).has('eoCascades'));
 for(const w of [plain,wave,ocean]){w.material.dispose();w.reef.reefMap.value.dispose();}
 cw.cwSurface.value.dispose();oo.ooLong.value.dispose();
});
test('E\'s sky is compiled into the sky dome only while it runs',()=>{
 const sky=createSky(createLightingUniforms(),createClearwaterUniforms(),createWebOceanSkyUniforms()),material=sky.material as T.ShaderMaterial;
 assert.ok(material.fragmentShader.includes('#ifdef EO_SKY')&&!('EO_SKY' in material.defines));
 assert.ok('eoSkyLUT' in material.uniforms&&'eoSunDisk' in material.uniforms);
 const v=material.version;
 setWebOceanSky(sky,true);assert.ok('EO_SKY' in material.defines);assert.equal(material.version,v+1);
 setWebOceanSky(sky,true);assert.equal(material.version,v+1,'no recompile without a change');
 setWebOceanSky(sky,false);assert.ok(!('EO_SKY' in material.defines));assert.equal(material.version,v+2);
 material.dispose();sky.geometry.dispose();
});
