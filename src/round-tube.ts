/** ROUND TUBE (?barrel=round, an A/B prototype; the user, Oct 2026, of the barrels in Swell's Instagram clips: "rounder,
 * a tad more real and quite momentous", their walls not wanted). Every barrel but Teahupoʻo's and Pipeline's curls over
 * as a round O, a touch wider than it is tall; those two really do pitch wide ("if anywhere pipe and teahupoo actually
 * should be very wide pitching") and keep their oval. All of them get a thick lip, a cobalt body turning cyan where the
 * water thins over the lip, and white flow streaks drawn up the face and round the tube. The O starts only where the
 * lip starts to fall, so the face ahead, where riders turn and launch, keeps its shape; Lowers' crumbling performance
 * wave and the bay walls (Waimea) keep theirs. Off unless the URL or the pause menu asks for it; the menu's REAL keeps
 * the O and the lip and leaves the colour and streaks out (roundBarrelChoice). */
export const ROUND_TUBE={
 /** The O's width over its height (the oval it replaces was 1.43-1.47). */
 width:1.06,
 /** The lip's thickness, times the wave's own up to `lipMax` of the wave's height (a heavy reef's lip already thick
  * keeps its own), and how thick its edge stays (LIP_ARCH thins it to .4). */
 lip:1.7,lipMax:.2,edge:.85,
 /** Metres from the peel (negative ahead of it) over which the tube rounds into the O. */
 from:[-10,-3] as const,
};
const WIDE=new Set(['teahupoo','pipeline']);
export const roundTubeFromQuery=(query:URLSearchParams)=>roundBarrelFromQuery(query)!=='off';
/** The pause menu's Round Barrel (WORLD > Picture), remembered (the user, Oct 2026: "add round barrel option to
 * World>Picture"). ARCADE is the prototype as built: the O, the thick lip, a painted cobalt body and white streaks.
 * REAL is the same O and lip in the water's own colour and shading, nothing painted on (the user, Nov 2026: "the ROUND
 * BARREL option without the painted arcade colours for a more realism choice"). A link's barrel= wins over it:
 * barrel=round is ARCADE, barrel=round-real REAL, anything else off. */
export type RoundBarrel='off'|'arcade'|'real';
export const ROUND_BARREL_STORAGE='breakwater.roundBarrel';
const roundBarrelFromQuery=(query:URLSearchParams):RoundBarrel=>{const asked=query.get('barrel');return asked==='round'?'arcade':asked==='round-real'?'real':'off';};
export function roundBarrelChoice(query:URLSearchParams,storage?:Pick<Storage,'getItem'>):RoundBarrel{
 if(query.get('barrel')!==null)return roundBarrelFromQuery(query);
 // ('on' is what the On/Off row saved before REAL.)
 try{const saved=storage?.getItem(ROUND_BARREL_STORAGE);return saved==='on'||saved==='arcade'?'arcade':saved==='real'?'real':'off';}catch{return 'off';}
}
/** The link's barrel= for a choice (null: none). */
export const roundBarrelParam=(choice:RoundBarrel)=>choice==='arcade'?'round':choice==='real'?'round-real':null;
/** Whether the wave takes the round O and thick lip at all (both looks). */
export const roundTubeChoice=(query:URLSearchParams,storage?:Pick<Storage,'getItem'>)=>roundBarrelChoice(query,storage)!=='off';
/** Whether the water shaders carry ARCADE's paint (main thread only: a worker's location is its own script's), and the
 * materials compiled with it (water.ts), rebuilt when the choice changes (setRoundTubeCompiled). REAL compiles none of
 * it, so it costs the GPU nothing over the oval. */
