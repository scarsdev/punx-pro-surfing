import {SEABED_BOULDER,SEABED_MIXED,SEABED_ROCK} from './seabed-glsl';
import {INITIAL_BREAKS,isInitialBreak,initialBreakRecord,type InitialBreakId} from './initial-breaks';
import {snapperMapShore,snapperMapLayout,snapperMapLength,snapperWorldToMap,snapperMapDistances,snapperMapPark} from './snapper-map';
import type {BreakId} from './break-profile';

/** Reference-informed scenery, in the game's down-line/shoreward coordinates.
 * Not a georeferenced survey or a replacement for the existing wave physics.
 * Keeping this field independent of time and wave seed prevents a swimming reef.
 */
export const REEF_BOUNDS={x0:-420,x1:1040,v0:-280,v1:650} as const;
export function reefBounds(id:BreakId,length=480){
 const base=id==='teahupoo'||id==='desert-point'?{...REEF_BOUNDS,x0:-1050,x1:1700,v1:id==='teahupoo'?850:650}:REEF_BOUNDS;
 return {...base,x0:Math.min(base.x0,-length*.6-120),x1:Math.max(base.x1,20+length+320)};
}
export const REEF_DEPTH_RANGE=40;
const REEF_SLOPES={...initialBreakRecord((_,d)=>d.coast.slope),cloudbreak:.51,jbay:.58,snapper:.53,hts:.46,'desert-point':.39,teahupoo:.46};
export const reefSlope=(id:BreakId)=>REEF_SLOPES[id];
export const reefLine=(id:BreakId,x:number)=>6+(x-20)*reefSlope(id);
/** A-frame breaks (Lowers, Duranbah) sit on an upside-down-V bank: the offshore
 * edge of the ridden side's bank mirrored about the peak, so it reaches furthest
 * out at the peak and sweeps back toward the (unchanged, straight) beach on both
 * shoulders. Wave-space x of the peak (aFramePeak at riding defaults; test-pinned). */
export const A_FRAME_AXIS=-26;
export const aFrameFold=(id:BreakId,x:number)=>isInitialBreak(id)&&INITIAL_BREAKS[id].aFrame&&x<A_FRAME_AXIS?2*A_FRAME_AXIS-x:x;
/** Across-shore distance from the bank edge (equals z - reefLine except on the mirrored side of an A-frame). */
export const bankAcross=(id:BreakId,x:number,z:number)=>z-reefLine(id,aFrameFold(id,x));
/** 0-1: how far the reef has shoaled at x (INITIAL_BREAKS shoal: over ~100 m around `from` of the ride,
 * which starts at wave x 20). */
