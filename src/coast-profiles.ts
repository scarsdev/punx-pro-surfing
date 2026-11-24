import type {HouseStyle} from './coast-buildings';
import type {EzSpecies} from './ez-forest';
import type {GrownSpecies} from './kelingking-plants';
import type {CoastStyle,Kind} from './coast-features';
import type {LandmarkKind} from './coast-landmarks';

/**
 * What each location's beach scene is made of (coast-features.ts builds it from
 * the OpenStreetMap layout): the land-cover paint, the houses on the real
 * footprints, what grows where, the plants along the top of the sand, the
 * rocks at the waterline and anything particular to the place.
 */
export type Species='palm'|'ironwood'|'broadleaf'|'shrub'|'mound'|'sycamore'|'pandanus'|'pine'|'grass';
export type FeatureProfile='pipeline'|'waimea'|'lowers'|'duranbah'|'teahupoo'|'jbay'|'snapper'|'cloudbreak'|'temae'|'hts'|'macaronis'|'g-land'|'nias'|'desert-point'|'skeleton-bay'|'beran'|'angourie';
export interface Palette {paint:Partial<Record<Kind,[number,number]>>;walls:number[];roofs:number[];flatRoof:number}
/** Species, height (m) and width factor for a candidate spot (land-cover kind, ground height, slope, inland of the game shoreline), or null. */
/** A plant: species, height, width, and optionally a clump of that many bunched into one bulky plant (Angourie's pandanus). */
export type PlantRule=(kind:Kind,y:number,slope:number,r:()=>number,inland:number,sandTop:number)=>[Species,number,number,number?]|null;
export interface WallLook {path:[number,number][];crest:number;top:number;flank:number;walk:number;
 /** A seawall rather than a breakwall: a point on its land side (latitude, longitude). The land there is
  * raised level with the crest and eases back into the ground beyond `back` m; rubble on the sea side only. */
 land?:[number,number];back?:number;
 /** A railing along the land-side edge of the path (its colour). */
 rail?:number;
 /** No armour stone (a concrete wall stands on the line; the rock beside it is its own). */
 bare?:boolean;
 /** A groyne's head: armour stone round its seaward end (the path's last point) as down its flanks. */
 head?:boolean}
export interface StrandPlant {sp:Species;h:number;w:number;/** metres back from the top of the sand */back:number;/** a clump of this many bunched together */clump?:number}
type CardKind='broadleaf'|'monkeypod'|'sycamore'|'ironwood'|'shrub'|'scrub'|'naupaka';
/** A rocky shore: weathered rock painted over the shore zone (from the tide line up to `top` m) in an area of the
 * frame, wherever no beach is mapped; colour and cover. */
export interface RockShore {area:{x:[number,number];z:[number,number]};top:number;color:number;alpha:number;
 /** Over the mapped beaches too (a reef shelf in front of the sand), and the waves still wash over it. */
 overBeach?:boolean;keepWater?:boolean;
 /** Mapped land cover it leaves as it is, like the beaches (Angourie's dune patches on the neck). */
 spare?:Kind[]}
export interface CoastFeatureProfile {
 seed:number;
 palette:Record<CoastStyle,Palette>;
 /** Planting grid spacing (m). */
 spacing:number;
 plant:PlantRule;
 /** The strip along the top of the sand: the plants of one step, every `step` m along x. */
 strand?:{step:number;x:[number,number];plants:(r:()=>number)=>StrandPlant[];
  /** Only on these land-cover kinds (a point's grassy top and its rock stay clear); anywhere by default. */
  kinds?:Kind[];
  /** Planted from where the mapped sand ends and the bush begins (each plant's `back` from there), not the berm, and
   * never on or beside the sand nor on bare ground below the top of the sand. */
  edge?:boolean};
 /** Places with their own planting (outline, latitude/longitude): its rule instead of `plant` inside. */
 zones?:{outline:[number,number][];plant:PlantRule}[];
 /** What the trees mapped in OpenStreetMap are. */
 mappedTree:Species;
 /** Trees placed one by one where the imagery and the user's photos show them (latitude, longitude; height m). */
 placed?:{at:[number,number];sp:Species;h:number;clump?:number}[];
 /** This share of the near pandanus grown old (Kelingking's grower, mature): wide, many-headed, on a skirt of roots. */
 maturePandanus?:number;
 /** Painted grass takes the ground scan's grain, dry patches and darker clumps instead of a flat fill. */
 grassGrain?:boolean;
 /** Wind-pruned crowns all swept one way (Angourie's she-oaks): this species turned so its model's lean (+x) points
  * toward `bearing` (degrees from north), within `spread` (radians) either side. */
 windswept?:{species:Species;bearing:number;spread:number};
 /** Land cover planted below the top of the sand too, from 1.2 m (Angourie's dune patches where its neck dips). */
 lowPlant?:Kind[];
 houses:{styles:HouseStyle[];
  /** Which style a house of this height takes (r: 0..1, stable per house). */
  pick:(h:number,r:number)=>number;
  height:(r:()=>number,inland:number,osmHeight:number)=>number;
  /** A deck or balconies on the side facing the sea. */
  lanai:(inland:number,h:number)=>boolean;
  /** Footprints bigger than this (m²) are drawn as plain blocks. */
  maxArea:number};
 /** Leaf-card shapes far off. */
 cards:{broadleaf:CardKind;shrub:CardKind;
  /** The she-oaks' far shape (default the Hawaiian ironwood's needle plume). */
  ironwood?:CardKind};
 /** Leaf-card tints (real style) and colours (toon style). */
 tints:Partial<Record<Species,number[]>>;
 toon:Partial<Record<Species,number[]>>;
 /** Near trees grown with ez-tree, near plants grown with the Kelingking growers, far ones as their impostors ([species, variants]). */
 ez:Partial<Record<Species,EzSpecies>>;
 grown:Partial<Record<Species,GrownSpecies>>;
 impostor:Partial<Record<Species,[GrownSpecies,number]>>;
 /** Scanned boulders at the waterline: count, size (m), surface albedos (linear rgb), x range, band across the shoreline (m, + inland). */
 boulders?:{count:number;size:number;albedo:[number,number,number][];x:[number,number];band:[number,number];
  /** Scattered over the shore zone of an area instead (a point's rocks all round it), on these land-cover kinds only. */
  area?:{x:[number,number];z:[number,number]};kinds?:Kind[];
  /** Highest ground they sit on in the area (m; default 2.4), and whether on mapped beaches too. */
  top?:number;onBeach?:boolean;
  /** Height as a share of the usual (flat shelf slabs: under 1). */
  flat?:number};
 cobbles?:boolean;
 /** A packed field of rounded boulders over the mapped rock (Angourie's, from the point's dome to the beach): low-poly
  * stones (~80 triangles each, one merged mesh; the scanned boulders above are ~3,700 each), `count` of them sized
  * size[0]-size[1] m (mostly small), in an area of the frame on these land-cover kinds, up to `top` m, sunk a third
  * into the ground, in these tones (darker and wet below the tide line). */
 boulderField?:{count:number;size:[number,number];area:{x:[number,number];z:[number,number]};kinds:Kind[];top:number;colors:number[];
  /** More boulders on out under the water off the field's own ground, down to `depth` m within `reach` m of it: the
   * rocks running on into the shallows (Angourie's north side, the user's aerial). */
  wade?:{count:number;depth:number;reach:number}};
 /** Sea cliffs round a point (Angourie's tip): a sheer face of rock from under the water up to the ground behind,
  * along the waterline from the shore nearest `tip` (latitude, longitude) round either way, each side `length` m
  * toward its `toward` point (the way round that heads there). Needs `headland` (the middle of its top). */
 cliffs?:{tip:[number,number];sides:{toward:[number,number];length:number}[];color:number};
 /** Parked cars and campervans (latitude, longitude, heading in degrees from north; `van` for a campervan). */
 parked?:{at:[number,number];heading:number;van?:boolean}[];
 /** The Carpark camera view (game-camera.ts CARPARK): a filmer on a long lens `height` m over the sea at (lat, lon). */
 carpark?:{lat:number;lon:number;height:number};
 /** Wooden power poles and their lines along the highways, on the inland side (coast-power-lines.ts). */
 powerLines?:boolean;
 lifeguard?:{color:number;x:number;inland:number};
 train?:boolean;
 /** Paint mapped sand and beach only this far behind the game shoreline (m). */
 beachClip?:number;
 /** Place by the real waterline found in the heights, not the game's straight shoreline (a coast
  * that curves away from it: Waimea's point and bay). */
 waterline?:boolean;
 /** Modelled landmarks at their mapped place (latitude, longitude of the foot, compass bearing of the
  * building's long axis); the mapped buildings they stand on are left out. */
 landmarks?:{kind:LandmarkKind;lat:number;lon:number;bearing:number;
  /** A line landmark (a jetty): its far end; the bearing then follows from the two ends. */
  to?:[number,number];
  /** The jetski camera frames it behind the barrel. */
  frame?:boolean}[];
 /** A rocky headland the elevation data rounds off (Angourie's point): its top (outline, latitude/longitude) domed up
  * to `crest` m over a step of eroded rock `cliff` m high, on a rock platform standing shelf[0]-shelf[1] m out of the
  * sea (both vary round the point) within `platform` m of the top, dropping into the water in small cliffs
  * (real-coast.ts headlandSculpt). */
 headland?:{outline:[number,number][];crest:number;cliff:[number,number];shelf:[number,number];platform:number;
  /** The top reaches its height this far (m) in from its edge, then runs on nearly level (a plateau, not a dome). */
  plateau?:number;
  /** The top's height falls toward its far end from a point (latitude, longitude), to `low` of the crest. */
  tilt?:{toward:[number,number];low:number};
  /** A higher shelf of rock (outline, latitude/longitude) standing `height` m out of the sea. */
  tip?:{outline:[number,number][];height:number}};
 /** Rubble breakwalls (river training walls) from their mapped line (latitude, longitude): crest height
  * above the sea and crest width (m), flank run per metre of drop, and the concrete path along the top. */
 walls?:WallLook[];
 /** Headlands whose slopes the elevation data rounds off (Point Danger): around a place (latitude, longitude),
  * within radius (m, fading over fade), heights between lo and hi are remapped steeper mid-slope. */
 steepen?:{lat:number;lon:number;radius:number;fade:number;lo:number;hi:number}[];
 /** Headlands whose height the elevation data spreads into a long low slope (Angourie's, the car park's): within
  * radius of a place (fading over fade), land between lo and hi m is remapped up a convex curve of this power, so it
  * climbs from the rocks to the top near the shore; the water's edge (lo) and the top (hi) stay where they are. */
 lift?:{lat:number;lon:number;radius:number;fade:number;lo:number;hi:number;power:number}[];
 /** Hillsides that fall steeply to the sea where the data (or a lift) leaves a flat top (Angourie's car park headland):
  * from a place on the top (latitude, longitude), toward compass bearings `from`-`to` (degrees; eased in and out over
  * `ease` more either side), the ground stands no higher than `top` m out to `shoulder` m, then falls to `base` m over
  * `run` m more (a convex shoulder: `power` > 1). It only lowers land: what is already lower stays (real-coast.ts
  * faceSculpt). */
 faces?:{lat:number;lon:number;from:number;to:number;ease:number;top:number;shoulder:number;run:number;base:number;power:number}[];
 /** Rock platforms the data smears into a slope (Angourie's below the pools): inside the outline (latitude, longitude)
  * the land is levelled at `height` m, easing back to the data's ground over ~8 m round its edge; the sea is never
  * raised (real-coast.ts flatSculpt). Below 0 it lets the sea in over land the data has too far out. */
 flats?:{outline:[number,number][];height:number}[];
 /** Beaches and dunes standing higher off the water than the elevation data has them (Angourie's Point Beach and the
  * neck's dunes): in each outline (latitude, longitude) the ground climbs from the waterline to `top` m `run` m in from
  * the sea, easing back to the data's ground within 10 m outside it. */
 dunes?:{outline:[number,number][];top:number;run:number}[];
 /** Gullies blown into dunes (latitude, longitude line): the ground cut `depth` m down along it, a floor `width` m wide
  * and sides `side` m across, easing in over `ease` m from either end (real-coast.ts gullySculpt). */
 gullies?:{path:[number,number][];depth:number;width:number;side:number;ease:number}[];
 /** Footpaths with timber sleepers for steps (latitude, longitude line): one across the path, `width` m long, each time
  * the ground has climbed `rise` m along it or every `gap` m, where it climbs steeper than `steep` (rise over run). */
 steps?:{path:[number,number][];width:number;rise:number;gap:number;steep:number}[];
 /** Rock pools and flooded quarries (outline, latitude/longitude): the ground falls from the sea's level at the edge to
  * `depth` m down over `wall` m in, cut at the mesh's own resolution. With `still`, its own still water of that colour
  * at that height (m), over the sea's (a quarry's dark water, cut off from the swell). */
 pools?:{outline:[number,number][];depth:number;wall:number;still?:{color:number;level:number}}[];
 /** Rock outcrops of steeply tilted beds (Snapper Rocks): the mapped bare rock within a radius of a place
  * (latitude, longitude) is built as broad blocky ridges along the beds' strike. */
 strata?:{lat:number;lon:number;radius:number}[];
 /** Particular towers (a point inside the mapped footprint, latitude and longitude): their storeys, the
  * paint of their walls, and a band of colour round the top floor. */
 towers?:{lat:number;lon:number;storeys:number;wall:number;crown?:number}[];
 /** Concrete paths painted on the ground (latitude, longitude points; width in m). */
 paths?:{path:[number,number][];width:number}[];
 /** The x range of the planting grid (default -1000..1800 m). */
 gridX?:[number,number];
 /** Plants no taller than max (m) in an area of the frame (a landmark seen over them from the water). */
 heightCap?:{area:{x:[number,number];z:[number,number]};max:number};
 /** Rocky shores (RockShore): one, or several in their own areas (Angourie: the point's dark rock, the pale shelf). */
 rockShore?:RockShore|RockShore[];
}

