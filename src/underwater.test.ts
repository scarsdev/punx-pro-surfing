import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {layWaveFootprint,UNDER_WAVE,UNDERWATER,underwaterUniforms,updateUnderwater,waterAbove} from './underwater';
import {createClearwaterUniforms} from './clearwater-detail';
import {createOpenOceanUniforms} from './open-ocean';
import {createWater,createLightingUniforms} from './water';

const sheet=(y:number)=>{const m=new T.Mesh(new T.PlaneGeometry(100,100,4,4).rotateX(-Math.PI/2),new T.MeshBasicMaterial({side:T.DoubleSide}));m.position.y=y;m.updateMatrixWorld();return m;};

test('under the water: an odd number of surfaces above (a lip and the back of the wave make two: the barrel is air)',()=>{
 const sea=sheet(0);
 assert.deepEqual(waterAbove(new T.Vector3(1,-3,1),[sea]),{under:true,level:0});
 assert.equal(waterAbove(new T.Vector3(1,2,1),[sea]).under,false,'above it');
 // Inside a tube: the lip overhead and the back of the wave above it, one sheet (as the wave's mesh is).
 const tube=new T.Mesh(mergeGeometries([new T.PlaneGeometry(100,100,4,4).rotateX(-Math.PI/2).translate(0,4,0),new T.PlaneGeometry(100,100,4,4).rotateX(-Math.PI/2).translate(0,6,0)]),new T.MeshBasicMaterial({side:T.DoubleSide}));
 assert.equal(waterAbove(new T.Vector3(1,2,1),[tube]).under,false);
 assert.equal(waterAbove(new T.Vector3(1,2,1),[sheet(4)]).under,true,'a single surface overhead is the sea');
 // The wave's sheet over the sea's plane: the sheet decides (one crossing of it: under; the plane below it too).
 assert.equal(waterAbove(new T.Vector3(1,-.5,1),[sheet(1),sheet(0)]).under,true);
 assert.equal(waterAbove(new T.Vector3(1,2,1),[sheet(4),sheet(0)]).under,true,'between them: under the sheet, the plane below not crossed');
 // A ray through an edge two triangles share counts once.
 assert.equal(waterAbove(new T.Vector3(0,-1,0),[sea]).under,true);
});

test('in a thin sheet of water (the lip, its curtain) the lens is in the air; in thick water, under (user, Nov 2 2026, Fly Around in Snapper\'s barrel: a hard teal band at eye height)',()=>{
 // Two faces of a sheet `gap` apart, leaning `tilt` (a thrown lip, its curtain), over y 2; and mirrored, as a left's is.
 const sheetOf=(gap:number,tilt=0,mirror=false)=>{
  const g=mergeGeometries([0,gap].map(y=>new T.PlaneGeometry(100,100,4,4).rotateX(-Math.PI/2).translate(0,y,0))).rotateZ(tilt);
  const m=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));m.position.y=2;if(mirror)m.scale.x=-1;m.updateMatrixWorld();return m;
 };
 const mid=(gap:number)=>new T.Vector3(.3,2+gap/2,.2);
 assert.equal(waterAbove(mid(.35),[sheetOf(.35)]).under,false,'in the thrown lip: the air');
 assert.equal(waterAbove(mid(.35),[sheetOf(.35,.9)]).under,false,'its leaning curtain');
 assert.equal(waterAbove(mid(.35),[sheetOf(.35,-.9,true)]).under,false,'a left\'s');
 assert.ok(UNDERWATER.thinWater>=.65&&UNDERWATER.thinWater<=1.5,'a lip, not a wave');
 assert.equal(waterAbove(mid(2),[sheetOf(2)]).under,true,'thick water: under');
 assert.equal(waterAbove(new T.Vector3(1,3.6,1),[sheet(4),sheet(0)]).under,true,'just under the surface, the sea\'s plane under it not counted');
 // From in the water every surface is seen from its water side (its back faces), not by eye height.
 const light=createLightingUniforms(),cw=createClearwaterUniforms(),wave=createWater(light,cw);
 const s={uniforms:{} as Record<string,T.IUniform>,vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader};
 wave.material.onBeforeCompile(s as never,{} as T.WebGLRenderer);
 assert.ok(s.fragmentShader.includes('if(uwOn>.5&&!gl_FrontFacing)opticalWater=cwUnderside(worldNormal,toEye);'));
 assert.ok(!s.fragmentShader.includes('toEye.y<0.)opticalWater=cwUnderside'));
 wave.material.dispose();wave.reef.reefMap.value.dispose();cw.cwSurface.value.dispose();
});

