// Export the game's authored V4 BottomTurn (surfer-study.glb) as clip JSON for the fixed-board viewer.
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {loadDriver} from '../../tools/mocap/driver';
const {clips}=await loadDriver();
const out=['BottomTurn'].map(n=>T.AnimationClip.toJSON(clips.find(c=>c.name===n)!));
writeFileSync('/Users/spirit/Documents/Codex/2026-09-06/can/outputs/wave-lab-ksps-anim/public/ksps-local/ours-bt.json',JSON.stringify({clips:out}));
console.log('ok',out.map(c=>c.name+':'+c.duration+':'+c.tracks.length));