const PH={
 plaster:{wall:'painted_plaster_wall',wallScale:3},
 planks:{wall:'weathered_plank_siding',wallScale:1.57},
} as const;
const door='wooden_panels';

/** Pipeline ('Ehukai): North Shore homes on the beachfront, a naupaka hedge with
 * coconut palms, hala and ironwoods over it, monkeypods inland, lava boulders. */
const pipeline:CoastFeatureProfile={
 seed:1906,spacing:6.5,powerLines:true, // (Kamehameha Highway's poles, Pipeline to Waimea)
 palette:{
  real:{paint:{grass:[0x56693e,.55],park:[0x52673c,.6],residential:[0x55663f,.45],farm:[0x7a8a4a,.5],scrub:[0x5d7040,.4],sand:[0xdcb98a,.9],beach:[0xdcb98a,.9],paved:[0x8b8a84,.85],road:[0x46464a,.92],rail:[0x6e6458,.85],water:[0x3a6f86,.8],wetland:[0x4f6e48,.6]},
   // Painted siding (whites, pale greys and blues, sage, tan, butter) and some natural cedar; metal and shingle roofs.
   walls:[0xeeeae2,0xe4e0d6,0xd6d6ce,0xbccacc,0xc4ccb0,0xdccbaa,0xe6dcb6,0xb4a48a],roofs:[0x6e7472,0x575b5c,0x8a8a86,0x6e5c4c,0x6a8a62,0x7a7c7e,0x8a6a52],flatRoof:0x8a8880},
  toon:{paint:{grass:[0x52d85a,1],park:[0x52d85a,1],residential:[0x6ee070,.9],farm:[0xa8e060,.9],scrub:[0x46c04e,.9],wood:[0x22a050,.8],sand:[0xffe49a,1],beach:[0xffe49a,1],paved:[0xd8d2c6,1],road:[0x4a4e66,1],rail:[0x9a6a4a,1],water:[0x2ad8f0,1],wetland:[0x40c0a0,1]},
   walls:[0xffffff,0xfff0b0,0x9ff0d8,0x8fd8ff,0xffc890,0xffa0b8,0xd8b0ff],roofs:[0x00a0a0,0xff5a36,0x2e6cff,0x9a4ae0,0xffb000,0xe0306a],flatRoof:0xe8e4d8},
 },
 plant(kind,y,_slope,r,inland){
  if(kind==='wood')return r()<.85?(r()<.86?['broadleaf',9+r()*8,1.1+r()*.5]:['ironwood',14+r()*8,1]):null;
  // First ~120 m behind the sand: palms, ironwoods and broadleaf only (the houses show).
  if(inland<120&&kind==='residential'){const v=r();return v<.1?['palm',10+r()*8,1]:v<.13?['ironwood',12+r()*6,1]:v<.17?['broadleaf',8+r()*5,1.3+r()*.5]:null;}
  if(y<6&&(kind==='none'||kind==='park'||kind==='grass')){const v=r();return v<.04?['ironwood',12+r()*8,1]:v<.24?['palm',11+r()*8,1]:v<.62?['mound',1.2+r()*.8,2+r()*1.5]:null;}
  if(kind==='residential'||kind==='park'||kind==='grass'||kind==='none'){const v=r();if(v>(kind==='none'?.3:.2))return null;const s=r();return s<.42?['palm',9+r()*9,1]:s<.78?['broadleaf',7+r()*6,1.3+r()*.6]:['ironwood',12+r()*6,1];}
  return kind==='scrub'&&r()<.6?['shrub',2+r()*2,1.4+r()]:null;
 },
 // A continuous ~2 m naupaka hedge along the top of the sand, with coconut palms, hala
 // and ironwood clumps leaning out over it (street-view reference).
 strand:{step:1.9,x:[-700,1300],plants:r=>{const out:StrandPlant[]=[{sp:'mound',h:1.9+r()*.7,w:1.5+r()*.5,back:r()*2}];const v=r();
  if(v>.93)out.push({sp:'pandanus',h:4+r()*3,w:1,back:1+r()*4});else if(v<.09)out.push({sp:'palm',h:14+r()*9,w:1,back:2+r()*6});else if(v<.13)out.push({sp:'ironwood',h:14+r()*7,w:1,back:3+r()*5});
  return out;}},
 mappedTree:'broadleaf',
 houses:{styles:[{...PH.planks,roof:'grey_roof_01',roofScale:2.6,pitch:.22,door},{...PH.plaster,roof:'grey_roof_01',roofScale:3,pitch:0,door}],
  pick:(_h,r)=>r<.75?0:1,
  height:(r,inland)=>inland<80&&r()<.28?9.3:r()<.75?6.2:3.4,
  lanai:inland=>inland<160,maxArea:2500},
 cards:{broadleaf:'monkeypod',shrub:'shrub'},
 tints:{palm:[0x5e7046,0x66784c,0x58683f],ironwood:[0x8e9a82,0x84907a],broadleaf:[0x4e6a42,0x46623c,0x567248],shrub:[0x5e7650],mound:[0x6a8458,0x60784e],sycamore:[0x5e7650],pandanus:[0x6a7a58]},
 toon:{palm:[0xffffff,0xf0ffe8],ironwood:[0x1fa860,0x28b868],broadleaf:[0x2ec848,0x46d850,0x1fb040],shrub:[0x46d850],mound:[0x5ae060,0x46d850],sycamore:[0x5ae060],pandanus:[0x46d850]},
 ez:{broadleaf:'monkeypod',sycamore:'sycamore',ironwood:'ironwood',shrub:'scrub',mound:'naupaka'},
 grown:{mound:'scaevola',broadleaf:'tree',sycamore:'tree',palm:'palm',pandanus:'pandanus'},
 impostor:{palm:['palm',2],broadleaf:['tree',2],sycamore:['tree',2],mound:['scaevola',1],pandanus:['pandanus',1],shrub:['scaevola',1]},
 boulders:{count:70,size:6,albedo:[[.06,.058,.055],[.075,.07,.065],[.05,.048,.046]],x:[-500,1100],band:[-13,9]}, // weathered lava: dark grey, never black
 lifeguard:{color:0xf2c230,x:120,inland:28},
};

/** Waimea Bay: Pipeline's North Shore homes and planting on Waimea Point and the bluff, with the
 * Saints Peter and Paul bell tower over the point (the 1930 quarry's rock silo, OSM footprint at
 * 21.64364,-158.0636, the hall's axis on 107.5 deg), lava boulders along the point, and the bay's
 * golden beach under the steep, wooded valley sides. Placed by the real waterline: the bay curves
 * ~300 m behind the game's shoreline, the point stands ~200 m in front of it. */
const waimea:CoastFeatureProfile={...pipeline,seed:1911,waterline:true,
 // Deep greens: the lawns of the beach park and the fields up the valley in shade-dark tones.
 palette:{...pipeline.palette,real:{...pipeline.palette.real,paint:{...pipeline.palette.real.paint,sand:[0xe0c49a,.9],beach:[0xe0c49a,.9],
  grass:[0x44582f,.6],park:[0x46592f,.6],farm:[0x56653a,.55],residential:[0x4a5c34,.45]}}},
 // The valley sides and the bluff behind the point: closed forest (java plum, koa haole, ironwood, a
 // few palms); the point and the bay as Pipeline's.
 plant(kind,y,slope,r,inland,sandTop){
  if((kind==='none'||kind==='grass'||kind==='scrub'||kind==='wood')&&(slope>.28||y>14)){const v=r();
   return v<.66?['broadleaf',8+r()*9,1.2+r()*.7]:v<.82?['ironwood',12+r()*9,1]:v<.9?['palm',10+r()*8,1]:null;}
  return pipeline.plant(kind,y,slope,r,inland,sandTop);
 },
 strand:{...pipeline.strand!,x:[-120,900]},
 // The point is lava to the water all round (its bay side too): weathered black rock over the shore
 // zone, the boulders thick on it.
 rockShore:{area:{x:[-800,70],z:[-300,330]},top:4.4,color:0x3a3836,alpha:1},
 // Planted up the coast past the point too (its bluff faces the lineup).
 gridX:[-1550,1900],
 // The point, between the water and the church (from the lineup and the channel): low trees, so the
 // tower stands over them as it does.
 heightCap:{area:{x:[-280,160],z:[30,250]},max:10}, // (not the hill behind it: bare, it stood up as a green cone)
 boulders:{count:1200,size:3.4,albedo:pipeline.boulders!.albedo,x:[-800,70],band:[0,0],area:{x:[-800,70],z:[-300,330]}},
 lifeguard:{color:0xf2c230,x:260,inland:26},
 // The church on the point; the Rock at the beach's south-west end, from its root on the sand out to its tip.
 landmarks:[{kind:'waimea-church',lat:21.64364,lon:-158.0636,bearing:107.5,frame:true},
  {kind:'waimea-rock',lat:21.638574,lon:-158.065144,bearing:0,to:[21.638835,-158.065467]}],
};

/** Lower Trestles: Camp Pendleton coastal sage scrub, sycamores in the creek, San
 * Clemente's stucco under clay tile, the cobble beach and the coastal railway. */
