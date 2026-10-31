import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {ROUGH_DIFFUSE,roughDiffuse,roughDiffuseCount,setRoughDiffuse} from './rough-diffuse';

test('the Graphics setting turns rough diffuse on and off, recompiling only when it changes',()=>{
 setRoughDiffuse(false);
 const sand=roughDiffuse(new T.MeshPhysicalMaterial(),'ground'),shorts=roughDiffuse(new T.MeshPhysicalMaterial(),'cloth');
 assert.equal(sand.diffuseRoughness,0,'off: plain Lambert, the program without EON');
 const before=sand.version;setRoughDiffuse(true);
 assert.equal(sand.diffuseRoughness,ROUGH_DIFFUSE.ground);assert.equal(shorts.diffuseRoughness,ROUGH_DIFFUSE.cloth);
 assert.ok(sand.version>before,'needsUpdate: the program changes with USE_DIFFUSE_ROUGHNESS');
 const on=sand.version;setRoughDiffuse(true);assert.equal(sand.version,on,'the same setting again changes nothing');
 const rock=roughDiffuse(new T.MeshPhysicalMaterial(),'rock');assert.equal(rock.diffuseRoughness,ROUGH_DIFFUSE.rock,'made while on: on');
 assert.equal(roughDiffuseCount(),3);
 rock.dispose();assert.equal(roughDiffuseCount(),2,'a disposed material is let go');
 setRoughDiffuse(false);assert.equal(sand.diffuseRoughness,0);assert.equal(roughDiffuseCount(),0);
 sand.dispose();shorts.dispose();
});
