import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector4} from 'three';
import {REEF_LOOK,REEF_WATER_ART,reefFace,reefFaceUniform,reefGradeRgb,reefLineScale,reefLookFromQuery,REEF_GRADE_GLSL} from './reef-look';
import {LV_WATER_ART,lvCurtainFromQuery,waterArtFromQuery} from './water-v5';
import {addClearwaterOptics} from './clearwater-shader';
import {createBreakProfile} from './break-profile';
import {peelPosition,ridingDefaults,waveLifecycle,type WaveSettings} from './wave';
import {reefFeatherWind,wallFeatherEmission} from './crest-spray';
import {advanceReefGrade,createCineLens} from './cine-lens';

test('V6 · Reef is its own direction, picked only by an explicit ?water=6, drawn on V5\'s water',()=>{
 assert.equal(REEF_WATER_ART,6);assert.notEqual(REEF_WATER_ART,LV_WATER_ART);
 assert.equal(reefLookFromQuery(new URLSearchParams('water=6')),true);
 for(const q of ['water=1','water=4','water=5','graphics=6',''])assert.equal(reefLookFromQuery(new URLSearchParams(q)),false,q);
 // (V5's spray, mist and character: the user, Nov 5; at first V1's.)
 assert.equal(waterArtFromQuery(new URLSearchParams('water=6')),3,'V5\'s water');
 assert.equal(lvCurtainFromQuery(new URLSearchParams('water=6')),false,'not the LV curtain');
 // (The others as before.)
 assert.equal(waterArtFromQuery(new URLSearchParams('water=1')),0);assert.equal(waterArtFromQuery(new URLSearchParams('water=5')),3);
});

test('its face lines come to every break; Waimea and Beran keep their own; none in Teahupoʻo\'s barrel',()=>{
 const own=new Vector4(),pipe=new Vector4(),chopes=new Vector4();
 // Off: the shader's own path (w 0), so every other direction draws its lines exactly as before.
 assert.deepEqual(reefFaceUniform(new Vector4(),false,'pipeline',4).toArray(),[1,0,1,0]);
 assert.deepEqual(reefFaceUniform(own,true,'waimea',4).toArray(),[1,0,1,0],'Waimea\'s lines as the user approved them');
 assert.deepEqual(reefFaceUniform(own,true,'beran',3).toArray(),[1,0,1,0]);
 assert.equal(reefFace('waimea').lines,.5,'the bay wall at half, as in the other directions');assert.equal(reefFace('beran').lines,1);
 reefFaceUniform(pipe,true,'pipeline',3);reefFaceUniform(chopes,true,'teahupoo',3);
 assert.equal(pipe.w,1);assert.ok(reefFace('pipeline').lines>0&&reefFace(undefined).lines>0,'the wave pool too');
 assert.ok(pipe.y>0,'they leave the curl and the lip');
 assert.equal(chopes.z,0,'nothing in Teahupoʻo\'s bending barrel');assert.ok(chopes.y>=pipe.y,'clear of its throw further ahead');
 assert.ok(reefFace('teahupoo').lines<REEF_LOOK.lines,'lighter on its glassy face');
});

test('the lines close up on a smaller wave and never past a floor',()=>{
 assert.equal(reefLineScale(REEF_LOOK.lineHeight),1);assert.equal(reefLineScale(30),1);
 assert.ok(reefLineScale(2)<reefLineScale(4)&&reefLineScale(4)<1);
 assert.equal(reefLineScale(0),REEF_LOOK.minScale);
});