const lowers:CoastFeatureProfile={
 seed:1909,spacing:5,
 palette:{
  real:{paint:{grass:[0x9a9660,.55],park:[0x88904e,.55],residential:[0x8c8662,.4],farm:[0xa09868,.5],scrub:[0x7b7b55,.45],wood:[0x5a6a3c,.35],sand:[0xcdbc95,.9],beach:[0xb3a78a,.9],paved:[0x9b988f,.85],road:[0x55534f,.92],rail:[0x6c6255,.9],water:[0x4a7a86,.8],wetland:[0x6a7a50,.6]},
   // San Clemente: white and cream stucco under terracotta clay tile (the house material takes the paint's colour).
   walls:[0xffffff,0xfff8ec,0xfff0dc,0xfffaf0,0xf4ecdc,0xece4d8],roofs:[0xb5603a,0xa8552f,0xc06a42,0x9a4a2c,0xc87850],flatRoof:0x9a968c},
  toon:{paint:{grass:[0xd8e050,1],park:[0x9ae050,1],residential:[0xe8d878,.9],farm:[0xf0d060,.9],scrub:[0xa8c848,1],wood:[0x50b848,.9],sand:[0xffd88a,1],beach:[0xffd27a,1],paved:[0xe8e0d0,1],road:[0x4a4e66,1],rail:[0xa06a40,1],water:[0x2ad8f0,1],wetland:[0x50c8a0,1]},
   walls:[0xffffff,0xfff4d8,0xffe0b8,0xfffbe8,0xf0dcff],roofs:[0xff6a30,0xff8848,0xe84a28,0x5a8cff],flatRoof:0xf0e8d8},
 },
 plant(kind,_y,slope,r){
  if(slope>.75)return null;
  if(kind==='wood'||kind==='wetland')return r()<.7?['sycamore',8+r()*7,1.2+r()*.5]:null;
  if(kind==='residential')return r()<.14?(r()<.25?['palm',9+r()*8,1]:['sycamore',6+r()*5,1.1+r()*.4]):null;
  if(kind==='grass'||kind==='park'||kind==='farm')return r()<.08?['shrub',1.2+r(),1.5+r()]:null;
  return r()<.72?['shrub',.9+r()*1.3,1.2+r()*1.6]:null; // scrub and unmapped bluff tops
 },
 mappedTree:'sycamore',
 houses:{styles:[{...PH.plaster,roof:'clay_roof_tiles',roofScale:2,pitch:.28,door}],pick:()=>0,
  height:(_r,_inland,osm)=>Math.min(osm,7.5),lanai:()=>false,maxArea:2500},
 cards:{broadleaf:'broadleaf',shrub:'scrub'},
 tints:{palm:[0xf0f0e0],ironwood:[0xe0e4d8],broadleaf:[0xa8b490],shrub:[0xe8e8d0,0xd8dcc4,0xf0eedc,0xc8ccb4],mound:[0xe0e0c8],sycamore:[0x9caa84,0x8e9c78],pandanus:[0xf0f0e0]},
 toon:{palm:[0xffffff],ironwood:[0x28b868],broadleaf:[0x5ad048,0x48c040],shrub:[0x9ad048,0x84c040,0xb0dc58],mound:[0x9ad048],sycamore:[0x60d850],pandanus:[0x46d850]},
 ez:{broadleaf:'sycamore',sycamore:'sycamore',ironwood:'ironwood',shrub:'scrub',mound:'naupaka'},
 grown:{mound:'scaevola',broadleaf:'tree',sycamore:'tree',palm:'palm',pandanus:'pandanus'},
 impostor:{palm:['palm',2],broadleaf:['tree',2],sycamore:['tree',2],mound:['scaevola',1],pandanus:['pandanus',1]},
 cobbles:true,train:true,beachClip:45,
 lifeguard:{color:0x2e6fb0,x:180,inland:22},
};

/** Teahupo'o (Tahiti Iti): the village's fare along the road behind a black-sand
 * beach, painted plaster or plank under corrugated iron, coconut palms everywhere,
 * breadfruit and tamanu, hibiscus and hala on the shore, basalt boulders. */
const teahupoo:CoastFeatureProfile={
 seed:1817,spacing:6.5,
 // Placed by the real waterline: the bay at the road's end, its point and the river mouth curve far off the
 // frame's straight shoreline. The footbridge over the river mouth by the road-end car park (OSM way 1282955126).
 waterline:true,
 landmarks:[{kind:'teahupoo-footbridge',lat:-17.857344,lon:-149.250772,to:[-17.857655,-149.250499],bearing:0}],
 palette:{
  real:{paint:{grass:[0x3f5a2c,.55],park:[0x3e5a2c,.6],residential:[0x3c5229,.45],farm:[0x4f6a34,.5],scrub:[0x34502a,.45],wood:[0x2a4422,.35],sand:[0x3d3934,.9],beach:[0x3d3934,.9],paved:[0x77746c,.85],road:[0x4a4946,.92],water:[0x2f5f6c,.8],wetland:[0x354c2c,.6]},
   // Fare: white, cream, pastel blue, green, pink and ochre plaster or painted planks.
   walls:[0xf0ece2,0xe6e2d4,0xbfd2cc,0xc9d8b4,0xe8c8b8,0xd9c08a,0xb4c8d8],roofs:[0x8a3a2a,0x5a6e4a,0x3d5e78,0x6e6a64,0x8a5a3a,0x9a9890],flatRoof:0x8a8880},
  toon:{paint:{grass:[0x3ccf5a,1],park:[0x3ccf5a,1],residential:[0x52d860,.9],farm:[0x88d850,.9],scrub:[0x30b84e,.9],wood:[0x1c9a48,.8],sand:[0x5a5068,1],beach:[0x5a5068,1],paved:[0xd8d2c6,1],road:[0x4a4e66,1],water:[0x2ad8f0,1],wetland:[0x40c0a0,1]},
   walls:[0xffffff,0xfff0b0,0x9ff0d8,0x8fd8ff,0xffc890,0xffa0b8],roofs:[0xe0402a,0x2ea050,0x2e6cff,0xffb000],flatRoof:0xe8e4d8},
 },
 plant(kind,y,slope,r,inland){
  if(slope>.7||y>30)return null; // the jungle impostors own the hills
  if(kind==='wood')return r()<.85?(r()<.55?['palm',12+r()*10,1]:['broadleaf',10+r()*9,1.2+r()*.5]):null;
  // The coastal flat is coconut palm forest with breadfruit and mango between the fare.
  if(kind==='residential'||kind==='grass'||kind==='park'||kind==='none'){const v=r();
   if(v>(kind==='none'?.42:.3))return null;const s=r();
   return s<.62?['palm',11+r()*11,1]:s<.82?['broadleaf',8+r()*8,1.2+r()*.6]:s<.92?['mound',1.4+r()*.9,1.8+r()]:['pandanus',4+r()*3,1];}
  return y>4&&r()<.5?['broadleaf',9+r()*8,1.2+r()*.5]:null;
 },
 // Beach hibiscus, naupaka and hala along the top of the black sand, coconut palms leaning out.
 strand:{step:2.6,x:[-900,1500],plants:r=>{const out:StrandPlant[]=[{sp:'mound',h:1.6+r()*.9,w:1.6+r()*.6,back:r()*2.5}];const v=r();
  if(v<.2)out.push({sp:'palm',h:13+r()*10,w:1,back:1+r()*7});else if(v<.3)out.push({sp:'pandanus',h:4+r()*3,w:1,back:1+r()*4});else if(v<.38)out.push({sp:'broadleaf',h:6+r()*4,w:1.4+r()*.4,back:3+r()*5});
  return out;}},
 mappedTree:'broadleaf',
 houses:{styles:[{...PH.plaster,roof:'corrugated_iron_02',roofScale:2.2,pitch:.28,door},{...PH.planks,roof:'corrugated_iron_02',roofScale:2.2,pitch:.24,door}],
  pick:(_h,r)=>r<.6?0:1,
  height:r=>r()<.85?3.4:6.2,
  lanai:inland=>inland<200,maxArea:1500},
 cards:{broadleaf:'monkeypod',shrub:'shrub'},
 tints:{palm:[0x5a6c42,0x627446,0x546640],ironwood:[0x8e9a82],broadleaf:[0x3e5c34,0x46643a,0x3a5630],shrub:[0x4e6a40],mound:[0x5e7a4c,0x56724a],sycamore:[0x4e6a40],pandanus:[0x627452]},
 toon:{palm:[0xffffff,0xf0ffe8],ironwood:[0x1fa860],broadleaf:[0x1fb040,0x2ec848],shrub:[0x46d850],mound:[0x5ae060],sycamore:[0x5ae060],pandanus:[0x46d850]},
 ez:{broadleaf:'monkeypod',ironwood:'ironwood',shrub:'scrub',mound:'naupaka'},
 grown:{mound:'scaevola',broadleaf:'tree',palm:'palm',pandanus:'pandanus'},
 impostor:{palm:['palm',2],broadleaf:['tree',2],mound:['scaevola',1],pandanus:['pandanus',1]},
 boulders:{count:60,size:4,albedo:[[.055,.053,.05],[.065,.062,.058],[.048,.046,.044]],x:[-700,1300],band:[-6,10]},
};

/** Jeffreys Bay (Supertubes): the town's white and cream plaster houses under charcoal
 * tile or iron, many double storey; coastal dune fynbos, milkwood thickets, sandstone
 * rocks along the shore. */
const jbay:CoastFeatureProfile={
 seed:3402,spacing:5.5,
 // Placed by the real waterline: up the line the coast curves ~240 m off the game's straight shoreline.
 waterline:true,
 palette:{
  real:{paint:{grass:[0x7c8250,.5],park:[0x6e7a46,.55],residential:[0x7a7c58,.4],farm:[0x8e8a5c,.5],scrub:[0x5f6a40,.45],wood:[0x4a5a34,.4],sand:[0xdcc69c,.9],beach:[0xdcc69c,.9],paved:[0x9a978e,.85],road:[0x4e4d4a,.92],water:[0x3a6f86,.8],wetland:[0x5a6a44,.6]},
   walls:[0xf6f4ee,0xeeeae0,0xe6dfcf,0xdcd8cc,0xf2eee4,0xc9c2b2],roofs:[0x3a3c3e,0x4a4c4e,0x5a5c5c,0x2e3032,0x7a6a5a,0x8a8a86],flatRoof:0xb0aca4},
  toon:{paint:{grass:[0xb8d050,1],park:[0x9ad050,1],residential:[0xd8d070,.9],farm:[0xe0c860,.9],scrub:[0x8ab848,1],wood:[0x4a9a48,.9],sand:[0xffe49a,1],beach:[0xffe49a,1],paved:[0xe8e0d0,1],road:[0x4a4e66,1],water:[0x2ad8f0,1],wetland:[0x50c8a0,1]},
   walls:[0xffffff,0xfff8e8,0xf0f0ff,0xfff0d8],roofs:[0x3a4a6a,0x5a6a8a,0xe84a28,0x2e6cff],flatRoof:0xf0e8d8},
 },
 plant(kind,y,slope,r,inland){
  if(slope>.75)return null;
  // The dune behind the beach (Supertubes, Boneyards): a dense dark coastal thicket of milkwood and
  // bush, with aloes (Aloe ferox: a rosette on a stem) standing out of it.
  if(inland<170&&y>3&&(kind==='none'||kind==='scrub'||kind==='grass'||kind==='park')){const v=r();
   // (Wide enough that neighbouring crowns close over the 5.5 m planting grid: a continuous thicket.)
   return v<.8?['mound',2+r()*1.8,2.8+r()*1.6]:v<.9?['broadleaf',3.5+r()*3,1.6+r()*.6]:v<.95?['pandanus',1.8+r()*1.4,1]:null;}
  // Milkwood thickets in the hollows, fynbos over the dunes, gardens in town.
  if(kind==='wood')return r()<.8?['broadleaf',4+r()*4,1.4+r()*.6]:null;
  if(kind==='residential')return r()<.1?(r()<.15?['palm',7+r()*6,1]:r()<.6?['broadleaf',4+r()*4,1.3+r()*.5]:['shrub',1.4+r(),1.4+r()]):null;
  if(kind==='grass'||kind==='park')return r()<.07?['shrub',1+r(),1.4+r()]:null;
  if(kind==='none'||kind==='scrub'){const v=r();return v<.06&&y>4&&inland>40?['broadleaf',3.5+r()*3.5,1.5+r()*.6]:v<.62?['shrub',.7+r()*1.1,1.3+r()*1.4]:null;}
  return null;
 },
 // Dune fynbos along the back of the beach.
 strand:{step:2.2,x:[-800,1600],plants:r=>{const out:StrandPlant[]=[{sp:'shrub',h:.8+r()*.8,w:1.6+r()*.8,back:r()*4}];if(r()<.25)out.push({sp:'shrub',h:1+r()*1.2,w:1.8+r(),back:4+r()*6});return out;}},
 mappedTree:'broadleaf',
 // The reef at the takeoff end: dark flat sandstone shelves along the water's edge, in front of the sand.
 rockShore:{area:{x:[-1150,260],z:[-500,420]},top:1.2,color:0x2c2824,alpha:1,overBeach:true,keepWater:true},
 houses:{styles:[{...PH.plaster,roof:'grey_roof_01',roofScale:2.4,pitch:.24,door},{...PH.plaster,roof:'grey_roof_01',roofScale:3,pitch:0,door}],
  pick:(_h,r)=>r<.72?0:1,
  height:(r,inland)=>r()<(inland<200?.65:.45)?6.2:3.4,
  lanai:inland=>inland<220,maxArea:2500},
 cards:{broadleaf:'broadleaf',shrub:'scrub'},
 tints:{palm:[0xd8e0c8],ironwood:[0xe0e4d8],broadleaf:[0x4e6440,0x465c3a],shrub:[0x9ca486,0x8e9878,0xa8ae90,0x86906e],mound:[0x40552e,0x4a5e36,0x3a4e2a],sycamore:[0x667a52],pandanus:[0x8a9a7e,0x94a088]},
 toon:{palm:[0xffffff],ironwood:[0x28b868],broadleaf:[0x3aa848,0x48b850],shrub:[0x8ac048,0x9ad050,0x7ab040],mound:[0x9ad050],sycamore:[0x48b850],pandanus:[0x46d850]},
 ez:{broadleaf:'monkeypod',shrub:'scrub',mound:'naupaka'},
 grown:{broadleaf:'tree',palm:'palm',mound:'scaevola',pandanus:'pandanus'},
 impostor:{broadleaf:['tree',2],palm:['palm',1],mound:['scaevola',1],pandanus:['pandanus',1]},
 // Dark weathered sandstone blocks on the shelves (wet, near black at the water).
 boulders:{count:300,size:2.6,albedo:[[.075,.066,.055],[.095,.083,.068],[.06,.054,.047],[.12,.1,.08]],x:[-1150,260],band:[0,0],area:{x:[-1150,260],z:[-500,420]},top:1.4,onBeach:true,flat:.45},
};

