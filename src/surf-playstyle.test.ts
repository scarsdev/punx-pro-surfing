import test from 'node:test';
import assert from 'node:assert/strict';
import {scoreForPlaystyle,playstylePresentation,type StyleScore} from './surf-playstyle';
const move=(kind:StyleScore['kind']):StyleScore=>({kind,points:1000,quality:.8,status:'banked',rotation:720});
test('purist rewards completed flowing turns and tubes; highlight rewards completed airs',()=>{
 assert.equal(scoreForPlaystyle('balanced',move('air')),1000);
 for(const kind of ['turn','barrel'] as const)assert.ok(scoreForPlaystyle('purist',move(kind))>scoreForPlaystyle('highlight',move(kind)));
 assert.ok(scoreForPlaystyle('highlight',move('air'))>scoreForPlaystyle('purist',move('air')));
});
test('style never banks pending or failed moves and quality matters',()=>{
 for(const style of ['purist','balanced','highlight'] as const)for(const status of ['building','bailed'] as const)assert.equal(scoreForPlaystyle(style,{...move('air'),status}),0);
 assert.ok(scoreForPlaystyle('purist',move('turn'))>scoreForPlaystyle('purist',{...move('turn'),quality:.2}));
 assert.equal(scoreForPlaystyle('highlight',{...move('air'),points:NaN}),0);
});
test('cinematic intensity is optional and bounded for high-amplitude valid play',()=>{
 assert.equal(playstylePresentation('purist',move('air')).cameraPunch,0);
 assert.ok(playstylePresentation('highlight',move('air')).cameraPunch>playstylePresentation('balanced',move('air')).cameraPunch);
 assert.equal(playstylePresentation('highlight',move('turn')).speedLines,0);
});
