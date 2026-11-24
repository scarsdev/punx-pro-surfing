// The Graphics setting (pause menu): how many pixels the game renders and which extra passes run, so slower machines
// stay smooth. Every setting draws the lip's see-through from the frame itself instead of a second scene
// (screen-refraction.ts; HIGH since the owner compared the two). HIGH draws at up to 1.5x density with every effect.
// MEDIUM and LOW render fewer pixels (the browser scales the canvas up); LOW also drops the soft foam edges and freezes
// the water's reflections.
// AUTO keeps MEDIUM's passes and moves the pixel ratio between LOW's and HIGH's to hold 60 fps; at LOW's ratio and still
// slow it takes LOW's passes too.

export type GraphicsQuality='auto'|'high'|'medium'|'low';
export const GRAPHICS_QUALITIES:readonly GraphicsQuality[]=['auto','high','medium','low'];
export const GRAPHICS_STORAGE='breakwater.graphics';

export type GraphicsTier={
 /** Rendered pixels per CSS pixel, at most: the screen's own density caps it. */
 pixelRatio:number;
 /** The see-through (what shows through the lip and face) refracts a copy of the frame drawn so far, instead of three's
  * transmission pass drawing every solid object a second time (screen-refraction.ts). */
 screenRefraction:boolean;
 /** three's transmission pass, when it runs (screenRefraction off, or a frame drawn straight to the screen), as a
  * share of the frame's resolution. */
 transmission:number;
 /** The soft fade where spray and foam meet a surface: one extra depth pass a frame. */
 softParticles:boolean;
 /** Live reflections: the water probe's captures and the rider's mirror image. Off, the last capture stays. */
 liveReflections:boolean;
 /** EON rough diffuse on sand, rock and cloth (rough-diffuse.ts): more work per light on the coast's pixels. */
 roughDiffuse:boolean;
 /** The coast's baked sky occlusion and bounce (coast-gi.ts): five fetches per coast pixel, a bake when the sun moves. */
 coastGi:boolean;
 /** The set drawn three waves ahead of the ridden one and three behind (lineup-waves.ts LINEUP_DEFAULT); false: the two
  * ahead and one behind it had until Nov 2026 (each extra wave in view costs about half a millisecond of CPU and one of
  * GPU on a fast machine, measured Nov 24 2026). */
 deepSets:boolean;
 /** The see-through's back faces (what the lip refracts behind it), as a share of the frame's resolution
  * (screen-refraction.ts backScale). Half measured the same to the eye and up to 30% off the frame in a tube (Nov 8). */
 backFaces:number;
 /** Under the water, the bubbles and specks drawn round the lens (underwater-life.ts), as a share of HIGH's. */
 underwaterLife:number;
};
export const GRAPHICS_TIERS:Record<Exclude<GraphicsQuality,'auto'>,GraphicsTier>={
 high:{pixelRatio:1.5,screenRefraction:true,transmission:1,softParticles:true,liveReflections:true,roughDiffuse:true,coastGi:true,deepSets:true,backFaces:1,underwaterLife:1},
 medium:{pixelRatio:1,screenRefraction:true,transmission:.5,softParticles:true,liveReflections:true,roughDiffuse:false,coastGi:true,deepSets:true,backFaces:.5,underwaterLife:.6},
 low:{pixelRatio:.75,screenRefraction:true,transmission:.5,softParticles:false,liveReflections:false,roughDiffuse:false,coastGi:false,deepSets:false,backFaces:.5,underwaterLife:.35},
};
export const GRAPHICS_LABELS:Record<GraphicsQuality,string>={auto:'AUTO',high:'HIGH',medium:'MEDIUM',low:'LOW'};

type Store=Pick<Storage,'getItem'|'setItem'>|undefined;
const isQuality=(v:unknown):v is GraphicsQuality=>GRAPHICS_QUALITIES.includes(v as GraphicsQuality);
/** The default until the owner picks one: HIGH, the game as it was. */
export const GRAPHICS_DEFAULT:GraphicsQuality='high';
/** The player's remembered choice, else `fallback` (GRAPHICS_DEFAULT; LOW on a machine short of memory, lean-memory.ts);
 * `?quality=low` (etc.) overrides it for one visit. */
export function readGraphicsQuality(storage:Store,query:URLSearchParams,fallback:GraphicsQuality=GRAPHICS_DEFAULT):GraphicsQuality{
 const requested=query.get('quality');if(isQuality(requested))return requested;
 try{const saved=storage?.getItem(GRAPHICS_STORAGE);return isQuality(saved)?saved:fallback;}catch{return fallback;}
}
export function saveGraphicsQuality(storage:Store,quality:GraphicsQuality){
 try{storage?.setItem(GRAPHICS_STORAGE,quality);}catch{/* Storage is optional. */}
}