test('the sun comes down steeper under the surface, and nothing changes above it',()=>{
 const camera=new T.PerspectiveCamera(50,1,.1,2000);camera.position.set(0,-3,0);camera.updateMatrixWorld();
 const sun=new T.Vector3(1,.3,0).normalize();
 assert.equal(updateUnderwater(camera,{under:false,level:0},0,sun,0x123456,1),false);assert.equal(underwaterUniforms.uwOn.value,0);
 assert.equal(updateUnderwater(camera,{under:true,level:-.2},5,sun,0x123456,1),true);
 const s=underwaterUniforms.uwSun.value;
 assert.ok(s.y>sun.y,'steeper than in the air');assert.ok(Math.abs(s.length()-1)<1e-9);
 // Snell: sin in the water = sin in the air / 1.333.
 assert.ok(Math.abs(Math.hypot(s.x,s.z)-Math.hypot(sun.x,sun.z)/1.333)<1e-6);
 assert.equal(underwaterUniforms.uwLevel.value,-.2);
});

test('from under the water the wave overhead is the wave: the sea draws nothing over its body (user, Nov 2 2026, under Snapper\'s barrel: "you can\'t tell because our barrel is unlike real waves")',()=>{
 // A wave whose section runs shoreward of x's line: front (u 0) at z 10, back (u 1) at z -20, and a left (mirrored).
 const sample=(x:number,u:number)=>[x,0,10-30*u+.1*x];
 layWaveFootprint(true,-40,60,-1,sample);
 const {uwWave,uwWaveSpan}=underwaterUniforms,n=UNDER_WAVE.columns;
 assert.equal(uwWave.value.length,n);
 assert.deepEqual(uwWaveSpan.value.toArray().map(v=>+v.toFixed(6)),[-60,+(100/(n-1)).toFixed(6),1],'world x from the mirrored end, column by column');
 for(let i=0;i<n;i++){
  const x=(-60+100/(n-1)*i)*-1,z=uwWave.value[i];
  assert.ok(Math.abs(z.x-sample(x,UNDER_WAVE.back)[2])<1e-9&&Math.abs(z.y-sample(x,UNDER_WAVE.front)[2])<1e-9,'from its back to just in front of its trough');
 }
 assert.ok(UNDER_WAVE.front>0&&UNDER_WAVE.front<.143&&UNDER_WAVE.back>.75&&UNDER_WAVE.back<1,'only where the wave stands above the sea');
 layWaveFootprint(false,-40,60,-1,sample);assert.equal(uwWaveSpan.value.z,0,'above the water the sea is whole');
 // Only the sea's material cuts it, and only with the lens under (uwOn); no texture unit more.
 const light=createLightingUniforms(),cw=createClearwaterUniforms(),oo=createOpenOceanUniforms();
 const compile=(w:ReturnType<typeof createWater>)=>{const s={uniforms:{} as Record<string,T.IUniform>,vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader};w.material.onBeforeCompile(s as never,{} as T.WebGLRenderer);return s;};
 const ocean=createWater(light,cw,oo),wave=createWater(light,cw),sea=compile(ocean),sheet=compile(wave);
 assert.ok(sea.fragmentShader.includes('void main() {\n if(uwOn>.5&&uwOverWave(waterWorld))discard;'));
 assert.equal(sea.uniforms.uwWave,underwaterUniforms.uwWave);
 assert.ok(!sheet.fragmentShader.includes('uwOverWave'),'the wave keeps its own surface');
 assert.ok(!/sampler/.test(sea.fragmentShader.slice(sea.fragmentShader.indexOf('uniform vec2 uwWave'),sea.fragmentShader.indexOf('bool uwOverWave'))));
 for(const w of [ocean,wave]){w.material.dispose();w.reef.reefMap.value.dispose();}
 cw.cwSurface.value.dispose();oo.ooLong.value.dispose();
});
