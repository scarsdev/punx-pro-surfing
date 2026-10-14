/**
 * Free Surf's wave height picker draws the swell it names (free-surf-height.ts): a wave in the menus' cream line
 * (the user, Oct 2026: the old five rising bars "look like phone reception bars"; "animate a small wave growing into
 * bigger wave"). Menehune's is a gentle rounded swell; up through Head High and Overhead the face steepens and the lip
 * starts to throw; Double Over and Swells here pitch into a barrel with spray off the lip. Stepping the size, the wave
 * grows or settles into the new one (SWELL_WAVE.ease); while it's shown it breathes, the lip throwing a touch further
 * and back.
 */
export const SWELL_WAVE={
 /** The drawing (SVG units): its size, the sea's line, the crest's place along it, the biggest wave's height. */
 width:240,height:96,sea:86,crest:112,tall:72,
 /** Per size (2-6 m): its height (share of `tall`) and how far it curls over (0 a rounded swell, 1 a barrel). */
 shape:{2:[.26,0],3:[.44,.2],4:[.62,.48],5:[.81,.76],6:[1,1]} as Readonly<Record<number,readonly [number,number]>>,
 /** Seconds to grow into a new size (time constant), and the breathing: its period (s) and how much the lip moves. */
 ease:.22,breathe:2.8,lipMove:.06,
} as const;

export interface SwellWave {height:number;curl:number}
/** The wave a size is drawn as (an unknown size: the middle one). */
export function swellWaveShape(size:number):SwellWave{
 const [height,curl]=SWELL_WAVE.shape[size]??SWELL_WAVE.shape[4];
 return {height,curl};
}
/** One frame's step toward the size's wave (in place). */
export function easeSwellWave(wave:SwellWave,target:SwellWave,dt:number){
 const k=dt>0&&Number.isFinite(dt)?1-Math.exp(-Math.min(dt,.1)/SWELL_WAVE.ease):0;
 wave.height+=(target.height-wave.height)*k;wave.curl+=(target.curl-wave.curl)*k;
 return wave;
}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
/** The wave's key points: the crest; the lip's tip; the tube's ceiling, back wall and the trough it lands in. */
export function swellWaveLip(wave:SwellWave,breath=0){
 const W=SWELL_WAVE,H=W.tall*Math.max(0,wave.height),c=Math.max(0,Math.min(1,wave.curl)),base=W.sea,cx=W.crest,top=base-H;
 const throwX=H*(.12+.68*c)*(1+W.lipMove*breath*c);
 // The lip's tip: out in front of the crest, lower as it pitches.
 const tip=[cx+throwX,base-H*(1-.56*c)] as const;
 // The tube's ceiling (the lip's underside at its highest), the back wall's deepest point and the trough in front.
 const lipThick=H*.11,ceil=[mix(tip[0],cx+throwX*.42,c),mix(tip[1],top+lipThick,c)] as const;
 const wall=[ceil[0]+H*(.75*(1-c)*(1-c)-.24*c),(ceil[1]+base)/2] as const;
 const trough=[mix(cx+throwX+18+H*.9,tip[0]+3,c),base] as const;
 return {H,c,top,tip,ceil,wall,trough,spray:Math.max(0,(c-.4)/.6)};
}
const f=(n:number)=>n.toFixed(1);
/** The wave's outline as an SVG path: the sea coming in from the left, up the back to the crest, over and out to the
 * lip's tip, back up under the lip to the tube's ceiling, down its back wall (the face) to the trough, then the flat
 * water in front. `breath` (-1..1) moves the lip a little. */
export function swellWavePath(wave:SwellWave,breath=0){
 const W=SWELL_WAVE,base=W.sea,cx=W.crest,{H,c,top,tip,ceil,wall,trough}=swellWaveLip(wave,breath);
 return [
  `M0 ${f(base)}`,
  // The back: a long smooth rise to the crest.
  `C${f(cx-64-H*.3)} ${f(base)} ${f(cx-26-H*.4)} ${f(top)} ${f(cx)} ${f(top)}`,
  // Over the crest and out to the lip's tip.
  `C${f(mix(cx+H*.3,cx+(tip[0]-cx)*.66,c))} ${f(top-H*.02*c)} ${f(tip[0]+(tip[0]-cx)*.08*c)} ${f(mix(top,tip[1]-(tip[1]-top)*.7,c))} ${f(tip[0])} ${f(tip[1])}`,
  // Back up under the lip to the ceiling.
  `C${f(tip[0]-H*.04*c)} ${f(tip[1]-(tip[1]-ceil[1])*.6)} ${f(ceil[0]+(tip[0]-ceil[0])*.5)} ${f(ceil[1])} ${f(ceil[0])} ${f(ceil[1])}`,
  // Down the tube's back wall to its deepest...
  `C${f(ceil[0]+(wall[0]-ceil[0])*.55)} ${f(ceil[1]+(wall[1]-ceil[1])*.45*(1-c))} ${f(wall[0])} ${f(wall[1]-(wall[1]-ceil[1])*.55)} ${f(wall[0])} ${f(wall[1])}`,
  // ...and out along the bottom to the trough.
  `C${f(wall[0])} ${f(wall[1]+(base-wall[1])*.55)} ${f(trough[0]-(trough[0]-wall[0])*.45)} ${f(base)} ${f(trough[0])} ${f(base)}`,
  // The flat water in front.
  `L${f(W.width)} ${f(base)}`,
 ].join(' ');
}
/** Spray blowing back off the top of a pitching wave (offshore): `count` drops, each living `life` s, lifting off
 * between the crest and the lip and carried back over the wave as they fade. Where each one is at `time` (SVG units),
 * its radius and opacity (all 0 on a rounded swell). */
export const SWELL_SPRAY={count:9,life:1.5,radius:[.7,1.5] as const,opacity:.75};
export function swellSpray(wave:SwellWave,time:number,breath=0){
 const W=SWELL_WAVE,{H,top,tip,spray}=swellWaveLip(wave,breath),S=SWELL_SPRAY;
 const rand=(n:number)=>{const x=Math.sin(n*127.1+17.7)*43758.5453;return x-Math.floor(x);};
 return Array.from({length:S.count},(_,i)=>{
  const clock=time/S.life+i/S.count,cycle=Math.floor(clock),p=clock-cycle,seed=i*31+cycle*7;
  const from=W.crest+(tip[0]-W.crest)*(.15+.6*rand(seed)),drift=H*(.35+.4*rand(seed+1));
  return {x:from-drift*p,y:top-1-H*(.12+.14*rand(seed+2))*Math.sin(p*Math.PI*.8)-H*.06*p*p,
   r:mix(S.radius[0],S.radius[1],rand(seed+3))*(1-.4*p),opacity:S.opacity*spray*Math.sin(p*Math.PI)};
 });
}