export const reefShoal=(id:BreakId,x:number,length=480)=>{const s=isInitialBreak(id)?INITIAL_BREAKS[id].shoal:undefined;return s?smooth(20+s.from*length-50,20+s.from*length+50,x):0;};
/** 0-1: how far the reef's inside has come up under the wave at x (INITIAL_BREAKS shoal.inside). */
export const reefInside=(id:BreakId,x:number,length=480)=>{const s=isInitialBreak(id)?INITIAL_BREAKS[id].shoal?.inside:undefined;return s?smooth(20+s.from*length-40,20+s.from*length+40,x):0;};
export const reefShoreOffset=(x:number)=>104+17*Math.sin(x*.0055)+5*Math.sin(x*.023)+.000045*(x-370)*(x-370);
const hill=(x:number,center:number,width:number)=>Math.exp(-(((x-center)/width)**2));
/** Shoreward offsets fitted to game coordinates. Not a geographic survey. */
export function coastalShoreOffset(id:BreakId,x:number,length=480){
 if(isInitialBreak(id)){const c=INITIAL_BREAKS[id].coast;return c.shore+c.curve*Math.sin(Math.PI*Math.max(0,Math.min(1,x/length)))+5*Math.sin(x*.01);}
 if(id==='snapper')return snapperMapShore(x,length);
 if(id==='hts')return 143+46*hill(x,length*.5,180)+9*Math.sin(x*.013);
 if(id==='desert-point')return 155-55*smooth(0,length,x)-59*hill(x,length+30,length*.24)+88*smooth(length+100,length+300,x)+7*Math.sin(x*.012);
 if(id==='teahupoo')return 490+23*Math.sin(x*.003)-32*hill(x,teahupooVillage(length).mouthX,105)+8*Math.sin(x*.013);
 return reefShoreOffset(x);
}
/** Landmark ordering is compressed to the ride length, not real map metres. */
export const snapperLayout=snapperMapLayout;
export const teahupooVillage=(length:number)=>({mouthX:length+210,carparkX:length+275,carparkV:520});
export const teahupooCreekX=(v:number,length:number)=>teahupooVillage(length).mouthX+22*Math.sin((v-465)*.014)-.22*(v-465);
/** Downstream bank of the hooked barrier. Beyond it lies the open pass. */
export const teahupooPassCenter=(v:number,length:number)=>length+210+68*Math.sin(Math.PI*Math.max(0,Math.min(1,v/490)));
export const teahupooPassWidth=(v:number)=>180-142*smooth(290,485,v);
export const teahupooPassBank=(v:number,length:number)=>teahupooPassCenter(v,length)-teahupooPassWidth(v)*.5;
export function reefEdgeOffset(id:BreakId,x:number,length:number){
 // (Teahupoʻo's rim runs straight under the ride to its corner at the pass, as the real reef does (Sentinel-2,
 // Oct 2026): it turns in past the ride's end, where the real corner is laid (real-coast.ts reefRim). It hooked
 // in from 72% of the ride before, leaving the end section over deep water, a notch in the real rim.)
 if(id==='teahupoo')return -16+7*Math.sin(x*.019)+95*smooth(length+30,length+175,x);
 if(id==='desert-point')return -46+13*Math.sin((x+50)*.008)+44*smooth(length*.62,length+50,x)+7*Math.sin(x*.029);
 return -45;
}
export function coastalReserved(id:BreakId,x:number,v:number,length:number){
 if(id==='desert-point'){const sx=length*.38,sz=reefLine(id,sx)+coastalShoreOffset(id,sx,length)+30;return Math.hypot(x-sx,reefLine(id,x)+v-sz)<32;}
 if(id==='teahupoo'){const village=teahupooVillage(length);return (v>435&&Math.abs(x-teahupooCreekX(v,length))<24)||(Math.abs(x-village.carparkX)<43&&Math.abs(v-village.carparkV)<29);}
 if(id==='snapper'){const p=snapperWorldToMap(x,reefLine(id,x)+v,length);return snapperMapPark(p.x,p.y);}
 return false;
}
const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
function hash(x:number,y:number){let n=Math.imul(x,374761393)+Math.imul(y,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}
export function reefNoise(x:number,y:number){const ix=Math.floor(x),iy=Math.floor(y);let fx=x-ix,fy=y-iy;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);return mix(mix(hash(ix,iy),hash(ix+1,iy),fx),mix(hash(ix,iy+1),hash(ix+1,iy+1),fx),fy);}
const fbm=(x:number,y:number)=>reefNoise(x,y)*.57+reefNoise(x*2.07+19,y*2.07+7)*.28+reefNoise(x*4.13+41,y*4.13)*.15;
export interface ReefSample {height:number;hard:number;r:number;g:number;b:number;
 /** The reef's flat beneath any coral heads standing up off it (when it differs): what the wave and the ride
  * read (reef-draw.ts, ride-geography.ts), so the heads show without printing into the trough. */
 floor?:number}