/** Snapper Rocks (Rainbow Bay, Coolangatta): apartment towers and older brick and
 * plaster homes, Norfolk Island pines along the beachfront, casuarinas, pandanus and
 * spinifex on the dune, the basalt of Snapper Rocks, a surf club lifeguard tower. */
const snapper:CoastFeatureProfile={
 seed:2816,spacing:6,
 palette:{
  real:{paint:{grass:[0x5a6c40,.55],park:[0x566a3e,.6],residential:[0x5e6a46,.4],farm:[0x7a8a4a,.5],scrub:[0x52683a,.45],wood:[0x3e5a30,.4],sand:[0xe3cc9e,.9],beach:[0xe3cc9e,.9],paved:[0x9a978e,.85],road:[0x46464a,.92],water:[0x3a6f86,.8],wetland:[0x4f6e48,.6],rock:[0x3a3530,1]},
   walls:[0xf2f0ea,0xe8e4da,0xd8d4c8,0xc8bca8,0xb8a48c,0xe0d8c4,0xd0d8dc],roofs:[0x6a6c6e,0x8a8c8c,0x7a4a3a,0x5a5c60,0xa09890],flatRoof:0xc8c4bc},
  toon:{paint:{grass:[0x52d85a,1],park:[0x52d85a,1],residential:[0x6ee070,.9],farm:[0xa8e060,.9],scrub:[0x46c04e,.9],wood:[0x22a050,.8],sand:[0xffe49a,1],beach:[0xffe49a,1],paved:[0xd8d2c6,1],road:[0x4a4e66,1],water:[0x2ad8f0,1],wetland:[0x40c0a0,1]},
   walls:[0xffffff,0xfff0d8,0xe0f0ff,0xffd8c0],roofs:[0x2e6cff,0xe84a28,0x5a6a8a,0xffb000],flatRoof:0xf0f0f0},
 },
 plant(kind,y,slope,r,inland){
  if(slope>.7)return null;
  // Point Danger's slopes (and Greenmount's, Kirra's): dense coastal vine thicket, pandanus near the sand.
  if(slope>.3&&y>2.5&&kind!=='residential'&&kind!=='paved'){const v=r();
   return v<.66?['mound',2.2+r()*2.2,2.8+r()*1.4]:v<.86?['broadleaf',5+r()*5,1.5+r()*.6]:v<.94?['pandanus',3+r()*3,1]:null;}
  if(kind==='wood')return r()<.8?(r()<.45?['ironwood',10+r()*8,1]:['broadleaf',8+r()*7,1.2+r()*.5]):null;
  // Norfolk pines in rows along the beachfront parks; casuarinas, pandanus on the foreshore.
  if((kind==='park'||kind==='grass')&&inland<220){const v=r();return v<.06?['pine',16+r()*14,1]:v<.1?['pandanus',4+r()*3,1]:v<.14?['ironwood',10+r()*6,1]:null;}
  if(kind==='residential')return r()<.1?(r()<.3?['palm',8+r()*6,1]:['broadleaf',6+r()*5,1.2+r()*.5]):null;
  if(kind==='scrub'||kind==='none'){const v=r();return v<.12?['ironwood',8+r()*7,1]:v<.32?['shrub',1.2+r()*1.2,1.4+r()]:v<.4&&y<12?['pandanus',3.5+r()*3,1]:null;}
  return null;
 },
 // Spinifex and pigface on the dune, pandanus and casuarina clumps behind.
 strand:{step:2.2,x:[-700,1500],plants:r=>{const out:StrandPlant[]=[{sp:'grass',h:.7+r()*.4,w:1.6+r(),back:r()*3}];const v=r();
  if(v<.12)out.push({sp:'pandanus',h:4+r()*3,w:1,back:3+r()*5});else if(v<.2)out.push({sp:'ironwood',h:9+r()*6,w:1,back:5+r()*6});else if(v<.24)out.push({sp:'pine',h:18+r()*12,w:1,back:6+r()*8});
  return out;}},
 mappedTree:'broadleaf',
 houses:{styles:[{...PH.plaster,roof:'grey_roof_01',roofScale:2.6,pitch:.22,door},{...PH.plaster,roof:'corrugated_iron_02',roofScale:2.2,pitch:0,door}],
  // Apartment towers (mapped heights) take the flat-roofed style.
  pick:(h,r)=>h>9||r>.7?1:0,
  height:(r,_inland,osm)=>osm>10?osm:r()<.55?6.2:3.4,
  lanai:(inland,h)=>inland<180&&h<12,maxArea:6000},
 cards:{broadleaf:'broadleaf',shrub:'shrub'},
 tints:{palm:[0x6a7a4c],ironwood:[0x8e9a82,0x84907a],broadleaf:[0x4e6a3c,0x46603a],shrub:[0x6a7e52],mound:[0x3e5530,0x46603a,0x38502c],sycamore:[0x5e7650],pandanus:[0x6a7a58],pine:[0x2c4a2a]},
 toon:{palm:[0xffffff],ironwood:[0x1fa860,0x28b868],broadleaf:[0x2ec848,0x46d850],shrub:[0x46d850],mound:[0x5ae060],sycamore:[0x5ae060],pandanus:[0x46d850],pine:[0x1c8a48],grass:[0x9ad048]},
 ez:{broadleaf:'monkeypod',ironwood:'ironwood',shrub:'scrub',pine:'norfolk'},
 grown:{broadleaf:'tree',palm:'palm',pandanus:'pandanus',grass:'grass',mound:'scaevola'},
 impostor:{broadleaf:['tree',2],palm:['palm',1],pandanus:['pandanus',1],mound:['scaevola',1]},
 // Basalt boulders thick on the mapped rock shelves: Snapper Rocks, Point Danger's foot, Greenmount, Kirra.
 boulders:{count:900,size:3.2,albedo:[[.07,.064,.058],[.085,.078,.07],[.06,.056,.052]],x:[-900,200],band:[-12,8],area:{x:[-520,900],z:[-40,1400]},kinds:['rock']},
 // The Tweed River's north training wall at the south end of Duranbah (OSM coastline outline): along the
 // river bank, then its arm out to sea; a rubble mound with a path along the top.
 // Snapper Rocks: greywacke beds stood on edge, long dark ridges running out from the sand into the sea.
 strata:[{lat:-28.16245,lon:153.54960,radius:150}],
 // Point Danger: the data's ~20 m cells round its bush-covered slopes into a 1:4.5 rise.
 steepen:[{lat:-28.1652,lon:153.5509,radius:330,fade:120,lo:2.5,hi:27}],
 // (Traced from the OSM coastline's outlines of the walls and the river's banks; the coastline's closing
 // line across the river mouth is not a wall.)
 walls:[
  // North wall: from its tip out at sea, along D'Bah's south end and the river's north bank toward the boat harbour.
  {path:[[-28.168536,153.556089],[-28.168617,153.555223],[-28.168823,153.553684],[-28.16885,153.553083],[-28.168724,153.55237]],crest:4.6,top:7,flank:1.5,walk:3.2},
  // South wall: from its tip out at sea, along Letitia Spit's river bank.
  {path:[[-28.170162,153.556466],[-28.170332,153.555121],[-28.170323,153.554408],[-28.170359,153.554041],[-28.170449,153.553735],[-28.170575,153.553429],[-28.170692,153.553185],[-28.170871,153.552961],[-28.171042,153.552808]],crest:4.2,top:6,flank:1.5,walk:3},
  // The short inner wall off the spit's bank that closes the little cove inside the south wall.
  {path:[[-28.170737, 153.551962], [-28.170656, 153.552247], [-28.170557, 153.552512]],crest:3.2,top:3.5,flank:1.4,walk:1.6},
  // Snapper Rocks: the boulder seawall along the back of the beach, from the surf club's end round the
  // knoll to the sea wall (on the Gold Coast Oceanway's mapped line), the path along its top, a railing
  // on the land side.
  {path:[[-28.163206,153.548624],[-28.163158,153.548682],[-28.163142,153.548721],[-28.163131,153.548793],[-28.163130,153.548802],[-28.163087,153.549067],[-28.163073,153.549149],[-28.163024,153.549310],[-28.162983,153.549419],[-28.162973,153.549491],[-28.162935,153.549515],[-28.162829,153.549580],[-28.162770,153.549617],[-28.162688,153.549713],[-28.162635,153.549776],[-28.162615,153.549831],[-28.162611,153.549873],[-28.162621,153.549938],[-28.162641,153.549998]],
   crest:4.6,top:3.4,flank:1.2,walk:3,land:[-28.162939,153.549849],back:8,rail:0x5a4030},
  // The concrete sea wall (OSM barrier=wall) along the path's sea side out toward the rocks: the path's
  // ground behind it raised; on its sea side the rock and the rock pools.
  {path:[[-28.163138,153.550247],[-28.162557,153.550060]],crest:2.7,top:1.4,flank:1.1,walk:0,land:[-28.162939,153.549849],back:9,bare:true},
  // Kirra Point's Big Groyne, where the Superbank's waves run on past (break-pacing.ts SNAPPER_SUPERBANK): a rock groyne
  // ~200 m straight out from the point to the north-east, dark basalt armour down both flanks and round its head, a
  // broad path along its crest where the crowd stands to watch Kirra (the user's photos, Nov 2 2026: "far more
  // prominent irl"). Its centreline from OSM's outline of it (way 987269450, man_made=groyne), from the foreshore at its
  // root to its tip ~9 m short of the outline's (the head's round end and flanks make up the rest); ~18 m across.
  {path:[[-28.1657965,153.5354110],[-28.165586,153.5357422],[-28.1651702,153.5363438],[-28.1648924,153.5367442],[-28.1647004,153.5370401]],crest:4.2,top:7,flank:1.3,walk:4,head:true}],
 // The Oceanway down beside the sea wall and on round the knoll to Froggy Beach.
 paths:[{path:[[-28.163444,153.549843],[-28.163377,153.549849],[-28.163311,153.549885],[-28.163199,153.549977],[-28.163083,153.550090],[-28.163026,153.550126],[-28.162990,153.550140],[-28.162954,153.550149],[-28.162913,153.550141],[-28.162843,153.550128],[-28.162783,153.550110],[-28.162722,153.550083],[-28.162671,153.550038],[-28.162641,153.549998]],width:2.8},
  {path:[[-28.163444,153.549843],[-28.163505,153.549860],[-28.163664,153.549931],[-28.163653,153.549903],[-28.163565,153.549765],[-28.163670,153.549816],[-28.163718,153.549867],[-28.163677,153.549760],[-28.163622,153.549659]],width:2.4}],
 // Towers the photographs single out (OSM and Overture have no storeys for them).
 towers:[
  // Rainbow Bay's gold tower, behind the middle of the beach (OSM way 628527764).
  {lat:-28.16488,lon:153.548032,storeys:18,wall:0xe0bc70},
  // The cream tower with the yellow crown above Snapper Rocks' car park.
  {lat:-28.164337,lon:153.549457,storeys:15,wall:0xeee6d0,crown:0xffc81e}],
 lifeguard:{color:0xd8a020,x:420,inland:30},
 // The Captain Cook Memorial lighthouse on Point Danger's top.
 landmarks:[{kind:'point-danger-light',lat:-28.165,lon:153.55076,bearing:0},
  // The Tweed's sand bypassing jetty, south of the river mouth (OSM way 8391165).
  {kind:'bypass-jetty',lat:-28.17291,lon:153.55452,to:[-28.17173,153.55877],bearing:0},
  // Snapper Rocks' concrete sea wall, from the path's foot out toward the rocks (OSM way 618721653).
  {kind:'sea-wall',lat:-28.163138,lon:153.550247,to:[-28.162557,153.550060],bearing:0}],
};

