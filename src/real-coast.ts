import * as THREE from 'three';
import {farIslandBuildings,farIslandCanopy,farIslandClouds,farIslandGeometry,farIslandPlants,farIslandPresence,farIslandTownShader} from './far-island';
import {reefLine} from './reef-topography';
import {applyCoastLight,coastLightUniforms,createCoastShadowBaker,findSun,foliageFromBounds,type CoastLightUniforms,type FoliageLook} from './coast-light';
import {COAST_GI_OFF,COAST_GI_REGIONS,createCoastGi} from './coast-gi';
import {createImpostors,type FluteUniforms} from './coast-impostors';
import {roadCorridor} from './coast-roads';
import {DEFAULT_SHORE,SHORE_SAND_GLSL,buildShallows,buildShorebreak,buildSurfZone,buildSwashSheet,shoreUniforms,shoreXs,waterlineColumns,type ShoreLook} from './shore-water';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {BreakId} from './break-profile';
import {palmGeometry} from './coastal-palms';
import {createFirelight,fireSpots} from './firelight';
import {tileInstances} from './coast-tiles';
import {arcadeToonPatch,arcadeToon} from './arcade-toon';
import {buildCoastFeatures,COVER,type RockAssets,type CoastOsm,type CoastStyle,type FeatureProfile} from './coast-features';
import {FEATURE_PROFILES} from './coast-profiles';
import {roughDiffuse} from './rough-diffuse';
import {thinScattered} from './distance-thinning';
import {BREAK_COMPASS,compassSwellTurn} from './sun-position';

/**
 * Real coastline scenery: the land behind a break rebuilt from open elevation
 * data (AWS Terrain Tiles, tools/terrain/build_coast.py) in the break frame,
 * splat-textured with scanned CC0 sand, rock and vegetation (Poly Haven) by
 * height and slope, planted with instanced trees and hazed by distance.
 */
export interface RealCoastLook {
 /** Top of the beach (m): sand below, vegetation above. */
 sandTop:number;
 /** A distant island on the horizon (tools/terrain/build_far.py, far-island.ts): its name, its own haze
  * density, and its presence: relief raised by `lift` and the island brought `nearer` (m) toward the
  * break, so it looms as it does in photographs (a long lens's view of it). */
 far?:{name:string;haze:number;lift:number;nearer:number;
  /** Its haze's colour as a share of the weather's (r, g, b): the deeper blue-grey of land seen through
   * kilometres of air in a long lens, against which its white towns stand out. */
  hazeTint?:[number,number,number]};
 /** Placed along the reef (realCoastReefPlacement): the shoreline `gap` m shoreward of the reef the wave
  * breaks on, the coast's own x `at` (its frame, m) beside the takeoff. */
 alongReef?:{gap:number;at:number;
  /** The shoreline's gap at the end of the ride instead (m): the beach converging on the wave down the line,
   * the crest meeting it squarer (Temae: the line-up well out off the point, the end section right on the sand). */
  end?:number};
 /** With alongReef, the beach camera stands this far (m) down the line of the rider (Temae: close, looking
  * back up the line at the wave as in the user's photos); default the game's 24 m. */
 filmFrom?:number;
 /** With filmFrom, the beach camera's narrowest lens (degrees): the photos' long lens, never tighter. */
 filmLens?:number;
 /** With filmFrom, the beach camera's depth of field (air-lens.ts strength, 0-1): focused on the rider,
  * the far shore soft as through a long lens. (Temae .6: a 600 mm f/4 on a rider ~150 m out blurs infinity ~27 px
  * across at 1080p, ~.6 of the lens's widest; the user, Oct 14: "more blur like a long lens would bring 600mm
  * telephoto canon", where .09 left Tahiti's houses and trees in detail.) */
 filmBlur?:number;
 /** With filmFrom, how high (m) over the sand the beach camera stands: raised a little, its sightline clears the
  * set's inside waves rolling between it and the rider (default 1.7, eye height on the sand). */
 filmEye?:number;
 /** With filmFrom and a far island: the Beach filmer chooses its spot on the sand so the rider stands in front of
  * the island's towns (Temae: Papeete and the houses up Tahiti's hills behind the wave, user Oct 2026). */
 filmToward?:boolean;
 /** With filmFrom: the Beach filmer camera (game-camera.ts BEACH_FILMER), far up the beach on a terrace this high
  * (m) through a lens no wider than this (degrees): the far coast pulled in close behind the rider. */
 filmer?:{eye:number;lens:number};
 /** Slope (0 flat .. 1 cliff) where bare rock takes over. */
 rockSlope:number;
 sand:string;rock:string;veg:string;ground:string;
 /** Tints multiplied into each scan; vegTint is the canopy colour itself (the scan adds only its light and shade). */
 sandTint:number;rockTint:number;vegTint:number;groundTint:number;
 /** Share of the vegetated land under canopy (0..1) and the ground scan elsewhere. */
 canopy:number;
 /** Houses behind the beach: band = metres inland of the game shoreline, x = along it; towers: tall apartment blocks among them. */
 town?:{count:number;height:[number,number];width:[number,number];colors:number[];band:[number,number];x:[number,number];towers?:number};
 /** Dense palm forest on the coastal flat: band = metres inland of the game shoreline,
  * spacing near/far (m), palm height range (m), only below maxHeight (m). */
 palmForest?:{band:[number,number];x:[number,number];spacing:[number,number];height:[number,number];maxHeight:number};
 /** Closed canopy over the hills: band inland of the shoreline (m), grid spacing, crown radius range, colours. */
 jungle?:{band:[number,number];x:[number,number];spacing:number;radius:[number,number];colors:number[]};
 /** OpenStreetMap-driven location features (buildings, land cover, planting, rail). */
 features?:FeatureProfile;
 /** Tree-crown size (m) of the canopy texture far away. */
 crown:number;
 /** A cobble beach: a scanned pebble texture (colour + normal/height) over the sand up to `top` m, `scale` m per tile, tinted. */
 cobbles?:{tex:string;scale:number;top:number;tint:number};
 /** The shallows' optics: sand and reef colour (linear albedo hex), bottom slope (m depth per m out), sand stirred up inside. */
 shallows?:import('./shore-water').ShallowsLook|false;
 /** Aerial perspective density (1/m at sea level); humid tropical air is thick. */
 haze?:number;
 /** A beach break's surf zone (shore-water.ts buildSurfZone) along a beach at any angle: its ends (latitude,
  * longitude), how far out it breaks (m), the rows' spacing (m) and speed (m/s); with `peel` (deg), a point's: the
  * rows come in at that angle to the sand and peel from the `from` end. */
 surfZone?:{from:[number,number];to:[number,number];width:number;spacing:number;speed:number;peel?:number};
 /** Shore water (swash, shorebreak); defaults to DEFAULT_SHORE. */
 shore?:Partial<ShoreLook>;
 /** Town and planting bands measured from the real waterline (realWaterlineZ), not the frame's straight shoreline:
  * a coast curving far off that line (Teahupo'o's bay, point and river mouth). */
 waterline?:boolean;
 /** Place by the real peak (realCoastAlignedPlacement): the land at its true distance from the takeoff. */
 alignPeak?:boolean;
 /** Place by the real reef's rim (realCoastRimPlacement): the rim the waves break along (from `rim`, a point up it,
  * to its `corner` at the pass, latitude and longitude) laid along the ride's reef line `out` m outside it (where the
  * pocket runs: the game's rim, reef-topography.ts reefEdgeOffset), the corner `past` m down the line of the ride's
  * end; the land, the pass and the reefs beyond at their true distances and bearings from it.
  * With it the real sea bed (reef.png, tools/terrain/build_reef.py) is the seabed the water shows (break-environment.ts). */
 reefRim?:{rim:[number,number];corner:[number,number];past:number;out:number};
 /** With alignPeak, the wave breaks this far outside the real peak (m): room off the point's rock at the
  * takeoff (Snapper). */
 takeoffOut?:number;
 /** With alignPeak, the real peak (latitude, longitude) the game's takeoff lands on, where it is not the coast
  * build's own peak (Sunset: the main peak on the reef off Sunset Beach Park, the build's ~600 m north of it). */
 peakAt?:[number,number];
 /** With alignPeak, the real peak this far up the line of the game's takeoff (m). (Snapper's rock is laid
  * out from the takeoff instead, beside it with a clear lane in to the beach: coast-features.ts.) */
 takeoffAlong?:number;
 /** With alignPeak, the swell turned this far (degrees, + toward the build's down-line bearing) from the build's
  * shoreward: the coast turns about the takeoff. The ride's pocket runs 55 degrees off the line toward the
  * shore (the ride fit), so at Snapper it ran into Rainbow Bay's beach and Greenmount; turned, it runs up
  * the coast past them. (Snapper's 24, four more than the 20 that kept it 60-115 m off Rainbow Bay: down the
  * Superbank to Kirra it passes ~65 m off the Big Groyne's tip, ~40-110 m on a wave's own pacing, where at 20
  * it ran into the groyne: break-pacing.ts SNAPPER_SUPERBANK.) */
 swellTurn?:number;
 /** Sand drawn up the wave's face around the takeoff (Snapper's Superbank): how much (0..1). */
 sandyFace?:number;
 /** A shallow sandbank along the point (Snapper's Superbank): this deep (m), from `outside` m outside the line
  * the waves break along in to the beach, its edge parallel to that line; deep, blue water outside it (the
  * seabed the water's optics read: break-environment.ts). */
 superbank?:{depth:number;outside:number};
 /** With alignPeak, a broad reef flat (Sunset's): inside the line the waves break along, the game's own reef flat runs
  * on in to the real beach this deep (m), the real sea bed only where it is shallower (the beach) or the game's own
  * is deeper (off the reef's end up the line); without it the real coast's open-sea slope, 5-14 m, left the ride's
  * reef a narrow finger across deep water once the ride ran in toward the beach (break-environment.ts patchCoastBed). */
 reefFlat?:number;
 /** How much fine sand the water carries (0: clear ocean water; 1: Snapper's, blue-green, the bed hidden past
  * a few metres, as in photographs of its lineup). */
 silt?:number;
 /** White coral sand held in the shallow reef water (0-1): Clearwater scatters green-blue light back where
  * the reef is shallow, turquoise shallows and wave faces, the deep ocean beyond still navy (Temae). */
 turquoise?:number;
 /** Clear, deep blue ocean water (0-1): Clearwater scatters more blue light back, vivid royal-blue wave faces and
  * sea, bright cyan where the light comes through the lip (Beran, the user's clips of it). */
 ocean?:number;
 /** Green coastal water (0-1): plankton and fine silt, as off Southern California; Clearwater takes out blue and red
  * and scatters green back, green-teal wave faces and a grey-blue sea, the bed gone past a few metres (Lowers, the
  * user's photos of it: "grey/green/blue", not tropical). */
 coastal?:number;
 /** A sculpted dune bluff along a stretch of the coast (bluffSculpt). */
 bluff?:BluffLook;
 /** The far canopy's look (coast-impostors.ts ForestLook): a tint over the forest's own colours, and how grey a canopy
  * far off turns. */
 forest?:import('./coast-impostors').ForestLook;
 /** Erosion flutes over its mountains (tools/terrain/build_flutes.py, after napali): knife-edge ribs and V gullies
  * down the steep walls, finer than the elevation data's cells, baked into a map that bends the terrain's
  * normal and shades the gullies. */
 flutes?:boolean;
 trees:{count:number;palms:number;height:[number,number];width:number;colors:number[];shrub?:boolean;pines?:number};
}
export const REAL_COASTS:Partial<Record<BreakId,RealCoastLook>>={
 // Tahiti Iti: black volcanic sand, jungle to the ridgelines, basalt cliffs.
 // Placed by its reef's rim (Sentinel-2, Oct 2026): the rim the waves break along, from ~590 m up the reef to its
 // corner at Havae pass, laid along the ride, the corner 20 m past its end; so the pass, the reef across it, the
 // lagoon and the village at the road's end stand where they are. The bands follow the bay's real waterline.
 teahupoo:{shore:{runup:.45,swashT:2,period:8,breaker:0},shallows:false,features:'teahupoo',haze:1/14000,sandTop:2.2,rockSlope:.9,sand:'coast_sand_01',rock:'dark_rock',veg:'forest_leaves_02',ground:'aerial_grass_rock',
  reefRim:{rim:[-17.869629,-149.248409],corner:[-17.866463,-149.252915],past:20,out:18},waterline:true,
  // (Forest floor under the palms: shaded olive grass and leaf litter, not open lawn.)
  // (Its walls are green to their crests in the photographs, bare rock only on the sheerest; the far canopy a deep,
  // saturated green, not grey: the user's photos, Oct 2026.)
  sandTint:0x3d3934,rockTint:0x8a8a8a,vegTint:0x2c6420,groundTint:0x34421f,canopy:.55,flutes:true,forest:{tint:0xdcf5c4,farGrey:.2},
  // The coastal flat is solid coconut palm: no open ground shows between crowns.
  palmForest:{band:[-80,620],x:[-2400,4800],spacing:[10,16],height:[13,22],maxHeight:60},
  // The hills behind are closed rainforest canopy, not open slopes.
  jungle:{band:[150,3200],x:[-2600,5200],spacing:15,radius:[7,11],colors:[0x1f3d1a,0x264a1f,0x2f5524,0x1b3517,0x345c26]},
  town:{count:60,height:[3,5],width:[6,10],colors:[0xe8e0d0,0xd8c8a8,0x9ab0a0,0xc06040],band:[30,400],x:[-1200,2400]},
  crown:7,trees:{count:3000,palms:900,height:[6,13],width:6,colors:[0x2f5a2a,0x3d6b2f,0x284d26,0x4a7a34]}},
 // Jeffreys Bay: golden sand, low fynbos scrub over rolling hills.
 // (The takeoff end, Magna Tubes to Tubes: a short beach under a steep dune bluff, as in the photographs.)
 jbay:{shore:{runup:1,swashT:2.6,period:11,breaker:.8},features:'jbay',bluff:{x:[-1150,260],beach:22,face:27,top:[11,16],fade:150},sandTop:3.5,rockSlope:.5,sand:'coast_sand_01',rock:'seaside_rock',veg:'aerial_grass_rock',ground:'aerial_grass_rock',
  sandTint:0xdcc69c,rockTint:0xb0a898,vegTint:0x5f6a40,groundTint:0x7a7d52,canopy:.45,
  town:{count:500,height:[3.5,7],width:[9,16],colors:[0xf2efe8,0xe8e4da,0xd9d2c0,0xf5f5f0],band:[60,900],x:[-800,2600]},
  crown:2.5,trees:{count:14000,palms:0,height:[1.2,2.6],width:2.4,colors:[0x5d6a3c,0x6f6f45,0x4f5e36,0x7a744c],shrub:true}},
 // Pipeline ('Ehukai): golden sand, lava rock, North Shore homes under palms,
 // ironwoods and monkeypods, the Pupukea ridge forest behind.
 pipeline:{shore:{runup:1.5,swashT:3,period:12,breaker:1.9},sandTop:3.3,rockSlope:.6,sand:'coast_sand_01',rock:'dark_rock',veg:'forest_leaves_02',ground:'aerial_grass_rock',
  sandTint:0xe2b884,rockTint:0x8a5a44,vegTint:0x3a5a2e,groundTint:0x4a6432,canopy:.8,features:'pipeline',haze:1/6500,shallows:{sand:0xa4a89c,reef:0x2a3428,slope:.05,churn:.6},
  // Pupukea ridge: dense forest, grey-green in the humid air.
  jungle:{band:[600,3300],x:[-2600,4800],spacing:12,radius:[6,10],colors:[0x22381e,0x263e20,0x2c4424,0x20341c,0x30482a]},
  crown:7,trees:{count:0,palms:0,height:[6,12],width:6,colors:[0x2f5a2a]}},
 // Lower Trestles: cobble and sand, sandstone bluffs, coastal sage scrub, the railway.
 // Sand line low: the San Mateo Creek floodplain behind the beach sits at 2-4 m under scrub and willow.
 lowers:{shore:{runup:.8,swashT:2.3,period:11,breaker:.7},sandTop:1.5,rockSlope:.55,sand:'coast_sand_01',rock:'rock_face_03',veg:'aerial_grass_rock',ground:'aerial_grass_rock',
  sandTint:0xc9b892,rockTint:0xc0a684,vegTint:0x6e7048,groundTint:0x8f8a60,canopy:.25,features:'lowers',
  // Trestles is a cobble beach: rounded stones in browns, ochres and greys from the waterline up.
  cobbles:{tex:'ganges_river_pebbles',scale:4.6,top:2.6,tint:0xd2ccc4},
  coastal:1,
  crown:3,trees:{count:0,palms:0,height:[1,2],width:2,colors:[0x6f7350],shrub:true}},
 // Snapper Rocks: golden sand, green headlands and hinterland ridges.
 // (Placed by its peak: the takeoff right off Snapper Rocks, Point Danger behind.)
 snapper:{shore:{runup:1.1,swashT:2.7,period:10,breaker:.9},features:'snapper',alignPeak:true,takeoffOut:2,takeoffAlong:0,swellTurn:24,sandyFace:1,superbank:{depth:2.2,outside:28},silt:1,haze:1/12000,sandTop:3,rockSlope:.55,sand:'coast_sand_01',rock:'rock_face_03',veg:'forest_leaves_02',ground:'aerial_grass_rock',
  sandTint:0xe3cc9e,rockTint:0xa09080,vegTint:0x3c6630,groundTint:0x5e8040,canopy:.55,
  town:{count:700,height:[4,14],width:[12,26],colors:[0xf0ece2,0xe6dccb,0xd0d4d6,0xc9b9a0],band:[40,1100],x:[-600,3200],towers:60},
  crown:8,trees:{count:12000,palms:150,pines:500,height:[8,17],width:7,colors:[0x3b5e30,0x4b6c38,0x56703f,0x35552c]}},
};
// North Shore neighbours share Pipeline's look and layout rules; Duranbah, Snapper's (the next beach).
// Sunset as it really is (user, Nov 2026: "breaking on the wrong angle ... runs like a NE swell", "more west", then
// "the takeoff zone is far too far out to sea ... have a go at making Sunset match reality"). Placed by its real peak
// (peakAt): the main peak on the reef off Sunset Beach Park, ~470 m off the sand (guides: the main peak ~500 m out, the
// Inside Bowl ~200 m, rides ~200 m to the channel); the swell from the northwest, 315 deg, its classic groundswell
// (310-340, best 315-320; the bearing is sun-position.ts BREAK_COMPASS's swellFrom: the sun turns with it). The ride
// itself is real-sized too (initial-breaks.ts length, break-pacing.ts pace and travel): ~27 s down ~240 m of reef, the
// wave coming in ~270 m as it peels, so it runs from the peak in toward the inside and ends ~150-200 m off the sand.
// (Laid along the ride fit's stretched shoreline, as it once was, the coast turned with the pocket's diagonal: the swell
// came from ~3 deg, and the 98 s ride needed a takeoff ~880 m out.)
// Its reef: the game's own 3.2 m flat runs in to the beach (reefFlat), ending just up the line of the takeoff (initial-breaks.ts
// reefEnd): one broad reef from the outside peak to the inside, deep water out to sea of it and up the line.
REAL_COASTS.sunset={...REAL_COASTS.pipeline!,alignPeak:true,peakAt:[21.6768,-158.0452],swellTurn:compassSwellTurn(BREAK_COMPASS.sunset),reefFlat:3.2,shore:{runup:1.7,swashT:3.1,period:13,breaker:2.1}};
// Waimea: its own layout (the church on the point, placed by the curving waterline) and paler sand.
REAL_COASTS.waimea={...REAL_COASTS.pipeline!,features:'waimea',alignPeak:true,sandTint:0xe6caa0,shore:{runup:1.9,swashT:3.3,period:14,breaker:2.4},
 jungle:{...REAL_COASTS.pipeline!.jungle!,band:[450,3300]}}; // (the forested valley sides come close behind the bay)