// Components are linear-light reflectances, not display sRGB.
/** Visual treatment only: preserve all authored depths, channels and coastline. */
// sand 0, boulders .7, rock 1, rock with sand patches 1.3 (J-Bay), coral 2 (seabed-glsl.ts).
export const seabedKind=(id:BreakId|'wave-pool')=>isInitialBreak(id)?({sand:0,boulder:SEABED_BOULDER,rock:SEABED_ROCK,coral:2}[INITIAL_BREAKS[id].substrate]):id==='jbay'?SEABED_MIXED:id==='snapper'||id==='wave-pool'?0:2;
/** Each location's sand as seen underwater: wet linear albedo, so darker than the
 * dry beach. Snapper's Superbank is pale and cool (the water over it reads aqua, not white); Duranbah's and J-Bay's are golden; Skeleton
 * Bay stays chocolate brown (its sediment-laden water, reefSediment, does the
 * rest); reef sand is coral-white. */
export const SEABED_SAND:Record<BreakId|'default',readonly [number,number,number]>={
 default:[.5,.45,.34],snapper:[.44,.43,.36],duranbah:[.5,.4,.24],'skeleton-bay':[.26,.19,.12],jbay:[.52,.42,.25],lowers:[.4,.36,.29],
 cloudbreak:[.62,.59,.49],teahupoo:[.6,.57,.47],hts:[.62,.59,.49],'desert-point':[.6,.56,.45],'g-land':[.62,.59,.49],nias:[.6,.57,.47],
 temae:[.64,.61,.52],sunset:[.6,.56,.45],pipeline:[.6,.56,.45],waimea:[.6,.56,.45],macaronis:[.62,.59,.49],beran:[.65,.62,.53],
 // Angourie: weedy sand between the dark rock of its shelf and Ledge (the user's photos: navy and teal over the rock;
 // the golden sand of the bay pale under it read as a sandy spit off the tip).
 angourie:[.18,.17,.14],
};
export const seabedSandColor=(id:BreakId|'wave-pool'|undefined)=>id&&id!=='wave-pool'?SEABED_SAND[id]:SEABED_SAND.default;
export function sampleReef(id:BreakId,x:number,z:number,length=480):ReefSample{
 const bed=sampleBathymetry(id,x,z,length);
 const kind=seabedKind(id);
 const submerged=smooth(.05,kind===2?.25:1.3,-bed.height);
 if(!submerged)return bed;
 const n=reefNoise(x*.21,z*.21),patch=reefNoise(x*.09+17,z*.09);
 const sand=[.70,.68,.55];
 let color:number[];
 if(kind===0)color=[.77,.75,.65].map(c=>c*(.89+.11*n));
 else if(kind===SEABED_BOULDER)color=sand.map((c,i)=>mix(c,[.15,.17,.15][i],.45)*(.8+.2*n)); // sand and gravel between boulders
 else if(kind===SEABED_ROCK||kind===SEABED_MIXED){ // the shader cuts J-Bay's sand patches
  const rock=clamp(bed.hard*.88);color=sand.map((c,i)=>mix(c,[.15,.19,.18][i],rock)*(.82+.18*n));}
 else {
  // Continuous coral substrate, including the low areas between colonies.
  // Keep the authored reef/channel depths; only their reflectance changes.
  const colony=[mix(.065,.14,n),mix(.10,.14,n),mix(.075,.105,n)];
  // A shoaling reef's flat is paler: bleached coral heads and white coral sand between them.
  // (Coral heads standing up off it stay dark living coral: brown heads on white sand, the shallows' contrast.)
  const head=bed.floor!==undefined?clamp((bed.height-bed.floor)/.4):0;
  const pale=reefShoal(id,x,length)*clamp(1-Math.max(0,-bed.height-1)/4)*.55*(1-head);
  color=colony.map((c,i)=>mix(mix(c*(.68+.32*patch),[.62,.64,.56][i]*(.8+.2*patch),pale),[.085,.06,.045][i]*(.8+.4*patch),head*.85));
 }
 return {...bed,r:mix(bed.r,color[0],submerged),g:mix(bed.g,color[1],submerged),b:mix(bed.b,color[2],submerged)};
}
function sampleBathymetry(id:BreakId,x:number,z:number,length=480):ReefSample{
 const v=z-reefLine(id,x),n=fbm(x*.035,v*.045),fine=reefNoise(x*.8,v*.8),grain=reefNoise(x*2.7,v*2.7);
 if(isInitialBreak(id))return sampleInitialCoast(id,x,v,length,n,fine,bankAcross(id,x,z));
 if(id!=='cloudbreak'&&id!=='jbay')return sampleNewCoast(id,x,v,length,n,fine,grain);
 if(id==='cloudbreak'){
  const edge=-38+18*Math.sin(x*.008)+6*Math.sin(x*.024)+26*smooth(length*.45,length+80,x);
  const platform=smooth(edge-46,edge+14,v)*(1-smooth(230-35*Math.sin(x*.004),330-30*Math.sin(x*.004),v))*smooth(-340,-160,x)*(1-smooth(length+170,length+270,x));
  const channelX=length+64+v*.16+10*Math.sin(v*.018);
  const channel=1-smooth(21,65,Math.abs(x-channelX));
  const channels=channel*(1-smooth(240,360,v));
  const spurs=.5+.5*Math.sin(x*.38+v*.053+fbm(x*.043+11,v*.06)*10.5);
  const grooves=smooth(.85,.99,spurs)*(1-smooth(80,160,v))*smooth(.32,.62,reefNoise(x*.11+9,v*.064+3));
  const colonies=smooth(.37,.68,fbm(x*.32+12,v*.32));
  const hard=clamp((.62+.38*colonies)*(1-grooves*.9)*(1-channels));
  const shallow=3.8-1.4*clamp((x-20)/length)+1.25*grooves+.7*n-.42*colonies;
  const baseDepth=mix(27+5*n,shallow,platform);
  const depth=mix(baseDepth,Math.max(baseDepth,24+6*n),channels);
  const light=.80+.20*fine+.07*grain;
  return {height:-Math.max(1.35,depth),hard:hard*platform,
   r:mix(.32,.044,hard)*light,g:mix(.34,.067,hard)*light,b:mix(.23,.037,hard)*light};
 }
 const shore=reefShoreOffset(x),d=v-shore;
 const ridgeNoise=fbm(x*.02+90,v*.06);
 const ribs=.5+.5*Math.sin(v*.42-x*.20+ridgeNoise*12.4);
 const strata=smooth(.34,.69,ribs)*(1-smooth(.66,.80,reefNoise(x*.085+6,v*.075)));
 const sandPocket=smooth(.50,.66,fbm(x*.035+3,v*.026+60));
 const rock=(1-sandPocket)*smooth(-125,-40,v)*(1-smooth(-5,13,d));
 let y=-3.9+v*.028-(1-smooth(-180,-20,v))*20;
 y+=rock*(strata*1.0-.28)+(n-.5)*.55;
 y=mix(y,-.75+strata*.65,smooth(-26,-3,d));
 y=mix(y,.16+d*.11,smooth(-4,15,d));
 y=mix(y,5.0+5.2*n+.6*Math.sin(x*.024),smooth(27,72,d));
 const hard=rock*(.88+.12*strata),vegetation=smooth(25,52,d);
 const lit=.83+.2*fine+.05*grain;
 return {height:y,hard,r:mix(mix(.39,.042,hard),.040,vegetation)*lit,g:mix(mix(.35,.056,hard),.077,vegetation)*lit,b:mix(mix(.25,.043,hard),.026,vegetation)*lit};
}

