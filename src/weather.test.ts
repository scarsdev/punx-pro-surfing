import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {WEATHER_PRESETS,DEFAULT_WEATHER,readWeather,saveWeather,sanitizeWeather,resolveWeather,weatherWind,type WeatherPreset} from './weather';
import {createWeatherRain} from './weather-rain';
import {createLightingUniforms,createSky,createWater} from './water';
import {createClearwaterUniforms} from './clearwater-detail';

test('weather persists independently and explicit URL choices override saved fields',()=>{
 const data=new Map<string,string>(),store={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}};
 const saved={preset:'storm',clouds:'scattered',wind:'offshore'} as const;
 saveWeather(saved,store);assert.deepEqual(readWeather(new URLSearchParams(),store),saved);
 assert.deepEqual(readWeather(new URLSearchParams('weather=bluebird&clouds=clear'),store),{preset:'bluebird',clouds:'clear',wind:'offshore'});
 assert.equal(data.size,1,'only the weather preference is written');
});
test('invalid or unavailable storage cannot break game startup',()=>{
 assert.deepEqual(sanitizeWeather({preset:'__proto__',clouds:'invalid',wind:'invalid'}),DEFAULT_WEATHER);
 assert.deepEqual(readWeather(new URLSearchParams(),{getItem(){throw new Error('denied');}}),DEFAULT_WEATHER);
 assert.deepEqual(readWeather(new URLSearchParams(),{getItem(){return '{broken';}}),DEFAULT_WEATHER);
 assert.doesNotThrow(()=>saveWeather(DEFAULT_WEATHER,{setItem(){throw new Error('denied');}}));
});
test('weather severity changes rain, wind, haze and lighting; cloud override remains independent',()=>{
 const values=(Object.keys(WEATHER_PRESETS) as WeatherPreset[]).map(preset=>resolveWeather({...DEFAULT_WEATHER,preset}));
 for(const p of values){assert.ok(Number.isFinite(p.knots+p.haze+p.sun+p.rain));assert.ok(p.sun>0&&p.sun<=1);}
 const fair=values[0],rain=values[3],storm=values[4],cyclone=values[5];
 assert.equal(fair.rain,0);assert.equal(fair.cover,0);assert.ok(rain.rain<storm.rain&&storm.rain<cyclone.rain);
 assert.ok(cyclone.knots>storm.knots&&storm.knots>rain.knots);assert.ok(cyclone.haze>storm.haze);assert.ok(cyclone.sun<fair.sun);
 const custom=resolveWeather({preset:'cyclonic',clouds:'scattered',wind:'calm'});assert.equal(custom.rain,1);assert.equal(custom.knots,0);assert.equal(custom.cover,.44);
});
test('weather winds preserve world direction at mirrored breaks and custom calm is still',()=>{
 const choice={preset:'storm',clouds:'preset',wind:'cross-left'} as const;
 for(const handedness of [1,-1]){const wind=weatherWind(choice,handedness);assert.ok(wind[0]*handedness<0);assert.ok(Math.abs(Math.hypot(...wind)-32*1852/3600)<1e-9);}
 assert.deepEqual(weatherWind({...choice,wind:'calm'}),[0,0]);
});
test('rain uses a fixed pool, repeats at paused time, hides underwater and releases resources',()=>{
 const rain=createWeatherRain(),camera=new T.PerspectiveCamera();camera.position.set(2,4,6);
 const geometry=rain.mesh.geometry,attribute=geometry.attributes.dropSeed,material=rain.mesh.material;
 rain.update(10,camera,.5,[3,2]);assert.equal(geometry.instanceCount,1800);assert.equal(rain.mesh.visible,true);
 const before=Object.fromEntries(Object.entries(material.uniforms).map(([k,u])=>[k,u.value instanceof T.Vector3||u.value instanceof T.Vector2?u.value.toArray():u.value]));
 rain.update(10,camera,.5,[3,2]);assert.equal(geometry.attributes.dropSeed,attribute);
 const after=Object.fromEntries(Object.entries(material.uniforms).map(([k,u])=>[k,u.value instanceof T.Vector3||u.value instanceof T.Vector2?u.value.toArray():u.value]));assert.deepEqual(after,before);
 rain.update(11,camera,1,[0,0],true);assert.equal(rain.mesh.visible,false);
 rain.update(11,camera,0,[0,0]);assert.equal(geometry.instanceCount,0);
 let disposed=0;geometry.addEventListener('dispose',()=>disposed++);material.addEventListener('dispose',()=>disposed++);rain.dispose();assert.equal(disposed,2);
});
test('sky and both water models receive the same live cloud state',()=>{
 const lighting=createLightingUniforms(),detail=createClearwaterUniforms(),sky=createSky(lighting,detail);
 const waters=[createWater(lighting),createWater(lighting,detail)];
 for(const water of waters){const shader={uniforms:T.UniformsUtils.clone(T.ShaderLib.physical.uniforms),vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader};water.material.onBeforeCompile(shader as never,{} as T.WebGLRenderer);assert.equal(shader.uniforms.weatherSky,lighting.weatherSky);assert.equal(shader.uniforms.weatherTime,lighting.weatherTime);water.material.dispose();water.reef.reefMap.value.dispose();}
 assert.equal(sky.material.uniforms.weatherSky,lighting.weatherSky);sky.geometry.dispose();sky.material.dispose();detail.cwSurface.value.dispose();
});


test('clouds retain diffuse light for skin while the sun and environment still darken',()=>{
 const clear=resolveWeather(DEFAULT_WEATHER);
 assert.equal(clear.diffuseFill,1,'Bluebird keeps its established character lighting');
 for(const preset of ['overcast','rain','storm','cyclonic'] as const){
  const p=resolveWeather({...DEFAULT_WEATHER,preset});
  assert.ok(p.diffuseFill>clear.diffuseFill,'Soft sky fill replaces lost direct sunlight');
  assert.ok(p.sun<clear.sun&&p.fill<clear.fill&&p.exposure<clear.exposure,'Storm atmosphere remains');
  assert.ok(p.diffuseFill<=1.75,'The fill remains bounded');
 }
 const override=resolveWeather({preset:'cyclonic',clouds:'clear',wind:'preset'});
 assert.equal(override.diffuseFill,1,'The fill follows cloud cover, not rain intensity');
});