// Pipeline (user, Oct 2026: "reef moved in so the double-up ends ~10 m off the sand"): laid along the reef, its beach
// converging on the wave down the line. Where the curl passes the takeoff the wave breaks ~56 m off the dry sand (real
// First Reef ~55-60 m); where it reaches the ride's end the double-up (wave-fork.ts) is ~10 m off it, the old line ~20 m.
// (The gaps are from the ride fit's reef line, which lies inside the breaking line by the room it keeps for the
// whitewater ride-in. Set after Sunset and Waimea copy Pipeline's look, so neither is placed this way.)
REAL_COASTS.pipeline!.alongReef={gap:14,at:40,end:-12};
// (Placed by its peak off D'Bah beach: Point Danger's hill at the north end, the Tweed wall at the south.)
REAL_COASTS.duranbah={...REAL_COASTS.snapper!,features:'duranbah',alignPeak:true,takeoffOut:0,takeoffAlong:0,swellTurn:0,sandyFace:0,superbank:undefined,silt:0,shore:{runup:1.1,swashT:2.7,period:10,breaker:1.1}};
// Angourie Point (Yamba): placed by its peak off the north-east corner of the point's outcrop, as Snapper; the land
// at its true distance, the sand neck and Angourie Point Beach down the line. Clear water (no Gold Coast silt): deep
// navy off the point, emerald over the sand in the bay (the user's aerial, Oct 2026). Yuraygir's dense dark heath
// and forest to the rocks; the village's houses are its mapped footprints (OSM and Overture), so no made-up town.
// (Swell turned 55 deg (Snapper 20): the game's crest is straight and its curl runs ~50 deg toward the shore as it peels,
// so the real coast is swung until the outcrop's north edge runs along the curl's path, the ride ~10-25 m off the
// boulders from the Ledge round the corner (top-down check, Oct 22 2026: at 20-40 the path ran into the rock).)
// (Its real peak, the tip, 50 m up the line of the game's takeoff: the takeoff is on the ledge just round the tip on its north
// side, the user, Oct 25 2026: "At angourie you take off literally on a ledge beside the tip of the point on the northern
// side". At the tip itself the swell meets the point's seaward face broadside, and the wave had to break far outside it.)
// (Its water a darker blue-green, the user, Oct 28 2026: "a more darker blue-green - its never light blue like snapper":
// little of Snapper's sand in it, none of Beran's bright blue, mostly green coastal water, as Lowers', for deep teal faces.)
REAL_COASTS.angourie={...REAL_COASTS.snapper!,features:'angourie',alignPeak:true,takeoffOut:4,takeoffAlong:50,swellTurn:63,sandyFace:0,superbank:undefined,silt:.2,coastal:.75,
 // (The shallows strip only along the beaches: the rock shores leave out their own waterline, so the point, the Ledge
 // and the shelf stay dark; over the sand, turquoise, as at the Back Beach in the user's aerial. A little fine sand in
 // the water, the bed fading within a few metres: navy and teal off the rock.)
 shallows:{sand:0xb4c8b8,reef:0x3c4c44,slope:.035,churn:.55},
 // (No drawn surf zone on the Back Beach, the user, Oct 25 2026: "remove the fake waves at back beach too please". The
 // swell's own fronts wrap round Backpoint into it, CREST_REFRACTION fronts.)
 shore:{runup:1.1,swashT:2.7,period:11,breaker:1},sandTint:0xeadcb8,rockTint:0x8c8478,vegTint:0x2f5228,groundTint:0x3a4a2a,canopy:.72,town:undefined,
 crown:7,trees:{count:14000,palms:0,pines:30,height:[7,18],width:7,colors:[0x2c4a28,0x355530,0x2a4424,0x3a5a32]}};
// Tropical reef islands: coral sand, palm forest on the flat, rainforest on the hills, humid air.
// (A reef break's shore water is a lagoon or a reef flat: no shore break.)
const reefIsland=(o:{features:FeatureProfile;sand:number;haze?:number;palmBand?:[number,number];jungleBand?:[number,number];vegTint?:number})=>({
 shore:{runup:.5,swashT:2.1,period:9,breaker:0},shallows:false as const,features:o.features,haze:o.haze??1/8000,sandTop:2,rockSlope:.62,
 sand:'coast_sand_01',rock:'dark_rock',veg:'forest_leaves_02',ground:'aerial_grass_rock',
 sandTint:o.sand,rockTint:0x8a8a8a,vegTint:o.vegTint??0x2d5a22,groundTint:0x34421f,canopy:.55,
 // (The low flats far behind the beach too: the villages stand among coconut palms, not on lawns.)
 palmForest:{band:o.palmBand??[-80,2400] as [number,number],x:[-2400,4400] as [number,number],spacing:[11,20] as [number,number],height:[13,22] as [number,number],maxHeight:40},
 jungle:{band:o.jungleBand??[350,3000] as [number,number],x:[-2600,4800] as [number,number],spacing:15,radius:[7,11] as [number,number],colors:[0x1f3d1a,0x264a1f,0x2f5524,0x1b3517,0x345c26]},
 crown:7,trees:{count:2000,palms:400,height:[6,13] as [number,number],width:6,colors:[0x2f5a2a,0x3d6b2f,0x284d26,0x4a7a34]}});
REAL_COASTS.hts=reefIsland({features:'hts',sand:0xe6dcc4});
REAL_COASTS.macaronis=reefIsland({features:'macaronis',sand:0xe8dec6});
REAL_COASTS['g-land']=reefIsland({features:'g-land',sand:0xe2d6b8,palmBand:[-80,300],jungleBand:[150,3000]});
REAL_COASTS.nias=reefIsland({features:'nias',sand:0xd8ccb0});
// Beran Island: a flat coral islet of coconut palms (no hills, no rainforest), white coral sand all round.
// (Its water a vivid royal blue, cyan through the lip: the user's clips, Oct 2026: "feel like our colour is off".)
REAL_COASTS.beran={...reefIsland({features:'beran',sand:0xeee8d6,haze:1/9000,palmBand:[-80,3000],jungleBand:[6000,6100]}),ocean:1};
// Temae: Tahiti fills the horizon across the channel behind the wave (user's photos).
// Close to the point's land on takeoff and super close at the end in the coral shallows (user, Oct 2026):
// the takeoff beside the point's tip, the beach converging on the wave down the line (60 m behind the reef
// there, 60 m inside it at the end), tucked in (user: "closer still"): the pocket ~70 m off the sand a
// quarter of the way, ~23 m through the middle and ~30-38 m on the inside, its whitewater washing up the
// sand mid-ride and its finish running up into the shallows (the pocket's own path stays in the water, so
// the ride isn't cut short: break-environment.ts land end). (Running down the beach into the airport corner squared the inside up more, but put the takeoff
// ~330 m off the sand.) The peel quickens down the line (initial-breaks.ts paces): open, then squared up. The takeoff at the tip of the point (the coast's
// x -520: up the line of it the shore turns away, down the line Temae beach runs ~900 m before the
// airport's land juts out). Tahiti looming larger than life across the channel, as in the long-lens photos.
// (Its beach camera stands a little up off the sand, 7 m, so the set's inside waves don't hide the rider; its Beach
// filmer stands lower, 4 m, under the beachfront palms' crowns (higher, its long lens looks down on the rider and Papeete
// leaves the top of the frame), far up the beach where the rider lines up in front of Papeete across the channel,
// through a zoom down to 0.7 deg that pulls Tahiti in close behind the wave: user Oct 2026.)
REAL_COASTS.temae={...reefIsland({features:'temae',sand:0xece4d0,haze:1/9000}),far:{name:'Tahiti',haze:1/45000,lift:1.75,nearer:9000,hazeTint:[.6,.7,.86]},alongReef:{gap:60,at:-520,end:-60},turquoise:.85,filmFrom:80,filmLens:5,filmBlur:.6,filmEye:7,filmToward:true,filmer:{eye:4,lens:.7}};
// Tavarua sits ~1.5 km behind the break: its palms and the bures on the cay; Viti Levu's hills far behind.
REAL_COASTS.cloudbreak={...reefIsland({features:'cloudbreak',sand:0xece2cc,haze:1/11000,palmBand:[1300,2400],jungleBand:[2400,6000]}),trees:{count:3000,palms:0,height:[6,13],width:6,colors:[0x2f5a2a,0x3d6b2f,0x284d26]}};
// Desert Point (Lombok): dry grass and thorn scrub over rocky volcanic hills, a few lontar palms.
REAL_COASTS['desert-point']={shore:{runup:.6,swashT:2.2,period:10,breaker:0},shallows:false,features:'desert-point',haze:1/14000,sandTop:2.2,rockSlope:.5,
 sand:'coast_sand_01',rock:'dark_rock',veg:'aerial_grass_rock',ground:'aerial_grass_rock',
 sandTint:0xd8c8a4,rockTint:0x8a7a68,vegTint:0x6a6a40,groundTint:0x8a7c50,canopy:.2,
 crown:3,trees:{count:4000,palms:120,height:[2,6],width:3,colors:[0x6a6a40,0x7a7448,0x5e6038],shrub:true}};
// Skeleton Bay (Namib): sand from the waterline to the horizon.
REAL_COASTS['skeleton-bay']={shore:{runup:1.5,swashT:3,period:12,breaker:1.2},features:'skeleton-bay',haze:1/16000,sandTop:400,rockSlope:1.5,
 sand:'coast_sand_01',rock:'dark_rock',veg:'aerial_grass_rock',ground:'aerial_grass_rock',
 sandTint:0xdcb68a,rockTint:0xb08a64,vegTint:0xb89a74,groundTint:0xc8a47c,canopy:0,
 crown:3,trees:{count:0,palms:0,height:[1,2],width:2,colors:[0xb89a74]}};

export interface RealCoastMeta {x0:number;x1:number;z0:number;z1:number;step:number;nx:number;nz:number;min:number;max:number;
 /** Game shoreline z = shore[0] + shore[1]*x the data was laid along, and the x where the real coast point sits on it. */
 shore:[number,number];xPeak:number;
 /** Where the real coast point was placed (frame.zp): behind the game's shoreline by the build's inland offset at a reef break. */
 frame?:{xp:number;zp:number;
  /** The build's projection (tools/terrain/build_coast.py): the peak, down the line and shoreward (east, north unit vectors), the coast point's distance, the shoreline's turn. */
  lat0?:number;lon0?:number;c?:[number,number];s?:[number,number];wc?:number;th?:number}}
/** Whether a break's coast has the Carpark view (its features' carpark, coast-profiles.ts: Angourie's main car park). */
export const hasCarparkView=(id:BreakId)=>{const f=REAL_COASTS[id]?.features;return !!f&&!!FEATURE_PROFILES[f].carpark;};
/** A place (latitude, longitude) in the break frame, as the build projects the map (build_osm.py). */
export function geoToFrame(meta:RealCoastMeta,lat:number,lon:number):[number,number]|undefined{
 const f=meta.frame;if(!f||f.lat0===undefined||f.lon0===undefined||!f.c||!f.s||f.wc===undefined||f.th===undefined)return undefined;
 const e=(lon-f.lon0)*111320*Math.cos(f.lat0*Math.PI/180),n=(lat-f.lat0)*111320,u=e*f.c[0]+n*f.c[1],w=e*f.s[0]+n*f.s[1]-f.wc;
 return [f.xp+u*Math.cos(f.th)-w*Math.sin(f.th),f.zp+u*Math.sin(f.th)+w*Math.cos(f.th)];
}
/** The real coast's shoreline in the break frame: the game's shoreline moved back by the build's inland offset. */
export function realShore(meta:RealCoastMeta):[number,number]{const [a,b]=meta.shore,off=meta.frame?meta.frame.zp-(a+b*meta.frame.xp):0;return [a+(Math.abs(off)>50?off:0),b];} // (a few metres, as Lowers' railway margin, stay on the game's line; a reef break's coast sits further back, Waimea's point closer in)
/**
 * Placement by the real peak (look.alignPeak): the real wave's peak (the build's peak) lands on the
 * game's peak and the real wave's shoreward turns to the game's (the normal of its crest, toward its
 * shore), in true metres, so the land stands at its real distance and bearing from the takeoff however
 * the ride fit stretches the break (Waimea: the point and its church ~130 m behind the peak; the fit
 * stretches the break ~2x, which put them ~570 m off).
 */
/** Where the wave breaks across the shore (world z, m): the set pitches from about -8 and the ride runs to ~40. */
export const TAKEOFF_Z=10;
export function realCoastAlignedPlacement(meta:RealCoastMeta,rootMatrix:THREE.Matrix4,peakX=meta.xPeak,out=0,turn=0,at?:readonly [number,number]){
 const f=meta.frame,real=f&&f.lat0!==undefined&&f.lon0!==undefined?geoToFrame(meta,...(at??[f.lat0,f.lon0]) as [number,number]):undefined;
 if(!f||!real||f.th===undefined)return undefined;
 // The game's peak: the ride's peak entry zone along the break (where the wave first breaks and the
 // surfer takes off; the build's x_peak of 40 is 20 m down the line of it, and put the takeoff behind
 // Snapper's point, in its rock), on the line the wave breaks along in the parent (world) space, where
 // the ride fit's offset does not reach (the break's z=0 sat 45 m inshore of it at Waimea, 190 m at Snapper).
 // (out: the real peak that far inshore of the takeoff, the wave breaking outside it.)
 const peak=new THREE.Vector3(peakX,0,0).applyMatrix4(rootMatrix);peak.z=TAKEOFF_Z+out;
 const U=new THREE.Vector3(1,0,0).transformDirection(rootMatrix),V=new THREE.Vector3(0,0,1).transformDirection(rootMatrix);
 let nx=-U.z,nz=U.x;if(nx*V.x+nz*V.z<0){nx=-nx;nz=-nz;}
 // (Real shoreward in the coast's frame: the build lays the real crest along (cos th, sin th).)
 // (turn, radians: the swell turned from the build's shoreward; the coast turns the other way about the peak.)
 const phi=Math.atan2(Math.cos(f.th),-Math.sin(f.th))-Math.atan2(nz,nx)-turn;
 return new THREE.Matrix4().makeTranslation(peak.x,0,peak.z).multiply(new THREE.Matrix4().makeRotationY(phi)).multiply(new THREE.Matrix4().makeTranslation(-real[0],0,-real[1]));
}
/**
 * Placement by the real reef's rim (look.reefRim): the real rim, from a point up it to its corner, turned to run
 * along the ride's reef line (the break frame's reefLine through the root's matrix: the ride fit's diagonal) `out` m
 * outside it, its corner `past` m down the line of the ride's end. Rigid, so the reef, the pass, the land and the town keep their
 * true shapes, distances and bearings from the wave however the fit stretches the break.
 */
export function realCoastRimPlacement(meta:RealCoastMeta,id:BreakId,rootMatrix:THREE.Matrix4,length:number,rim:NonNullable<RealCoastLook['reefRim']>){
 const r0=geoToFrame(meta,...rim.rim),r1=geoToFrame(meta,...rim.corner);if(!r0||!r1)return undefined;
 const x0=20,x1=20+length,a=new THREE.Vector3(x0,0,reefLine(id,x0)).applyMatrix4(rootMatrix),b=new THREE.Vector3(x1,0,reefLine(id,x1)).applyMatrix4(rootMatrix);
 const u=b.clone().sub(a).setY(0).normalize(),n=new THREE.Vector3(-u.z,0,u.x);if(n.z<0)n.negate();
 const target=b.addScaledVector(u,rim.past).addScaledVector(n,-rim.out);
 const phi=Math.atan2(r1[1]-r0[1],r1[0]-r0[0])-Math.atan2(u.z,u.x);
 return new THREE.Matrix4().makeTranslation(target.x,0,target.z).multiply(new THREE.Matrix4().makeRotationY(phi)).multiply(new THREE.Matrix4().makeTranslation(-r1[0],0,-r1[1]));
}
/** reef.json (build_reef.py): the reef's grid in the coast's frame and the range its heights span. */
export interface RealReefMeta {x0:number;x1:number;z0:number;z1:number;step:number;nx:number;nz:number;min:number;max:number}
/** The real sea bed (reef.png): heights (m) and the bottom's coral share (0 sand .. 1 coral) on the reef's grid. */
export interface RealReef {meta:RealReefMeta;heights:Float32Array;coral:Float32Array}
export function decodeReef(meta:RealReefMeta,rgba:Uint8ClampedArray):RealReef{
 const n=meta.nx*meta.nz,heights=new Float32Array(n),coral=new Float32Array(n),range=meta.max-meta.min;
 for(let i=0;i<n;i++){heights[i]=meta.min+(rgba[i*4]*256+rgba[i*4+1])/65535*range;coral[i]=rgba[i*4+2]/255;}
 return {meta,heights,coral};
}
/** The real sea bed at a point of the coast's frame, bilinear: [height (m), coral share], or undefined off its grid. */
export function sampleReefBed({meta,heights,coral}:RealReef,x:number,z:number):[number,number]|undefined{
 const fx=(x-meta.x0)/meta.step,fz=(z-meta.z0)/meta.step;if(fx<0||fz<0||fx>meta.nx-1||fz>meta.nz-1)return undefined;
 const i=Math.min(Math.floor(fx),meta.nx-2),j=Math.min(Math.floor(fz),meta.nz-2),u=fx-i,v=fz-j,a=j*meta.nx+i;
 const mix=(f:Float32Array)=>f[a]*(1-u)*(1-v)+f[a+1]*u*(1-v)+f[a+meta.nx]*(1-u)*v+f[a+meta.nx+1]*u*v;
 return [mix(heights),mix(coral)];
}
/**
 * Placement along the reef (look.alongReef): the coast's shoreline laid
 * parallel to the reef the wave breaks on, `gap` m shoreward of it, the land
 * at its true size. The wave travels shoreward as it peels, so the ride fit
 * slants the reef across the scene; a coast hung off the fit's stretched
 * shoreline turns with it but stood far back from it (Temae: ~370 m, where
 * it breaks close to its beach). Keep the gap clear of the ride's whitewater
 * ride-in (ride-geography.ts: ~65 m past the reef at the end of a ride).
 */