/** Duranbah (D'Bah): Snapper's coast from the south. Point Danger's slopes over the north end of the beach
 * under dense bush, Norfolk pines only on its top by the lighthouse, the Tweed's training wall at the south. */
const duranbah:CoastFeatureProfile={...snapper,seed:2817,
 plant(kind,y,slope,r,inland,sandTop){
  if(slope>.7)return null;
  // The slopes: dense coastal thicket and pandanus, nothing tall, so the hill reads as a hill.
  if(slope>.2&&y>2.5&&kind!=='residential'&&kind!=='paved'){const v=r();
   return v<.7?['mound',2.2+r()*2.2,2.8+r()*1.4]:v<.84?['broadleaf',4+r()*4,1.5+r()*.6]:v<.94?['pandanus',3+r()*3,1]:null;}
  if((kind==='park'||kind==='grass')&&inland<220){const v=r();
   return y>16?(v<.08?['pine',16+r()*14,1]:v<.13?['pandanus',4+r()*3,1]:null):v<.06?['pandanus',3+r()*3,1]:v<.12?['mound',1.8+r()*1.5,2.4+r()]:null;}
  return snapper.plant(kind,y,slope,r,inland,sandTop);
 },
 // Spinifex on the dune, pandanus and the odd casuarina behind (no pines at the foot of the hill).
 strand:{step:2.2,x:[-700,1500],plants:r=>{const out:StrandPlant[]=[{sp:'grass',h:.7+r()*.4,w:1.6+r(),back:r()*3}];const v=r();
  if(v<.14)out.push({sp:'pandanus',h:3.5+r()*3,w:1,back:3+r()*5});else if(v<.2)out.push({sp:'ironwood',h:8+r()*5,w:1,back:5+r()*6});
  return out;}},
};

/** The long flat rock shelf from Spooky Point past the Blue and Green Pools to Point Beach: the same dark weathered rock as
 * the point's (the user, Oct 23 2026: "the rock shelves need to be the same dark colour as the rocks at angourie point"),
 * not boulders (their drone photos; traced from the NSW imagery, as build_osm.py's ANGOURIE_SHELF: OSM maps only a narrow
 * strip of it, way 725378919). */
const POOLS_PLATFORM:[number,number][]=[[-29.478163, 153.364085], [-29.478689, 153.364297], [-29.479216, 153.364418], [-29.479637, 153.364629], [-29.480058, 153.36475], [-29.480479, 153.364811], [-29.480847, 153.364871], [-29.481374, 153.36475], [-29.481795, 153.36466], [-29.482005, 153.364569], [-29.482005, 153.364448], [-29.481742, 153.364539], [-29.481321, 153.364599], [-29.480847, 153.364599], [-29.480479, 153.364629], [-29.480058, 153.364599], [-29.479637, 153.364508], [-29.479426, 153.364146], [-29.479216, 153.364085], [-29.478794, 153.363964], [-29.478689, 153.363783], [-29.478373, 153.363662], [-29.478163, 153.363723]];
/** Angourie Point's grassy dome, the top of the point inside its rock wall (traced from NSW Spatial Services imagery,
 * as build_osm.py's EXTRA_AREAS): latitude, longitude. */
/** The raised shelf of layered rock at the very tip, where the Ledge breaks (traced as build_osm.py's 'rock'). */
const TIP_SHELF:[number,number][]=[[-29.483426, 153.367924], [-29.483242, 153.368136], [-29.483295, 153.368348], [-29.483505, 153.368559], [-29.483742, 153.36862], [-29.484058, 153.368529], [-29.484321, 153.368378], [-29.484453, 153.368196], [-29.484426, 153.367894], [-29.484269, 153.367652], [-29.484111, 153.367894], [-29.483847, 153.367985], [-29.483611, 153.368015]];
// Angourie Point Beach's sand (as build_osm.py traces it) and the neck to the point between it and the Back Beach.
// (The sand starts below the boulders at its north end: the user's photos from there, Oct 25 2026.)
const POINT_BEACH:[number,number][]=[[-29.481995,153.364654],[-29.482058,153.36469],[-29.482242,153.364841],[-29.4824,153.365053],[-29.482532,153.365355],[-29.482647,153.365718],[-29.482742,153.36608],[-29.482821,153.366383],[-29.482874,153.366564],[-29.482953,153.366564],[-29.482926,153.366262],[-29.4829,153.365839],[-29.482858,153.365476],[-29.482742,153.365174],[-29.482611,153.364962],[-29.482453,153.364781],[-29.482268,153.364629],[-29.482058,153.364545],[-29.481995,153.364521]];
const NECK:[number,number][]=[[-29.482637,153.36466],[-29.482679,153.364932],[-29.482742,153.365113],[-29.482837,153.365355],[-29.4829,153.365597],[-29.482953,153.365839],[-29.482995,153.36608],[-29.483032,153.366322],[-29.483058,153.366564],[-29.483111,153.366697],[-29.483453,153.366655],[-29.483384,153.366443],[-29.483332,153.366201],[-29.4833,153.365959],[-29.483321,153.365718],[-29.483332,153.365476],[-29.483321,153.365234],[-29.483321,153.365053],[-29.483374,153.364901],[-29.483416,153.364781],[-29.483384,153.36466]];
// The bush behind the rock shelf between the pools' sand flat and Point Beach, and from the Blue Pool down between the
// pools and the flat to the Green Pool's south end: traced on the NSW imagery (build_osm.py nsw_px), its seaward edge
// the top of the shelf and the flat's own edge.
const NORTH_BUSH:[number,number][]=[[-29.480795,153.364629],[-29.481005,153.364623],[-29.481216,153.364611],[-29.481426,153.364587],[-29.481637,153.364551],[-29.481795,153.364508],[-29.481889,153.364466],[-29.481889,153.364176],[-29.481637,153.364134],[-29.481321,153.364122],[-29.481031,153.364134],[-29.48091,153.364218],[-29.480837,153.3644],[-29.48081,153.364545]];
const POOL_BUSH:[number,number][]=[[-29.478926,153.363795],[-29.478926,153.364001],[-29.479268,153.364097],[-29.479426,153.364128],[-29.479742,153.364061],[-29.480058,153.364116],[-29.480321,153.364182],[-29.480584,153.364279],[-29.480795,153.364388],[-29.480837,153.364418],[-29.48091,153.364236],[-29.480858,153.364146],[-29.4804,153.363995],[-29.480084,153.363916],[-29.479847,153.363813],[-29.479452,153.363795]];
// The sand flat beside the Green Pool, down to the foot of the shelf's ledge, and that ledge: the shelf's back ~8 m, a
// band of rock standing ~2.5 m over the sand (NSW imagery: the dark line between them; the user, Oct 25 2026, "the
// weestern edge of the rock shelf here is raised about 2.5m above the sand level and the sand slopes slowly up ti the
// grass beside the green pool - you can see the green pool water from the rock ledge").
const SAND_FLAT:[number,number][]=[[-29.479452,153.364085],[-29.479489,153.364357],[-29.479568,153.364436],[-29.479742,153.36446],[-29.4799,153.364478],[-29.480058,153.364502],[-29.480216,153.364527],[-29.480374,153.364545],[-29.480531,153.364557],[-29.480689,153.364563],[-29.480805,153.364557],[-29.480816,153.364418],[-29.480637,153.364315],[-29.480426,153.364218],[-29.480163,153.364146],[-29.4799,153.364085],[-29.479689,153.364061]];
const SHELF_LEDGE:[number,number][]=[[-29.479274,153.364079],[-29.479353,153.36417],[-29.479432,153.364261],[-29.479511,153.364369],[-29.479587,153.36444],[-29.479743,153.364469],[-29.479901,153.364487],[-29.480059,153.364512],[-29.480217,153.364536],[-29.480374,153.364554],[-29.480532,153.364566],[-29.480689,153.364572],[-29.480795,153.364572],[-29.480795,153.364666],[-29.480688,153.364666],[-29.480528,153.36466],[-29.480367,153.364647],[-29.480207,153.364629],[-29.480048,153.364604],[-29.479891,153.36458],[-29.479732,153.364562],[-29.479558,153.364527],[-29.479453,153.364435],[-29.479372,153.364324],[-29.479295,153.364236],[-29.479216,153.364145]];
// Point Beach's water's edge, from the beach's north end round to its middle (the NSW imagery; the user's photos from
// the beach, Oct 25 2026): the 16 m elevation data left the sand 25-40 m further out, in the surf.
const POINT_BEACH_SEA:[number,number][]=[[-29.481866,153.365185],[-29.481957,153.365086],[-29.482022,153.364998],[-29.482093,153.364943],[-29.482153,153.364962],[-29.482228,153.365038],[-29.482313,153.365154],[-29.4824,153.365307],[-29.482473,153.365467],[-29.482545,153.365645],[-29.482597,153.365824],[-29.482542,153.365959],[-29.482416,153.365839],[-29.482279,153.365627],[-29.482084,153.365464],[-29.481795,153.365385]];
const DOME:[number,number][]=[[-29.483242, 153.366745], [-29.483163, 153.367229], [-29.483242, 153.367652], [-29.483426, 153.367924], [-29.483637, 153.367985], [-29.4839, 153.367955], [-29.484111, 153.367894], [-29.48419, 153.367652], [-29.484269, 153.36735], [-29.484216, 153.367048], [-29.484058, 153.366866], [-29.483847, 153.366776], [-29.483532, 153.366715]];
/** Angourie Point (Yamba, NSW): the northern tip of Yuraygir National Park. Dense coastal heath and littoral
 * forest to the rocks (banksia, tea tree, she-oak, tuckeroo; dark greens), pandanus and spinifex on the sand neck,
 * a grassy rock outcrop ringed with grey-brown boulders and dark weedy shelves, and the village's weatherboard and
 * fibro beach houses under iron roofs on the hill behind; no towers, no Norfolk pine parks. */
