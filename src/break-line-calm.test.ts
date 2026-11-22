import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {BREAK_CONFIG,breakPosition,createBreakProfile} from './break-profile';
import {aFramePeak,ridingDefaults} from './wave';
import {pocketArrivalTime} from './ride-geography';
import {setNagiBreakLine} from './break-line-calm';
import {NAGI_LINE_SAMPLES,createNagiOceanUniforms} from './nagi-ocean';
import {NAGI_CALM,createNagiPrograms} from './nagi-ocean-shader';
import {createClearwaterUniforms} from './clearwater-detail';
import {createOpenOceanUniforms} from './open-ocean';
import {createWater,createLightingUniforms} from './water';

// The line as the shader reads it (nagi-ocean-shader.ts noCalm): linear between samples, clamped at the ends.
const lineAt=(u:ReturnType<typeof createNagiOceanUniforms>,x:number)=>{
 const f=Math.min(Math.max((x-u.noLineFrame.value.x)*u.noLineFrame.value.y,0),NAGI_LINE_SAMPLES-1.001),i=Math.floor(f),l=u.noLine.value;
 return l[i]+(l[i+1]-l[i])*(f-i);
};

test('few white horses between the set\'s broken waves (user, Nov 22 2026: "the waves IRL clean that water up"): the line runs where each wave first breaks, outside everywhere the curl reaches',()=>{
 for(const id of ['temae','snapper','cloudbreak','pipeline','jbay'] as const){
  const c=BREAK_CONFIG[id];
  for(const seed of [1,7])for(const height of [2.5,4.2]){
   const profile=createBreakProfile(id,seed,c.length,c.start),s={...ridingDefaults,profile,height},u=createNagiOceanUniforms(),label=`${id} #${seed} ${height} m`;
   setNagiBreakLine(u,s,-1);
   const frame=u.noLineFrame.value,peak=aFramePeak(s),end=breakPosition(profile,1);
   assert.ok(frame.y>0&&frame.z===-1&&frame.w<-1e5,`${label}: a line, mirrored for the hand, no A-frame`);
   assert.ok(u.noLine.value.every(Number.isFinite),`${label}: finite`);
   // From well behind the takeoff (its whitewater spreads back along the reef) to past the ride's end.
   assert.ok(Math.abs(frame.x-(peak-NAGI_CALM.before))<1e-6&&Math.abs(frame.x+(NAGI_LINE_SAMPLES-1)/frame.y-(end+NAGI_CALM.after))<1e-3,`${label}: its span`);
   // Every wave of the set breaks at or inside it: the curl's path down the line never lies seaward of it.
   for(let x=peak;x<=end;x+=10)assert.ok(-48+s.waveSpeed/3.6*pocketArrivalTime(profile,x,s)>=lineAt(u,x)-1,`${label}: the curl at x ${x.toFixed(0)} breaks inside the line`);
   // The calm reaches its full strength between the takeoff and the end, and eases off beyond (up Snapper's point
   // as its wave does: below).
   const ends=u.noLineEnds.value;
   assert.ok(ends.x<ends.y&&(id==='snapper'||ends.y<=peak)&&ends.z===end&&ends.w>ends.z,`${label}: eased in behind the takeoff, out past the end`);
  }
 }
 // Up Snapper's point the wave gives way to the sea (break-profile.ts upThePoint), and the calm with it: over the same
 // 60 m, which its takeoff reaches into.
 const snapper=createBreakProfile('snapper',1,BREAK_CONFIG.snapper.length,BREAK_CONFIG.snapper.start),u=createNagiOceanUniforms();
 setNagiBreakLine(u,{...ridingDefaults,profile:snapper},1);
 assert.deepEqual([u.noLineEnds.value.x,u.noLineEnds.value.y],[20-40-60,20-40]);
 // An A-frame's opposite shoulder reads the ride's side of its peak.
 setNagiBreakLine(u,{...ridingDefaults,profile:snapper},1,true);assert.equal(u.noLineFrame.value.w,aFramePeak({...ridingDefaults,profile:snapper}));
 // No break (pools, the lab), or a hidden set's wave: no line, all the caps.
 setNagiBreakLine(u,undefined,1);assert.equal(u.noLineFrame.value.y,0);
 setNagiBreakLine(u,{...ridingDefaults,profile:snapper},1);setNagiBreakLine(u,{...ridingDefaults,profile:snapper,secret:{epoch:0} as never},1);assert.equal(u.noLineFrame.value.y,0);
});
test('inside the line the sea and the waves\' flat water keep a fifth of the open sea\'s whitecaps (none "looks unreal"); their chop, trade swell and rough reflection stay (a glassy inside read as "too perfect")',()=>{
 const light=createLightingUniforms(),cw=createClearwaterUniforms(),oo=createOpenOceanUniforms(),no=createNagiOceanUniforms(),programs=createNagiPrograms(),nagi={uniforms:no,programs};
 const wave=createWater(light,cw,undefined,nagi),ocean=createWater(light,cw,oo,nagi);programs.set(true);
 const compile=(w:ReturnType<typeof createWater>)=>{const s={uniforms:{} as Record<string,T.IUniform>,vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader};w.material.onBeforeCompile(s as never,{} as T.WebGLRenderer);return s;};
 for(const s of [compile(wave),compile(ocean)]){
  assert.ok(s.fragmentShader.includes(`uniform vec4 noLine[${NAGI_LINE_SAMPLES/4}],noLineFrame,noLineEnds;`)&&s.fragmentShader.includes('float noCalm(vec2 p)'));
  assert.ok(s.fragmentShader.includes(`smoothstep(${NAGI_CALM.from.toFixed(1)},${NAGI_CALM.to.toFixed(1)},inside)`));
  // A fifth of the caps, whole: where a value noise passes NAGI_CALM.keep (its smoothstepped bilinear hash passes .7 over
  // 20% of the water), not every cap faded to a fifth (grey).
  assert.ok(s.fragmentShader.includes(`noCapWeight*=1.-noIn*(1.-smoothstep(${(NAGI_CALM.keep-.05).toFixed(2)},${(NAGI_CALM.keep+.05).toFixed(2)},cwNoise(noRest/${NAGI_CALM.cell.toFixed(1)}`),'the caps');
  assert.equal(NAGI_CALM.keep,.7);
  // Not the chop or anything else: the sea's mask, its swell geometry and its normals are as they were.
  assert.equal(s.fragmentShader.split('noCalm(').length,3,'read once, for the caps (and declared)');
  assert.ok(!s.vertexShader.includes('noCalm'),'the swell geometry is untouched');
  assert.equal(s.uniforms.noLine,no.noLine);
 }
 assert.ok(NAGI_CALM.from<NAGI_CALM.to&&NAGI_CALM.to<=40,'eased in over a few tens of metres');
 for(const w of [wave,ocean]){w.material.dispose();w.reef.reefMap.value.dispose();}
 cw.cwSurface.value.dispose();oo.ooLong.value.dispose();no.noFoam.value.dispose();no.noCascades.value.dispose();
});