export function realCoastReefPlacement(meta:Pick<RealCoastMeta,'shore'|'xPeak'>,id:BreakId,rootMatrix:THREE.Matrix4,gap:number,at=meta.xPeak,end?:{gap:number;over:number}){
 const x0=meta.xPeak,a=new THREE.Vector3(x0,0,reefLine(id,x0)).applyMatrix4(rootMatrix),b=new THREE.Vector3(x0+200,0,reefLine(id,x0+200)).applyMatrix4(rootMatrix);
 const u=b.clone().sub(a).setY(0).normalize(),n=new THREE.Vector3(-u.z,0,u.x);if(n.z<0)n.negate();
 const target=a.clone().addScaledVector(n,gap),[sa,sb]=meta.shore;
 // Converging: the shoreline runs from `gap` beside the takeoff to `end.gap` beside the reef `end.over` m down the line.
 if(end){const c=new THREE.Vector3(x0+end.over,0,reefLine(id,x0+end.over)).applyMatrix4(rootMatrix).addScaledVector(n,end.gap);u.copy(c.sub(target).setY(0).normalize());}
 // The frame's shoreline (z = a + b x) turns to the reef's heading, its point at `at` onto the target beside the peak.
 const phi=Math.atan2(sb,1)-Math.atan2(u.z,u.x);
 return new THREE.Matrix4().makeTranslation(target.x,0,target.z).multiply(new THREE.Matrix4().makeRotationY(phi)).multiply(new THREE.Matrix4().makeTranslation(-at,0,-(sa+sb*at)));
}
/**
 * Rigid placement (local real-coast metres -> the break root's parent) for a
 * ride fit that shears and stretches the break root: the real coast point lands
 * on the stretched game shoreline and the coast turns to its stretched heading,
 * but the land keeps its true size and shape.
 */
export function realCoastPlacement(meta:Pick<RealCoastMeta,'shore'|'xPeak'>,fit:{shear:number;across:number;offset:number},rootMatrix:THREE.Matrix4){
 const [a,b]=meta.shore,x=meta.xPeak,z=a+b*x;
 const world=new THREE.Vector3(x,0,z).applyMatrix4(rootMatrix);
 const d=Math.atan(fit.shear+fit.across*b)-Math.atan(b),c=Math.cos(d),s=Math.sin(d);
 const rigid=new THREE.Matrix4().set(c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1);
 rigid.premultiply(new THREE.Matrix4().makeTranslation(world.x,0,world.z)).multiply(new THREE.Matrix4().makeTranslation(-x,0,-z));
 return rigid;
}
export interface RealCoastHeights {meta:RealCoastMeta;heights:Float32Array;
 /** A distant island's built-up share per cell, 0-1 (far.png's blue: build_far.py's towns). */
 built?:Float32Array;
 /** Reshapes the ground at load (a location's sculpted dune bluff); everything that samples it sees it. */
 sculpt?:(x:number,z:number,h:number)=>number}

/** Decode the builder's RGB height image (v = R*256+G). */
export function decodeHeights(meta:RealCoastMeta,rgba:Uint8ClampedArray):RealCoastHeights{
 const heights=new Float32Array(meta.nx*meta.nz),range=meta.max-meta.min;
 for(let i=0;i<heights.length;i++)heights[i]=meta.min+(rgba[i*4]*256+rgba[i*4+1])/65535*range;
 return {meta,heights};
}
/** Height at break-frame (x, z), with the location's sculpting. */
export function sampleHeight(data:RealCoastHeights,x:number,z:number){
 const h=rawHeight(data,x,z);return data.sculpt?data.sculpt(x,z,h):h;
}
/** Bilinear height of the data at break-frame (x, z); outside the grid the edge continues. */
export function rawHeight({meta,heights}:RealCoastHeights,x:number,z:number){
 const fx=THREE.MathUtils.clamp((x-meta.x0)/meta.step,0,meta.nx-1.001),fz=THREE.MathUtils.clamp((z-meta.z0)/meta.step,0,meta.nz-1.001);
 const i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j,a=j*meta.nx+i;
 return heights[a]*(1-u)*(1-v)+heights[a+1]*u*(1-v)+heights[a+meta.nx]*(1-u)*v+heights[a+meta.nx+1]*u*v;
}
/** A dune bluff behind a short beach (x range, beach and face widths in m, the dune top's height range, fade along the coast). */
export interface BluffLook {x:[number,number];beach:number;face:number;top:[number,number];fade:number}
/** Sculpts a steeper dune bluff along a stretch of coast (J-Bay's takeoff end: the elevation data, ~20 m
 * cells, rounds it into a long gentle slope). From the real waterline: a beach rising to 2.4 m, then the
 * dune face up to the dune top (the land's own height 150 m in, held to B.top), steepest mid-face, and
 * back into the land behind the crest; faded in and out along the coast. */
/** A wall's centreline in the break frame, the reach of its flanks (m), and for a seawall the side its land
 * is on (the sign of polylineSide's side for its land point, the same along the line). */
export function wallLines(data:RealCoastHeights,walls:import('./coast-profiles').WallLook[]){
 return walls.flatMap(w=>{const pts=w.path.map(([la,lo])=>geoToFrame(data.meta,la,lo)).filter(Boolean) as [number,number][];
  const land=w.land?geoToFrame(data.meta,w.land[0],w.land[1]):undefined;
  return pts.length>1?[{w,pts,landSide:land?polylineSide(pts,land[0],land[1]).side:0,reach:w.top/2+w.flank*(w.crest+14)+(land?(w.back??8)+12:0)}]:[];});
}
/** Distance from (x, z) to a polyline (rounded at its ends). */
export function polylineDistance(pts:[number,number][],x:number,z:number){return polylineSide(pts,x,z).d;}
/** Distance from (x, z) to a polyline (rounded at its ends), and which side of its nearest segment the
 * point is on (the sign of the segment's cross product with it: 1 or -1). */
export function polylineSide(pts:[number,number][],x:number,z:number){
 let best=Infinity,side=1;for(let i=0;i+1<pts.length;i++){const [ax,az]=pts[i],[bx,bz]=pts[i+1],dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz||1;
  const t=THREE.MathUtils.clamp(((x-ax)*dx+(z-az)*dz)/l2,0,1),d=Math.hypot(x-ax-t*dx,z-az-t*dz);if(d<best){best=d;side=dx*(z-az)-dz*(x-ax)<0?-1:1;}}
 return {d:best,side};
}
/** Rubble breakwalls raised from the ground: a level crest, flanks falling at w.flank to the seabed;
 * the ground keeps whichever is higher. A seawall (w.land) has its flank on the sea side only: on the
 * land side the ground is raised level with the crest and eases back into the land beyond w.back. */
export function wallSculpt(data:RealCoastHeights,walls:import('./coast-profiles').WallLook[]){
 const lines=wallLines(data,walls).map(l=>{let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(const [x,z] of l.pts){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}
  return {...l,box:[x0-l.reach,x1+l.reach,z0-l.reach,z1+l.reach]};});
 return (x:number,z:number,h:number)=>{
  for(const l of lines){if(x<l.box[0]||x>l.box[1]||z<l.box[2]||z>l.box[3])continue;
   const {d,side}=polylineSide(l.pts,x,z);
   if(l.landSide&&side===l.landSide){const back=l.w.back??8;h=Math.max(h,l.w.crest+(h-l.w.crest)*THREE.MathUtils.smoothstep(d,back,back+12));continue;}
   const top=l.w.crest-Math.max(0,d-l.w.top/2)/l.w.flank;
   // (Rounded shoulders: the crest's edge eased over a metre.)
   const e=Math.max(0,1-Math.abs(d-l.w.top/2));h=Math.max(h,top-.35*e*e);}
  return h;
 };
}
/** Steeper headland slopes: within a radius of a place, heights between lo and hi remapped through
 * smootherstep (toe and top held, the middle of the slope ~1.9x as steep), faded out over `fade`. */
export function steepenSculpt(data:RealCoastHeights,list:{lat:number;lon:number;radius:number;fade:number;lo:number;hi:number}[]){
 const at=list.flatMap(s=>{const c=geoToFrame(data.meta,s.lat,s.lon);return c?[{...s,cx:c[0],cz:c[1]}]:[];});
 return (x:number,z:number,h:number)=>{
  for(const s of at){const d=Math.hypot(x-s.cx,z-s.cz);if(d>=s.radius+s.fade||h<=s.lo||h>=s.hi)continue;
   const t=(h-s.lo)/(s.hi-s.lo),r=t*t*t*(t*(t*6-15)+10),w=1-THREE.MathUtils.smoothstep(d,s.radius,s.radius+s.fade);
   h+=(s.lo+(s.hi-s.lo)*r-h)*w;}
  return h;
 };
}
/** Rock platforms the data smears into a slope (coast-profiles.ts flats): land inside the outline levelled at its
 * height, easing back to the data's ground over 8 m round the edge; the sea is never raised. One below the sea only
 * lowers, the last of the land too (left at 0-0.3 m it stood as a bar of sand round the water let in). */
export function flatSculpt(data:RealCoastHeights,list:NonNullable<import('./coast-profiles').CoastFeatureProfile['flats']>){
 const flats=list.map(f=>{const r=f.outline.map(([lat,lon])=>geoToFrame(data.meta,lat,lon)).filter((p):p is [number,number]=>!!p);
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(const [x,z] of r){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}
  return {r,height:f.height,x0:x0-8,x1:x1+8,z0:z0-8,z1:z1+8};}).filter(f=>f.r.length>2);
 return (x:number,z:number,h:number)=>{
  for(const f of flats){if(x<f.x0||x>f.x1||z<f.z0||z>f.z1||(f.height<0?h<=f.height:h<.3))continue;
   let d=Infinity,inside=false;
   for(let i=0,j=f.r.length-1;i<f.r.length;j=i++){const [ax,az]=f.r[j],[bx,bz]=f.r[i],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
    d=Math.min(d,Math.hypot(x-ax-t*dx,z-az-t*dz));if((az>z)!==(bz>z)&&x<ax+(z-az)*dx/(dz||1e-9))inside=!inside;}
   const w=THREE.MathUtils.smoothstep(inside?d:-d,-8,0);if(w>0)h+=(f.height+.15*Math.sin(x*.9)*Math.sin(z*1.1)-h)*w;}
  return h;
 };
}
/** Gullies blown into dunes (coast-profiles.ts gullies): along a line the ground cut `depth` m down, a floor `width` m
 * wide and sides `side` m across, easing in over `ease` m from either end; never below 0.8 m. */
export function gullySculpt(data:RealCoastHeights,list:NonNullable<import('./coast-profiles').CoastFeatureProfile['gullies']>){
 const gs=list.map(g=>{const r=g.path.map(([lat,lon])=>geoToFrame(data.meta,lat,lon)).filter((p):p is [number,number]=>!!p);
  const len=[0];for(let i=1;i<r.length;i++)len.push(len[i-1]+Math.hypot(r[i][0]-r[i-1][0],r[i][1]-r[i-1][1]));
  const M=g.width/2+g.side;let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(const [x,z] of r){x0=Math.min(x0,x-M);x1=Math.max(x1,x+M);z0=Math.min(z0,z-M);z1=Math.max(z1,z+M);}
  return {...g,r,len,L:len[len.length-1],x0,x1,z0,z1};}).filter(g=>g.r.length>1);
 return (x:number,z:number,h:number)=>{
  for(const g of gs){if(x<g.x0||x>g.x1||z<g.z0||z>g.z1)continue;
   let d=Infinity,s=0;
   for(let i=1;i<g.r.length;i++){const [ax,az]=g.r[i-1],[bx,bz]=g.r[i],dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/l2)),e=Math.hypot(x-ax-t*dx,z-az-t*dz);
    if(e<d){d=e;s=g.len[i-1]+t*Math.sqrt(l2);}}
   const cut=g.depth*(1-THREE.MathUtils.smoothstep(d,g.width/2,g.width/2+g.side))*THREE.MathUtils.smoothstep(s,0,g.ease)*THREE.MathUtils.smoothstep(g.L-s,0,g.ease);
   if(cut>0)h=Math.max(Math.min(h,.8),h-cut);}
  return h;
 };
}
/** Rock pools and flooded quarries (coast-profiles.ts pools): inside an outline the ground falls from the sea's level at
 * its edge to `depth` m down over `wall` m in, at the mesh's own resolution (the 8 m data grid squared them off and
 * the shelf's rock pool was raised out of it). */
export function poolSculpt(data:RealCoastHeights,list:NonNullable<import('./coast-profiles').CoastFeatureProfile['pools']>){
 const pools=list.map(f=>{const r=f.outline.map(([lat,lon])=>geoToFrame(data.meta,lat,lon)).filter((p):p is [number,number]=>!!p);
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(const [x,z] of r){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}
  return {r,depth:f.depth,wall:f.wall,x0,x1,z0,z1};}).filter(f=>f.r.length>2);
 return (x:number,z:number,h:number)=>{
  for(const f of pools){if(x<f.x0||x>f.x1||z<f.z0||z>f.z1)continue;
   let d=Infinity,inside=false;
   for(let i=0,j=f.r.length-1;i<f.r.length;j=i++){const [ax,az]=f.r[j],[bx,bz]=f.r[i],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
    d=Math.min(d,Math.hypot(x-ax-t*dx,z-az-t*dz));if((az>z)!==(bz>z)&&x<ax+(z-az)*dx/(dz||1e-9))inside=!inside;}
   if(inside)h=Math.min(h,-f.depth*THREE.MathUtils.smoothstep(d,0,f.wall));}
  return h;
 };
}
/** Steep beaches and high dunes (coast-profiles.ts dunes): the ground in an outline climbs from the waterline to `top`
 * over `run` m from the data's sea (measured on a 2 m grid), easing back down to the data's ground within 10 m outside
 * it; the sea stays the sea. */
export function duneSculpt(data:RealCoastHeights,list:NonNullable<import('./coast-profiles').CoastFeatureProfile['dunes']>,ground=(x:number,z:number)=>rawHeight(data,x,z)){
 const C=2,E=10,INF=1e9;
 // (Distance on the grid to the nearest zero cell: two chamfer passes.)
 const chamfer=(d:Float32Array,nx:number,nz:number)=>{const s=C*Math.SQRT2;
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*nx+i;let v=d[k];if(i>0)v=Math.min(v,d[k-1]+C);
   if(j>0){v=Math.min(v,d[k-nx]+C);if(i>0)v=Math.min(v,d[k-nx-1]+s);if(i<nx-1)v=Math.min(v,d[k-nx+1]+s);}d[k]=v;}
  for(let j=nz-1;j>=0;j--)for(let i=nx-1;i>=0;i--){const k=j*nx+i;let v=d[k];if(i<nx-1)v=Math.min(v,d[k+1]+C);
   if(j<nz-1){v=Math.min(v,d[k+nx]+C);if(i<nx-1)v=Math.min(v,d[k+nx+1]+s);if(i>0)v=Math.min(v,d[k+nx-1]+s);}d[k]=v;}};
 const grids=list.flatMap(D=>{const r=D.outline.map(([lat,lon])=>geoToFrame(data.meta,lat,lon)).filter((p):p is [number,number]=>!!p);if(r.length<3)return [];
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(const [x,z] of r){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}
  const M=D.run+E+4;x0-=M;z0-=M;const nx=Math.ceil((x1+M-x0)/C)+1,nz=Math.ceil((z1+M-z0)/C)+1,n=nx*nz,sea=new Float32Array(n),out=new Float32Array(n);
  const inside=(x:number,z:number)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [ax,az]=r[j],[bx,bz]=r[i];if((az>z)!==(bz>z)&&x<ax+(z-az)*(bx-ax)/(bz-az))c=!c;}return c;};
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=x0+i*C,z=z0+j*C,k=j*nx+i;sea[k]=ground(x,z)<0?0:INF;out[k]=inside(x,z)?0:INF;}
  chamfer(sea,nx,nz);chamfer(out,nx,nz);
  const raise=new Float32Array(n);for(let k=0;k<n;k++)raise[k]=D.top*Math.min(1,sea[k]/D.run)*(1-THREE.MathUtils.smoothstep(out[k],0,E));
  return [{x0,z0,nx,nz,raise}];});
 return (x:number,z:number,h:number)=>{
  if(h<0)return h;
  for(const g of grids){const fx=(x-g.x0)/C,fz=(z-g.z0)/C,i=Math.floor(fx),j=Math.floor(fz);if(i<0||j<0||i>=g.nx-1||j>=g.nz-1)continue;
   const a=fx-i,b=fz-j,R=g.raise,k=j*g.nx+i,v=(R[k]*(1-a)+R[k+1]*a)*(1-b)+(R[k+g.nx]*(1-a)+R[k+g.nx+1]*a)*b;if(v>h)h=v;}
  return h;
 };
}
/** Headlands the data spreads into a long low slope (coast-profiles.ts lift): land between lo and hi remapped up a
 * convex curve (1-(1-t)^power), the rocks at the water and the top kept, the slope between climbing near the shore. */
