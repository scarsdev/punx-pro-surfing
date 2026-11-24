import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createNagiOceanUniforms} from './nagi-ocean';
import {createNagiPrograms} from './nagi-ocean-shader';
import {createWebOceanUniforms} from './web-ocean';
import {createWebOceanPrograms} from './web-ocean-shader';
import {createClearwaterUniforms} from './clearwater-detail';
import {createOpenOceanUniforms} from './open-ocean';
import {createWater,createLightingUniforms} from './water';
import {waveSurfaceSeamAlong,waveSurfaceSeamEdge} from './wave-surface-distance';
import {FOAM_AUDIT,setFoamAudit,seaFoamOnSheetGLSL,WAVE_BODY_FOAM} from './wave-body-foam';

const compile=(w:ReturnType<typeof createWater>)=>{const s={uniforms:{} as Record<string,T.IUniform>,vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader};w.material.onBeforeCompile(s as never,{} as T.WebGLRenderer);return s.fragmentShader;};
const smooth=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const seaFoam=(z:number)=>1-smooth(0,WAVE_BODY_FOAM.seaUnder,z);
function waters(){
 const light=createLightingUniforms(),cw=createClearwaterUniforms(),oo=createOpenOceanUniforms();
 const models={uniforms:createNagiOceanUniforms(),programs:createNagiPrograms(),web:{uniforms:createWebOceanUniforms(),programs:createWebOceanPrograms()}};
 const wave=createWater(light,cw,undefined,models),ocean=createWater(light,cw,oo,models);
 const dispose=()=>{for(const w of [wave,ocean]){w.material.dispose();w.reef.reefMap.value.dispose();}cw.cwSurface.value.dispose();oo.ooLong.value.dispose();
  models.uniforms.noFoam.value.dispose();models.uniforms.noCascades.value.dispose();};
 return {models,wave,ocean,dispose};
}

test('the open sea\'s whitecaps and foam stay off a standing wave: a sheet takes them only where it has flattened into the sea (user, Nov 5 2026: "we still are plagued by this white foam in the lip ... can we fix it once and for all")',()=>{
 // Down the line, where a sheet tapers into the sea over its last 60 m (its shoulder): nothing while it keeps more than
 // seaUnder of its height, only its last few metres, where it is the sea. Across, only its outermost flats.
 const xEnd=300,capped:number[]=[];
 for(let x=xEnd-60;x<=xEnd;x+=.5){const z=waveSurfaceSeamAlong(x,-300,xEnd);if(seaFoam(z)>0){capped.push(x);assert.ok(z<WAVE_BODY_FOAM.seaUnder);}}
 assert.ok(capped.length>0&&xEnd-capped[0]<16,`capped over the shoulder's last ${xEnd-capped[0]} m`);
 for(let u=0;u<=1;u+=.005)if(seaFoam(waveSurfaceSeamEdge(u))>0)assert.ok(u<.03||u>.97,`u ${u.toFixed(3)} is the wave's own water`);
 // The models that bring the sea's foam: D's whitecaps and E's foam, on a sheet gated, on the sea as they were.
 const {models,wave,ocean,dispose}=waters(),gate=seaFoamOnSheetGLSL();
 models.programs.set(true);
 let sheet=compile(wave),sea=compile(ocean);
 assert.ok(sheet.includes(`noCapWeight=noM.y*${gate}*`)&&sea.includes('noCapWeight=noW*'),'D');
 assert.equal(sheet.split('noWhitecapCover(noRest').length,2,'D\'s caps reach a sheet by that one path');
 models.programs.set(false);models.web.programs.set(true);
 sheet=compile(wave);sea=compile(ocean);
 assert.ok(sheet.includes(`eoAuditFoam=foamMask*.95*max(eoDeep,eoFoamW)*${gate};`)&&sea.includes('eoAuditFoam=foamMask*.95*max(eoDeep,eoFoamW);'),'E');
 assert.equal(sheet.split('foamLit,').length,2,'E\'s foam reaches a sheet by that one path');
 models.web.programs.set(false);
 dispose();
});

test('the foam audit compiles in only while asked for: it paints the unbroken body\'s foam in flat colours, or draws the frame without the sun\'s glint (tools/foam-audit)',()=>{
 const {models,wave,ocean,dispose}=waters();
 assert.ok(!compile(wave).includes('faInvented'),'off: the water as drawn');
 const version=wave.material.version,key=wave.material.customProgramCacheKey();
 setFoamAudit('paint');
 try{
  assert.equal(wave.material.version,version+1,'turning it on recompiles the water');assert.notEqual(wave.material.customProgramCacheKey(),key);
  const s=compile(wave);
  assert.ok(/gl_FragColor=vec4\(faInvented,faTorn,faBody,1\.\);\s*}\s*$/.test(s),'its paint is the last word');
  assert.ok(s.includes(`step(${FOAM_AUDIT.column.toFixed(2)},vFlow.z)`)&&s.includes(`smoothstep(-${(FOAM_AUDIT.ahead+4).toFixed(2)},-${FOAM_AUDIT.ahead.toFixed(2)},lipState.x-vFlow.x)`));
  assert.ok(compile(ocean).includes('faInvented'),'the sea compiles it too (its body is empty)');
  models.web.programs.set(true);
  assert.ok(compile(wave).includes(`step(${FOAM_AUDIT.white.toFixed(2)},max(foam,eoAuditFoam))`),'E hands it the foam it draws straight into the colour');
  models.web.programs.set(false);
  // Its frame: the water as drawn, the sun's glint off the ripples left out.
  const paintKey=wave.material.customProgramCacheKey();
  setFoamAudit('frame');assert.notEqual(wave.material.customProgramCacheKey(),paintKey,'each mode its own program');const frame=compile(wave);
  assert.ok(!frame.includes('faInvented')&&frame.includes('return mix(under,reflection,F*seabedLift.y);')&&!frame.includes('F*seabedLift.y)+spec;'));
 }finally{setFoamAudit(false);}
 assert.ok(!compile(wave).includes('faInvented'));
 dispose();
});

test('no glisten over a racing section ahead: nothing cuts noise into white on the lip ahead of the curl (the recurring white "foam" on the lip: the user, Oct 21 2026, "it appears starting from a straight line ... and then disappears also"; Nov 5, "can we fix it once and for all")',()=>{
 const {models,wave,ocean,dispose}=waters();
 assert.ok(!('raceSections' in wave),'no racing-section feed');
 for(const set of [()=>{},()=>models.programs.set(true),()=>{models.programs.set(false);models.web.programs.set(true);}]){
  set();
  for(const s of [compile(wave),compile(ocean)])assert.ok(!s.includes('raceSection')&&!/float glisten/.test(s));
 }
 models.web.programs.set(false);
 dispose();
});
