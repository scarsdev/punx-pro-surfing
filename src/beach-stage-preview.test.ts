import assert from 'node:assert/strict';
import test from 'node:test';
import {resolveBeachStagePreview,sampleBeachStageHeat} from './beach-stage-preview';

const query=(heat:unknown,extra:Record<string,string>={})=>new URLSearchParams({preview:'heat',previewBreak:'desert-point',previewHeat:JSON.stringify(heat),...extra}).toString();

test('valid preview payload is selected and left untouched',()=>{
 const heat=sampleBeachStageHeat('bluey-finnegan','desert-point'),before=JSON.stringify(heat),resolved=resolveBeachStagePreview(query(heat),'bluey-finnegan');
 assert.equal(resolved?.source,'Sample heat');assert.deepEqual(resolved?.heat,heat);assert.equal(JSON.stringify(heat),before);
});

test('invalid preview payload falls back to the requested local venue sample',()=>{
 const resolved=resolveBeachStagePreview('preview=heat&previewBreak=jbay&previewHeat=%7Bbad','bluey-finnegan');
 assert.equal(resolved?.source,'Sample heat');assert.equal(resolved?.heat.breakId,'jbay');assert.equal(resolved?.heat.entrants[0].surferId,'bluey-finnegan');
});

test('mismatched surfer or venue never falls through to saved-state semantics',()=>{
 const heat=sampleBeachStageHeat('bluey-finnegan','desert-point');
 const wrongSurfer=resolveBeachStagePreview(query(heat),'cletus-rawlins');assert.equal(wrongSurfer?.heat.entrants[0].surferId,'cletus-rawlins');assert.equal(wrongSurfer?.heat.breakId,'desert-point');
 const wrongVenue=resolveBeachStagePreview(query(sampleBeachStageHeat('bluey-finnegan','jbay')),'bluey-finnegan');assert.equal(wrongVenue?.heat.breakId,'desert-point');assert.equal(wrongVenue?.heat.entrants[0].surferId,'bluey-finnegan');
});
