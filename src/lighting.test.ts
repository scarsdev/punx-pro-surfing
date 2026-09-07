import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLightingUniforms,createSky,setSkyLighting,lightingPresets,type LightingPreset} from './water';

test('all lighting presets share live sky uniforms and normalized sun directions',()=>{
 const uniforms=createLightingUniforms(),sky=createSky(uniforms);
 const sun=uniforms.skySun.value;
 for(const name of Object.keys(lightingPresets) as LightingPreset[]){
  setSkyLighting(uniforms,name);
  assert.equal(uniforms.skySun.value,sun);
  assert.equal(sky.material.uniforms.skySun,uniforms.skySun);
  assert.ok(Math.abs(sun.length()-1)<1e-10);
  assert.ok(sun.y>0);
  assert.deepEqual(uniforms.skyHorizon.value.toArray(),lightingPresets[name].horizon);
 }
 sky.geometry.dispose();sky.material.dispose();
});
test('midday sun is higher and afternoon warmer than morning',()=>{
 const uniforms=createLightingUniforms();setSkyLighting(uniforms,'morning');const morning=uniforms.skySun.value.y;
 setSkyLighting(uniforms,'midday');assert.ok(uniforms.skySun.value.y>morning);
 assert.ok(lightingPresets.afternoon.warmth>lightingPresets.morning.warmth);
});
