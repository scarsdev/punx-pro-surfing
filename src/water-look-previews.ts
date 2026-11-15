/** The pause menu's WORLD tab previews (the user, Oct 28 2026: "add visual screenshots of each water model RHS of screen
 * when user is choosing water model and also same thing for when choosing Water Art / also mention resource usage of
 * each"): for each Water Model and Water Art choice, a still, a line on how it looks and what it costs to run.
 *
 * Stills (public/assets/ui/water-previews, 768×432): Teahupoʻo at midday, bluebird, the channel jetski a few seconds
 * into one ride, paused once and every choice switched in place, so all ten are the same frame; the models on V2 art,
 * the art directions on model C. (V6 · Reef's, Nov 5 2026, is its own frame: the same break, camera, light and model, the
 * rider 3.5 s into the ride out ahead of the barrel, the lines on the open face ahead and none in the barrel, V5's mist.)
 *
 * Cost: frame time in headless Chrome on the owner's Mac (ANGLE-Metal, uncapped, 1600×900, HIGH, the same break,
 * light and channel-jetski camera; 1x and 2x pixels), one page load per choice (shaders compiled mid-session run slower), the choices
 * interleaved round by round in one browser, only the game's own `frame` animation frames counted, the median frame
 * interval taken (WebGL's own GPU timers mislead on a Mac; the median shrugs off stalls from the other apps sharing the
 * GPU, the owner's own game among them). Each choice is compared with the cheapest choice in the same round (model A;
 * art V1) and the median of those differences kept. Absolute frame rates moved 2-3x between rounds, so only the
 * differences are shown, as a rough ranking on that machine, not a promise on others. */
export type WaterCost='Light'|'Medium'|'Heavy';
export interface WaterLookPreview {still:string;look:string;cost:WaterCost;
 /** measured extra ms a frame against the cheapest choice (median of the rounds; 0 for that choice), whether it is that
  * choice, and what it adds to the frame */extraMs:number;base:boolean;adds:string}
export const WATER_PREVIEW_DIR='/assets/ui/water-previews';
/** How the panel credits the figures. */
export const WATER_COST_NOTE='measured on this Mac';
/** Within this many ms a frame of the cheapest, a choice reads as costing the same: the rounds didn't agree closer. */
export const WATER_COST_SAME=1.5;
/** Light within WATER_COST_SAME of the cheapest, Heavy from 5 ms a frame more. */
export const waterCost=(extraMs:number):WaterCost=>extraMs<WATER_COST_SAME?'Light':extraMs<5?'Medium':'Heavy';
function preview(file:string,look:string,adds:string,extraMs:number,base=false):WaterLookPreview{const ms=base?0:Math.max(0,extraMs);return {still:`${WATER_PREVIEW_DIR}/${file}.jpg`,look,adds,extraMs:ms,cost:waterCost(ms),base};}

/** Measured extra ms a frame against A / V1, Oct 28 2026: the median over five rounds (three at 1x pixels, two at 2x;
 * E's loads that couldn't start web-ocean and fell back to C left out). On this Mac A was no cheaper than B or C;
 * D (+8.4 and +8.6 ms in both 2x rounds) and E cost the most. The art directions all came within ~1 ms of V1. */
const MODEL_MS={b:-.1,c:.6,d:8.4,e:16.8};
/** V6 · Reef against V1 (Nov 5 2026; reef-look.ts): the same break and channel jetski at 1600×900, HIGH, three rounds
 * interleaved (the whole frame, the dev bench). Drawn on V5's water it came out faster than V1 in every round (-7.5,
 * -8.1, -7.4 ms: V5's wave sheet is built at its coarser arcade detail); its lines are drawn only on the face, its grade
 * is a few sums in the pass the filmed views already run. (On V1's water, earlier: about +1 ms.) */
const REEF_MS=-7.5;
const ART_MS={v2:0,v3:-.1,v4:.4,v5:1.2,v6:REEF_MS};
export const WATER_MODEL_PREVIEWS:Readonly<Record<'a'|'b'|'c'|'d'|'e',WaterLookPreview>>={
 a:preview('model-a','The original water: one deep blue sea, quick to draw.','The original water shader alone.',0,true),
 b:preview('model-b','Clearwater’s optics lit on the GPU: glassy turquoise, the same water at every break.','Adds Clearwater’s surface and caustics on the GPU.',MODEL_MS.b),
 c:preview('model-c','Clearwater’s optics with real whitewater and each break’s own sea colour.','Adds the photographic sea and whitewater to B.',MODEL_MS.c),
 d:preview('model-d','C with NAGI’s open ocean: a wind sea rolling in out beyond the waves.','Adds NAGI’s ocean passes to C, built only while D is chosen.',MODEL_MS.d),
 e:preview('model-e','C with web-ocean’s open sea, sky and filmic picture: softer, paler colour.','Adds web-ocean’s sea, sky and picture to C, all 16 texture units in use.',MODEL_MS.e),
};
/** By the Water Art row's values (main.ts's select): 0 V1, 1 V2, 2 V3, 4 V4, 3 V5, 6 V6 (reef-look.ts). */
export const WATER_ART_PREVIEWS:Readonly<Record<number,WaterLookPreview>>={
 0:preview('art-v1','The first look: smooth glassy lips, no froth.','The plainest lip and foam.',0,true),
 1:preview('art-v2','Froth streaming off the lip and down the face.','Adds the flowing froth.',ART_MS.v2),
 2:preview('art-v3','A feathered arcade lip throwing spray off its edge.','Adds the feathered lip and its spray.',ART_MS.v3),
 4:preview('art-v4','V1’s water with every thrown curtain streaked with falling water.','Adds the streaked curtain to V1.',ART_MS.v4),
 3:preview('art-v5','Wind ripples, layered droplets and sunlit mist torn off the lip at the heavy reefs.','Adds wind ripples, droplets, mist and the lip veil.',ART_MS.v5),
 6:preview('art-v6','V5 with Waimea’s set wall at every break: silvery lines down a navy face, feathered crests, a darker filmic grade on every camera.','Adds the face lines, wall feathering, and the filmed lens and grade on every camera to V5.',ART_MS.v6),
};