test('the shader leaves the lines as they were unless the mode is on',()=>{
 const shader={vertexShader:'#include <begin_vertex>',fragmentShader:`void main() {
   vec2 q=mix(waterWorld.xz*.8+vec2(waveTime*.08,-waveTime*.11),flow*.65,foam);
normal=normalize(normal+mat3(viewMatrix)*vec3(grad.x,0.,grad.y)*mix(1.1,2.2,foam)*mix(1.,.7,art*(1.-foam)));
   }
   vec3 reflected=skyRadiance(reflect(-toEye,worldNormal));
   vec3 opticalWater=vec3(0.);
   opticalWater=mix(opticalWater,blueCoast,coastalBlue*.82);
}`,uniforms:{}};
 addClearwaterOptics(shader,{} as never);
 const f=shader.fragmentShader,reef=f.indexOf('if(cwReefFace.w>0.){'),lines=f.indexOf('if(cwFaceLines>0.){');
 assert.ok(lines>0&&reef>lines,'inside the face lines');
 assert.ok(/vec2 fc=cwCoord;\s*if\(cwReefFace\.w>0\.\)\{/.test(f),'their coordinate untouched when off');
 assert.ok(/if\(cwReefFace\.y>0\.\)face\*=/.test(f),'the curl clearing only with a distance');
});

test('a standing wall feathers ahead of the curl at any break in the mode, none behind it; Waimea\'s own reach kept',()=>{
 const ride=(id:'waimea'|'pipeline'|'jbay')=>{const s={...ridingDefaults,height:4,profile:createBreakProfile(id,1)} as WaveSettings;
  let t=0;while(waveLifecycle(t,s).breaking<.999)t+=.1;t+=2;return {s,t,p:peelPosition(waveLifecycle(t,s).peelTime,s)};};
 for(const id of ['pipeline','jbay'] as const){
  const w=ride(id),reach=reefFace(id).feather;let off=0,on=0;
  for(let a=10;a<=reach;a+=5){off+=wallFeatherEmission(w.p+a,w.t,w.s);on+=wallFeatherEmission(w.p+a,w.t,w.s,reach);}
  assert.equal(off,0,`${id}: none outside the mode`);assert.ok(on>1,`${id}: ${on.toFixed(2)}`);
  assert.equal(wallFeatherEmission(w.p-10,w.t,w.s,reach),0,'none behind the curl');
  assert.equal(wallFeatherEmission(w.p+reach+20,w.t,w.s,reach),0,'none past its reach');
 }
 const w=ride('waimea');
 for(let a=10;a<=200;a+=10)assert.equal(wallFeatherEmission(w.p+a,w.t,w.s,REEF_LOOK.feather),wallFeatherEmission(w.p+a,w.t,w.s),'the bay wall\'s own');
 const pipe=ride('pipeline');
 assert.equal(wallFeatherEmission(pipe.p+30,pipe.t,{...pipe.s,secret:{} as never},REEF_LOOK.feather),0,'none on a secret wave');
});

test('the grade darkens and cools the mid-tones but keeps the whites white and the blacks black',()=>{
 assert.deepEqual(reefGradeRgb([.4,.5,.6],0),[.4,.5,.6],'off: nothing');
 assert.deepEqual(reefGradeRgb([1,1,1],1),[1,1,1],'whitewater stays pure white');
 assert.deepEqual(reefGradeRgb([0,0,0],1),[0,0,0]);
 const mid=[.45,.55,.65] as const,g=reefGradeRgb(mid,1),l=(c:readonly number[])=>.2126*c[0]+.7152*c[1]+.0722*c[2];
 assert.ok(l(g)<l(mid)*.92,`mid-tones down: ${l(mid).toFixed(3)} → ${l(g).toFixed(3)}`);
 assert.ok(g[2]/g[0]>mid[2]/mid[0],'cooler');
 assert.match(REEF_GRADE_GLSL,/uniform float cineGrade;/);
 const lens=createCineLens();assert.equal(lens.grade,0);
 for(let n=0;n<120;n++)advanceReefGrade(lens,true,1/60);assert.ok(lens.grade>.99,'eases in');
 const held=lens.grade;advanceReefGrade(lens,false,0);assert.equal(lens.grade,held,'paused: held');
 for(let n=0;n<300;n++)advanceReefGrade(lens,false,1/60);assert.equal(lens.grade,0,'all the way off: the pass can stand down');
});

test('the mode\'s wall feathering is mostly held back in still air and all there in a 10 kn wind, from any quarter',()=>{
 const calm=REEF_LOOK.featherCalm,ten=5.144;
 assert.equal(reefFeatherWind([0,0],calm),calm);assert.ok(calm<=.2);
 assert.ok(Math.abs(reefFeatherWind([0,-ten],calm)-1)<1e-3);assert.ok(Math.abs(reefFeatherWind([ten,0],calm)-1)<1e-3);
 assert.ok(reefFeatherWind([0,-ten*.5],calm)>calm&&reefFeatherWind([0,-ten*.5],calm)<1);
 assert.equal(reefFeatherWind([0,-30],calm),1);
});