let compiled=typeof location!=='undefined'&&typeof localStorage!=='undefined'&&roundBarrelChoice(new URLSearchParams(location.search),localStorage)==='arcade';
export const roundTubeRequested=()=>compiled;
export const roundTubeMaterials=new Set<{needsUpdate:boolean}>();
export function setRoundTubeCompiled(on:boolean){
 if(on===compiled)return;compiled=on;
 for(const material of roundTubeMaterials)material.needsUpdate=true;
}
/** Whether this break's barrel takes the look at all (not a crumbling performance wave or a bay wall). */
export const roundTubeLook=(on:boolean|undefined,ownShape:boolean)=>!!on&&!ownShape;
/** 0-1: how far this column's tube is drawn as the round O (0 at the wide breaks and ahead of the falling lip). */
export function roundTubeShape(on:boolean|undefined,id:string|undefined,ownShape:boolean,distance:number){
 if(!roundTubeLook(on,ownShape)||id!==undefined&&WIDE.has(id))return 0;
 const t=Math.max(0,Math.min(1,(distance-ROUND_TUBE.from[0])/(ROUND_TUBE.from[1]-ROUND_TUBE.from[0])));
 return t*t*(3-2*t);
}
/** The water shader's switch (water.ts): 1 while the wave on screen takes the look. */
export const roundTubeUniform={value:0};
/** The tube's body (linear RGB): deep at the foot, mid up the face, and the thin water over the lip that light comes
 * through. Swell's cobalt, except where a break's water isn't blue (the user, Oct 2026: "might need to allow
 * &barrel=round blueness to be tint-able for waves like angourie and skeleton bay"). */
export type RoundTubeWater={deep:readonly [number,number,number];mid:readonly [number,number,number];thin:readonly [number,number,number]};
export const ROUND_TUBE_COBALT:RoundTubeWater={deep:[.006,.05,.20],mid:[.02,.17,.48],thin:[.07,.45,.66]};
export const ROUND_TUBE_WATER:Partial<Record<string,RoundTubeWater>>={
 // A darker blue-green, never Snapper's light blue (the user; real-coast.ts gives its sea the same green coastal water).
 angourie:{deep:[.003,.042,.05],mid:[.01,.12,.15],thin:[.04,.32,.31]},
 // Its sand-laden brown water, an olive-ochre glow through the lip (water.ts reefSediment's colours).
 'skeleton-bay':{deep:[.04,.031,.013],mid:[.10,.08,.034],thin:[.17,.155,.058]},
};
export const roundTubeWater=(id:string|undefined)=>(id!==undefined?ROUND_TUBE_WATER[id]:undefined)??ROUND_TUBE_COBALT;
/** The shader's colours for the wave on screen (setRoundTubeWater, beside roundTubeUniform). */
export const roundTubeColours={roundTubeDeep:{value:[...ROUND_TUBE_COBALT.deep]},roundTubeMid:{value:[...ROUND_TUBE_COBALT.mid]},roundTubeThin:{value:[...ROUND_TUBE_COBALT.thin]}};
let waterFor:string|undefined;
export function setRoundTubeWater(id:string|undefined){
 if(id===waterFor)return;waterFor=id;
 const w=roundTubeWater(id);
 roundTubeColours.roundTubeDeep.value=[...w.deep];roundTubeColours.roundTubeMid.value=[...w.mid];roundTubeColours.roundTubeThin.value=[...w.thin];
}
/** Colour and streaks for the wave sheet, ahead of its foam blend (water.ts). The streaks run along the sheet's
 * unwrapped distance across the wave (Clearwater's surfaceDistance where it is drawn), which the travelling wave carries
 * up the face, over the crown and round the lip, so they flow the way the water does. */