const angourie:CoastFeatureProfile={...snapper,seed:2464,lowPlant:['scrub','grass'],
 // (Mapped rock is the dark weathered rock of the point and its shelves, the rockShores below.)
 palette:{...snapper.palette,real:{...snapper.palette.real,paint:{...snapper.palette.real.paint,scrub:[0x3e5530,.5],wood:[0x2e4626,.45],
  // (Sand a darker warm tan, not pale cream: measured Nov 24 2026 against the user's Oct 25 photo walk from the same spots
  // under the same sun, it rendered at brightness 84 against the photos' 55 and yellow-green; now within 4.)
  sand:[0x8f806e,.9],beach:[0x8f806e,.9],
  // (The grass olive and muted, dry in places: the user's photos, Oct 25 2026, "match grass colour yours looks fake".)
  grass:[0x4a4c34,.9],rock:[0x4a4540,1],
  // (The national park's gravel car park: pale compacted grey-brown.)
  paved:[0xb3aa98,.9]},
  // Painted weatherboard and fibro (whites, pale greys and blues, sage, sand) and the odd brick or cedar house.
  walls:[0xf2f0ea,0xe6e2d8,0xd4dade,0xc8d2c4,0xd8ccb4,0xb8a48c,0x9a8a74],roofs:[0x5a5e62,0x6e7476,0x8a8c8c,0x3e4a56,0x4e5a4a,0x7a4a3a]}},
 plant(kind,y,slope,r,inland){
  // (Scrub holds the steep headland slopes too, down to the rock platforms: bare, they read as lawn; the user's photos.)
  if(slope>(kind==='none'||kind==='scrub'||kind==='wood'?3:.75))return null;
  // On the sand and the dunes only pandanus, she-oaks, dune grass and the odd bitou bush (the user, Oct 23: "remove
  // all bushes and trees from sand on the beaches throughout and the only trees there should be pandanus and sheoak
  // and dune grass and some scattered bitou bush"; the low 'mound' shrub stands in for bitou).
  // (Nothing on the beach face: the user, Oct 2026, "trees much closer to the water edge than what we see in IRL".)
  // (The neck's patches (the user's aerial) and the heath behind the beaches, on the low gentle ground: thick dune
  // grass and bitou, pandanus, the odd she-oak.)
  if(kind==='scrub'&&y<10&&slope<.45){const v=r();return v<.08?['pandanus',2.6+r()*2.2,1.1]:v<.11?['ironwood',5+r()*4,1]:v<.45?['mound',1+r()*1,2.6+r()*1.4]:v<.85?['grass',.5+r()*.4,1.6+r()]:null;}
  if(kind==='sand'||kind==='beach'){if(y<3.4)return null;const v=r();return v<.03?['pandanus',3+r()*3,1.1]:v<.04?['ironwood',5+r()*4,1]:v<.14?['grass',.5+r()*.4,1.6+r()]:v<.15?['mound',.7+r()*.5,2+r()]:null;}
  // The headland and the park: heath and littoral thicket over everything, the odd taller banksia or she-oak.
  if(kind!=='residential'&&kind!=='paved'&&kind!=='rock'&&y>2.2){const v=r();
   // (The outcrop's open grassy dome and the neck's dunes, traced: pandanus clumps and low shrubs in the grass, the
   // user's photos; the dome's few old she-oaks are placed trees, `placed` below.)
   if(kind==='grass')return v<.04?['pandanus',2.8+r()*2.4,1.1]:v<.12?['mound',.9+r()*.9,2.2+r()]:null;
   // Low ground by the water (dunes, the backs of the beaches): dune grass, pandanus, she-oaks, the odd bitou, no
   // other trees or bushes: the bush stands back from the sand on the rising ground (IRL and the aerials).
   if(y<6)return v<.16?['pandanus',3+r()*3,1.1]:v<.21?['ironwood',5+r()*4,1]:v<.27?['mound',.8+r()*.8,2.2+r()]:v<.6?['grass',.5+r()*.4,1.6+r()]:null;
   // (Pandanus thick along the slopes just above: the user, Oct 2026, "angourie beach is littered with pandanus palms".)
   if(y<10&&v<.25)return ['pandanus',3+r()*3.5,1.1];
   // (Mostly small trees: shrubs alone aren't drawn far off, and from the lineup the headland read as bare lawn between
   // its tall trees; the user's photos: a continuous canopy of low coastal forest down to the rock.)
   return v<.3?['mound',1.8+r()*2.4,2.6+r()*1.4]:v<.86?['broadleaf',4+r()*6,1.4+r()*.6]:v<.9?['ironwood',8+r()*7,1]:v<.95&&y<14?['pandanus',3+r()*3,1]:null;}
  if(kind==='residential')return r()<.14?(r()<.25?['ironwood',9+r()*6,1]:['broadleaf',6+r()*6,1.2+r()*.5]):null;
  return null;
 },
 // Spinifex at the top of the sand, the beach littered with leaning pandanus (the user's photo, Oct 2026), she-oaks
 // and the odd bitou bush (the user, Oct 23). Along where the sand meets the bush ("Pandanus palms grow predominantly
 // where the beach sand meets the bush beginning edges"), from the grass line on: none on the sand ("remove all
 // trees and plants and palms from the shoreline and assure all plantlife only grows from the grassline and beyond").
 strand:{step:2.2,x:[-800,1600],edge:true,plants:r=>{const out:StrandPlant[]=[{sp:'grass',h:.5+r()*.4,w:1.6+r(),back:1+r()*3}];const v=r();
  if(v<.04)out.push({sp:'pandanus',h:3.2+r()*2.5,w:1.1+r()*.3,back:2.5+r()*4,clump:6+Math.floor(r()*4)});else if(v<.3)out.push({sp:'pandanus',h:3+r()*4,w:1.1+r()*.3,back:1.5+r()*4.5});else if(v<.38)out.push({sp:'ironwood',h:6+r()*5,w:1,back:4+r()*8});else if(v<.44)out.push({sp:'mound',h:.7+r()*.6,w:2+r(),back:1+r()*5});
  return out;},
  // (Along the beaches and the bush behind them: the strand walked inland onto the point's dome and planted a row
  // of trees round its rim, and onto the neck's raised dunes, over its sand tracks.)
  kinds:['beach','none','scrub','wood']},
 houses:{...snapper.houses,styles:[{...PH.planks,roof:'corrugated_iron_02',roofScale:2.2,pitch:.24,door},{...PH.plaster,roof:'corrugated_iron_02',roofScale:2.2,pitch:.18,door}],
  // (The ridge's beach houses run to two and three storeys: the user's drone photo.)
  pick:(_h,r)=>r<.7?0:1,height:(r,_inland,osm)=>osm>10?Math.min(osm,9.5):r()<.35?3.4:r()<.6?6.2:8.8,lanai:(inland,h)=>inland<600&&h<10,maxArea:2500},
 tints:{...snapper.tints,broadleaf:[0x3a5530,0x34502c,0x40583a],mound:[0x34492a,0x3c5230,0x2f4428],ironwood:[0x5e6a52,0x56624c],pandanus:[0x5e6e4c]},
 // The boulder field: dark rounded boulders packed from the outcrop's north side to the sand neck and along the rocks
 // to the pools, grey-brown, darker with weed below the tide line (the user's flat-day photo, Oct 2026).
 // (The big scanned boulders at the water's edge; the field itself is boulderField below.)
 // (And at the north end of Point Beach, where the shelf ends in a field of big rounded boulders over the sand that
 // runs on into the water: the user's photos from there, Oct 25 2026, and build_osm.py's rock there.)
 boulders:{count:540,size:2.4,flat:.85,albedo:[[.09,.083,.074],[.11,.1,.088],[.065,.062,.056],[.075,.07,.058]],x:[-400,530],band:[-12,8],area:{x:[-300,530],z:[-160,420]},kinds:['rock'],top:7},
 // The point is rock to the water all round (grey-brown shelf and boulders), and on up the rocks past the pools: no
 // sand beach ringing it (the build's waterline profile paints sand below 3 m everywhere else).
 // (The point only, to the end of Point Beach: on along the beach it painted teeth of rock across the sand and a
 // square of rock in its water, the user's screenshot, Oct 25 2026: "why is this area so inaccurate".)
 rockShore:[{area:{x:[30,300],z:[-20,300]},top:6.5,color:0x4a4540,alpha:1,spare:['scrub','grass']},
  // The shelf from Point Beach to Spooky Point, the point's dark rock out to the water (no sand strip along its edge).
  // (On up over the sand line to the bush: stopping under it, at 2.8 m, left a stripe of sand along the shelf.)
  // (Up over the shelf's ~4 m ledge; the grass strip by the pools left as it is.)
  {area:{x:[470,900],z:[30,290]},top:5.5,color:0x4a4540,alpha:1,spare:['scrub','grass']}],
 boulderField:{count:6600,size:[.45,1.6],area:{x:[-300,530],z:[-160,420]},kinds:['rock'],top:6,colors:[0x3a3632,0x2f2c29,0x46413b,0x524a42,0x28262a,0x5e554b],
  // (On into the shallows: the user, Oct 23, "note the rocks layout on the angourie side and how it blends with the
  // shallow waters".)
  wade:{count:2400,depth:1.6,reach:14}},
 // The point stands ~14 m (the user; the 30 m elevation data rounds it to ~4). Its grassy dome (the traced top) sits on
 // a ring of eroded rock standing 3-5 m out of the sea in small cliffs, highest in the layered shelf at the tip
 // (the user: "the actual rocks around the headland have elevation like small 2-4m cliffs"; their aerial from the
 // north-east; Oct 23, "around 3-5m"), and a further 1-2 m step up to the grass.
 // (Round 3, the user: "the headland at the very end of the point needs more elevation still", and their close aerial:
 // a broad grassy plateau, gently tilted, climbing steeply off its rock ring and boulders, highest toward the sea.)
 headland:{outline:DOME,crest:16,plateau:22,cliff:[1.5,2.5],shelf:[3,5],platform:30,tip:{outline:TIP_SHELF,height:4.4},tilt:{toward:[-29.4836,153.3684],low:.75}},
 // The cliffs round the tip: sheer rock 3-5 m out of the sea (the platform above), from the very tip 180 m round
 // toward the Back Beach and 120 m toward Point Beach (the user, Oct 23: "from sea level they are a vertical rise rock
 // cliff of around 3-5m varying around the angourie and back beach sides of the headland"). The terrain alone slopes
 // its edge across a mesh cell, under the boulders.
 cliffs:{tip:[-29.48401,153.36921],sides:[{toward:[-29.4875,153.3682],length:180},{toward:[-29.4812,153.3688],length:120}],color:0x4a4540},
 // The headland behind Point Beach, the car park and the Green Pool on top, stands ~25-30 m straight off its rocks (the
 // user, Oct 2026: "2-3x higher altitude than what we show here"; the data spreads it over ~100 m of gentle slope).
 // (From 3 m: the rock platform at its foot stays low and flat, flats below.)
 lift:[{lat:-29.4808,lon:153.3632,radius:170,fade:120,lo:3,hi:34,power:2.6}],
 // From the main car park down to Point Beach the land falls away steeply (the user, Oct 24: "the foreground of the
 // carpark toward the surf as a rolling grassy hill in the game but in reality its quite a steep mountain"): the lift
 // left a flat grassy top 60-80 m out from it, then a short drop onto the beach. Now it falls from the car park's edge.
 faces:[{lat:-29.4813,lon:153.3638,from:45,to:135,ease:22,top:34,shoulder:5,run:74,base:2.5,power:1.05}],
 flats:[{outline:POOLS_PLATFORM,height:1.4},
  // (From the pools out to the shelf, the strip beside them and the sand behind the shelf, low: the data's 30 m smear
  // stood it 9-12 m, a ridge between the pools and the sea; the user, Oct 23: "There is no weird ridge IRL it goes
  // from the water to the sand with just a slight hill of grass and rocks and a few pandanuses". Traced on the NSW
  // imagery. Low, at the foot of the shelf's ledge, out to the Green Pool's east edge: the sand and the strip beside the
  // pools climb from it, the dunes below (SAND_FLAT, POOL_BUSH); the pool's far side keeps its height, the quarry wall.)
  {outline:[[-29.478689,153.363813],[-29.478689,153.363976],[-29.478847,153.364013],[-29.479321,153.364085],[-29.479426,153.364206],[-29.479479,153.364569],[-29.479847,153.36469],[-29.480268,153.36472],[-29.480795,153.36472],[-29.480821,153.364581],[-29.480821,153.364388],[-29.480879,153.364194],[-29.480795,153.364146],[-29.480637,153.364085],[-29.480426,153.364013],[-29.480216,153.363952],[-29.480089,153.363904],[-29.480037,153.363843],[-29.479584,153.363831],[-29.479426,153.363813],[-29.47911,153.363795],[-29.478847,153.363783]],height:1.6},
  // (Under the sea, south-east of where the wave closes out on the shelf, so the closeout stays where the user put it.)
  {outline:POINT_BEACH_SEA,height:-1.6},
  // (The Green Pool's far side, its quarry wall ~10 m out of the water and the hill climbing on behind it: the car
  // park's lift stood it a 25-33 m cliff once the ridge in front came down, the user's photos IMG_7986-7988.)
  {outline:[[-29.480121,153.363759],[-29.480168,153.363747],[-29.480358,153.363753],[-29.480474,153.363813],[-29.480563,153.363807],[-29.480795,153.36388],[-29.480942,153.363934],[-29.480942,153.363825],[-29.480795,153.363771],[-29.480563,153.363698],[-29.480474,153.363704],[-29.480358,153.363644],[-29.480168,153.363638],[-29.480121,153.36365]],height:10},
  // (The boulders at the beach's north end and the sand's north tip low, at the shelf's level: the car park's lift
  // stood the data's smear there up as a 9 m mound; the beach's dune climbs from here to the bush.)
  {outline:[[-29.481847,153.364478],[-29.48181,153.364781],[-29.481837,153.365149],[-29.481979,153.365022],[-29.48211,153.364932],[-29.482242,153.364962],[-29.482321,153.365053],[-29.482374,153.364901],[-29.482295,153.36472],[-29.482163,153.364599],[-29.482032,153.364521]],height:1.4}],
 // The Blue and Green Pools, flooded quarries with sheer sides and dark still water (the user, Oct 23: "make the pools
 // darker"), and the long rock pool out on the shelf beside them, the sea's (OSM; the user's Google map, Oct 23: "you
 // have the pools shapes wrong and your missing the third seapool").
 pools:[{outline:[[-29.479097,153.363313],[-29.478995,153.363381],[-29.4789,153.36342],[-29.478826,153.363442],[-29.478818,153.363491],[-29.478846,153.363569],[-29.478908,153.363601],[-29.47899,153.363682],[-29.479108,153.363773],[-29.479204,153.363815],[-29.479297,153.363812],[-29.479354,153.363763],[-29.479407,153.363692],[-29.479422,153.36365],[-29.479409,153.36362],[-29.479373,153.363603],[-29.479299,153.363505],[-29.479231,153.363428],[-29.479225,153.363343],[-29.479135,153.363309]],depth:15,wall:2.5,still:{color:0x0a1c2a,level:.7}},
  {outline:[[-29.480166,153.363747],[-29.480154,153.363823],[-29.480058,153.363855],[-29.480078,153.363917],[-29.480391,153.363986],[-29.48075,153.364114],[-29.480862,153.364167],[-29.480935,153.36415],[-29.480939,153.364066],[-29.480939,153.36399],[-29.480929,153.363937],[-29.480564,153.363809],[-29.480473,153.363814],[-29.480357,153.363754]],depth:15,wall:2.5,still:{color:0x0b2420,level:2.2}},
  {outline:[[-29.478736,153.363977],[-29.47869,153.364037],[-29.478685,153.364102],[-29.478725,153.364148],[-29.478898,153.364241],[-29.47905,153.364296],[-29.479142,153.36433],[-29.479199,153.364354],[-29.479237,153.364333],[-29.479241,153.364268],[-29.479221,153.364212],[-29.479118,153.364171],[-29.479042,153.3641],[-29.478924,153.36403],[-29.478812,153.363962]],depth:1.8,wall:1.5}],
 // Point Beach climbs steeply from the water to the bush, 5 m up across its sand (the user, Oct 23: "always very steep
 // from water edge to bush beginning. usually at least 4m height difference along the whole beach"), and the neck's
 // dunes stand 7.5 m ("the sand dunes adjoining the tombolo need to be 6-8m high"); the data has them 1-3 m.
 // The national park lookout's dune crest above the Back Beach stands ~20 m, up from the data's 13 (the user, Oct 23:
 // "Height of the national lookout should be at least another 6-8m"), level with the car park behind.
 // Behind the rock shelf from the sand flat down to Point Beach, and between the pools and the flat, bush on ground
 // ~5-7 m up, falling over boulders to the shelf (the NSW imagery; the user's photos from the boulders over the shelf, Oct
 // 25 2026). The data has it under the sand line, and the flats above once levelled it there: bare sand from the pools
 // to the beach (the user: "we have sand where theres rock shelf on the northern end of the point beach, the rocks
 // shelves dont matcch reality between the point and the pools, the pool and surrounds land formations are off").
 dunes:[{outline:POINT_BEACH,top:5,run:26},{outline:NECK,top:7.5,run:22},{outline:NORTH_BUSH,top:7,run:10},
  // (The sand flat level from ~1.6 m at the ledge's foot to ~2.4 m by the pools, the grass beside them ~2.8 m and the
  // ledge ~3.3 m: from the Green Pool and from the sand the sea shows over the ledge, the user's clip IMG_7990, and from
  // the ledge the pool's water, its level only ~0.6 m under its east rim; the pool is only ~20 m across.)
  {outline:SAND_FLAT,top:2.4,run:70},{outline:POOL_BUSH,top:2.8,run:70},{outline:SHELF_LEDGE,top:3.3,run:6},{outline:[[-29.483258,153.363904],[-29.483300,153.364327],[-29.483405,153.364629],[-29.483605,153.364581],[-29.483690,153.364327],[-29.483700,153.364085],[-29.483574,153.363874],[-29.483405,153.363795]],top:20.5,run:70}],
 // Gullies blown deep into the neck's dunes from Point Beach, sand chutes between grass-topped walls (the user, Oct 25
 // 2026, IMG_8002: "how deep the rivets are in the dunes as you walk along the beach"; the NSW imagery's sand chutes).
 gullies:[{path:[[-29.482826,153.365355],[-29.482926,153.365446],[-29.483032,153.365536],[-29.483163,153.365627],[-29.483332,153.365706]],depth:2.8,width:4,side:2.5,ease:5},
  {path:[[-29.482911,153.366298],[-29.483032,153.366359],[-29.483153,153.366431],[-29.483268,153.366504]],depth:3.5,width:3,side:1.8,ease:5},
  {path:[[-29.4829,153.365706],[-29.483032,153.365808],[-29.483142,153.365923]],depth:2.2,width:3,side:2,ease:4}],
 // Angourie Walk from the main car park down to Point Beach (OSM way 181255052): a dirt track with timber sleepers for
 // steps up its steep stretches (the user, Oct 25 2026: "the main walk track from angourie point beach back to the main
 // carpark"; "its just dirt track with wooden sleepers as steps"; IMG_7951, 7956).
 steps:[{path:[[-29.481413,153.363634],[-29.481527,153.36376],[-29.481662,153.363819],[-29.481802,153.363797],[-29.4819,153.363813],[-29.482069,153.363883],[-29.482148,153.363974],[-29.482213,153.364081],[-29.482237,153.364178],[-29.482241,153.364286],[-29.482311,153.364371],[-29.482405,153.364521],[-29.482405,153.36465],[-29.482523,153.364852]],width:1.4,rise:.17,gap:.8,steep:.12}],
 // (Mapped trees: the old beach she-oaks out on the point's dome.)
 mappedTree:'ironwood',
 // The she-oaks are small and wind-pruned, leaning away from the south-easterlies, their crowns open and swept to the
 // north-west (the user's photos, Oct 25 2026: "the sheoaks and pandanus layout is incorrect in our game"; the
 // straight Hawaiian ironwood read as a pine).
 ez:{...snapper.ez,ironwood:'sheoak'},windswept:{species:'ironwood',bearing:325,spread:.35},grassGrain:true,
 // (Far off too: a wide flat crown, not the ironwood's needle plume, which stood up as a dark pine.)
 cards:{...snapper.cards,ironwood:'monkeypod'},
 // (Old, thick, many-headed pandanus mixed in with the young: the user, Oct 25 2026, "can we find more mature thicker
 // denser pandanus to mix it up a bit".)
 maturePandanus:.4,
 // Placed from the NSW imagery and the user's photos (Oct 25 2026): the dome's few she-oaks round its rim, the dense
 // clump of low trees at its neck end (IMG_8007, 8011), big she-oaks where the path comes up from the beach (IMG_8004,
 // 8005, 8008) and pandanus clumps on the north slope above the boulders (IMG_8006, 8009, 8010).
 placed:[{at:[-29.483068,153.366733],sp:'ironwood',h:9},{at:[-29.483047,153.366818],sp:'ironwood',h:8},{at:[-29.483284,153.366836],sp:'ironwood',h:7},{at:[-29.483242,153.366999],sp:'ironwood',h:6.5},{at:[-29.483216,153.367108],sp:'ironwood',h:5.5},{at:[-29.483426,153.367683],sp:'ironwood',h:5.5},{at:[-29.4835,153.367773],sp:'ironwood',h:6},{at:[-29.483595,153.367846],sp:'ironwood',h:4.5},{at:[-29.483616,153.367991],sp:'ironwood',h:5},{at:[-29.483969,153.367955],sp:'ironwood',h:6.5},{at:[-29.484058,153.367773],sp:'ironwood',h:5},{at:[-29.483979,153.36738],sp:'ironwood',h:5.5},
  {at:[-29.483205,153.366782],sp:'broadleaf',h:6},{at:[-29.483163,153.366842],sp:'broadleaf',h:5.5},{at:[-29.483232,153.366891],sp:'broadleaf',h:6.5},{at:[-29.483279,153.366806],sp:'broadleaf',h:5},{at:[-29.483305,153.366915],sp:'broadleaf',h:5.5},{at:[-29.483342,153.36686],sp:'broadleaf',h:5},{at:[-29.483216,153.366945],sp:'broadleaf',h:5},
  // (Each pandanus clump 8-10 bunched into one bulky plant: the user, "put 8-10 all bunched together to make it look
  // like one bulky pandanus".)
  {at:[-29.483158,153.367138],sp:'pandanus',h:4.2,clump:10},{at:[-29.483163,153.366975],sp:'pandanus',h:3.8,clump:8},{at:[-29.4831,153.366951],sp:'pandanus',h:4,clump:8},{at:[-29.483226,153.367126],sp:'pandanus',h:5}],
 strata:undefined,steepen:undefined,walls:undefined,paths:undefined,towers:undefined,lifeguard:undefined,
 // Out on the point (the dome, its rocks and the neck) only pandanus, she-oaks, bitou and dune grass, plenty of pandanus
 // and she-oaks (the user, Oct 23: "There should be much more pandanus palms and more sheoaks - and some bitou bush and
 // dune grasses only no other species grows out on the headland").
 zones:[{outline:[[-29.4824,153.36466],[-29.4824,153.3702],[-29.4852,153.3702],[-29.4852,153.36466]],plant(kind,_y,slope,r){
  if(slope>2.5||kind==='rock'||kind==='paved'||kind==='road')return null;const v=r();
  // (The open grassy top: dune grass and the odd bitou; pandanus only down its sloping rim. Its she-oaks are placed,
  // round the rim: scattered over the top they stood as a pine plantation, the user's photos.)
  // (Pandanus mostly in bulky clumps of 8-10, the odd one alone.)
  if(kind==='grass'){const rim=slope>.25;return rim&&v<.015?['pandanus',3+r()*2,1.1,8+Math.floor(r()*3)]:rim&&v<.03?['pandanus',2.8+r()*2.6,1.1]:v<(rim?.08:.015)?['mound',.9+r()*.9,2.4+r()]:v<.42?['grass',.5+r()*.4,1.6+r()]:null;}
  return v<.025?['pandanus',3+r()*2.5,1.1,7+Math.floor(r()*4)]:v<.1?['pandanus',2.8+r()*3,1.1]:v<.14?['ironwood',4.5+r()*3.5,1]:v<.44?['mound',1+r()*1.2,2.6+r()*1.4]:v<.74?['grass',.5+r()*.4,1.6+r()]:null;}}],
 // The national park's timber lookout above the Back Beach (OSM's viewpoint; the user's aerial, Oct 23), facing down
 // the beach.
 landmarks:[{kind:'timber-lookout',lat:-29.48359,lon:153.36412,bearing:150}],
 // Surfers' cars and campervans in its gravel car park (the user's aerial), and in the main car park above Point Beach
 // (the user's Google map).
 parked:[{at:[-29.482805,153.363577],heading:100,van:true},{at:[-29.482789,153.363662],heading:100},{at:[-29.482868,153.363759],heading:10},
  {at:[-29.482963,153.363765],heading:24,van:true},{at:[-29.483142,153.363692],heading:204},{at:[-29.483268,153.363626],heading:24,van:true},
  {at:[-29.483395,153.363553],heading:204},{at:[-29.483511,153.363493],heading:24},
  {at:[-29.481237,153.363729],heading:90},
  {at:[-29.481279,153.363729],heading:270},
  {at:[-29.481321,153.363729],heading:90,van:true},
  {at:[-29.481363,153.363729],heading:90},
  {at:[-29.481405,153.363729],heading:270},
  {at:[-29.481447,153.363716],heading:90},
  {at:[-29.481142,153.363565],heading:0,van:true},
  {at:[-29.481153,153.363638],heading:180},
  {at:[-29.481521,153.363311],heading:0},
  {at:[-29.481584,153.363305],heading:180}],
 // The famous Angourie view, from the main car park at the end of Pacific Street (not the national park's): over the
 // seaward edge of its loop where the cars nose in, looking down over Point Beach and up the line to the point (the
 // user, Oct 24: "carpark view ... thats the famous angourie view", and their photos from there). Raised well over the
 // car park (the user: "the wave before the wave being surfed shouldnt completely block the view ... Just raise it"): the
 // game's ride runs ~600 m out where the real one passes 200-300 m below, so ~110 m over the sea looks down on the
 // lineup at the photos' angle (~10 deg), over the set's waves wrapping into the bay ahead of the rider (at ~85 m the
 // one ~35 m in front still hid all but the rider's head in the trough). 50 m north of the car park's edge, over the
 // Green Pool (the user: "lets move the camera directly 50m north as the angle is off"), at the same height. Then 10 m
 // lower (the user, Oct 26 2026: "lets lower the altitude of the 600mm carpark view by 10m").
 carpark:{lat:-29.48085,lon:153.3638,height:100},
};