function sampleNewCoast(id:BreakId,x:number,v:number,length:number,n:number,fine:number,grain:number):ReefSample{
 if(id==='snapper'){
  const p=snapperWorldToMap(x,reefLine(id,x)+v,length),dist=snapperMapDistances(p.x,p.y,length),d=dist.coast,back=dist.green;
  const land=smooth(-1,3,d),vegetation=smooth(-1,5,back),lit=.88+.14*fine+.035*grain;
  const point=hill(p.x,1850,115)*hill(p.y,515,195),greenmount=hill(p.x,1277,78)*hill(p.y,569,111),kirra=hill(p.x,329,109)*hill(p.y,690,100);
  const shoreRock=clamp((point+greenmount*.8+kirra*.7)*2)*(1-smooth(4,16,Math.abs(d)));
  const outer=Math.max(0,-d),depth=1.4+.035*outer+20*smooth(70,160,outer);
  let y=mix(-depth,.12+d*.055,smooth(-18,3,d));
  y=mix(y,2.4+1.2*n+(19*point+10*greenmount+10*kirra)*(snapperMapLength(length)/420),land*vegetation);
  // The traced exposed fingers own this small rocky tip. Keep water in their clefts.
  const tip=(1-smooth(44,64,Math.abs(p.x-1748)))*(1-smooth(300,332,p.y))*smooth(140,175,p.y);
  y=mix(y,-.65,tip);
  const hard=clamp(shoreRock+tip),wetSand=smooth(-18,0,d)*(1-smooth(4,23,d));
  let r=mix(.50,.30,wetSand),g=mix(.435,.285,wetSand),b=mix(.295,.205,wetSand);
  r=mix(r,.095,hard);g=mix(g,.105,hard);b=mix(b,.091,hard);
  return {height:y,hard,r:mix(r,.085,vegetation)*lit,g:mix(g,.145,vegetation)*lit,b:mix(b,.049,vegetation)*lit};
 }
 const shore=coastalShoreOffset(id,x,length),d=v-shore,land=smooth(-3,12,d),plant=smooth(14,37,d),lit=.88+.14*fine+.035*grain;
 if(id==='teahupoo'||id==='desert-point')return sampleRefinedReef(id,x,v,length,n,fine,grain);
 const outer=1-smooth(-70,-5,v),channel=hill(x,length+105+v*.10,29)*(1-smooth(shore-65,shore-20,v));
 const reefHard=clamp(.6+.4*fbm(x*.10+5,v*.11)-.65*smooth(.65,.8,n));
 const shallow=2.35-1.45*smooth(length*.7,length,x);
 let depth=shallow+.55*n+(1-reefHard)*.55+outer*23;
 depth=mix(depth,Math.max(depth,12),channel);
 let y=-depth;y=mix(y,-.15+d*.10,smooth(-26,5,d));
 y=mix(y,3+3*n+4*smooth(20,220,d),land);
 const hard=reefHard*(1-land)*(1-channel)*(1-outer*.75);
 return {height:y,hard,r:mix(mix(.48,.072,hard),.036,plant)*lit,g:mix(mix(.47,.108,hard),.105,plant)*lit,b:mix(mix(.33,.059,hard),.036,plant)*lit};
} 

