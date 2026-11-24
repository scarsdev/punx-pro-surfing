import {test} from 'node:test';
import * as THREE from 'three';
import assert from 'node:assert/strict';
import {createLightingUniforms,createSky,setSkyLighting,lightingGradeOf,lightingPresets,foamOf,type LightingPreset} from './water';
import {readFileSync} from 'node:fs';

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
// (The user, Oct 2026, with photos of golden light on palms, cliffs and clouds over a deep blue sea: "fix the golden hour so
// that the lighting is golden but the water still stays rich blues", then "raw golden red sun intensity whilst keeping the
// deep rich ocean blues". The amber sky had lit the sea olive-black.)
test('golden hour: a golden-red sun and gold round it, on a blue sky over a deep blue sea',()=>{
 const u=createLightingUniforms(),sky=createSky(u),golden=lightingPresets.golden;setSkyLighting(u,'golden');
 const top=u.skyTop.value,dusk=u.skyDusk.value,horizon=u.skyHorizon.value,glow=u.skyGlow.value;
 assert.ok(top.z>top.x*4&&dusk.w===1&&dusk.z>dusk.y&&dusk.y>dusk.x,'blue overhead and away from the sun');
 assert.ok(horizon.x>horizon.y&&horizon.y>horizon.z&&glow.x>glow.y&&glow.y>glow.z&&glow.w>.5,'gold-red toward the sun and round it');
 assert.equal(sky.material.uniforms.skyGlow,u.skyGlow,'the sky shares it');
 // The sea's sky light (skyAmbient: mostly the dusk band) blue, and all of the sky's reflection kept.
 assert.ok(dusk.z>dusk.x*3,'blue sky light on the water');assert.equal(golden.seabedLift[1],1,'the sea keeps its full sky reflection');
 const key=new THREE.Color(golden.key),fill=new THREE.Color(golden.fill),foam=new THREE.Color(foamOf('golden'));
 assert.ok(key.r>key.g*1.4&&key.g>key.b*2,'a golden-red key');assert.ok(fill.b>fill.r,'blue sky fill in the shade');
 assert.ok(foam.g>key.g&&foam.b>key.b,'whitewater lit gold, softer than the key');
 for(const name of ['morning','midday','afternoon','moonlight'] as const){setSkyLighting(u,name);assert.equal(u.skyGlow.value.w,0,`${name}: no glow round the sun`);}
 sky.geometry.dispose();sky.material.dispose();
});

// (user, Oct 2026: "Can we improve the sunset lighting more than where its at now?")
test('sunset: blue overhead, a pink dusk band and pink away from the sun, peach whitewater; the sea no longer lit dark maroon',()=>{
 const u=createLightingUniforms(),sky=createSky(u);setSkyLighting(u,'afternoon');
 const top=u.skyTop.value,dusk=u.skyDusk.value,horizon=u.skyHorizon.value;
 assert.ok(top.z>top.x*2,'a blue sky overhead');assert.equal(dusk.w,1,'with a dusk');
 assert.ok(dusk.x>dusk.y&&dusk.z>dusk.y,'the dusk pink-mauve');assert.ok(horizon.x>horizon.y&&horizon.y>horizon.z,'the glow toward the sun gold-orange');
 assert.equal(sky.material.uniforms.skyDusk,u.skyDusk,'the sky shares it');
 // The sea's sky light (the gradient's middle): mauve, not the old maroon (horizon+top)/2 ~ (.5,.075,.02).
 const mid=new THREE.Vector3(dusk.x,dusk.y,dusk.z);assert.ok(mid.z>.3&&mid.y>.2,`a mauve sky light on the water (${mid.toArray().map(n=>n.toFixed(2))})`);
 const foam=new THREE.Color(foamOf('afternoon')),key=new THREE.Color(lightingPresets.afternoon.key);
 assert.ok(foam.g>key.g&&foam.b>key.b,'the whitewater peach, softer than the orange key');
 for(const name of ['morning','midday','moonlight'] as const){setSkyLighting(u,name);assert.equal(u.skyDusk.value.w,0,`${name}: the plain sky`);assert.equal(foamOf(name),name==='moonlight'?0x6fe8ff:lightingPresets[name].key,`${name}: foam`);}
 // (Moonlight's foam glows neon aqua with its bioluminescent water, water.ts bioGlow.)
 setSkyLighting(u,'moonlight');assert.equal(u.bioGlow.value,1,'moonlight water glows');setSkyLighting(u,'midday');assert.equal(u.bioGlow.value,0,'not by day');
 // The sand stirred into the water (Snapper, Skeleton Bay, Waimea) takes the time of day's light.
 const src=readFileSync('src/water.ts','utf8');
 for(const name of ['sedimentLight','sandLit','shoreLit'])assert.match(src,new RegExp(`vec3 ${name}=[^;]*waterLight;`),name);
 // (user, Oct 2026, black crosses over the jetski camera's view away from the sun: pow of a dot rounded past -1 is NaN.)
 assert.ok(src.includes('pow(clamp(dot(flatD,flatS)*.5+.5,0.,1.),1.6)'),'the gradient\'s sun side is clamped before its pow');
});

test('by moonlight the glowing sea lights the rider from below, under a brighter moon than before; by day nothing does',()=>{
 // (The user, Oct 2026: "the surfer is pitch black ... render him to have some fullmoon reflection showing some level of detail".)
 const glow=(name:LightingPreset)=>(lightingPresets[name] as {glowFill?:{sky:number;ground:number;intensity:number;environment:number;sea:number[]}}).glowFill;
 const g=glow('moonlight')!;
 assert.ok(g&&g.intensity>1&&g.environment>=1,'a real fill, and the reflections at full strength');
 const blue=(hex:number)=>(hex&255)>((hex>>8)&255)&&((hex>>8)&255)>(hex>>16);assert.ok(blue(g.ground),'the sea below is electric blue');
 assert.ok(g.sea[2]>g.sea[1]&&g.sea[1]>g.sea[0],'and blue in the reflections');
 assert.ok(lightingPresets.moonlight.intensity>=.8,'the moon itself shows him');
 for(const name of ['morning','midday','golden','afternoon'] as const)assert.equal(glow(name),undefined,name);
});