/** Tropical reef islands (the Mentawais, Java, Nias, Fiji, Moorea): coral sand, a strand of beach
 * hibiscus, naupaka and hala under leaning coconut palms, palm forest and broadleaf jungle behind,
 * and the buildings each place has: surf camps and losmen of plank and thatch or iron. */
function tropical(o:{seed:number;sand:number;walls:number[];roofs:number[];styles:HouseStyle[];pick?:(h:number,r:number)=>number;
 height?:(r:()=>number)=>number;density?:number;palms?:number;boulders?:CoastFeatureProfile['boulders'];lanai?:number}):CoastFeatureProfile{
 const density=o.density??1,palms=o.palms??.62;
 return {
  seed:o.seed,spacing:6.5,
  palette:{
   real:{paint:{grass:[0x45602e,.55],park:[0x42602e,.6],residential:[0x40562a,.45],farm:[0x56703a,.5],scrub:[0x3a542c,.45],wood:[0x2c4624,.35],sand:[o.sand,.9],beach:[o.sand,.9],paved:[0x7c786e,.85],road:[0x6e6656,.9],water:[0x2f5f6c,.8],wetland:[0x28381f,.5]},
    walls:o.walls,roofs:o.roofs,flatRoof:0x8a8880},
   toon:{paint:{grass:[0x3ccf5a,1],park:[0x3ccf5a,1],residential:[0x52d860,.9],farm:[0x88d850,.9],scrub:[0x30b84e,.9],wood:[0x1c9a48,.8],sand:[0xfff0c0,1],beach:[0xfff0c0,1],paved:[0xd8d2c6,1],road:[0xc8a878,1],water:[0x2ad8f0,1],wetland:[0x40c0a0,1]},
    walls:[0xffffff,0xfff0b0,0x9ff0d8,0xffc890],roofs:[0xe0a040,0xc8903a,0x2ea050,0xe0402a],flatRoof:0xe8e4d8},
  },
  plant(kind,y,slope,r){
   if(slope>.7||y>30)return null; // the jungle impostors own the hills
   // Forest, and the swamp forest mapped as wetland behind tropical beaches: closed canopy.
   if(kind==='wood'||kind==='wetland')return r()<.85*density?(r()<palms*.8?['palm',12+r()*10,1]:r()<.75?['broadleaf',10+r()*10,1.2+r()*.5]:['pandanus',4+r()*4,1]):null;
   if(kind==='residential'||kind==='grass'||kind==='park'||kind==='none'||kind==='scrub'||kind==='farm'){const v=r();
    if(v>(kind==='none'||kind==='scrub'?.45:.3)*density)return null;const s=r();
    return s<palms?['palm',11+r()*12,1]:s<palms+.2?['broadleaf',8+r()*9,1.2+r()*.6]:s<palms+.3?['mound',1.4+r()*.9,1.8+r()]:['pandanus',4+r()*3,1];}
   return null;
  },
  strand:{step:2.6,x:[-1000,1600],plants:r=>{const out:StrandPlant[]=[{sp:'mound',h:1.5+r()*.9,w:1.6+r()*.6,back:r()*2.5}];const v=r();
   if(v<.24)out.push({sp:'palm',h:12+r()*11,w:1,back:r()*7});else if(v<.34)out.push({sp:'pandanus',h:4+r()*3,w:1,back:1+r()*4});else if(v<.4)out.push({sp:'broadleaf',h:6+r()*5,w:1.4+r()*.4,back:3+r()*5});
   return out;}},
  mappedTree:'broadleaf',
  houses:{styles:o.styles,pick:o.pick??((_h,r)=>r<.6?0:Math.min(o.styles.length-1,1)),height:o.height??(r=>r()<.8?3.4:6.2),lanai:inland=>inland<(o.lanai??260),maxArea:1500},
  cards:{broadleaf:'monkeypod',shrub:'shrub'},
  tints:{palm:[0x5a6c42,0x627446,0x546640],ironwood:[0x8e9a82],broadleaf:[0x3e5c34,0x46643a,0x3a5630],shrub:[0x4e6a40],mound:[0x5e7a4c,0x56724a],sycamore:[0x4e6a40],pandanus:[0x627452]},
  toon:{palm:[0xffffff,0xf0ffe8],ironwood:[0x1fa860],broadleaf:[0x1fb040,0x2ec848],shrub:[0x46d850],mound:[0x5ae060],sycamore:[0x5ae060],pandanus:[0x46d850]},
  ez:{broadleaf:'monkeypod',ironwood:'ironwood',shrub:'scrub',mound:'naupaka'},
  grown:{mound:'scaevola',broadleaf:'tree',palm:'palm',pandanus:'pandanus'},
  impostor:{palm:['palm',2],broadleaf:['tree',2],mound:['scaevola',1],pandanus:['pandanus',1]},
  boulders:o.boulders,
 };
}
const thatch=(o:Partial<HouseStyle>={}):HouseStyle=>({...PH.planks,roof:'thatch_roof_angled',roofScale:5.4,pitch:.42,door,...o});
const iron=(o:Partial<HouseStyle>={}):HouseStyle=>({...PH.planks,roof:'corrugated_iron_02',roofScale:2.2,pitch:.3,door,...o});
const reefRock:CoastFeatureProfile['boulders']={count:50,size:3,albedo:[[.08,.075,.068],[.1,.094,.085],[.065,.06,.056]],x:[-800,1400],band:[-8,4]};
/** Surf camps and losmen: natural or painted plank walls; thatch, painted iron. */
const campWalls=[0xb08a64,0x9a7656,0xc4a47c,0xe8e0d0,0x8fb4a8,0xd8c8a0],thatchRoofs=[0x9a8a6a,0x8a7a5c,0xa8987a,0x7c6e56],ironRoofs=[0x8a3a2a,0x3d5e78,0x5a6e4a,0x8a8a86,0x9a5a3a];
/** HT's (Katiet, Sipora): the village and a couple of surf camps behind the reef, jungle. */
const hts=tropical({seed:2401,sand:0xe6dcc4,walls:campWalls,roofs:[...thatchRoofs,...ironRoofs],styles:[thatch(),iron()],boulders:reefRock});
/** Macaronis (Pagai Utara): a surf resort on a jungle point, palms to the water. */
const macaronis=tropical({seed:2788,sand:0xe8dec6,walls:campWalls,roofs:thatchRoofs,styles:[thatch(),thatch({pitch:.5})],palms:.7,boulders:reefRock});
/** G-Land (Plengkung, Alas Purwo): jungle to the sand, the surf camps' huts in the trees. */
const gland=tropical({seed:873,sand:0xe2d6b8,walls:campWalls,roofs:thatchRoofs,styles:[thatch(),thatch({pitch:.48})],palms:.4,density:1.2,boulders:reefRock});
/** Nias (Sorake, Lagundri Bay): the losmen strip along the road behind the point, iron roofs. */
const nias=tropical({seed:572,sand:0xd8ccb0,walls:[0xe8e0d0,0xd8d0bc,0x8fb4a8,0xc8b48c,0xb08a64,0x9ac0c8],roofs:ironRoofs,styles:[iron(),iron({...PH.plaster,pitch:.26})],
 height:r=>r()<.7?3.4:6.2,boulders:{count:80,size:3.5,albedo:[[.09,.085,.078],[.11,.1,.092],[.075,.07,.066]],x:[-900,900],band:[-10,4]}});