export function liftSculpt(data:RealCoastHeights,list:NonNullable<import('./coast-profiles').CoastFeatureProfile['lift']>){
 const at=list.flatMap(s=>{const c=geoToFrame(data.meta,s.lat,s.lon);return c?[{...s,cx:c[0],cz:c[1]}]:[];});
 return (x:number,z:number,h:number)=>{
  for(const s of at){const d=Math.hypot(x-s.cx,z-s.cz);if(d>=s.radius+s.fade||h<=s.lo||h>=s.hi)continue;
   const t=(h-s.lo)/(s.hi-s.lo),r=1-Math.pow(1-t,s.power),w=1-THREE.MathUtils.smoothstep(d,s.radius,s.radius+s.fade);
   h+=(s.lo+(s.hi-s.lo)*r-h)*w;}
  return h;
 };
}
/** Hillsides that fall steeply to the sea (coast-profiles.ts faces): from a place on the top, toward a span of compass
 * bearings (eased in and out either side), the ground is held under a fall from `top` past the `shoulder` to `base`
 * `run` m on, convex by `power`; only ever lowered, and the sea never touched. */
export function faceSculpt(data:RealCoastHeights,list:NonNullable<import('./coast-profiles').CoastFeatureProfile['faces']>){
 const at=list.flatMap(f=>{const c=geoToFrame(data.meta,f.lat,f.lon),n=geoToFrame(data.meta,f.lat+.001,f.lon),e=geoToFrame(data.meta,f.lat,f.lon+.001);if(!c||!n||!e)return [];
  const nl=Math.hypot(n[0]-c[0],n[1]-c[1]),el=Math.hypot(e[0]-c[0],e[1]-c[1]);
  return [{...f,cx:c[0],cz:c[1],nx:(n[0]-c[0])/nl,nz:(n[1]-c[1])/nl,ex:(e[0]-c[0])/el,ez:(e[1]-c[1])/el,mid:(f.from+f.to)/2,half:(f.to-f.from)/2}];});
 return (x:number,z:number,h:number)=>{
  if(h<=0)return h;
  for(const f of at){const dx=x-f.cx,dz=z-f.cz,d=Math.hypot(dx,dz);if(d<=f.shoulder||d>=f.shoulder+f.run+20)continue;
   // (Bearing from the place, clockwise from north.)
   const b=Math.atan2(dx*f.ex+dz*f.ez,dx*f.nx+dz*f.nz)*180/Math.PI,off=Math.abs(((b-f.mid)%360+540)%360-180)-f.half;if(off>=f.ease)continue;
   const u=Math.min(1,(d-f.shoulder)/f.run),cap=f.base+(f.top-f.base)*(1-Math.pow(u,f.power));if(h<=cap)continue;
   // (Eased out at the span's sides, and past the foot over 20 m.)
   const w=(1-THREE.MathUtils.smoothstep(off,0,f.ease))*(1-THREE.MathUtils.smoothstep(d,f.shoulder+f.run,f.shoulder+f.run+20));
   h+=(cap-h)*w;}
  return h;
 };
}
/** A rocky headland the elevation data rounds off (coast-profiles.ts headland; Angourie's point: ~14 m in life, ~4 m in
 * the data): its rock platform raised shelf[0]-shelf[1] m out of the sea within `platform` m of its top (higher in its
 * tip shelf), so the land breaks off into the water in small cliffs; a step of `cliff` m up to the top (steep over
 * ~2.5 m: the sculpted cells are drawn 4x finer); and the top domed up to its crest. The sea is never raised. */
export function headlandSculpt(data:RealCoastHeights,H:NonNullable<import('./coast-profiles').CoastFeatureProfile['headland']>){
 const toRing=(o:[number,number][])=>o.map(([lat,lon])=>geoToFrame(data.meta,lat,lon)).filter((p):p is [number,number]=>!!p);
 const ring=toRing(H.outline),tip=H.tip?toRing(H.tip.outline):[];
 if(ring.length<3)return (_x:number,_z:number,h:number)=>h;
 let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity,cx=0,cz=0;
 for(const [x,z] of [...ring,...tip]){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}
 for(const [x,z] of ring){cx+=x/ring.length;cz+=z/ring.length;}
 // Signed distance to an outline (m, + inside).
 const sd=(r:[number,number][],x:number,z:number)=>{let d=Infinity,inside=false;
  for(let i=0,j=r.length-1;i<r.length;j=i++){const [ax,az]=r[j],[bx,bz]=r[i],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
   d=Math.min(d,Math.hypot(x-ax-t*dx,z-az-t*dz));if((az>z)!==(bz>z)&&x<ax+(z-az)*dx/(dz||1e-9))inside=!inside;}
  return inside?d:-d;};
 let deep=1;for(let x=x0;x<=x1;x+=3)for(let z=z0;z<=z1;z+=3)deep=Math.max(deep,sd(ring,x,z));
 // (The top's tilt: along the axis from its middle toward the high end, -1 at the far side of the top, 1 at the near.)
 const hi=H.tilt?geoToFrame(data.meta,H.tilt.toward[0],H.tilt.toward[1]):undefined;let ax=0,az=0,span=1;
 if(hi){ax=hi[0]-cx;az=hi[1]-cz;const l=Math.hypot(ax,az)||1;ax/=l;az/=l;for(const [x,z] of ring)span=Math.max(span,Math.abs((x-cx)*ax+(z-cz)*az));}
 const RUN=2.5,M=H.platform+8,ss=THREE.MathUtils.smoothstep,wave=(a:number)=>.5+.3*Math.sin(a*3+1.3)+.2*Math.sin(a*7+.4);
 return (x:number,z:number,h:number)=>{
  if(x<x0-M||x>x1+M||z<z0-M||z>z1+M)return h;
  const d=sd(ring,x,z),inTip=tip.length>2?ss(sd(tip,x,z),-3,3):0;if(d< -H.platform&&inTip<=0)return h;
  // (Heights round the point from the bearing about the top's middle; the platform a little rough.)
  const a=Math.atan2(z-cz,x-cx),shelf=H.shelf[0]+(H.shelf[1]-H.shelf[0])*wave(a),step=H.cliff[0]+(H.cliff[1]-H.cliff[0])*wave(a+2.1);
  const plat=Math.max(shelf,(H.tip?.height??0)*inTip)+.25*Math.sin(x*.7)*Math.sin(z*.9),rim=Math.max(shelf,plat)+step;
  if(d>=0){const t=ss(d,2,H.plateau?Math.min(H.plateau,deep*.9):deep*.6),crest=H.tilt?H.crest*(H.tilt.low+(1-H.tilt.low)*ss(((x-cx)*ax+(z-cz)*az)/span,-1,.7)):H.crest;
   return Math.max(h,rim+(Math.max(rim,crest)-rim)*t);}
  if(h<.3)return h; // (the sea stays the sea: where the land ends, the platform breaks off in a cliff)
  if(d>-RUN)return plat+(rim-plat)*ss(d,-RUN,0);
  // The platform, easing back into the data's ground at its outer edge (the boulder field runs on low beyond).
  return h+(plat-h)*Math.max(inTip,1-ss(d,-H.platform,-H.platform+10));
 };
}
export function bluffSculpt(data:RealCoastHeights,B:BluffLook){
 const {meta}=data,line=(x:number)=>meta.shore[0]+meta.shore[1]*x,step=4,x0=B.x[0]-B.fade-40,n=Math.ceil((B.x[1]+B.fade+40-x0)/step)+1;
 const raw=new Float32Array(n).fill(NaN);
 for(let i=0;i<n;i++){const x=x0+i*step;let z=line(x)-450;for(let k=0;k<1400;k++){z+=1;if(rawHeight(data,x,z)>=0){raw[i]=z;break;}}}
 // (A rock above the water offshore would read as the coast: a running median, then smoothed over ~40 m.)
 const med=new Float32Array(n),zw=new Float32Array(n),top=new Float32Array(n),tmp=new Float32Array(n);
 for(let i=0;i<n;i++){const w:number[]=[];for(let k=-6;k<=6;k++){const v=raw[i+k];if(v===v&&v!==undefined)w.push(v);}w.sort((a,b)=>a-b);med[i]=w.length?w[w.length>>1]:line(x0+i*step);}
 const smooth=(a:Float32Array,out:Float32Array,r:number)=>{for(let i=0;i<n;i++){let t=0,c=0;for(let k=-r;k<=r;k++){const v=a[Math.min(n-1,Math.max(0,i+k))],w=Math.exp(-k*k/(r*r*.5));t+=v*w;c+=w;}out[i]=t/c;}};
 smooth(med,zw,10);
 for(let i=0;i<n;i++)tmp[i]=THREE.MathUtils.clamp(rawHeight(data,x0+i*step,zw[i]+150),B.top[0],B.top[1]);smooth(tmp,top,15);
 const at=(a:Float32Array,x:number)=>{const f=THREE.MathUtils.clamp((x-x0)/step,0,n-1.001),i=Math.floor(f),t=f-i;return a[i]+(a[i+1]-a[i])*t;};
 const ss=THREE.MathUtils.smoothstep,crest=B.beach+B.face,reach=crest+60;
 return (x:number,z:number,h:number)=>{
  if(x<=B.x[0]-B.fade||x>=B.x[1]+B.fade)return h;
  const d=z-at(zw,x);if(d<=-2||d>=reach)return h;
  const ex=ss(x,B.x[0]-B.fade,B.x[0])*(1-ss(x,B.x[1],B.x[1]+B.fade)),P=at(top,x);
  let t=d<0?h:d<B.beach?2.4*Math.pow(d/B.beach,1.15):d<crest?2.4+(P-2.4)*ss(d,B.beach,crest):Math.max(h,P);
  t+=(h-t)*ss(d,crest,reach);
  return h+(t-h)*ex*ss(d,-2,1);
 };
}
/** Grid lines: full DEM resolution near the ride, three times coarser out in the hills. */
/** The height of the terrain mesh itself (realCoastGeometry) at break-frame (x, z): its flat triangles between the
 * grid's samples, which on curved ground sit up to a metre off the smooth (bilinear) height. For things laid on the
 * ground (roads). Where the ground is sculpted the mesh is refined to follow it closely: the sculpted height there. */
export function terrainSurface(data:RealCoastHeights){
 const {meta}=data,xs=terrainAxis(meta.x0,meta.x1,-1600,2600,meta.step),zs=terrainAxis(meta.z0,meta.z1,Math.max(meta.z0,-400),Math.min(meta.z1,3400),meta.step);
 const find=(a:number[],v:number)=>{let lo=0,hi=a.length-2;if(v<=a[0])return 0;if(v>=a[hi+1])return hi;while(lo<hi){const m=(lo+hi+1)>>1;if(a[m]<=v)lo=m;else hi=m-1;}return lo;};
 return (x:number,z:number)=>{
  if(data.sculpt&&Math.abs(sampleHeight(data,x,z)-rawHeight(data,x,z))>.02)return sampleHeight(data,x,z);
  const i=find(xs,x),j=find(zs,z),u=THREE.MathUtils.clamp((x-xs[i])/(xs[i+1]-xs[i]),0,1),v=THREE.MathUtils.clamp((z-zs[j])/(zs[j+1]-zs[j]),0,1);
  const ha=sampleHeight(data,xs[i],zs[j]),hb=sampleHeight(data,xs[i+1],zs[j]),hc=sampleHeight(data,xs[i],zs[j+1]);
  if(u+v<=1)return ha+(hb-ha)*u+(hc-ha)*v; // (cells split b-c, as the mesh: triangles a c b and b c d)
  const hd=sampleHeight(data,xs[i+1],zs[j+1]);return hd+(hc-hd)*(1-u)+(hb-hd)*(1-v);
 };
}
export function terrainAxis(a0:number,a1:number,near0:number,near1:number,fine:number){
 const out:number[]=[];let v=a0;
 while(v<a1){out.push(v);v+=v>=near0&&v<near1?fine:fine*3;}
 out.push(a1);return out;
}

/** Toon terrain: flat painted colours by height and slope, banded for a cel look. */
export function toonTerrainColors(g:THREE.BufferGeometry,look:RealCoastLook){
 const p=g.attributes.position,f=g.attributes.flatness,c=new Float32Array(p.count*3),col=new THREE.Color();
 const sand=new THREE.Color(0xffdc8a),grass=new THREE.Color(look.features==='lowers'?0xc8dc50:0x48d455),hill=new THREE.Color(look.features==='lowers'?0x88c048:0x1fa64a),rock=new THREE.Color(look.features==='lowers'?0xf0a868:0x8a6ab0);
 for(let i=0;i<p.count;i++){const y=p.getY(i),slope=1-f.getX(i);
  if(y<look.sandTop)col.copy(sand);else if(slope>look.rockSlope)col.copy(rock);else col.copy(grass).lerp(hill,Math.min(1,Math.floor(y/40)/4));
  col.toArray(c,i*3);}
 g.setAttribute('color',new THREE.BufferAttribute(c,3));
}
export function realCoastGeometry(data:RealCoastHeights){
 const {meta}=data;
 // (Fine cells over the coast near the break; coarse far up and down the line, out to sea and far inland.)
 const xs=terrainAxis(meta.x0,meta.x1,-1600,2600,meta.step),zs=terrainAxis(meta.z0,meta.z1,Math.max(meta.z0,-400),Math.min(meta.z1,3400),meta.step);
 const nx=xs.length,nz=zs.length,pos:number[]=[],indices:number[]=[];
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)pos.push(xs[i],sampleHeight(data,xs[i],zs[j]),zs[j]);
 // Where the ground is sculpted (a dune bluff), its cells are drawn K times finer: the face is steeper
 // than the data's cells can show. Cells probed for any change, with a cell's margin, so the coarse
 // cells around meet them where the ground is the data's own (no cracks at the T-junctions).
 const K=4,refine=new Uint8Array((nx-1)*(nz-1));
 if(data.sculpt){const hit=new Uint8Array(refine.length);
  for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){let changed=false;
   for(let b=0;b<=4&&!changed;b++)for(let a=0;a<=4&&!changed;a++){const x=xs[i]+(xs[i+1]-xs[i])*a/4,z=zs[j]+(zs[j+1]-zs[j])*b/4;if(Math.abs(sampleHeight(data,x,z)-rawHeight(data,x,z))>.02)changed=true;}
   if(changed)hit[j*(nx-1)+i]=1;}
  for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){if(!hit[j*(nx-1)+i])continue;for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){const I=i+a,J=j+b;if(I>=0&&J>=0&&I<nx-1&&J<nz-1)refine[J*(nx-1)+I]=1;}}}
 const fine=new Map<number,number>(),FW=(nx-1)*K+1;
 const fv=(i:number,j:number,a:number,b:number)=>{
  if(a%K===0&&b%K===0)return (j+b/K)*nx+(i+a/K); // a cell corner: the coarse vertex
  const key=(j*K+b)*FW+(i*K+a);let v=fine.get(key);
  if(v===undefined){const x=xs[i]+(xs[i+1]-xs[i])*a/K,z=zs[j]+(zs[j+1]-zs[j])*b/K;v=pos.length/3;pos.push(x,sampleHeight(data,x,z),z);fine.set(key,v);}
  return v;
 };
 for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){
  if(refine[j*(nx-1)+i]){
   for(let b=0;b<K;b++)for(let a=0;a<K;a++){const p=fv(i,j,a,b),q=fv(i,j,a+1,b),r=fv(i,j,a,b+1),t=fv(i,j,a+1,b+1);
    if(pos[p*3+1]<-3&&pos[q*3+1]<-3&&pos[r*3+1]<-3&&pos[t*3+1]<-3)continue;indices.push(p,r,q,q,r,t);}
   continue;}
  const a=j*nx+i,b=a+1,c=a+nx,d=c+1;
  // Skip cells wholly under the sea: the game's own reef and water own them.
  if(pos[a*3+1]<-3&&pos[b*3+1]<-3&&pos[c*3+1]<-3&&pos[d*3+1]<-3)continue;
  indices.push(a,c,b,b,c,d);
 }
 const positions=new Float32Array(pos);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();
 // Flatness from the unsheared normals (the ride fit shears the parent later).
 const n=g.attributes.normal,flat=new Float32Array(n.count);for(let i=0;i<n.count;i++)flat[i]=n.getY(i);
 g.setAttribute('flatness',new THREE.BufferAttribute(flat,1));
 // Ridges lit, gullies shaded: height against the surrounding ~80 m mean (the DEM's own relief).
 const cav=new Float32Array(n.count),r=meta.step*4;
 for(let i=0;i<n.count;i++){const x=positions[i*3],y=positions[i*3+1],z=positions[i*3+2];
  const mean=(sampleHeight(data,x+r,z)+sampleHeight(data,x-r,z)+sampleHeight(data,x,z+r)+sampleHeight(data,x,z-r))/4;cav[i]=THREE.MathUtils.clamp((y-mean)/12,-1,1);}
 g.setAttribute('cavity',new THREE.BufferAttribute(cav,1));g.computeBoundingSphere();return g;
}

const HAZE_GLSL=`
 float rcHaze=1.-exp(-rcDist*hazeDensity*exp(-max(0.,rcHeight)/900.));
 gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeColor,clamp(rcHaze,0.,.94));
`;
/** Aerial perspective: distant land fades into the horizon haze (scene fog is off in play). */
export interface HazeUniforms {hazeColor:{value:THREE.Color};hazeDensity:{value:number};
 /** The coast's light (coast-light.ts): baked sun shadows, light balance, foliage. */
 coastLight?:CoastLightUniforms}
export function addHaze(material:THREE.MeshStandardMaterial,uniforms:HazeUniforms,key:string,extra?:(shader:THREE.WebGLProgramParametersWithUniforms)=>void){
 if(material.userData.hazed)return; // shared materials: patch once
 material.userData.hazed=true;
 // Chain any patch already on the material (e.g. card-foliage alpha).
 const prev=material.onBeforeCompile,prevKey=material.customProgramCacheKey();
 const light=uniforms.coastLight,foliage=material.userData.foliage as FoliageLook|undefined;
 // Less of the flat sky panorama's light: the sun has to win for there to be shade.
 if(light)material.envMapIntensity=material.userData.coastEnv??(foliage?.35:.5);
 material.onBeforeCompile=(shader,renderer)=>{
  prev.call(material,shader,renderer);
  Object.assign(shader.uniforms,{hazeColor:uniforms.hazeColor,hazeDensity:uniforms.hazeDensity});
  if(light)applyCoastLight(shader,light,foliage);
  shader.vertexShader='varying float rcDist,rcHeight;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nrcDist=length(mvPosition.xyz);rcHeight=(modelMatrix*vec4(transformed,1.)).y;');
  shader.fragmentShader='uniform vec3 hazeColor;uniform float hazeDensity;varying float rcDist,rcHeight;\n'+shader.fragmentShader.replace('#include <fog_fragment>',HAZE_GLSL+'#include <fog_fragment>');
  extra?.(shader);
 };
 material.customProgramCacheKey=()=>prevKey+'|'+key+(light?(foliage?'|cl-fol'+(foliage.impostor?'i':'')+(foliage.shadeAttr?'s':''):'|cl'):'');
}

