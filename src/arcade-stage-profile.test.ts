import assert from 'node:assert/strict';
import test from 'node:test';
import {ARCADE_STAGE_PROFILES,arcadeAirMask,arcadeDepthAt,arcadeFoliageMask,arcadeMaskGlsl,arcadeStaticMask,arcadeWaterMask} from './arcade-stage-profile';

test('all authored stage profiles keep moving regions away from static silhouettes',()=>{
 const cloud=ARCADE_STAGE_PROFILES.cloudbreak;
 assert(arcadeWaterMask(cloud,.42,.46)>.5);
 assert.equal(arcadeWaterMask(cloud,.72,.29),0);
 assert(arcadeAirMask(cloud,.48,.12)>.5);
 assert(arcadeFoliageMask(cloud,.08,.22)>.5);

 const jbay=ARCADE_STAGE_PROFILES.jbay;
 assert(arcadeWaterMask(jbay,.26,.49)>.5);
 assert.equal(arcadeWaterMask(jbay,.73,.35),0);
 assert.equal(arcadeAirMask(jbay,.055,.292),0);
 assert(arcadeFoliageMask(jbay,.92,.48)>.5);

 const hts=ARCADE_STAGE_PROFILES.hts;
 assert(arcadeWaterMask(hts,.28,.61)>.5);
 assert.equal(arcadeWaterMask(hts,.78,.46),0);
 assert(arcadeAirMask(hts,.33,.12)>.5);
 assert(arcadeFoliageMask(hts,.74,.13)>.5);

 const teah=ARCADE_STAGE_PROFILES.teahupoo;
 assert(arcadeWaterMask(teah,.74,.66)>.5);
 assert.equal(arcadeWaterMask(teah,.38,.18),0);
 assert.equal(arcadeWaterMask(teah,.26,.43),0);
 assert.equal(arcadeAirMask(teah,.66,.29),0);
 assert.equal(arcadeAirMask(teah,.73,.35),0);
 assert(arcadeAirMask(teah,.78,.16)>.5);
 assert(arcadeFoliageMask(teah,.10,.25)>.5);
});

test('depth mesh brings foreground detail toward the camera and exposes generated masks',()=>{
 const profile=ARCADE_STAGE_PROFILES.cloudbreak;
 assert(arcadeDepthAt(profile,.42,.92)>arcadeDepthAt(profile,.42,.46));
 assert(arcadeStaticMask(ARCADE_STAGE_PROFILES.hts,.78,.46)>.5);
 const glsl=arcadeMaskGlsl(profile);
 assert.match(glsl,/float waterMask\(vec2 p\)/);
 assert.match(glsl,/float foliageMask\(vec2 p\)/);
});
