import {test} from 'node:test';
import * as THREE from 'three';
import assert from 'node:assert/strict';
import {createLightingUniforms,createSky,setSkyLighting,lightingGradeOf,lightingPresets,type LightingPreset} from './water';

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
test('sunset and moonlight draw a low disc in the ride view and mirror with the wave; day presets keep the pin-point sun',()=>{
 const uniforms=createLightingUniforms();
 for(const name of ['morning','midday'] as const){
  setSkyLighting(uniforms,name,-1);assert.equal(uniforms.skyDisc.value.x,0,`${name} keeps the original sun`);
  assert.deepEqual(uniforms.skySun.value.toArray(),new THREE.Vector3().fromArray(lightingPresets[name].sun).normalize().toArray(),'day presets never mirror');
 }
 for(const name of ['afternoon','moonlight'] as const){
  setSkyLighting(uniforms,name,1);const right=uniforms.skySun.value.clone();
  assert.ok(uniforms.skyDisc.value.x>0,`${name} draws a disc`);
  // The ride camera looks out to sea (-z) and sees only a few degrees above the horizon.
  assert.ok(right.z<-.5&&Math.asin(right.y)<THREE.MathUtils.degToRad(6),`${name} sits low over the sea`);
  setSkyLighting(uniforms,name,-1);
  assert.ok(Math.abs(uniforms.skySun.value.x+right.x)<1e-9&&Math.abs(uniforms.skySun.value.z-right.z)<1e-9,`${name} follows the wave direction`);
 }
 assert.equal(lightingPresets.moonlight.disc[2],1,'moonlight draws the moon');
 assert.equal(lightingPresets.afternoon.disc[2],0,'afternoon draws the sun');
});
test('golden hour: a low golden sun out to sea, well above the sunset\'s, brighter, under a warm white balance; the rest neutral',()=>{
 const uniforms=createLightingUniforms(),golden=lightingPresets.golden,sunset=lightingPresets.afternoon;
 setSkyLighting(uniforms,'golden',1);const sun=uniforms.skySun.value.clone();
 const up=THREE.MathUtils.radToDeg(Math.asin(sun.y));
 assert.ok(up>5&&up<11&&sun.z<-.5,'a low sun over the sea, in the ride view');
 assert.ok(up>THREE.MathUtils.radToDeg(Math.asin(new THREE.Vector3().fromArray(sunset.sun).normalize().y))+4,'well before sunset');
 assert.ok(golden.intensity>sunset.intensity&&golden.exposure>sunset.exposure,'more light than sunset');
 const [r,g,b]=lightingGradeOf('golden');assert.ok(r>1&&b<1&&g>=b,'warm white balance');
 for(const name of ['morning','midday','afternoon','moonlight'] as const)assert.deepEqual(lightingGradeOf(name),[1,1,1]);
});