export function treeGeometry(shrub:boolean){
 const trunk=new THREE.CylinderGeometry(.05,.08,shrub?.25:.55,5,1);trunk.translate(0,shrub?.12:.27,0);
 // A clump of three lumpy blobs reads as a broadleaf crown (or a fynbos bush).
 const blob=(r:number,x:number,y:number,z:number)=>{const g=new THREE.IcosahedronGeometry(r,0);g.scale(1,shrub?.7:.85,1);const p=g.attributes.position;for(let i=0;i<p.count;i++){const a=p.getX(i),b=p.getY(i),c=p.getZ(i),w=1+.18*Math.sin(a*11+c*7)*Math.cos(b*9);p.setXYZ(i,a*w+x,b*w+y,c*w+z);}return g;};
 const crown=mergeGeometries([blob(.38,0,shrub?.45:.95,0),blob(.28,.22,shrub?.38:.8,.12),blob(.26,-.18,shrub?.36:.78,-.16)].map(g=>g.index?g.toNonIndexed():g))!;
 const tint=(g:THREE.BufferGeometry,c:number)=>{const col=new THREE.Color(c),a=new Float32Array(g.attributes.position.count*3);for(let i=0;i<a.length;i+=3)col.toArray(a,i);g.setAttribute('color',new THREE.BufferAttribute(a,3));return g.index?g.toNonIndexed():g;};
 const merged=mergeGeometries([tint(trunk,0x4a3a2c),tint(crown,0xffffff)])!;merged.computeVertexNormals();return merged;
}
export function mulberry(seed:number){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
/** Smooth value noise for forest patches (matches no shader; CPU only). */
function patch(x:number,z:number){return .5+.25*Math.sin(x*.0021+Math.sin(z*.0017)*2)*Math.cos(z*.0019-x*.0007)+.25*Math.sin(x*.0063+z*.0051)*Math.sin(z*.0071-x*.0029);}

export interface RealCoastBuilding {x:number;y:number;z:number;w:number;d:number;h:number;rot:number;color:number}
/** The real waterline along x: the first ground above the sea from the grid's seaward edge, every 5 m, eased over
 * ~50 m; the frame's straight shoreline where there is none. */
export function realWaterlineZ(data:RealCoastHeights){
 const {meta}=data,step=5,n=Math.ceil((meta.x1-meta.x0)/step)+1,raw=new Float32Array(n).fill(NaN),out=new Float32Array(n);
 for(let i=0;i<n;i++){const x=meta.x0+i*step;for(let z=meta.z0;z<meta.z1;z+=2)if(sampleHeight(data,x,z)>=0){raw[i]=z;break;}}
 for(let i=0;i<n;i++){let t=0,c=0;for(let k=-5;k<=5;k++){const v=raw[i+k];if(v===v&&v!==undefined){t+=v;c++;}}out[i]=c?t/c:NaN;}
 return (x:number)=>{const f=(x-meta.x0)/step,i=THREE.MathUtils.clamp(Math.floor(f),0,n-2),t=THREE.MathUtils.clamp(f-i,0,1),a=out[i],b=out[i+1];
  const v=a!==a?b:b!==b?a:a+(b-a)*t;return v===v?v:meta.shore[0]+meta.shore[1]*x;};
}
const waterlines=new WeakMap<RealCoastHeights,(x:number)=>number>();
/** What a look's town and planting bands are measured from: the frame's straight shoreline, or the real waterline
 * (look.waterline) where the coast curves away from it. */
export function bandShore(data:RealCoastHeights,look:Pick<RealCoastLook,'waterline'>){
 if(!look.waterline)return (x:number)=>data.meta.shore[0]+data.meta.shore[1]*x;
 let f=waterlines.get(data);if(!f){f=realWaterlineZ(data);waterlines.set(data,f);}return f;
}
/** Houses and towers on the flat land just behind the beach. */
export function buildRealTown(data:RealCoastHeights,look:RealCoastLook,seed=11):RealCoastBuilding[]{
 const t=look.town;if(!t)return [];
 const rng=mulberry(seed),{meta}=data,out:RealCoastBuilding[]=[];
 const shore=bandShore(data,look);
 for(let tries=0;out.length<t.count&&tries<t.count*60;tries++){
  const x=THREE.MathUtils.lerp(t.x[0],t.x[1],rng()),z=shore(x)+THREE.MathUtils.lerp(t.band[0],t.band[1],Math.pow(rng(),1.5));
  const tower=out.length<(t.towers??0);
  const w=THREE.MathUtils.lerp(t.width[0],t.width[1],rng())*(tower?1.3:1),d=w*(.6+rng()*.5),rot=Math.atan(meta.shore[1])+(rng()<.7?0:(rng()-.5)*.6);
  // Level ground, above the beach, and clear of the other buildings.
  const ys=[[-w/2,-d/2],[w/2,-d/2],[-w/2,d/2],[w/2,d/2]].map(([a,b])=>sampleHeight(data,x+a,z+b)),lo=Math.min(...ys),hi=Math.max(...ys);
  if(lo<look.sandTop+1.2||hi-lo>w*.35||sampleHeight(data,x,z-40)<.5)continue;
  if(out.some(o=>Math.hypot(o.x-x,o.z-z)<(o.w+w)*.6))continue;
  const h=tower?THREE.MathUtils.lerp(25,70,Math.pow(rng(),1.5)):THREE.MathUtils.lerp(t.height[0],t.height[1],rng());
  out.push({x,y:lo-.5,z,w,d,h:h+(hi-lo),rot,color:t.colors[Math.floor(rng()*t.colors.length)]});
 }
 return out;
}

/** Jittered grid of palms over the low coastal flat, denser near the beach. */
export function plantPalmForest(data:RealCoastHeights,look:RealCoastLook,seed=5){
 const f=look.palmForest;if(!f)return [];
 const rng=mulberry(seed),{meta}=data,out:{x:number;y:number;z:number;h:number;rot:number;tint:number}[]=[];
 const shore=bandShore(data,look);
 for(let v=f.band[0];v<f.band[1];){
  const near=THREE.MathUtils.clamp((v-f.band[0])/(f.band[1]-f.band[0]),0,1),step=THREE.MathUtils.lerp(f.spacing[0],f.spacing[1],near*near);
  for(let x=f.x[0];x<f.x[1];x+=step){
   const px=x+(rng()-.5)*step*.9,pz=shore(px)+v+(rng()-.5)*step*.9,y=sampleHeight(data,px,pz);
   if(y<look.sandTop+.8||y>f.maxHeight)continue;
   const dx=sampleHeight(data,px+meta.step,pz)-sampleHeight(data,px-meta.step,pz),dz=sampleHeight(data,px,pz+meta.step)-sampleHeight(data,px,pz-meta.step);
   if(Math.hypot(dx,dz)/(2*meta.step)>.45)continue;
   out.push({x:px,y:y-.3,z:pz,h:THREE.MathUtils.lerp(f.height[0],f.height[1],rng()),rot:rng()*Math.PI*2,tint:.78+rng()*.38});
  }
  v+=step;
 }
 return out;
}
/** Rainforest canopy: one large crown per jittered grid cell over the hills, sunk
 * into the slope so the crowns close into a continuous lumpy canopy. */
export function plantJungle(data:RealCoastHeights,look:RealCoastLook,seed=9){
 const j=look.jungle;if(!j)return [];
 const rng=mulberry(seed),{meta}=data,out:{x:number;y:number;z:number;r:number;rot:number;color:number}[]=[];
 const shore=bandShore(data,look);
 for(let v=j.band[0];v<j.band[1];v+=j.spacing)for(let x=j.x[0];x<j.x[1];x+=j.spacing){
  const px=x+(rng()-.5)*j.spacing,pz=shore(px)+v+(rng()-.5)*j.spacing,y=sampleHeight(data,px,pz);
  if(y<(look.palmForest?.maxHeight??look.sandTop+3)*.7)continue; // the palm flat below owns the lowland
  const r=THREE.MathUtils.lerp(j.radius[0],j.radius[1],rng());
  out.push({x:px,y:y+r*.15,z:pz,r,rot:rng()*Math.PI*2,color:j.colors[Math.floor(rng()*j.colors.length)]});
 }
 return out;
}
/** Light coconut palm (unit height, ~60 triangles): leaning trunk, eight drooping fronds. */
export function lightPalmGeometry(){
 const trunk=new THREE.CylinderGeometry(.012,.02,1,5,3,true);trunk.translate(0,.5,0);
 const tp=trunk.attributes.position;for(let i=0;i<tp.count;i++){const y=tp.getY(i);tp.setX(i,tp.getX(i)+.06*y*y);}
 const pos:number[]=[],col:number[]=[],trunkCol=[.42,.35,.27],leaf=[.11,.22,.08];
 for(let i=0;i<tp.count;i++){pos.push(tp.getX(i),tp.getY(i),tp.getZ(i));}
 const trunkIdx=trunk.index!.array;const tri:number[]=Array.from(trunkIdx);
 for(let i=0;i<tp.count;i++)col.push(...trunkCol);
 const top=new THREE.Vector3(.06,1,0);
 for(let k=0;k<8;k++){
  const a=k/8*Math.PI*2+(k%2)*.2,dir=new THREE.Vector3(Math.cos(a),0,Math.sin(a)),side=new THREE.Vector3(-dir.z,0,dir.x),L=.3*(.85+.3*((k*7)%3)/2);
  const base=pos.length/3;
  for(let j=0;j<=3;j++){
   const t=j/3,c=top.clone().addScaledVector(dir,L*t).add(new THREE.Vector3(0,.08*Math.sin(t*Math.PI*.8)-.16*t*t,0)),w=.045*Math.sin((t*.85+.1)*Math.PI);
   for(const sgn of [-1,1]){const q=c.clone().addScaledVector(side,sgn*w).add(new THREE.Vector3(0,-.02*Math.abs(sgn)*t,0));pos.push(q.x,q.y,q.z);col.push(...leaf.map(v=>v*(.85+.3*t)));}
  }
  for(let j=0;j<3;j++){const a0=base+j*2,a1=a0+1,b0=a0+2,b1=a0+3;tri.push(a0,b0,a1,a1,b0,b1);}
 }
 trunk.dispose();
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(tri);g.computeVertexNormals();return g;
}

export interface RealCoastPlant {x:number;y:number;z:number;scale:number;width:number;rot:number;color:number;palm:boolean;pine?:boolean}
/** Scatter trees on the vegetated land (above the beach, off the cliffs, in forest patches). */
export function plantRealCoast(data:RealCoastHeights,look:RealCoastLook,seed=7):RealCoastPlant[]{
 const rng=mulberry(seed),{meta}=data,out:RealCoastPlant[]=[];const t=look.trees;
 const slope=(x:number,z:number)=>{const s=meta.step,dx=sampleHeight(data,x+s,z)-sampleHeight(data,x-s,z),dz=sampleHeight(data,x,z+s)-sampleHeight(data,x,z-s);return Math.hypot(dx,dz)/(2*s);};
 // Trees: rejection sampling, denser near the coast where the camera sees them big.
 let tries=0;
 while(out.length<t.count&&tries<t.count*40){
  // Mostly within ~2.5 km of the game shoreline, where trees are seen as trees.
  tries++;const x=THREE.MathUtils.lerp(-3000,6000,Math.pow(rng(),1.3)),z=meta.shore[0]+meta.shore[1]*x-200+3000*Math.pow(rng(),2);
  const y=sampleHeight(data,x,z);if(y<look.sandTop+1.5)continue;
  if(slope(x,z)>look.rockSlope*1.1)continue;
  if(patch(x,z)+(rng()-.5)*.35<1-look.canopy)continue;
  const s=THREE.MathUtils.lerp(t.height[0],t.height[1],rng());
  out.push({x,y:y-.3,z,scale:s,width:t.width*(.7+rng()*.6),rot:rng()*Math.PI*2,color:t.colors[Math.floor(rng()*t.colors.length)],palm:false});
 }
 // Norfolk Island pines stand in rows along the beachfront and headlands.
 for(let n=0,tries=0;n<(t.pines??0)&&tries<(t.pines??0)*200;tries++){
  const x=THREE.MathUtils.lerp(-1500,4000,rng()),z=meta.shore[0]+meta.shore[1]*x-100+700*rng();
  const y=sampleHeight(data,x,z);if(y<look.sandTop+.5||y>40||slope(x,z)>.35)continue;
  n++;out.push({x,y:y-.2,z,scale:18+rng()*14,width:5+rng()*2,rot:rng()*Math.PI*2,color:0x2c4a2a,palm:false,pine:true});
 }
 // Palms line the back of the beach.
 let palms=0;tries=0;
 while(palms<t.palms&&tries<t.palms*200){
  tries++;const x=THREE.MathUtils.lerp(-1500,3000,rng()),z=meta.z0+rng()*Math.min(4000,meta.z1-meta.z0);
  const y=sampleHeight(data,x,z);if(y<look.sandTop-.3||y>look.sandTop+14)continue;
  if(slope(x,z)>.3)continue;
  palms++;out.push({x,y:y-.2,z,scale:.9+rng()*.5,width:1,rot:rng()*Math.PI*2,color:0x47763d,palm:true});
 }
 return out;
}

type Loader={heights(id:BreakId):Promise<RealCoastHeights>;texture(name:string):THREE.Texture;osm?(id:BreakId):Promise<CoastOsm>;rocks?():Promise<RockAssets>;
 /** A distant island's height grid (look.far), in the coast's frame. */far?(id:BreakId):Promise<RealCoastHeights>;
 /** The erosion-flute map (look.flutes) and its rectangle. */flutes?(id:BreakId):Promise<{meta:FluteMeta;texture:THREE.Texture}>;
 /** The real sea bed (look.reefRim): reef.png's heights and coral, in the coast's frame. */reef?(id:BreakId):Promise<RealReef>};
/** flutes.json (build_flutes.py): the map's rectangle in the coast's frame (m) and the ranges its bytes span. */
interface FluteMeta {x0:number;x1:number;z0:number;z1:number;slope:number;height:number}
/** How the flutes read: their slope x relief (seen from kilometres off, under a high sun, the true relief barely
 * shows); the light lost deep in a gully (forest gullies are dark) and gained on a rib, at the map's full height;
 * and the share of that shade kept through the haze in front (Teahupo'o's haze left far gullies a flat grey). */
export const FLUTE_LOOK={relief:3,gully:.85,rib:.4,haze:.6};
/** The flutes' shade over the hazed colour: a gully keeps its deep green (darkened grey-blue haze read as slate). */
export const FLUTE_HAZE_GLSL='vec3 fluteThroughHaze(float s){return vec3(s)*mix(vec3(1.),vec3(.85,1.,.85),clamp(1.-s,0.,1.));}';
/** ?flutes=0 leaves the flutes out (to compare). */
const FLUTES_OFF=typeof location!=='undefined'&&new URLSearchParams(location.search).get('flutes')==='0';
async function loadHeights(meta:RealCoastMeta,url:string,withBuilt=false,priority:RequestPriority='auto'):Promise<RealCoastHeights>{
 const bitmap=await createImageBitmap(await (await fetch(url,{priority})).blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
 const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
 const c=canvas.getContext('2d',{willReadFrequently:true})!;c.drawImage(bitmap,0,0);bitmap.close();
 const rgba=c.getImageData(0,0,canvas.width,canvas.height).data,data=decodeHeights(meta,rgba);
 if(!withBuilt)return data;
 const built=new Float32Array(data.heights.length);for(let i=0;i<built.length;i++)built[i]=rgba[i*4+2]/255;
 return {...data,built};
}
const browserLoader:Loader={
 async heights(id){
  // (The near terrain and the reef ahead of everything else the break loads: fetch priority.)
  const meta=await (await fetch(`/assets/terrain/${id}/meta.json`,{priority:'high'})).json() as RealCoastMeta;
  return loadHeights(meta,`/assets/terrain/${id}/height.png`,false,'high');
 },
 async far(id){
  const meta=await (await fetch(`/assets/terrain/${id}/far.json`)).json() as RealCoastMeta;
  return loadHeights(meta,`/assets/terrain/${id}/far.png`,true);
 },
 async rocks(){
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');const l=new GLTFLoader().setPriority('low');
  const load=async(n:string)=>{const g=await l.loadAsync(`/assets/terrain/rocks/${n}.glb`);const meshes:THREE.Mesh[]=[];g.scene.traverse(o=>{if(o instanceof THREE.Mesh)meshes.push(o);});return meshes;};
  // Normalise each stone to unit size, resting on y=0.
  const unit=(m:THREE.Mesh)=>{const g=m.geometry.clone();g.computeBoundingBox();const b=g.boundingBox!,s=1/Math.max(b.max.x-b.min.x,b.max.y-b.min.y,b.max.z-b.min.z);g.translate(-(b.min.x+b.max.x)/2,-b.min.y,-(b.min.z+b.max.z)/2);g.scale(s,s,s);return g;};
  const [stones,rock]=await Promise.all([load('namaqualand_stones_01'),load('rock_07')]);
  return {stones:stones.map(m=>{const g=unit(m);g.scale(1/9,1/9,1/9);return g;}),boulder:unit(rock[0]),stoneMat:stones[0].material as THREE.Material,boulderMat:rock[0].material as THREE.Material};
 },
 async osm(id){return await (await fetch(`/assets/terrain/${id}/osm.json`)).json() as CoastOsm;},
 async reef(id){
  const meta=await (await fetch(`/assets/terrain/${id}/reef.json`)).json() as RealReefMeta;
  const bitmap=await createImageBitmap(await (await fetch(`/assets/terrain/${id}/reef.png`)).blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
  const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
  const c=canvas.getContext('2d',{willReadFrequently:true})!;c.drawImage(bitmap,0,0);bitmap.close();
  return decodeReef(meta,c.getImageData(0,0,canvas.width,canvas.height).data);
 },
 async flutes(id){
  const meta=await (await fetch(`/assets/terrain/${id}/flutes.json`)).json() as FluteMeta;
  const texture=await new THREE.TextureLoader().loadAsync(`/assets/terrain/${id}/flutes.png`);
  // (Data, row 0 at z0: no flip, no colour conversion. Mip-mapped, so flutes too fine to see average out to the plain slope.)
  texture.colorSpace=THREE.NoColorSpace;texture.flipY=false;texture.anisotropy=8;texture.needsUpdate=true;
  return {meta,texture};
 },
 texture(name){const t=new THREE.TextureLoader().load(`/assets/terrain/textures/${name}.webp`);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;},
};

export function createRealCoast(id:BreakId,onChange:()=>void,loader:Loader=browserLoader,style:CoastStyle='real'){
 const look=REAL_COASTS[id];if(!look)throw new Error(`No real coast for ${id}`);
 const root=new THREE.Group();root.name=`${id}: real coastline (open elevation data)`;root.visible=false;
 let status:'loading'|'ready'|'failed'='loading',disposed=false;
 const geometries:THREE.BufferGeometry[]=[],materials:THREE.Material[]=[],textures:THREE.Texture[]=[];
 // Stylized air is clearer: far hills keep their colour.
 const haze:HazeUniforms={hazeColor:{value:new THREE.Color(.62,.72,.8)},hazeDensity:{value:style==='toon'?1/70000:look.haze??1/20000},...(style==='real'?{coastLight:coastLightUniforms()}:{})};
 // The distant island's haze (look.far.hazeTint): the weather's, deeper and bluer.
 const farTint=new THREE.Color(),farHazeColor={value:haze.hazeColor.value.clone().multiply(farTint.setRGB(...(look?.far?.hazeTint??[1,1,1])))};
 // Real style in the browser: distant plants as impostors of the grown ones, and baked sun shadows.
 const blankCover=new THREE.DataTexture(new Uint8Array(4),1,1);blankCover.needsUpdate=true;textures.push(blankCover);
 // Erosion flutes (look.flutes): the map's rectangle; x its slope range, y strength (0 until loaded), z gully shade, w rib light.
 // Shared with the forest's impostors, which shade with the ground.
 const flute:FluteUniforms={tFlute:{value:blankCover},fluteRect:{value:new THREE.Vector4(0,0,1,1)},fluteK:{value:new THREE.Vector4()}};
 const impostors=style==='real'&&typeof document!=='undefined'?createImpostors(haze,flute,look.forest):undefined;
 // (And the distant island's own trees, under its lighter haze: far-island.ts farIslandPlants.)
 let farImpostors:ReturnType<typeof createImpostors>|undefined;
 const baker=haze.coastLight?createCoastShadowBaker():undefined;
 // Sky occlusion and bounce light from probes (coast-gi.ts): baked after the sun shadows, at the coasts that have a probe rectangle.
 const giRegion=COAST_GI_REGIONS[id],gi=haze.coastLight&&giRegion&&!COAST_GI_OFF&&typeof document!=='undefined'?createCoastGi(giRegion):undefined;
 root.userData.gi=gi; // (for the dev tools)
 // (Dev console: __coastGi.set({on,strength,bounce,view:'occ'|'bounce'|'layer'|'none'}) to compare and tune live.)
 if(gi&&import.meta.env?.DEV&&haze.coastLight){const u=haze.coastLight.coastGiInfo.value;(globalThis as {__coastGi?:unknown}).__coastGi={gi,
  set(o:{on?:boolean;strength?:number;bounce?:number;view?:'occ'|'bounce'|'layer'|'none'}){if(o.on!==undefined)u.w=o.on&&gi.baked?1:0;if(o.strength!==undefined)u.x=o.strength;if(o.bounce!==undefined)u.y=o.bounce;
   if(o.view)u.z={none:0,occ:1,bounce:2,layer:3}[o.view];return {on:u.w>.5,strength:u.x,bounce:u.y,view:u.z,baked:gi.baked,bakeMs:+gi.ms.toFixed(1)};}};}
 root.userData.coastLight=haze.coastLight;root.userData.impostors=impostors; // (for the dev tools)
 const tex=(name:string)=>{const t=loader.texture(name);textures.push(t);return t;};
 const linear=(t:THREE.Texture)=>{t.colorSpace=THREE.NoColorSpace;return t;};
 const ground:THREE.MeshStandardMaterial|THREE.MeshToonMaterial=style==='toon'?new THREE.MeshToonMaterial({vertexColors:true}):roughDiffuse(new THREE.MeshPhysicalMaterial({roughness:.94,metalness:0}),'ground');materials.push(ground);
 const splat={tSand:{value:tex(look.sand)},tRock:{value:tex(look.rock)},tVeg:{value:tex(look.veg)},tGround:{value:tex(look.ground)},
  sandTint:{value:new THREE.Color(look.sandTint)},rockTint:{value:new THREE.Color(look.rockTint)},vegTint:{value:new THREE.Color(look.vegTint)},groundTint:{value:new THREE.Color(look.groundTint)},
  look:{value:new THREE.Vector4(look.sandTop,look.rockSlope,look.canopy,look.crown)},
  // Land-cover paint from OpenStreetMap (roads, beaches, lawns...); transparent until loaded.
  tCob:{value:look.cobbles&&style==='real'?tex(look.cobbles.tex):blankCover as THREE.Texture},tCobNH:{value:look.cobbles&&style==='real'?linear(tex(look.cobbles.tex+'_nh')):blankCover as THREE.Texture},
  cobble:{value:new THREE.Vector4(look.cobbles&&style==='real'?1:0,look.cobbles?.scale??1,look.cobbles?.top??0,0)},cobTint:{value:new THREE.Color(look.cobbles?.tint??0xffffff)},
  tCover:{value:blankCover as THREE.Texture},tRockMask:{value:blankCover as THREE.Texture},coverRect:{value:new THREE.Vector4(COVER.x0,COVER.z0,COVER.x1-COVER.x0,COVER.z1-COVER.z0)},
  ...flute};
 const shoreLook:ShoreLook={...DEFAULT_SHORE,...look.shore},shore=shoreUniforms(shoreLook);
 if(ground instanceof THREE.MeshToonMaterial){
  // Toon terrain: flat painted colours by height and slope (vertex colours) under the cover paint.
  ground.onBeforeCompile=shader=>{Object.assign(shader.uniforms,splat,haze);
   shader.vertexShader='varying vec3 rcP;varying float rcDist,rcHeight;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrcP=position;').replace('#include <project_vertex>','#include <project_vertex>\nrcDist=length(mvPosition.xyz);rcHeight=(modelMatrix*vec4(transformed,1.)).y;');
   shader.fragmentShader='uniform sampler2D tCover;uniform vec4 coverRect;uniform vec3 hazeColor;uniform float hazeDensity;varying vec3 rcP;varying float rcDist,rcHeight;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    if(rcP.y< -.6)discard;
    vec2 cuv=(rcP.xz-coverRect.xy)/coverRect.zw;vec4 cover=all(greaterThan(cuv,vec2(0.)))&&all(lessThan(cuv,vec2(1.)))?texture2D(tCover,cuv):vec4(0.);
    diffuseColor.rgb=mix(diffuseColor.rgb,cover.rgb,cover.a);`).replace('#include <fog_fragment>','gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeColor,clamp(1.-exp(-rcDist*hazeDensity*exp(-max(0.,rcHeight)/900.)),0.,.9));\n#include <fog_fragment>');};
  ground.customProgramCacheKey=()=>`real-coast-toon-terrain-${id}`;
  arcadeToonPatch(ground);
 } else addHaze(ground as THREE.MeshStandardMaterial,haze,`real-coast-terrain-v9-${id}`,shader=>{
  Object.assign(shader.uniforms,splat,shore);
  shader.vertexShader='attribute float flatness,cavity;varying vec3 rcP,rcN,rcVX,rcVY,rcVZ;varying float rcFlat,rcCav;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrcP=position;rcN=normal;rcFlat=flatness;rcCav=cavity;rcVX=normalMatrix*vec3(1,0,0);rcVY=normalMatrix*vec3(0,1,0);rcVZ=normalMatrix*vec3(0,0,1);');
  shader.fragmentShader=`uniform sampler2D tSand,tRock,tVeg,tGround,tCover,tRockMask,tCob,tCobNH,tFlute;uniform vec3 sandTint,rockTint,vegTint,groundTint,cobTint;uniform vec4 look,coverRect,cobble,fluteRect,fluteK;varying vec3 rcP,rcN,rcVX,rcVY,rcVZ;varying float rcFlat,rcCav;
float rcCobW,rcFlS=1.;vec2 rcCobUv;vec3 rcCobN,rcFl;
${FLUTE_HAZE_GLSL}
float rcHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float rcNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rcHash(i),rcHash(i+vec2(1,0)),f.x),mix(rcHash(i+vec2(0,1)),rcHash(i+vec2(1,1)),f.x),f.y);}
// Two scales blended by a noise mask hide the scan's repeat.
vec3 rcScan(sampler2D t,vec2 p,float s,float m){return mix(texture2D(t,p/s).rgb,texture2D(t,p/(s*4.3)+.37).rgb,.35+.3*m);}
// Tree crowns: lit domes with dark gaps (Worley cells), so far forest reads as canopy, not felt.
float rcCrowns(vec2 p){vec2 i=floor(p),f=fract(p);float d=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y),c=o+.2+.6*vec2(rcHash(i+o),rcHash(i+o+19.7))-f;d=min(d,dot(c,c));}return 1.-smoothstep(.05,.62,d);}
${SHORE_SAND_GLSL}
float rcWet,rcGloss;
vec3 rcTri(sampler2D t,vec3 p,vec3 n,float s){vec3 w=pow(abs(n),vec3(4.));w/=w.x+w.y+w.z;return texture2D(t,p.zy/s).rgb*w.x+texture2D(t,p.xz/s).rgb*w.y+texture2D(t,p.xy/s).rgb*w.z;}
`+shader.fragmentShader.replace('#include <map_fragment>',`
 if(rcP.y< -.6)discard; // the game's water and reef own everything under the sea
 float m1=rcNoise(rcP.xz*.0035),m2=rcNoise(rcP.xz*.031),slope=1.-rcFlat;
 // Erosion flutes: their slope along x and z (bends the normal below) and their height (-1 gully .. 1 rib).
 // (Fetched for every pixel, as the cobbles; the map's edge is flat, and clamps.)
 rcFl=(texture2D(tFlute,(rcP.xz-fluteRect.xy)/fluteRect.zw).rgb*255.-128.)/127.*vec3(fluteK.x,fluteK.x,1.)*fluteK.y;
 // Sand: scan colour at two scales (grain + drift), normalised to the tint,
 // a darker glossy wet band at the waterline, wind ripples on the dry beach.
 vec3 sScan=texture2D(tSand,rcP.xz/2.4).rgb*.55+texture2D(tSand,rcP.xz/9.+.31).rgb*.45;
 float sLum=dot(sScan,vec3(.3,.5,.2));
 // Wet sand from the swash (shore-water.ts): dark where the water is or just left, glossy for a moment.
 vec2 sw=shoreWet(rcP.xz,rcP.y+(m2-.5)*.06);float wet=sw.x;rcWet=wet;rcGloss=sw.y;
 float ripple=sin(dot(rcP.xz,vec2(.83,.55))*5.5+m2*6.)*.5+.5;
 vec3 sand=sandTint*mix(vec3(1.),sScan/max(sLum,.05),.3)*(.78+.44*sLum)*(.93+.14*m1)*mix(vec3(1.),vec3(.62,.64,.68),wet);
 // Cobbles: the scanned pebble bed at cobble size, two offset scales so the repeat does not show.
 rcCobW=0.;
 if(cobble.x>0.){
  rcCobW=(1.-smoothstep(cobble.z-.4,cobble.z+.5+m2*1.,rcP.y))*(1.-smoothstep(.3,.5,slope))*smoothstep(.1,.6,m1*.4+m2*.8+(cobble.z-rcP.y)*.6);
  // (Fetched for every pixel: a mip-mapped lookup inside a per-pixel branch has no defined derivatives.)
  rcCobUv=vec2(rcP.x,-rcP.z)/cobble.y;
  vec3 c1=texture2D(tCob,rcCobUv).rgb,c2=texture2D(tCob,rcCobUv*.43+vec2(.31,.67)).rgb;
  vec4 rcNH=texture2D(tCobNH,rcCobUv);float ht=rcNH.b;rcCobN=rcNH.rgb;
  if(rcCobW>0.){
   vec3 cob=mix(c1,c2,.3+.2*m2)*cobTint*1.5*mix(.45,1.1,smoothstep(.15,.6,ht)); // grit between the stones sits in shade
   float cwet=max(rcGloss,wet-.55); // only where the swash reaches are the stones wet
   cob=mix(cob,cob*cob*2.,cwet*.55)*mix(1.,.72,cwet); // wet stones: darker and richer
   sand=mix(sand,cob,rcCobW);}}
 vec3 rock=rcTri(tRock,rcP,normalize(rcN),16.)*rockTint;
 float crowns=rcCrowns(rcP.xz/look.w)*.65+rcCrowns(rcP.xz/(look.w*.43)+3.1)*.35;
 float leaf=dot(rcScan(tVeg,rcP.xz,18.,m2),vec3(.3,.5,.2));
 vec3 veg=vegTint*(.55+.9*leaf)*(.8+.4*m1)*mix(.5,1.15,crowns)*mix(vec3(1.),vec3(1.12,1.,.8),m2*.6);
 vec3 grdScan=rcScan(tGround,rcP.xz,40.,m1);
 vec3 grd=mix(grdScan*1.6,vec3(dot(grdScan,vec3(.3,.5,.2))*2.2),.65)*groundTint*(.85+.3*m2);
 float canopy=smoothstep(1.-look.z-.12,1.-look.z+.12,m1*.75+m2*.25)*(1.-smoothstep(.45,.7,slope));
 vec3 land=mix(grd,veg,canopy);
 float rockW=smoothstep(look.y-.1,look.y+.08,slope+(m2-.5)*.18);
 float sandW=(1.-smoothstep(look.x-.15,look.x+.3+m2*.6,rcP.y))*(1.-smoothstep(.22,.4,slope)); // a crisp vegetation line
 vec3 albedo=mix(mix(land,rock,rockW),sand,sandW);
 vec2 cuv=(rcP.xz-coverRect.xy)/coverRect.zw;vec4 cover=all(greaterThan(cuv,vec2(0.)))&&all(lessThan(cuv,vec2(1.)))?texture2D(tCover,cuv):vec4(0.);
 vec3 coverC=cover.rgb*(.9+.2*m2);
 // Painted rock (a rock shore, mapped bare rock: the rock mask) takes the rock scan's grain over its colour.
 float rockPaint=all(greaterThan(cuv,vec2(0.)))&&all(lessThan(cuv,vec2(1.)))?texture2D(tRockMask,cuv).r:0.;
 { // The scan's light and shade at two scales, against its own average (its tint divides out), strongly:
   // ledges, cracks and pools in a reef shelf, not a smear of colour.
   vec3 rA=texture2D(tRock,rcP.xz/5.).rgb,rB=texture2D(tRock,rcP.xz/1.7+.37).rgb,rM=textureLod(tRock,rcP.xz/5.,9.).rgb;
   float g=dot(rA*.6+rB*.4,vec3(.333))/max(dot(rM,vec3(.333)),.02);
   coverC=mix(coverC,cover.rgb*clamp(.25+.85*g*g,.2,2.),rockPaint);}
 { // Painted grass where the profile asks (grassGrain: the rock mask's blue): the ground scan's light and shade, dry
   // patches and darker clumps over its colour (a flat fill read as fake: the user at Angourie, Oct 25 2026).
   float grassPaint=all(greaterThan(cuv,vec2(0.)))&&all(lessThan(cuv,vec2(1.)))?texture2D(tRockMask,cuv).b:0.;
   vec3 gA=texture2D(tGround,rcP.xz/2.2).rgb,gB=texture2D(tGround,rcP.xz/7.+.53).rgb,gM=textureLod(tGround,rcP.xz/2.2,9.).rgb;
   float g=dot(gA*.55+gB*.45,vec3(.333))/max(dot(gM,vec3(.333)),.02),dry=smoothstep(.5,.85,m2*.6+rcNoise(rcP.xz*.12)*.4);
   coverC=mix(coverC,cover.rgb*clamp(.3+.7*g,.3,1.5)*mix(vec3(1.),vec3(1.25,1.12,.8),dry)*(.85+.3*m1),grassPaint);}
 albedo=mix(albedo,coverC,cover.a);
 diffuseColor.rgb*=albedo*clamp(1.+rcCav*.55*(1.-.9*sandW),.45,1.35); // ridge light, gully shade (sand is smooth: the beach profile's creases would show as dots)
 rcFlS=max(1.+rcFl.z*(rcFl.z<0.?fluteK.z:fluteK.w),.12);diffuseColor.rgb*=rcFlS; // the flutes' gullies in shade, their ribs in the light
