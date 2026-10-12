import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {execFileSync} from 'node:child_process';
import {captureClipsUrl,captureMotionRequested,KSPS_CLIPS_URL,mergeCaptureClips,parseCaptureClips} from './capture-motion';
const clip=(name:string,d=1)=>new T.AnimationClip(name,d,[new T.QuaternionKeyframeTrack('pelvis.quaternion',[0,d],[0,0,0,1,0,0,0,1])]);
test('capture motion is opt-in by URL',()=>{
 assert.equal(captureMotionRequested('?motion=capture&break=snapper'),true);
 assert.equal(captureMotionRequested('?break=snapper'),false);
});
test('captured clips replace authored clips of the same name only',()=>{
 const {clips,names}=mergeCaptureClips([clip('Trim',2.4),clip('BottomTurn',2.6)],[clip('Trim',3)]);
 assert.deepEqual(clips.map(c=>c.name).sort(),['BottomTurn','Trim']);
 assert.equal(clips.find(c=>c.name==='Trim')!.duration,3);assert.deepEqual([...names],['Trim']);
});
test('clip JSON round-trips from the bake tool format',()=>{
 const parsed=parseCaptureClips({clips:[T.AnimationClip.toJSON(clip('Trim',1.5))]});
 assert.equal(parsed[0].name,'Trim');assert.equal(parsed[0].duration,1.5);
 assert.throws(()=>parseCaptureClips({}));
});
test('?motion=ksps loads the local KSPS study clips, and that data can never be committed',()=>{
 assert.equal(captureMotionRequested('?motion=ksps'),true);
 assert.equal(captureClipsUrl('?motion=ksps'),KSPS_CLIPS_URL);
 assert.ok(KSPS_CLIPS_URL.startsWith('/ksps-local/'),'served from public/ksps-local');
 // (Clips made from the user's own Kelly Slater's Pro Surfer disc: study only, never in the repo.)
 const git=(...a:string[])=>execFileSync('git',a,{encoding:'utf8'}).trim();
 assert.equal(git('ls-files','public/ksps-local'),'','nothing under public/ksps-local is tracked');
 assert.match(git('check-ignore','-v','--no-index','public/ksps-local/surfer-ksps/clips.json'),/\.gitignore:\d+:public\/ksps-local\//);
});
