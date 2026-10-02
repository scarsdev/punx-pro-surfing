import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {cloudNoiseData,cloudPanoramaGLSL,createWeatherClouds} from './weather-clouds';
import {weatherSkyGLSL} from './weather-sky';
import {createLightingUniforms,createSky,createWater} from './water';

test('cloud noise tiles seamlessly and its shape channel is rank-equalised for coverage',()=>{
 const n=16,data=cloudNoiseData(n),at=(x:number,y:number,z:number,c:number)=>data[(((z%n)*n+(y%n))*n+(x%n))*4+c];
 assert.equal(data.length,n*n*n*4);
 const histogram=new Array(4).fill(0);for(let i=0;i<data.length;i+=4)histogram[Math.min(3,data[i]>>6)]++;
 for(const bucket of histogram)assert.ok(Math.abs(bucket/(n*n*n)-.25)<.01,'coverage c leaves fraction c of the volume above 1-c');
 // Wrapped neighbours across every face differ no more than interior neighbours.
 let seam=0,interior=0;
 for(let a=0;a<n;a++)for(let b=0;b<n;b++)for(let c=1;c<4;c++){
  seam=Math.max(seam,Math.abs(at(n-1,a,b,c)-at(0,a,b,c)),Math.abs(at(a,n-1,b,c)-at(a,0,b,c)),Math.abs(at(a,b,n-1,c)-at(a,b,0,c)));
  interior=Math.max(interior,Math.abs(at(n/2-1,a,b,c)-at(n/2,a,b,c)));
 }
 assert.ok(seam<=interior*1.5+8,`seam ${seam} vs interior ${interior}`);
});

test('water and sky only sample the cloud panorama; only the panorama pass ray-marches',()=>{
 assert.ok(cloudPanoramaGLSL.includes('float density(')&&cloudPanoramaGLSL.includes('shellT('));
 assert.ok(!weatherSkyGLSL.includes('density(')&&weatherSkyGLSL.includes('weatherClouds(d)'));
 const lighting=createLightingUniforms(),sky=createSky(lighting),water=createWater(lighting);
 assert.equal(sky.material.uniforms.weatherCloudA,lighting.weatherCloudA);
 const shader={uniforms:T.UniformsUtils.clone(T.ShaderLib.physical.uniforms),vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader};
 water.material.onBeforeCompile(shader as never,{} as T.WebGLRenderer);
 assert.equal(shader.uniforms.weatherCloudB,lighting.weatherCloudB);assert.equal(shader.uniforms.weatherCloudMix,lighting.weatherCloudMix);
 assert.ok(!shader.fragmentShader.includes('sampler3D'),'no volume march per water pixel');
 sky.geometry.dispose();sky.material.dispose();water.material.dispose();water.reef.reefMap.value.dispose();
});

test('panorama refreshes a strip per frame, cross-fades full refreshes and never samples the target it writes',()=>{
 const lighting=createLightingUniforms(),clouds=createWeatherClouds(lighting,{width:64,height:8,strips:4});
 const writes:T.Texture[]=[];let bound:T.WebGLRenderTarget|null=null;
 const renderer={autoClear:true,getRenderTarget:()=>bound,setRenderTarget:(t:T.WebGLRenderTarget|null)=>{bound=t;},initRenderTarget(){},
  render(){if(bound)writes.push(bound.texture);},copyTextureToTexture(_src:T.Texture,dst:T.Texture){writes.push(dst);}} as unknown as T.WebGLRenderer;
 clouds.update(renderer);assert.equal(writes.length,0,'no work while weather clouds are disabled');
 lighting.weatherSky.value.set(1,.44,.08,1);
 clouds.update(renderer);
 assert.equal(lighting.weatherCloudA.value,lighting.weatherCloudB.value,'first refresh is shown at once');
 const shown=new Set<T.Texture>();
 for(let frame=0;frame<12;frame++){
  const before=[lighting.weatherCloudA.value,lighting.weatherCloudB.value];
  writes.length=0;clouds.update(renderer);
  for(const w of writes.slice(1))assert.ok(!before.includes(w),'writes go to the hidden build target');
  assert.ok(lighting.weatherCloudMix.value>=0&&lighting.weatherCloudMix.value<1);
  shown.add(lighting.weatherCloudB.value);
 }
 assert.equal(shown.size,3,'three targets rotate through display');
 assert.equal(renderer.autoClear,true);assert.equal(bound,null,'render target restored');
 clouds.dispose();
});