`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(mix(roughnessFactor,.32,rcWet*.9),.1,rcGloss); // wet sand shines, freshly drained sand most\n roughnessFactor=mix(roughnessFactor,mix(.62,.18,max(rcGloss,rcWet-.55)),rcCobW);')
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   // Erosion flutes: the ground's slope plus theirs. The normal of the height h + flutes, (-hx-fx, 1, -hz-fz), is
   // n0/n0.y - (fx, 0, fz) for the ground's own normal n0: scaled by n0.y, into view space.
   if(fluteK.y>0.){vec3 n0=normalize(rcN),nf=n0-n0.y*vec3(rcFl.x,0.,rcFl.y);
    normal=normalize(rcVX*nf.x+rcVY*nf.y+rcVZ*nf.z);}
   // Rounded stones from the scan's normals (tangent frame: x, -z, up).
   if(rcCobW>0.){vec3 tn=rcCobN*2.-1.;tn.z=sqrt(max(1.-dot(tn.xy,tn.xy),0.));tn.xy*=1.6;
    vec3 vn=normalize(rcVX*tn.x-rcVZ*tn.y+rcVY*tn.z);normal=normalize(mix(normal,vn,rcCobW));}
   // Wind ripples on dry sand (bump from a ridged height, screen-space derivatives).
   {float sw=(1.-smoothstep(look.x-.6,look.x+1.5,rcP.y))*smoothstep(.6,1.6,rcP.y);
    float ph=dot(rcP.xz,vec2(.83,.55))*15.7+rcNoise(rcP.xz*.11)*5.;sw*=1.-smoothstep(.4,1.2,fwidth(ph)); // fades out before it can alias
    // Derivatives in uniform control flow: taken inside a per-pixel branch they are undefined, and
    // drew rows of dark dots along the line where neighbouring pixels split between the branches.
    float hgt=pow(abs(sin(ph))+1e-4,.6)*.012*sw;
    vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);vec3 r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1);
    vec3 grad=sign(det)*(dFdx(hgt)*r1+dFdy(hgt)*r2),nb=abs(det)*normal-grad;
    if(sw>0.&&dot(nb,nb)>1e-20)normal=normalize(nb);}`)
  // The flutes' shade again through part of the haze (FLUTE_LOOK.haze): in front of a far wall the haze took it.
  .replace('#include <fog_fragment>',`gl_FragColor.rgb*=mix(vec3(1.),fluteThroughHaze(rcFlS),clamp(rcHaze,0.,.94)*${FLUTE_LOOK.haze.toFixed(2)});\n#include <fog_fragment>`);
 });

 let disposedNotice=false,meta:RealCoastMeta|undefined;
 let featureUpdate=(_t:number)=>{},featureLod=(_camera:THREE.Vector3)=>{};const lodAt=new THREE.Vector3();
 let framed:THREE.Object3D|undefined; // (the landmark the cameras frame, once the layout is in)
 let loaded:RealCoastHeights|undefined; // (its heights, sculpted, for the water's sea bed)
 // (The map is fetched alongside the heights: the real style keeps its planting off the roads it draws.)
 const osmLoad=look.features&&loader.osm?loader.osm(id):undefined;osmLoad?.catch(()=>{});
 // The real sea bed (look.reefRim), for the seabed the water shows once the coast is in.
 let reefBed:RealReef|undefined;
 if(look.reefRim&&loader.reef)loader.reef(id).then(r=>{if(disposed)return;reefBed=r;if(status==='ready')onChange();}).catch(error=>console.warn(`${id}: real sea bed unavailable`,error));
 root.userData.flutes=splat.fluteK; // (for the dev tools: y 0 turns them off)
 if(look.flutes&&style==='real'&&loader.flutes&&!FLUTES_OFF)loader.flutes(id).then(({meta:f,texture})=>{
  if(disposed){texture.dispose();return;}
  textures.push(texture);splat.tFlute.value=texture;splat.fluteRect.value.set(f.x0,f.z0,f.x1-f.x0,f.z1-f.z0);splat.fluteK.value.set(f.slope*FLUTE_LOOK.relief,1,FLUTE_LOOK.gully,FLUTE_LOOK.rib);onChange();
 }).catch(error=>console.warn(`${id}: erosion flutes unavailable`,error));
 loader.heights(id).then(async data=>{
  if(disposed)return;meta=data.meta;place();
  loaded=data;
  {const fp=look.features?FEATURE_PROFILES[look.features]:undefined,walls=fp?.walls;
   type Sculpt=(x:number,z:number,h:number)=>number;
   const before=[look.bluff?bluffSculpt(data,look.bluff):undefined,fp?.steepen?.length?steepenSculpt(data,fp.steepen):undefined,walls?.length?wallSculpt(data,walls):undefined,fp?.headland?headlandSculpt(data,fp.headland):undefined,fp?.lift?.length?liftSculpt(data,fp.lift):undefined,fp?.faces?.length?faceSculpt(data,fp.faces):undefined,fp?.flats?.length?flatSculpt(data,fp.flats):undefined].filter(Boolean) as Sculpt[];
   // (The dunes climb from the sea as the sculpts before them leave it: a flat below the sea moves the waterline in.)
   const parts=[...before,fp?.dunes?.length?duneSculpt(data,fp.dunes,(x,z)=>{let h=rawHeight(data,x,z);for(const f of before)h=f(x,z,h);return h;}):undefined,fp?.gullies?.length?gullySculpt(data,fp.gullies):undefined,fp?.pools?.length?poolSculpt(data,fp.pools):undefined].filter(Boolean) as Sculpt[];
   if(parts.length)data.sculpt=(x,z,h)=>{for(const f of parts)h=f(x,z,h);return h;};}
  const g=realCoastGeometry(data);geometries.push(g);
  if(style==='toon')toonTerrainColors(g,look);
  const mesh=new THREE.Mesh(g,ground);mesh.name='Real coastline terrain';mesh.receiveShadow=false;mesh.frustumCulled=false;root.add(mesh);
  // A distant island on the horizon (look.far): one coarse mesh in the same frame, its own lighter haze.
  if(look.far&&loader.far){const far=look.far;loader.far(id).then(island=>{
   if(disposed)return;
   const presence=farIslandPresence(island.meta,island.heights,[data.meta.xPeak,0],far.lift,far.nearer);
   const geometry=farIslandGeometry(island.meta,island.heights,presence,island.built);geometries.push(geometry);
   // Its own aerial haze only: the weather's exponential-squared fog swallows land 30-40 km out
   // whole, even in clear weather (the haze takes the weather's colour, breakEnvironment.setHaze).
   // (Less of the flat sky panorama's light, as addHaze's coast light gives the near land: shaded valleys,
   // not a pale wash, so its white towns stand out.)
   const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,fog:false,envMapIntensity:.4});materials.push(material);
   const farHaze={hazeColor:far.hazeTint?farHazeColor:haze.hazeColor,hazeDensity:{value:style==='toon'?far.haze*.5:far.haze}};
   addHaze(material,farHaze,`far-island-canopy-${id}`,style==='toon'?undefined:farIslandCanopy);
   const island3d=new THREE.Mesh(geometry,material);island3d.name=`Distant ${far.name} (open elevation data)`;island3d.frustumCulled=false;island3d.userData.dryLand=true;root.add(island3d);
   if(island.built){
    const towns=farIslandBuildings(island.meta,island.heights,island.built,presence,[data.meta.xPeak,0]);
    for(const mesh of towns.children as THREE.InstancedMesh[]){
     const material=mesh.material as THREE.MeshStandardMaterial,block=/hotels/.test(mesh.name);geometries.push(mesh.geometry);materials.push(material);
     addHaze(material,farHaze,`far-island-towns-${block?'blocks':'houses'}-${id}`,shader=>farIslandTownShader(shader,block));
    }
    towns.userData.dryLand=true;root.add(towns);
    // The towns' middle (the biggest set: the houses), for the beach camera to line up behind the rider.
    const biggest=(towns.children as THREE.InstancedMesh[]).reduce<THREE.InstancedMesh|undefined>((a,m)=>!a||m.count>a.count?m:a,undefined);
    if(biggest){biggest.computeBoundingSphere();farFilmPoint=biggest.boundingSphere!.center.clone().applyMatrix4(biggest.matrix).applyMatrix4(towns.matrix);}
   }
   if(!farFilmPoint){geometry.computeBoundingSphere();farFilmPoint=geometry.boundingSphere!.center.clone();}
   // Its trees (the user, Oct 2026: "low cost tropical vegetation"): the coast's grown palms and trees as cards, on
   // the ground the break can see, under the island's own haze and lit as the coast's are. Held a couple of depth
   // steps in front of their slope, as the buildings are (20 km off the wide views resolve depth to ~240 m).
   if(style==='real'&&typeof document!=='undefined'){
    const plants=farIslandPlants(island.meta,island.heights,presence,[data.meta.xPeak,0]);
    farImpostors=createImpostors({...haze,...farHaze});
    for(const [species,list,frame] of [['palm',plants.palms,160],['tree',plants.trees,128]] as const)for(let v=0;v<2;v++){
     // (No scene fog, as the island has none: the weather's fog swallows land 30-40 km out, and painted these trees
     // its grey-blue.)
     const k=farImpostors.kind(species,v,frame);k.material.fog=false;k.material.polygonOffset=true;k.material.polygonOffsetFactor=-1;k.material.polygonOffsetUnits=-2;
     root.add(farImpostors.mesh(k,list.filter((_,i)=>i%2===v),`Distant ${far.name} ${species}s (impostors)`));
    }
   }
   const clouds=farIslandClouds(island.meta,island.heights,presence,5,[data.meta.xPeak,0]);root.add(clouds);farCloudMaterial=clouds.userData.material as THREE.SpriteMaterial|undefined;tintFarClouds();
   const disposeClouds=clouds.userData.dispose as (()=>void)|undefined;if(disposeClouds)textures.push({dispose:disposeClouds} as unknown as THREE.Texture);
   onChange();
  }).catch(error=>console.warn(`${id}: distant ${far.name} unavailable`,error));}
  if(haze.coastLight)mesh.onBeforeRender=(renderer,scene)=>lightFrame(renderer,scene);
  // Where the location's own layout is drawn (coast-features.ts: its buildings in the cover map, its
  // planting in the window behind the ride), the generic town and vegetation step aside.
  const coastLine=realShore(data.meta),shoreZ=look.waterline?bandShore(data,look):(x:number)=>coastLine[0]+coastLine[1]*x;
  // (From 300 m seaward of the game's shoreline: a real coast can reach out past it, D'Bah's river bank.)
  const featured=(x:number,z:number)=>!!look.features&&x>-1000&&x<1800&&z-shoreZ(x)>-300&&z-shoreZ(x)<650;
  const covered=(x:number,z:number)=>!!look.features&&x>COVER.x0&&x<COVER.x1&&z>COVER.z0&&z<COVER.z1;
  // Roads and their verges (coast-roads.ts) stay clear: a tree's crown, r across, as well as its foot.
  const roads=style==='real'?await osmLoad?.then(o=>roadCorridor(o.roads)).catch(()=>undefined):undefined;if(disposed)return;
  const onRoad=(x:number,z:number,r=0)=>!!roads&&(roads(x,z)||r>0&&(roads(x+r*.5,z)||roads(x-r*.5,z)||roads(x,z+r*.5)||roads(x,z-r*.5)));
  const town=buildRealTown(data,look).filter(b=>!covered(b.x,b.z)&&!onRoad(b.x,b.z,b.w)),allPlants=plantRealCoast(data,look).filter(p=>!featured(p.x,p.z)&&!onRoad(p.x,p.z)&&!town.some(b=>Math.abs(p.x-b.x)<b.w*.7+2&&Math.abs(p.z-b.z)<b.w*.7+2)),plants=allPlants,trees=plants.filter(p=>!p.palm&&!p.pine),palms=plants.filter(p=>p.palm),pines=plants.filter(p=>p.pine);
  const m=new THREE.Matrix4(),q=new THREE.Quaternion(),c=new THREE.Color();
  if(trees.length){
   const geometry=treeGeometry(!!look.trees.shrub);geometries.push(geometry);
   const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9});material.userData.foliage=foliageFromBounds(geometry,{density:2.4});materials.push(material);addHaze(material,haze,'real-coast-trees-v1');
   // Past 1.5 km from the surf, fewer and wider trees cover the hills as densely (distance-thinning.ts): at Snapper
   // most of these 10,800 stand 3-7 km off, a few pixels each.
   const peak=data.meta.xPeak,kept=thinScattered(trees,p=>({x:p.x,z:p.z,width:p.width,height:p.scale}),[peak,shoreZ(peak)]);
   const mesh=new THREE.InstancedMesh(geometry,material,kept.length);mesh.name='Real coastline forest';mesh.frustumCulled=false;mesh.userData.dryLand=true;
   kept.forEach(({item:p,widen},i)=>{q.setFromAxisAngle(new THREE.Vector3(0,1,0),p.rot);m.compose(new THREE.Vector3(p.x,p.y,p.z),q,new THREE.Vector3(p.width*widen,p.scale,p.width*widen));mesh.setMatrixAt(i,m);mesh.setColorAt(i,c.setHex(p.color));});
   root.add(mesh);
  }
  const jungle=plantJungle(data,look).filter(p=>!onRoad(p.x,p.z,p.r));
  if(jungle.length&&impostors){
   // The forest on the hills: the grown broadleaf tree as impostors (one card each, lit like the near ones).
   const trees=jungle.map((p,i)=>({x:p.x,y:p.y-p.r*.15,z:p.z,h:p.r/.58,rot:p.rot,tint:(i*.618034)%1}));
   for(let v=0;v<2;v++)root.add(impostors.mesh(impostors.kind('tree',v,128),trees.filter((_,i)=>i%2===v),'Real coastline forest (impostors)'));
  }else if(jungle.length){
   const big=(look.jungle?.radius[0]??0)>10,crown=new THREE.IcosahedronGeometry(1,big?1:0);crown.scale(1,big?.4:.62,1);const cp=crown.attributes.position;
   for(let i=0;i<cp.count;i++){const x=cp.getX(i),z=cp.getZ(i),y=cp.getY(i),w=1+.18*Math.sin(x*5+z*3);cp.setXYZ(i,x*w,y,z*w);}
   crown.computeVertexNormals();
   // Soft, dome-like shading (a crown is a cloud of leaves, not a faceted solid).
   {const n=crown.attributes.normal;for(let i=0;i<n.count;i++){const v=new THREE.Vector3(cp.getX(i),cp.getY(i)+1.4,cp.getZ(i)).normalize();n.setXYZ(i,v.x,v.y,v.z);}}
   geometries.push(crown);
   const material=style==='toon'?arcadeToon({},'jungle'):new THREE.MeshStandardMaterial({roughness:.95});materials.push(material);if(material instanceof THREE.MeshStandardMaterial)addHaze(material,haze,'real-coast-jungle-v1');
   const mesh=new THREE.InstancedMesh(crown,material,jungle.length);mesh.name='Real coastline rainforest canopy';mesh.frustumCulled=false;mesh.userData.dryLand=true;
   jungle.forEach((p,i)=>{q.setFromAxisAngle(new THREE.Vector3(0,1,0),p.rot);m.compose(new THREE.Vector3(p.x,p.y,p.z),q,new THREE.Vector3(p.r,p.r,p.r));mesh.setMatrixAt(i,m);mesh.setColorAt(i,style==='toon'?c.setHex(p.color).offsetHSL(0,.35,.12):c.setHex(p.color));});
   root.add(mesh);
  }
  const forest=plantPalmForest(data,look).filter(p=>!featured(p.x,p.z)&&!onRoad(p.x,p.z)&&!town.some(b=>Math.abs(p.x-b.x)<b.w*.7+3&&Math.abs(p.z-b.z)<b.w*.7+3));
  if(forest.length&&impostors){
   // The coastal palm forest: impostors of the grown coconut palm.
   for(let v=0;v<2;v++)root.add(impostors.mesh(impostors.kind('palm',v,160),forest.filter((_,i)=>i%2===v).map((p,i)=>({x:p.x,y:p.y,z:p.z,h:p.h,rot:p.rot,tint:(i*.618034)%1})),'Real coastline palm forest (impostors)'));
  }else if(forest.length){
   const geometry=lightPalmGeometry();geometries.push(geometry);
   const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,side:THREE.DoubleSide});material.userData.foliage=foliageFromBounds(geometry,{density:2,trans:.45,crownBottom:.75});materials.push(material);addHaze(material,haze,'real-coast-palm-forest-v1');
   const mesh=new THREE.InstancedMesh(geometry,material,forest.length);mesh.name='Real coastline palm forest';mesh.frustumCulled=false;mesh.userData.dryLand=true;
   forest.forEach((p,i)=>{q.setFromAxisAngle(new THREE.Vector3(0,1,0),p.rot);m.compose(new THREE.Vector3(p.x,p.y,p.z),q,new THREE.Vector3(p.h,p.h,p.h));mesh.setMatrixAt(i,m);mesh.setColorAt(i,c.setScalar(p.tint));});
   root.add(mesh);
  }
  if(pines.length){
   // Tiered cone of drooping whorls on a bare trunk: the Norfolk pine silhouette.
   const parts:THREE.BufferGeometry[]=[new THREE.CylinderGeometry(.012,.03,1,5).translate(0,.5,0)];
   for(let k=0;k<7;k++){const y=.22+k*.11,r=.2*(1-k/8);parts.push(new THREE.ConeGeometry(r,.12,7,1,true).translate(0,y,0));}
   const geometry=mergeGeometries(parts.map(g=>g.index?g.toNonIndexed():g))!;parts.forEach(g=>g.dispose());geometries.push(geometry);
   const material=new THREE.MeshStandardMaterial({color:0x2c4a2a,roughness:.9,side:THREE.DoubleSide});materials.push(material);addHaze(material,haze,'real-coast-pines-v1');
   const mesh=new THREE.InstancedMesh(geometry,material,pines.length);mesh.name='Real coastline Norfolk pines';mesh.frustumCulled=false;mesh.userData.dryLand=true;
   pines.forEach((p,i)=>{q.setFromAxisAngle(new THREE.Vector3(0,1,0),p.rot);m.compose(new THREE.Vector3(p.x,p.y,p.z),q,new THREE.Vector3(p.scale,p.scale,p.scale));mesh.setMatrixAt(i,m);});
   root.add(mesh);
  }
  if(palms.length){
   const palm=palmGeometry();geometries.push(palm.trunk,palm.fronds,palm.coconuts);
   const trunkMaterial=new THREE.MeshStandardMaterial({color:0x6d5a45,roughness:.9}),leafMaterial=new THREE.MeshStandardMaterial({color:0x47763d,roughness:.8,side:THREE.DoubleSide});materials.push(trunkMaterial,leafMaterial);
   leafMaterial.userData.foliage=foliageFromBounds(palm.fronds,{density:2,trans:.45,crownBottom:.6});
   addHaze(trunkMaterial,haze,'real-coast-palm-trunk-v1');addHaze(leafMaterial,haze,'real-coast-palm-leaf-v1');
   for(const [geometry,material] of [[palm.trunk,trunkMaterial],[palm.fronds,leafMaterial],[palm.coconuts,trunkMaterial]] as const){
    const mesh=new THREE.InstancedMesh(geometry,material,palms.length);mesh.name='Real coastline palms';mesh.frustumCulled=false;mesh.userData.dryLand=true;
    palms.forEach((p,i)=>{q.setFromAxisAngle(new THREE.Vector3(0,1,0),p.rot);m.compose(new THREE.Vector3(p.x,p.y,p.z),q,new THREE.Vector3(p.scale,p.scale,p.scale));mesh.setMatrixAt(i,m);});
    root.add(mesh);
   }
  }
  if(town.length){
   // Unit block (walls with window bands baked as vertex shade) under a low hip roof.
   const walls=new THREE.BoxGeometry(1,1,1);walls.translate(0,.5,0);const roof=new THREE.ConeGeometry(.75,.22,4,1);roof.rotateY(Math.PI/4);roof.translate(0,1.1,0);
   const shade=(g:THREE.BufferGeometry,f:(y:number)=>number)=>{const p=g.attributes.position,a=new Float32Array(p.count*3);for(let i=0;i<p.count;i++)a.fill(f(p.getY(i)),i*3,i*3+3);g.setAttribute('color',new THREE.BufferAttribute(a,3));return g.toNonIndexed();};
   const house=mergeGeometries([shade(walls,y=>y<.02?.6:1),shade(roof,()=>.55)])!;house.computeVertexNormals();
   const block=shade(walls.clone(),y=>y<.02?.6:1);block.computeVertexNormals();
   for(const [geometry,list] of [[house,town.filter(b=>b.h<20)],[block,town.filter(b=>b.h>=20)]] as const){
    geometries.push(geometry);if(!list.length)continue;
    const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8});materials.push(material);
    // Windows by the floor (3 m) and bay (2.6 m) on the walls, measured in metres on each building.
    addHaze(material,haze,'real-coast-town-v2',shader=>{
     shader.vertexShader='varying vec3 rtP,rtN;varying float rtH;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrtP=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));rtN=normal;rtH=length(instanceMatrix[1].xyz);');
     shader.fragmentShader='varying vec3 rtP,rtN;varying float rtH;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      if(abs(rtN.y)<.5&&rtP.y>.9){
       float along=abs(rtN.x)>.5?rtP.z:rtP.x;
       float tower=step(18.,rtH);vec2 cell=fract(vec2(along/mix(4.6,2.6,tower),(rtP.y-.9)/3.));
       float win=step(mix(.35,.22,tower),cell.x)*step(cell.x,mix(.65,.78,tower))*step(.3,cell.y)*step(cell.y,mix(.75,.82,tower));
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.2,.25),win*.85);
       diffuseColor.rgb*=1.-.25*step(cell.y,.08); // floor slab line
      }
      if(rtN.y>.3&&vColor.r<.58)diffuseColor.rgb*=vec3(.75,.55,.5)/max(vColor.r,.01)*.55; // terracotta and grey roofs
     `);
    });
    const mesh=new THREE.InstancedMesh(geometry,material,list.length);mesh.name='Real coastline town';mesh.frustumCulled=false;mesh.userData.dryLand=true;
    list.forEach((b,i)=>{q.setFromAxisAngle(new THREE.Vector3(0,1,0),-b.rot);m.compose(new THREE.Vector3(b.x,b.y,b.z),q,new THREE.Vector3(b.w,b.h,b.d));mesh.setMatrixAt(i,m);mesh.setColorAt(i,c.setHex(b.color));});
    root.add(mesh);
   }
  }
  // Every layer so far in strips with their own bounds, so the ones out of view are left out.
  tileInstances(root);
  if(look.features&&loader.osm){
   const osm=await (osmLoad??loader.osm(id));let rocks:RockAssets|undefined;if(style==='real'){await (await import('./ez-forest')).loadEzTree();rocks=await loader.rocks?.().catch(()=>undefined);}if(disposed)return;
   // Building textures: colour maps sRGB, normal/roughness linear.
   const btex=(n:string)=>{const t=tex(n);if(!n.endsWith('_diff'))t.colorSpace=THREE.NoColorSpace;return t;};
   const f=buildCoastFeatures({rocks,tex:btex,data,osm,profile:look.features,style,shore:realShore(data.meta),haze,geometries,materials,textures,sandTop:look.sandTop,impostors,
    takeoff:look.alignPeak?{du:look.takeoffAlong??0,dw:-(look.takeoffOut??0),turn:(look.swellTurn??0)*Math.PI/180}:undefined});
   tileInstances(f.group);splat.tCover.value=f.coverTexture;splat.tRockMask.value=f.rockTexture;root.add(f.group);featureUpdate=f.update;featureLod=f.lod;
  }
  if(style==='real'){
   // The water at the edge of the beach: shorebreak, swash, wet sand.
   const fp=look.features?FEATURE_PROFILES[look.features]:undefined,rocky=(fp?.rockShore?[fp.rockShore].flat():[]).filter(r=>!r.keepWater).map(r=>r.area);
   // (A rocky shore takes no swash sheet or shore break: the waves break on its boulders.)
   const cols=waterlineColumns(data,shoreXs(-1800,2400),shoreLook.runup,!!fp?.waterline).map(c=>c&&rocky.some(a=>c.x>a.x[0]&&c.x<a.x[1]&&c.z>a.z[0]&&c.z<a.z[1])?undefined:c);
   const water:THREE.Mesh[]=[buildSwashSheet(data,cols,shore)];if(look.shallows!==false){shallowsMesh=buildShallows(data,cols,look.shallows);shallowsMesh.visible=shallowsOn;water.push(shallowsMesh);}
   if(shoreLook.breaker>0)water.push(buildShorebreak(cols,shore,shoreLook.breaker));
   if(look.surfZone){const S=look.surfZone,A=geoToFrame(data.meta,S.from[0],S.from[1]),B=geoToFrame(data.meta,S.to[0],S.to[1]);if(A&&B)water.push(buildSurfZone(data,A,B,shore,S));}
   root.add(...water);
   for(const o of water)if(o instanceof THREE.Mesh){geometries.push(o.geometry);materials.push(o.material as THREE.Material);o.userData.noCoastShadow=true;} // water casts no shadow
  }
  // Firelight in the trees behind the beach, drawn by moonlight only (firelight.ts); not on a bare desert shore.
  if(look.trees.count+look.trees.palms>0||look.features){
   const d=data,ground=(x:number,z:number)=>x<d.meta.x0||x>d.meta.x1||z<d.meta.z0||z>d.meta.z1?undefined:sampleHeight(d,x,z);
   fires=createFirelight(fireSpots(ground,realShore(d.meta),d.meta.xPeak));fires.setLit(firesLit);root.add(fires.group);
  }
  status='ready';onChange();
 }).catch(error=>{if(disposed||disposedNotice)return;disposedNotice=true;console.warn('Real coastline unavailable',error);status='failed';onChange();});

 // Each frame (from the terrain's render): follow the scene's sun and sky, bake the impostors once,
 // and bake the sun shadows when everything is in, and again when the sun moves.
 // The shallows tint stands in for Clearwater's seabed where water model C falls back without it.
 let shallowsMesh:THREE.Mesh|undefined,shallowsOn=false;
 let fires:ReturnType<typeof createFirelight>|undefined,firesLit=0;
 let lights:ReturnType<typeof findSun>|undefined,lightsAge=0,baking=false,shadowDirty=true;
 const sunW=new THREE.Vector3(),bakedSun=new THREE.Vector3(),tmp=new THREE.Vector3();
 function lightFrame(renderer:THREE.WebGLRenderer,scene:THREE.Object3D){
  const cl=haze.coastLight;if(!cl||baking)return;
  if(!lights?.light||++lightsAge>240){const found=findSun(scene);if(found.light)lights=found;lightsAge=0;}
  const l=lights?.light as (THREE.Light&{target?:THREE.Object3D})|undefined;
  if(l){l.updateMatrixWorld();sunW.setFromMatrixPosition(l.matrixWorld);if(l.target){l.target.updateMatrixWorld();sunW.sub(tmp.setFromMatrixPosition(l.target.matrixWorld));}sunW.normalize();cl.coastSunDir.value.copy(sunW);}
  const h=lights?.hemi;if(h)cl.coastSkyIrr.value.copy(h.color).multiplyScalar(h.intensity);
  if(status!=='ready'||!meta||!l)return;
  gi?.follow(root,cl);
  // Not in a pass that swaps the scene's materials and hides its dry land (the soft particles' depth): what the bakes
  // draw would be missing the plants and houses.
  if((scene as THREE.Scene).overrideMaterial)return;
  baking=true;
  try{
   if(impostors?.pending&&impostors.bakePending(renderer))shadowDirty=true;
   if(farImpostors?.pending)farImpostors.bakePending(renderer);
   gi?.schedule(renderer,root,cl,haze); // (a step a frame, between frames, after the shadows: the cost spread)
   if(baker&&(shadowDirty||bakedSun.dot(sunW)<.9995)){
    const x=150,center=root.localToWorld(new THREE.Vector3(x,0,meta.shore[0]+meta.shore[1]*x+150));
    baker.bake(renderer,root,cl,sunW,center);bakedSun.copy(sunW);shadowDirty=false;gi?.request();
   }
  }finally{baking=false;}
 }
 // The parent (break root) is sheared and stretched by the ride fit: undo it here.
 root.matrixAutoUpdate=false;let parentFit:{fit:{shear:number;across:number;offset:number};matrix:THREE.Matrix4;peakX?:number;length?:number}|undefined;
 const placement=new THREE.Matrix4(),unplace=new THREE.Matrix4(),beachAt=new THREE.Vector3();
 // The distant island's cloud cap takes the sky's colour (white puffs read wrong at sunset).
 // Where the beach camera lines the rider up against the far island (look.filmToward): its towns' middle, coast frame.
 let farFilmPoint:THREE.Vector3|undefined;
 let farCloudMaterial:THREE.SpriteMaterial|undefined;const tintFarClouds=()=>{farCloudMaterial?.color.setRGB(1,1,1).lerp(haze.hazeColor.value,.6);};
 function place(){if(!meta||!parentFit)return;
  // (The real peak takeoffAlong up the line of the game's: the break's x runs down the line.)
  const aligned=look?.alignPeak?realCoastAlignedPlacement(meta,parentFit.matrix,(parentFit.peakX??meta.xPeak)-(look.takeoffAlong??0),look.takeoffOut??0,(look.swellTurn??0)*Math.PI/180,look.peakAt):undefined;
  const reef=look?.alongReef,alongReef=!aligned&&reef?realCoastReefPlacement(meta,id,parentFit.matrix,reef.gap,reef.at,reef.end!==undefined?{gap:reef.end,over:parentFit.length??500}:undefined):undefined;
  const rim=!aligned&&look?.reefRim&&parentFit.length!==undefined?realCoastRimPlacement(meta,id,parentFit.matrix,parentFit.length,look.reefRim):undefined;
  placement.copy(aligned??rim??alongReef??realCoastPlacement(meta,parentFit.fit,parentFit.matrix));unplace.copy(placement).invert();
  root.matrix.copy(parentFit.matrix).invert().multiply(placement);root.matrixWorldNeedsUpdate=true;}
 return {root,get status(){return status;},
  /** The ride fit, the break root's matrix, and the ride's peak along the break (placement by the real peak). */
  fitTo(fit:{shear:number;across:number;offset:number},matrix:THREE.Matrix4,peakX?:number,length?:number){parentFit={fit:{...fit},matrix:matrix.clone(),peakX,length};place();},
  setLighting(dark:number){const k=1-THREE.MathUtils.clamp(dark,0,1)*.62;for(const material of materials)if(material instanceof THREE.MeshStandardMaterial){material.userData.base??=material.color.clone();material.color.copy(material.userData.base).multiplyScalar(k);}},
  setHaze(color:THREE.Color){haze.hazeColor.value.copy(color);const t=look?.far?.hazeTint;if(t)farHazeColor.value.copy(color).multiply(farTint.setRGB(...t));tintFarClouds();},
  /** Show the shallows tint: only for water model C without Clearwater's seabed optics (main.ts). */
  setShallows(on:boolean){shallowsOn=on;if(shallowsMesh)shallowsMesh.visible=on;},
  /** Firelight in the trees: 0 by day, 1 by moonlight (firelight.ts). */
  setFirelight(k:number){firesLit=k;fires?.setLit(k);},
  update(t:number){shore.swTime.value=t;featureUpdate(t);fires?.update(t);},
  /** Placed by its real peak (look.alignPeak): the game's own shoreline means nothing here. */
  get alignPeak(){return !!look?.alignPeak;},
  /** The real sea bed (look.reefRim) is in: the seabed the water shows comes from it (break-environment.ts). */
  get reefBed(){return !!reefBed&&status==='ready';},
  /** The real sea bed at a point of the coast's own frame: [height (m), coral share 0-1], where it has one. */
  reefAt(x:number,z:number){return reefBed?sampleReefBed(reefBed,x,z):undefined;},
  /** The takeoff (the real peak, placed on the game's peak) in the root's parent space (x, z), once loaded. */
  get takeoff(){if(!meta||!look?.alignPeak)return undefined;const p=new THREE.Vector3(parentFit?.peakX??meta.xPeak,0,0);if(parentFit)p.applyMatrix4(parentFit.matrix);return [p.x,TAKEOFF_Z] as [number,number];},
  /** How much sand the wave draws up its face around the takeoff (look.sandyFace). */
  get sandyFace(){return look?.sandyFace??0;},
  /** The sandbank along the point (look.superbank: its depth, and how far outside the breaking line its edge is). */
  get superbank(){return look?.superbank;},
  /** The reef flat's depth in to the real beach (look.reefFlat). */
  get reefFlat(){return look?.reefFlat;},
  /** How much fine sand the water carries (look.silt). */
  get silt(){return look?.silt??0;},
  get turquoise(){return look?.turquoise??0;},
  get coastal(){return look?.coastal??0;},
  get ocean(){return look?.ocean??0;},
  /** Placed along the reef (look.alongReef), where someone filming stands on the real beach: from the
   * reef at (x, z) (the break root's parent space, as the cameras' points) straight in to the waterline,
   * then `inland` m on (negative: standing in the shallows at the water's edge, clear of the beachfront
   * houses and palms, which stand right at the waterline at Temae), at eye height; where the land juts out
   * past the reef (Temae's airport point), back out to its waterline. Undefined until loaded, or for a
   * coast placed otherwise. */
  beach(x:number,z:number,inland=-3,eye=look?.filmEye??1.7):[number,number,number]|undefined{
   const d=loaded;if(!d||!meta||!look?.alongReef||!parentFit)return undefined;
   const [,b]=meta.shore,l=Math.hypot(1,b),nx=-b/l,nz=1/l,p=beachAt.set(x,0,z).applyMatrix4(unplace),x0=p.x,z0=p.z;
   const at=(t:number):[number,number,number]=>{beachAt.set(x0+nx*t,0,z0+nz*t);beachAt.y=Math.max(0,sampleHeight(d,beachAt.x,beachAt.z))+eye;beachAt.applyMatrix4(placement);return [beachAt.x,beachAt.y,beachAt.z];};
   if(sampleHeight(d,x0,z0)>0){for(let s=-2;s>-900;s-=2)if(sampleHeight(d,x0+nx*s,z0+nz*s)<=0)return at(s+2+inland);return undefined;}
   for(let s=0;s<900;s+=2)if(sampleHeight(d,x0+nx*s,z0+nz*s)>0)return at(s+inland);
   return undefined;
  },
  /** How far down the line of the rider the beach camera stands on this coast (look.filmFrom). */
  get filmFrom(){return look?.alongReef?look.filmFrom:undefined;},
  get filmLens(){return look?.alongReef?look.filmLens:undefined;},
  get filmBlur(){return look?.alongReef?look.filmBlur:undefined;},
  get filmer(){return look?.alongReef?look.filmer:undefined;},
  /** The Carpark view's spot (its features' carpark, coast-profiles.ts) at its height over the sea, in the frame beach()
   * answers in; once loaded. */
  get carpark():[number,number,number]|undefined{
   const c=look?.features?FEATURE_PROFILES[look.features]?.carpark:undefined,d=loaded;if(!c||!d||!meta||!parentFit)return undefined;
   const f=geoToFrame(d.meta,c.lat,c.lon);if(!f)return undefined;
   const p=beachAt.set(f[0],c.height,f[1]).applyMatrix4(placement);return [p.x,p.y,p.z];
  },
  /** The point the beach camera lines the rider up against (look.filmToward: the far island's towns), once loaded; in the
   * frame beach() answers in. */
  get filmToward():[number,number,number]|undefined{if(!look?.alongReef||!look.filmToward||!farFilmPoint)return undefined;const w=farFilmPoint.clone().applyMatrix4(placement);return [w.x,w.y,w.z];},
  /** Whether `to` is in sight from `from` (both in the break root's parent space) over water: once the
   * sightline leaves the filmer's own sand it stays over the water, with no ground above the waterline
   * (a curve of the beach with its palms and houses) between. True when not loaded. */
  sees(from:[number,number,number],to:[number,number,number]){
   const d=loaded;if(!d)return true;
   const a=beachAt.set(from[0],0,from[2]).applyMatrix4(unplace),ax=a.x,az=a.z,b=beachAt.set(to[0],0,to[2]).applyMatrix4(unplace),bx=b.x,bz=b.z;
   const length=Math.hypot(bx-ax,bz-az);let wet=false;
   for(let s=0;s<length;s+=3){const t=s/length,h=sampleHeight(d,ax+(bx-ax)*t,az+(bz-az)*t);if(h<0)wet=true;else if(wet&&h>.3)return false;}
   return true;
  },
  /** The real coast's ground height at a point in its own frame, once loaded (undefined off its grid). */
  heightAt(x:number,z:number){const d=loaded;if(!d||x<d.meta.x0||x>d.meta.x1||z<d.meta.z0||z>d.meta.z1)return undefined;return sampleHeight(d,x,z);},
  /** The world position of the top of a landmark the cameras frame (Waimea's church), if any. */
  frameLandmark(out:THREE.Vector3){if(!framed)root.traverse(o=>{if(!framed&&o.userData.frame&&o.name.startsWith('Landmark'))framed=o;});
   return framed?framed.localToWorld(out.set(0,framed.userData.top??20,0)):undefined;},
  /** Each frame before the render, paused or not: the near plants' level of detail follows the camera. */
  followCamera(camera:THREE.Camera){featureLod(root.worldToLocal(camera.getWorldPosition(lodAt)));},
  get style(){return style;},
  dispose(){if(disposed)return;disposed=true;fires?.dispose();root.clear();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());impostors?.dispose();farImpostors?.dispose();baker?.dispose();gi?.dispose();}};
}
