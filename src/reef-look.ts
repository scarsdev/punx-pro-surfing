/** V6 · Reef: Waimea's set wall at every break (the user, Nov 5 2026, of Waimea's wall paused on the jetski-angled
 * camera before it broke: "i think it is the best looking wave design we've made to date. I dont want to lose the other
 * modes either but can we make this a reef visual mode and add it as a new mode? Can we make it work on other cams
 * also?"). Its own water art direction, picked only by an explicit ?water=6 or the Water Art choice; every other
 * direction draws as before. It draws on V5 · Wind & light's water, its spray, mist and character (the user, Nov 5:
 * "i want the lines added of v6 and the spray and mist and character of v5 also"; at first V1's, as the wall was seen),
 * B / L3 boost with it as in V5, and adds, at every break:
 * - the lines down the face (clearwater-shader.ts cwFaceLines, Waimea's and Beran's own, wave.ts faceLines): low
 *   ridges running from the lip toward the trough that catch the sky sideways, which on C's steep water is the silvery
 *   streaked sheet over a navy wall. Their spacing follows the wave's size (`lineHeight`: the height they were drawn
 *   for; smaller waves' lines closer, down to `minScale` of it), and near the curl (`clear` m ahead of it and behind)
 *   they leave the barrel's ceiling, the curl and the lip, keeping only the low face under it (`tube`: how much; none
 *   in Teahupoʻo's bending barrel, which the user wanted glassy: wave.ts FACE_GLASS).
 * - the feathering off a standing wall (crest-spray.ts WALL_FEATHER), from 6 m ahead of the curl out to `feather` m
 *   (Waimea's bay wall keeps its own reach). Only `featherCalm` of it in still air, all of it from a 10 kn wind
 *   (crest-spray.ts reefFeatherWind).
 * - on every camera, not only the filmed ones: the filmed views' lens (cine-lens.ts: vignette, background grain and
 *   softening) and a grade (REEF_GRADE) standing in for the darkened, cooler picture the wall was seen through.
 * Lines and the sheen need the Clearwater water (B-E); choosing the mode on A switches to C. */
export const REEF_WATER_ART=6;
export const reefLookFromQuery=(query:URLSearchParams)=>query.get('water')==='6';
/** `own`: the break's own lines (Waimea's bay wall, Beran's ragged reef), drawn exactly as in the other directions. */
export interface ReefFace {lines:number;clear:number;tube:number;feather:number;own?:boolean}
export const REEF_LOOK={lines:.5,lineHeight:8,minScale:.45,clear:10,tube:1,feather:70,featherCalm:.15,
 breaks:{
  // Waimea and Beran keep their own lines as the user approved them (the bay wall at half: at full they hung down its
  // face like a curtain); Waimea's bay wall keeps its own feathering reach.
  waimea:{own:true},beran:{lines:1,own:true},
  // Teahupoʻo: none in its glassy, bending barrel, its ceiling, curl or lip; lighter on the open face ahead.
  teahupoo:{lines:.35,clear:18,tube:0},
 } as Readonly<Record<string,Partial<ReefFace>>>,
};
/** The break's reef face (REEF_LOOK, its own values over the defaults). */
export function reefFace(id:string|undefined):ReefFace{
 const own=id?REEF_LOOK.breaks[id]:undefined,L=REEF_LOOK;
 return {lines:own?.lines??L.lines,clear:own?.clear??L.clear,tube:own?.tube??L.tube,feather:own?.feather??L.feather,own:!!own?.own};
}
/** The lines' spacing for a wave `height` m high: 1 at REEF_LOOK.lineHeight and over, closer below it. */
export const reefLineScale=(height:number)=>Math.min(1,Math.max(REEF_LOOK.minScale,Math.sqrt(Math.max(0,height)/REEF_LOOK.lineHeight)));
/** clearwater-shader.ts cwReefFace: (spacing scale, curl clearing m, kept in the tube 0-1, on). Off (w 0): the lines are
 * drawn exactly as before. */
export function reefFaceUniform<T extends {set(x:number,y:number,z:number,w:number):unknown}>(out:T,on:boolean,id:string|undefined,height:number):T{
 if(!on){out.set(1,0,1,0);return out;}
 const f=reefFace(id);if(f.own)out.set(1,0,1,0);else out.set(reefLineScale(height),f.clear,f.tube,1);return out;
}
/** The grade (display-referred, after tone mapping): the mid-tones down and a little greyer and cooler, as the wall read
 * through the darkened pause screen, with the whites kept white (whitewater stays pure white) and the blacks where they
 * were. `gamma` darkens the mid-tones (1 none), `desaturate` the share of colour taken out, `cool` the shadows' and
 * mid-tones' tint (none in the whites). */
export const REEF_GRADE={gamma:1.3,desaturate:.22,cool:[.95,.985,1.04] as const,ease:.4};
/** REEF_GRADE_GLSL's cineGradeAt in numbers (display rgb 0-1, `amount` 0-1), for the tests. */
export function reefGradeRgb(c:readonly [number,number,number],amount:number):[number,number,number]{
 if(amount<=0)return [...c];
 const l=.2126*c[0]+.7152*c[1]+.0722*c[2],t=Math.min(1,Math.max(0,(l-.55)/.4)),white=t*t*(3-2*t);
 return c.map((v,i)=>{let g=v+(l-v)*REEF_GRADE.desaturate*amount;g=Math.max(g,0)**(1+(REEF_GRADE.gamma-1)*amount);
  g*=1+(REEF_GRADE.cool[i]-1)*amount*(1-white);return Math.min(1,Math.max(0,g));}) as [number,number,number];
}
export const REEF_GRADE_GLSL=`uniform float cineGrade;
vec3 cineGradeAt(vec3 c){
 if(cineGrade<=0.)return c;
 float l=dot(c,vec3(.2126,.7152,.0722));
 vec3 g=mix(c,vec3(l),${REEF_GRADE.desaturate.toFixed(3)}*cineGrade);
 g=pow(max(g,0.),vec3(1.+${(REEF_GRADE.gamma-1).toFixed(3)}*cineGrade));
 g*=mix(vec3(1.),vec3(${REEF_GRADE.cool.map(v=>v.toFixed(3)).join(',')}),cineGrade*(1.-smoothstep(.55,.95,l)));
 return clamp(g,0.,1.);
}
`;
