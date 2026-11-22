import {BREAK_ORIGIN,POINT_END,breakPosition} from './break-profile';
import {NAGI_LINE_SAMPLES,type NagiOceanUniforms} from './nagi-ocean';
import {NAGI_CALM} from './nagi-ocean-shader';
import {aFramePeak,type WaveSettings} from './wave';

/** The swell's travel (waveLifecycle) when its lip first forms, at the takeoff (wave.ts aFramePeak). */
const FIRST_LIP=-13.5;
/**
 * Water model D's break line (nagi-ocean-shader.ts NAGI_CALM): the outside edge of the surf zone, for the ride's wave
 * `s`. Every wave of the set (lineup-waves.ts) is the ridden wave a set spacing earlier or later, so each first breaks
 * where it did: its crest lying along this line as the lip first forms at the takeoff, and only further in from there
 * down the line. (The crest comes in straight: crest-bend.ts bends it only past the reef's end, and in toward land.) Shoreward of it lies the water between the set's broken waves, where the sea's whitecaps stop;
 * seaward of it they run on. The broken wave spreads behind the takeoff too (at Temae its whitewater
 * runs 150 m and more back along the reef), so the line runs NAGI_CALM.before m behind it, and past the end of the ride
 * NAGI_CALM.after m, sampled at NAGI_LINE_SAMPLES even steps; the calm eases out over NAGI_CALM.after m beyond either
 * end, and up a point where the wave gives way to the sea (break-profile.ts upThePoint, POINT_END: Snapper's). `aFrame`:
 * the break is an A-frame, its opposite shoulder mirrored about the takeoff (a-frame-mirror.ts), and its surf zone with it.
 */
export function setNagiBreakLine(u:Pick<NagiOceanUniforms,'noLine'|'noLineFrame'|'noLineEnds'>,s:WaveSettings|undefined,hand:number,aFrame=false){
 const p=s?.profile;
 // (Not on a hidden set's wave, which breaks on its own clock: the sea keeps all its caps.)
 if(!s||!p||s.secret){u.noLineFrame.value.y=0;return;}
 const peak=aFramePeak(s),end=Math.max(peak+1,breakPosition(p,1));
 const x0=peak-NAGI_CALM.before,x1=end+NAGI_CALM.after,n=NAGI_LINE_SAMPLES,step=(x1-x0)/(n-1),line=u.noLine.value;
 line.fill(FIRST_LIP);
 u.noLineFrame.value.set(x0,1/step,hand,aFrame?peak:-1e6);
 const point=POINT_END[p.id];
 u.noLineEnds.value.set(point===undefined?x0-NAGI_CALM.after:BREAK_ORIGIN-point-60,point===undefined?x0:BREAK_ORIGIN-point,end,x1);
}
