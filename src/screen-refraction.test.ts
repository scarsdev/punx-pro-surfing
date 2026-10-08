import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshPhysicalMaterial} from 'three';
import {setWaterSeeThrough} from './water';

test("'screen' see-through turns three's transmission off and the shader's own copy-refraction on",()=>{
 const m=new MeshPhysicalMaterial();const v0=m.version;
 setWaterSeeThrough(m,.94,'screen');
 assert.equal(m.transmission,0,'no transmission pass: three draws no second scene');
 assert.ok('CW_SCREEN_TRANSMISSION' in m.defines!,'the shader refracts the copy instead');
 assert.equal(m.userData.seeThrough,.94);assert.ok(m.version>v0,'recompiled');
 const v1=m.version;setWaterSeeThrough(m,.94,'screen');assert.equal(m.version,v1,'no recompile when nothing changes');
});

test("'three' (and none to see through) is the plain transmission material",()=>{
 const m=new MeshPhysicalMaterial();
 setWaterSeeThrough(m,.94,'screen');setWaterSeeThrough(m,.94,'three');
 assert.equal(m.transmission,.94);assert.ok(!('CW_SCREEN_TRANSMISSION' in m.defines!));
 setWaterSeeThrough(m,0,'screen');
 assert.equal(m.transmission,0);assert.ok(!('CW_SCREEN_TRANSMISSION' in m.defines!),'nothing shows through: no copy needed');
});