export function addRoundTube(shader:{fragmentShader:string;uniforms:Record<string,{value:unknown}>}){
 const at='   outgoingLight=mix(opticalWater,whitewater,foam);';
 // (A water model without this blend draws as before, rather than failing to compile mid-session.)
 if(!shader.fragmentShader.includes(at)){console.warn('ROUND TUBE: the water foam blend changed; update round-tube.ts.');return;}
 shader.uniforms.roundTube=roundTubeUniform;Object.assign(shader.uniforms,roundTubeColours);
 const arc=shader.fragmentShader.includes('varying float vSurfaceDistance')?'vSurfaceDistance':'(-vFlow.y*16.)';
 shader.fragmentShader='uniform float roundTube;uniform vec3 roundTubeDeep,roundTubeMid,roundTubeThin;\n'+shader.fragmentShader.replace(at,`
   if(roundTube>.5){
    // ROUND TUBE (round-tube.ts): the wave sheet's pocket and tube, fading out down the line. (The sheet is a weight,
    // not a branch: fwidth below needs every pixel of a quad on the same path.)
    float rtBehind=lipState.x-vFlow.x+vLead;
    float rtNear=step(.5,vFlow.z)*lipState.y*smoothstep(-45.,-12.,rtBehind)*(1.-smoothstep(60.,90.,rtBehind));
    float rtU=vFlow.y;
    // Face (u 1/7-2/7), the roof and lip (to 4/7), the lip's outside (to 5/7).
    float rtZone=smoothstep(.12,.19,rtU)*(1.-smoothstep(.68,.76,rtU))*rtNear;
    float rtThin=smoothstep(.26,.4,rtU)*(1.-smoothstep(.56,.66,rtU));
    vec3 rtDeep=roundTubeDeep,rtMid=roundTubeMid,rtCyan=roundTubeThin;
    vec3 rtCol=mix(rtDeep,rtMid,smoothstep(.14,.3,rtU));
    rtCol=mix(rtCol,rtCyan,rtThin);
    rtCol=mix(rtCol,rtMid*1.15,smoothstep(.6,.72,rtU));
    float rtSun=max(dot(worldNormal,skySun),0.);
    rtCol*=waterLight*(.62+.5*rtSun*weatherSun);
    // Light through the thin lip toward a low sun.
    rtCol+=rtCyan*waterLight*rtThin*pow(max(dot(-toEye,skySun),0.),3.)*weatherSun*.55;
    rtCol=mix(rtCol,skyAmbient(.55),fresnel*.15);
    opticalWater=mix(opticalWater,rtCol,rtZone*.9);
    // Streaks: long along the flow (the unwrapped distance), thin across it, broken and uneven in strength (as
    // Swell's, not solid rings); lighter on the lip's outside. Where a pixel spans several, a sheen.
    float rtS=${arc};
    vec2 rtQ=vec2(vFlow.x*2.2,rtS*.16);
    float rtN=noise(rtQ)*.6+noise(rtQ*vec2(2.1,1.5)+4.7)*.4;
    float rtRes=1.-smoothstep(.35,1.1,fwidth(vFlow.x)*2.2);
    float rtBroken=smoothstep(.3,.7,noise(vec2(vFlow.x*.6,rtS*.07)+2.3));
    float rtStreak=smoothstep(.66,.8,rtN)*mix(.25,1.,rtBroken)*mix(.35,1.,smoothstep(.2,.42,rtU))*(1.-.5*smoothstep(.57,.66,rtU));
    // Bits of foam: small ragged patches drawn up the face toward the lip.
    float rtP=noise(vec2(vFlow.x*.9,rtS*.22)+vec2(11.3,2.9))*.7+noise(vec2(vFlow.x*3.1,rtS*.6)+5.1)*.3;
    float rtPatch=smoothstep(.7,.76,rtP)*smoothstep(.17,.27,rtU)*(1.-smoothstep(.45,.55,rtU));
    // (A streak a hand's width across filled the frame from a camera a metre or two off the face.)
    float rtNearCam=smoothstep(1.5,6.,length(cameraPosition-waterWorld));
    float rtWhite=rtZone*rtRes*max(rtStreak*.75*mix(.3,1.,rtNearCam),rtPatch*.85);
    // Faint tonal flow lines between them, so the face isn't flat paint.
    opticalWater*=1.+.22*rtZone*smoothstep(.45,.75,noise(vec2(vFlow.x*5.3,rtS*.32)+1.7));
    opticalWater+=vec3(.05,.08,.1)*rtZone*(1.-rtRes)*smoothstep(.6,.8,rtN);
    foam=max(foam,rtWhite);
   }
${at}`);
}