function sampleRefinedReef(id:'teahupoo'|'desert-point',x:number,v:number,length:number,n:number,fine:number,grain:number):ReefSample{
 const tahiti=id==='teahupoo',shore=coastalShoreOffset(id,x,length),d=v-shore;
 const edge=reefEdgeOffset(id,x,length),across=v-edge,land=smooth(-3,12,d),plant=smooth(14,37,d);
 const shelf=smooth(tahiti?-18:-33,tahiti?10:7,across);
 const cut=tahiti?smooth(-12,18,x-teahupooPassBank(v,length))*(1-smooth(-18,18,x-teahupooPassBank(v,length)-teahupooPassWidth(v))):1-smooth(-230,-65,x)*(1-smooth(length+90,length+240,x));
 const grower=tahiti?0:smooth(length*.82,length,x);
 // Outer buttresses are elongated normal to the rim, not random white blobs.
 const groove=Math.pow(.5+.5*Math.sin(x*.23+reefNoise(x*.034,v*.022)*4.5+v*.014),9);
 const colony=fbm(x*.12+7,v*.15),coral=clamp(.74+.26*colony-.26*groove*(1-smooth(50,125,across))*smooth(.25,.6,colony));
 const shallow=tahiti?1.1:.65+1.7*(1-grower);
 let depth=mix(32+5*n,shallow+.45*n+.85*groove,shelf);
 if(tahiti){
  // Dark thin reef rim, broad pale inner platform and blue shoreward lagoon.
  const lagoon=smooth(65,190,v)*(1-smooth(shore-55,shore-12,v));
  const bommie=hill(x,-120,45)*hill(v,280,42)+hill(x,68,32)*hill(v,350,34);
  depth+=lagoon*(8.5-5*clamp(bommie));
  depth=mix(depth,Math.max(depth,23+5*n),cut*(1-smooth(shore-45,shore-12,v)));
  // The takeoff sits at the reef's outer corner over the ledge, not on the
  // flat: keep a few metres of water there so the set can draw the takeoff
  // well below sea level without baring the reef (reef-draw.ts). The shallow
  // platform resumes up the reef and down the line, where the barrel runs.
  const takeoff=smooth(-130,-80,x)*(1-smooth(55,100,x))*(1-smooth(40,64,across));
  depth=Math.max(depth,mix(depth,3.6+.4*n,takeoff));
 }else{
  // Long tapering fringing reef; grower pinches against the point, no invented
  // transverse boat channel cutting this continuous riding edge.
  depth=mix(depth,Math.max(depth,22+4*n),cut*(1-smooth(shore-55,shore-12,v)));
  depth+=1.5*smooth(45,80,across)*(1-smooth(shore-45,shore-8,v));
 }
 let y=-depth;y=mix(y,-.15+d*.10,smooth(-22,5,d));
 const landHeight=tahiti?3+7*smooth(25,160,d)+2*n:3+20*hill(x,length+80,250)*hill(v,350,250)+3*n;
 y=mix(y,landHeight,land);
 let hard=coral*shelf*(1-cut)*(1-land);
 if(tahiti)hard*=1-.65*smooth(70,180,v);
 const lit=.88+.14*fine+.035*grain;
 let r=mix(mix(.40,.054,hard),tahiti?.036:.23,plant)*lit,g=mix(mix(.44,.103,hard),tahiti?.105:.225,plant)*lit,b=mix(mix(.34,.078,hard),tahiti?.036:.108,plant)*lit;
 if(tahiti){
  const village=teahupooVillage(length),river=1-smooth(7,19,Math.abs(x-teahupooCreekX(v,length)));
  const darkBeach=hill(x,village.mouthX,150)*(1-smooth(9,32,Math.abs(d)));
  r=mix(r,.065,darkBeach);g=mix(g,.074,darkBeach);b=mix(b,.069,darkBeach);
  const flowing=river*smooth(shore-32,shore-5,v)*(1-smooth(740,790,v));
  y=mix(y,-1.7-.4*n,flowing);hard*=1-flowing;
  r=mix(r,.07,flowing);g=mix(g,.11,flowing);b=mix(b,.08,flowing);
  const lot=(1-smooth(34,44,Math.abs(x-village.carparkX)))*(1-smooth(20,29,Math.abs(v-village.carparkV)));
  y=mix(y,1.5,lot);r=mix(r,.115,lot);g=mix(g,.12,lot);b=mix(b,.115,lot);
 }
 return {height:y,hard,r,g,b};
}