/** Cloudbreak: Tavarua's bures among the palms on a white sand cay, Viti Levu's mountains behind. */
const cloudbreak=tropical({seed:1787,sand:0xece2cc,walls:[0xe8dcc4,0xd8c8a8,0xc4a47c],roofs:thatchRoofs,styles:[thatch({pitch:.55})],palms:.75,lanai:400});
/** Beran Island (Ailinglaplap): a resort's thatched bures under coconut palms on a flat coral islet. */
const beran=tropical({seed:1911,sand:0xeee8d6,walls:[0xe8dcc4,0xd8c8a8,0xc4a47c],roofs:thatchRoofs,styles:[thatch({pitch:.55}),thatch()],palms:.95,boulders:reefRock});
/** Temae (Moorea): white sand under ironwoods and palms, fare and hotels, the island's peaks behind. */
const temae=tropical({seed:1749,sand:0xece4d0,walls:[0xf0ece2,0xe6e2d4,0xbfd2cc,0xc9d8b4,0xe8c8b8],roofs:[0x8a3a2a,0x5a6e4a,0x3d5e78,0x9a9890,...thatchRoofs],
 styles:[iron({...PH.plaster,pitch:.28}),thatch({pitch:.5})],pick:(_h,r)=>r<.7?0:1});
/** Desert Point (Bangko-Bangko, Lombok): dry, rocky and hot: brown grass and thorn scrub, a few lontar
 * palms, the warung huts on the point. */
const desertPoint:CoastFeatureProfile={...tropical({seed:874,sand:0xd8c8a4,walls:[0xb08a64,0x9a7656,0xc4a47c,0x8a6a4c],roofs:[...thatchRoofs,0x8a8a86],styles:[thatch({pitch:.38}),iron({pitch:.22})],
  boulders:{count:120,size:3.5,albedo:[[.1,.09,.078],[.12,.108,.094],[.085,.078,.07]],x:[-900,1300],band:[-12,10]}}),
 palette:{real:{paint:{grass:[0x8a7c50,.6],park:[0x86784e,.6],residential:[0x86764e,.5],farm:[0x9a8a5a,.55],scrub:[0x7a6e48,.55],wood:[0x5a5a36,.45],sand:[0xd8c8a4,.9],beach:[0xd8c8a4,.9],paved:[0x8a8478,.85],road:[0x8a7a5e,.9],water:[0x3a6f86,.8],wetland:[0x5a6a44,.6]},
   walls:[0xb08a64,0x9a7656,0xc4a47c,0x8a6a4c],roofs:[...thatchRoofs,0x8a8a86],flatRoof:0x8a8880},
  toon:{paint:{grass:[0xd8c060,1],scrub:[0xb8b050,1],sand:[0xffe8a8,1],beach:[0xffe8a8,1],road:[0xc8a878,1]},walls:[0xffd8a0,0xe8b880],roofs:[0xe0a040,0xc8903a],flatRoof:0xe8e4d8}},
 plant(kind,y,slope,r){
  if(slope>.8)return null;
  // Sparse: lontar (fan) palms and thorn scrub over dry grass, a few tamarind and kapok.
  if(kind==='wood')return r()<.45?(r()<.4?['palm',9+r()*8,1]:['broadleaf',6+r()*6,1.3+r()*.5]):null;
  const v=r();return v<.035?['palm',8+r()*9,1]:v<.06&&y>3?['broadleaf',5+r()*5,1.4+r()*.6]:v<.3?['shrub',.8+r()*1.2,1.3+r()*1.2]:null;
 },
 strand:{step:4,x:[-900,1500],plants:r=>r()<.35?[{sp:'shrub',h:.7+r()*.8,w:1.4+r()*.8,back:2+r()*6}]:r()<.12?[{sp:'palm',h:9+r()*8,w:1,back:4+r()*8}]:[]},
 cards:{broadleaf:'broadleaf',shrub:'scrub'},
 tints:{palm:[0x7a7c56,0x6e7250],broadleaf:[0x6a7448,0x5e6a42],shrub:[0x8a8458,0x7c7a52,0x969060],mound:[0x7c7a52],pandanus:[0x7a7c56],ironwood:[0x8a8a72],sycamore:[0x6a7448]},
 ez:{broadleaf:'monkeypod',shrub:'scrub'},
 grown:{broadleaf:'tree',palm:'palm'},
 impostor:{broadleaf:['tree',2],palm:['palm',1]},
};
/** Skeleton Bay (Namib coast): bare sand, dune after dune; nothing grows and nobody lives there. */
const skeletonBay:CoastFeatureProfile={
 seed:2294,spacing:8,
 palette:{real:{paint:{sand:[0xd8bc94,.0]},walls:[0xe8e0d0],roofs:[0x8a8a86],flatRoof:0x8a8880},toon:{paint:{},walls:[0xffffff],roofs:[0x8a8a86],flatRoof:0xe8e4d8}},
 plant:()=>null,mappedTree:'shrub',
 houses:{styles:[{...PH.plaster,roof:'corrugated_iron_02',roofScale:2.2,pitch:0,door}],pick:()=>0,height:()=>3.4,lanai:()=>false,maxArea:1500},
 cards:{broadleaf:'broadleaf',shrub:'scrub'},tints:{},toon:{},ez:{},grown:{},impostor:{},
};
export const FEATURE_PROFILES:Record<FeatureProfile,CoastFeatureProfile>={pipeline,waimea,lowers,duranbah,teahupoo,jbay,snapper,cloudbreak,temae,hts,macaronis,'g-land':gland,nias,'desert-point':desertPoint,'skeleton-bay':skeletonBay,beran,angourie};