export const AUTO_RESOLUTION={
 /** The frame time AUTO holds (60 fps). */budget:1000/60,
 /** How often it judges, over the frames since (ms). */interval:1500,
 /** The fewest frames it judges on, so one slow frame (a shader compile) can't pass for the pace. */minFrames:4,
 /** A longer gap between frames is a pause or a hidden tab, not a frame (ms). Slow frames down to 1 fps still count:
  * a weak machine at 3 fps is exactly what AUTO is for. */gap:1000,
 /** Each change of pixel ratio, as a share. */step:.12,
 /** Too slow: the median frame interval over the budget by this much. */slow:1.12,
 /** Far behind (under 15 fps): the median frame over the budget by this much goes straight to the lowest ratio and
  * LOW's passes in one move. Stepping down 12% a judgement would take ~11 s of a frozen game to get there. */panic:4,
 /** Room to spare: the median time spent in a frame under this share of the budget, while keeping pace. */spare:.6,
 /** After lowering didn't speed frames up (the CPU sets the pace), how long it leaves it (ms). */hold:20000,
};

/** AUTO's pixel ratio between `min` and `max`, and below that LOW's passes. Feed it every active frame: when the frame
 * started (rAF time) and how long the frame's work took. Frame intervals say when it's too slow; on a 60 Hz screen they
 * can't show room to spare, so the time spent in the frame (which includes waiting on the GPU) says when to go back up.
 * Still too slow at the lowest ratio, it drops to LOW's passes (no soft foam edges, frozen reflections); with room to
 * spare it brings them back before it raises the ratio. */
export function createAutoResolution(min:number,maxRatio:()=>number,start=1,o=AUTO_RESOLUTION){
 let ratio=Math.min(maxRatio(),Math.max(min,start)),lowPasses=false,from=NaN,prev=NaN,settleUntil=0,holdUntil=0,lowered:{pace:number;work:number;ratio:number;lowPasses:boolean}|undefined;
 const intervals:number[]=[],busy:number[]=[];
 const median=(a:number[])=>{const v=[...a].sort((x,y)=>x-y);return v[v.length>>1];};
 return {
  get ratio(){return ratio;},
  /** True when AUTO has dropped to LOW's passes. */
  get lowPasses(){return lowPasses;},
  /** Returns true when the ratio or the passes changed. */
  frame(now:number,busyMs:number){
   const dt=now-prev;prev=now;
   if(now<settleUntil||!(dt>0&&dt<o.gap)){if(Number.isNaN(from)||now<settleUntil)from=now;return false;} // (a resize hitch, a pause, a hidden tab)
   intervals.push(dt);busy.push(busyMs);
   if(now-from<o.interval||intervals.length<o.minFrames)return false;
   const pace=median(intervals),work=median(busy),max=Math.max(min,maxRatio());intervals.length=busy.length=0;from=now;
   let next=Math.min(ratio,max),nextLow=lowPasses;
   // Lowering didn't help (neither the pace nor the time in the frame improved: the CPU sets it): undo, and hold.
   // (The time in a frame counts: on a 60 Hz screen 30 ms of GPU work and 24 ms both show as 33 ms frames.)
   if(lowered&&pace>lowered.pace*.97&&work>lowered.work*.92){next=Math.min(max,lowered.ratio);nextLow=lowered.lowPasses;holdUntil=now+o.hold;}
   else if(pace>o.budget*o.slow&&(ratio>min||!lowPasses)&&now>=holdUntil){
    if(pace>o.budget*o.panic){next=min;nextLow=true;}
    else if(ratio>min)next=Math.max(min,ratio*(1-o.step));
    else nextLow=true;
   }
   else if(work<o.budget*o.spare&&pace<o.budget*1.05){
    if(lowPasses)nextLow=false;
    else if(ratio<max)next=Math.min(max,ratio/(1-o.step));
   }
   lowered=next<ratio||nextLow&&!lowPasses?{pace,work,ratio,lowPasses}:undefined;
   if(Math.abs(next-ratio)<1e-6&&nextLow===lowPasses)return false;
   ratio=next;lowPasses=nextLow;settleUntil=now+500;return true;
  },
 };
}

/** The setting as the game applies it: the tier for its passes and the pixel ratio to render at. */
export function createGraphicsQuality(initial:GraphicsQuality,screenRatio:()=>number){
 const {low,medium,high}=GRAPHICS_TIERS;
 // (AUTO goes no higher than the screen can show: past that a lower ratio wouldn't change a pixel.)
 const auto=createAutoResolution(low.pixelRatio,()=>Math.min(high.pixelRatio,screenRatio()));
 let quality=initial;const tier:GraphicsTier={...medium};
 function update(){
  if(quality!=='auto')Object.assign(tier,GRAPHICS_TIERS[quality]);
  // (Near the top of its range AUTO draws the lip's see-through at full resolution, as HIGH does.)
  else Object.assign(tier,auto.lowPasses?low:medium,{pixelRatio:auto.ratio,transmission:auto.ratio>=high.pixelRatio*.9?high.transmission:medium.transmission});
 }
 update();
 return {
  get quality(){return quality;},
  set quality(q:GraphicsQuality){quality=q;update();},
  /** The current tier (one object, updated in place). */
  tier:tier as Readonly<GraphicsTier>,
  pixelRatio(){return Math.min(screenRatio(),tier.pixelRatio);},
  /** Feed each active frame; true when AUTO moved the pixel ratio and it should be applied. */
  frame(now:number,busyMs:number){if(quality!=='auto'||!auto.frame(now,busyMs))return false;update();return true;},
 };
}