/** Terrain is static and seed-independent, then fitted outside the full ride envelope.
 * Sand, cobble/lava and coral have different relief; none are collision gimmicks. */
function sampleInitialCoast(id:InitialBreakId,x:number,v:number,length:number,n:number,fine:number,bank=v):ReefSample{
 const d=INITIAL_BREAKS[id],c=d.coast,shore=coastalShoreOffset(id,x,length),inland=v-shore;
 const land=smooth(-2,8,inland),vegetation=smooth(c.beach,c.beach+30,inland)*c.vegetation;
 const cover=d.rockCover??.58,rock=d.substrate==='sand'?0:clamp(cover+(1-cover)*n);
 // Up the line of a reef's end its edge sweeps in toward the beach (~60 m in 50 m up the line, 250 m in 100).
 // (Such a reef's drop-off wanders ~25 m either way along the line and round its end: a coral edge, not a
 // ruled line across the lagoon's light water.)
 const end=d.reefEnd!==undefined?Math.max(0,d.reefEnd+(fbm(bank*.008+3,x*.002+11)-.5)*90-x)**2/40:0,wander=d.reefEnd!==undefined?(fbm(x*.009+31,bank*.004+7)-.5)*70+(reefNoise(x*.05+9,bank*.05)-.5)*12:0;
 const inside=d.shoal?.inside?reefInside(id,x,length):0;
 const ledge=d.ledge?1-smooth(20+d.ledge.to*length-25,20+d.ledge.to*length+25,x):0;
 const offshore=1-smooth(-75+50*ledge,-12,bank-end+wander+inside*(d.shoal?.inside?.out??0));
 const outerDepth=d.bankDepth??(d.substrate==='coral'?24:d.substrate==='sand'?16:30);
 const shoal=d.shoal?reefShoal(id,x,length):0;
 // (A ledge is a strip of reef along the edge the waves break on, ~20-45 m across, not the whole flat behind it.)
 const ledgeBand=ledge*(1-smooth(18,45,bank-end+wander));
 const flat=d.flat??2.8;
 let height=mix(mix(-flat-.8*n,-mix(d.shoal?.depth??flat,d.shoal?.inside?.depth??flat,inside)-.3*n,shoal),-(d.ledge?.depth??flat)-.25*n,ledgeBand)-outerDepth*offshore;
 // (Deep water at either end of the ride, d.deep: the reef drops away off it, the shore's own slope left as it is.)
 if(d.deep){
  const before=1-smooth(20+d.deep.to*length-25,20+d.deep.to*length+20,x),after=smooth(20+d.deep.from*length-15,20+d.deep.from*length+35,x);
  height=Math.min(height,mix(height,-d.deep.depth[0]-2*n,before)+mix(0,-d.deep.depth[1]-2*n-height,after)*(1-before));
 }
 height=mix(height,-.2+inland*.06,smooth(-45,6,inland));
 const dune=2.5+Math.max(0,inland)*.028+Math.sin(x*.009+inland*.018)*1.3;
 const ridge=c.hill*(.35+.65*hill(x,length*.5,length*.65))*(.35+.65*n)*smooth(c.beach+30,c.beach+160,inland);
 // Waimea's valley stays low between its two headlands.
 const valley=id==='waimea'?1-.86*hill(x,length*.53,length*.16):1;
 height=mix(height,dune+ridge*valley,smooth(7,c.beach+20,inland));
 const sand=[((c.sand>>16)&255)/255,((c.sand>>8)&255)/255,(c.sand&255)/255].map(v=>v*v*.7);
 const plant=[((c.green>>16)&255)/255,((c.green>>8)&255)/255,(c.green&255)/255].map(v=>v*v);
 // A very shallow inside (shoal.inside) grows coral heads off its flat to ~0.35-0.5 m under the surface,
 // in clusters: the reef right there under the wave and the board.
 const floor=height,heads=inside>0?smooth(.64,.8,fbm(x*.055+13,bank*.055+5))*inside*(1-offshore):0;
 if(heads>0)height=Math.max(height,mix(height,-.35-.15*fine,heads));
 const hard=rock*(1-land),lit=.85+.15*fine;
 return {height,...(heads>0?{floor}:{}),hard,r:mix(mix(sand[0],.10,hard),plant[0],vegetation)*lit,g:mix(mix(sand[1],.14,hard),plant[1],vegetation)*lit,b:mix(mix(sand[2],.11,hard),plant[2],vegetation)*lit};
}
