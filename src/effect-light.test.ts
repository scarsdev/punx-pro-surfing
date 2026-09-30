import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ShaderMaterial} from 'three';
import {breakLight,effectLight,followLight,setEffectLight} from './effect-light';

test('breaking-wave effects multiply by the light before tone mapping',()=>{
 const m=followLight(new ShaderMaterial({fragmentShader:'void main(){gl_FragColor=vec4(1.);\n #include <tonemapping_fragment>\n}'}));
 assert.equal(m.uniforms.effectLight,breakLight);
 assert.match(m.fragmentShader,/^uniform vec3 effectLight;/);
 assert.match(m.fragmentShader,/gl_FragColor\.rgb\*=effectLight;\n #include <tonemapping_fragment>/);
 assert.throws(()=>followLight(new ShaderMaterial({fragmentShader:'void main(){}'})),/tone mapping/);
});

test('whitewater takes the light hue but stays brighter than the wake at night',()=>{
 setEffectLight([.16,.18,.25],0);
 for(const c of ['r','g','b'] as const){
  assert(breakLight.value[c]>effectLight.value[c]&&breakLight.value[c]<1);
  assert(Math.abs(breakLight.value[c]-effectLight.value[c]**.7)<1e-9);
 }
 assert(breakLight.value.b>breakLight.value.r,'moonlight stays blue');
 setEffectLight([1,1,1],0);assert.deepEqual(breakLight.value.toArray(),[1,1,1],'midday is untouched');
 setEffectLight([1,1,1],1);assert(breakLight.value.r<1,'storm darkness dims it');
 setEffectLight([1,1,1],0);
});
