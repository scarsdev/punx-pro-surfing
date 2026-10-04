import type {HouseStyle} from './coast-buildings';
import type {EzSpecies} from './ez-forest';
import type {GrownSpecies} from './kelingking-plants';
import type {CoastStyle,Kind} from './coast-features';

/**
 * What each location's beach scene is made of (coast-features.ts builds it from
 * the OpenStreetMap layout): the land-cover paint, the houses on the real
 * footprints, what grows where, the plants along the top of the sand, the
 * rocks at the waterline and anything particular to the place.
 */
export type Species='palm'|'ironwood'|'broadleaf'|'shrub'|'mound'|'sycamore'|'pandanus'|'pine'|'grass';
export type FeatureProfile='pipeline'|'lowers'|'teahupoo'|'jbay'|'snapper';
export interface Palette {paint:Partial<Record<Kind,[number,number]>>;walls:number[];roofs:number[];flatRoof:number}
/** Species, height (m) and width factor for a candidate spot (land-cover kind, ground height, slope, inland of the game shoreline), or null. */
export type PlantRule=(kind:Kind,y:number,slope:number,r:()=>number,inland:number,sandTop:number)=>[Species,number,number]|null;
export interface StrandPlant {sp:Species;h:number;w:number;/** metres back from the top of the sand */back:number}
type CardKind='broadleaf'|'monkeypod'|'sycamore'|'ironwood'|'shrub'|'scrub'|'naupaka';
export interface CoastFeatureProfile {
 seed:number;
 palette:Record<CoastStyle,Palette>;
 /** Planting grid spacing (m). */
 spacing:number;
 plant:PlantRule;
 /** The strip along the top of the sand: the plants of one step, every `step` m along x. */
 strand?:{step:number;x:[number,number];plants:(r:()=>number)=>StrandPlant[]};
 /** What the trees mapped in OpenStreetMap are. */
 mappedTree:Species;
 houses:{styles:HouseStyle[];
  /** Which style a house of this height takes (r: 0..1, stable per house). */
  pick:(h:number,r:number)=>number;
  height:(r:()=>number,inland:number,osmHeight:number)=>number;
  /** A deck or balconies on the side facing the sea. */
  lanai:(inland:number,h:number)=>boolean;
  /** Footprints bigger than this (m²) are drawn as plain blocks. */
  maxArea:number};
 /** Leaf-card shapes far off. */
 cards:{broadleaf:CardKind;shrub:CardKind};
 /** Leaf-card tints (real style) and colours (toon style). */
 tints:Partial<Record<Species,number[]>>;
 toon:Partial<Record<Species,number[]>>;
 /** Near trees grown with ez-tree, near plants grown with the Kelingking growers, far ones as their impostors ([species, variants]). */
 ez:Partial<Record<Species,EzSpecies>>;
 grown:Partial<Record<Species,GrownSpecies>>;
 impostor:Partial<Record<Species,[GrownSpecies,number]>>;
 /** Scanned boulders at the waterline: count, size (m), surface albedos (linear rgb), x range, band across the shoreline (m, + inland). */
 boulders?:{count:number;size:number;albedo:[number,number,number][];x:[number,number];band:[number,number]};
 cobbles?:boolean;
 lifeguard?:{color:number;x:number;inland:number};
 train?:boolean;
 /** Paint mapped sand and beach only this far behind the game shoreline (m). */
 beachClip?:number;
}

const PH={
 plaster:{wall:'painted_plaster_wall',wallScale:3},
 planks:{wall:'weathered_plank_siding',wallScale:1.57},
} as const;
const door='wooden_panels';

/** Pipeline ('Ehukai): North Shore homes on the beachfront, a naupaka hedge with
 * coconut palms, hala and ironwoods over it, monkeypods inland, lava boulders. */
const pipeline:CoastFeatureProfile={
 seed:1906,spacing:6.5,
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

/** Lower Trestles: Camp Pendleton coastal sage scrub, sycamores in the creek, San
 * Clemente's stucco under clay tile, the cobble beach and the coastal railway. */
const lowers:CoastFeatureProfile={
 seed:1909,spacing:5,
 palette:{
  real:{paint:{grass:[0x9a9660,.55],park:[0x88904e,.55],residential:[0x8c8662,.4],farm:[0xa09868,.5],scrub:[0x7b7b55,.45],wood:[0x5a6a3c,.35],sand:[0xcdbc95,.9],beach:[0xb3a78a,.9],paved:[0x9b988f,.85],road:[0x55534f,.92],rail:[0x6c6255,.9],water:[0x4a7a86,.8],wetland:[0x6a7a50,.6]},
   walls:[0xffffff,0xfff8ec,0xfff0dc,0xfffaf0,0xf4ecdc,0xece4d8],roofs:[0xffffff,0xf0e0d8,0xffe8d0,0xe8e8e8],flatRoof:0x9a968c},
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
 palette:{
  real:{paint:{grass:[0x7c8250,.5],park:[0x6e7a46,.55],residential:[0x7a7c58,.4],farm:[0x8e8a5c,.5],scrub:[0x5f6a40,.45],wood:[0x4a5a34,.4],sand:[0xdcc69c,.9],beach:[0xdcc69c,.9],paved:[0x9a978e,.85],road:[0x4e4d4a,.92],water:[0x3a6f86,.8],wetland:[0x5a6a44,.6]},
   walls:[0xf6f4ee,0xeeeae0,0xe6dfcf,0xdcd8cc,0xf2eee4,0xc9c2b2],roofs:[0x3a3c3e,0x4a4c4e,0x5a5c5c,0x2e3032,0x7a6a5a,0x8a8a86],flatRoof:0xb0aca4},
  toon:{paint:{grass:[0xb8d050,1],park:[0x9ad050,1],residential:[0xd8d070,.9],farm:[0xe0c860,.9],scrub:[0x8ab848,1],wood:[0x4a9a48,.9],sand:[0xffe49a,1],beach:[0xffe49a,1],paved:[0xe8e0d0,1],road:[0x4a4e66,1],water:[0x2ad8f0,1],wetland:[0x50c8a0,1]},
   walls:[0xffffff,0xfff8e8,0xf0f0ff,0xfff0d8],roofs:[0x3a4a6a,0x5a6a8a,0xe84a28,0x2e6cff],flatRoof:0xf0e8d8},
 },
 plant(kind,y,slope,r,inland){
  if(slope>.75)return null;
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
 houses:{styles:[{...PH.plaster,roof:'grey_roof_01',roofScale:2.4,pitch:.24,door},{...PH.plaster,roof:'grey_roof_01',roofScale:3,pitch:0,door}],
  pick:(_h,r)=>r<.72?0:1,
  height:(r,inland)=>r()<(inland<200?.65:.45)?6.2:3.4,
  lanai:inland=>inland<220,maxArea:2500},
 cards:{broadleaf:'broadleaf',shrub:'scrub'},
 tints:{palm:[0xd8e0c8],ironwood:[0xe0e4d8],broadleaf:[0x667a52,0x5e7248],shrub:[0xb8bca0,0xa8b092,0xc4c6a8,0x9ca486],mound:[0xb8bca0],sycamore:[0x667a52],pandanus:[0xd8e0c8]},
 toon:{palm:[0xffffff],ironwood:[0x28b868],broadleaf:[0x3aa848,0x48b850],shrub:[0x8ac048,0x9ad050,0x7ab040],mound:[0x9ad050],sycamore:[0x48b850],pandanus:[0x46d850]},
 ez:{broadleaf:'monkeypod',shrub:'scrub',mound:'naupaka'},
 grown:{broadleaf:'tree',palm:'palm'},
 impostor:{broadleaf:['tree',2],palm:['palm',1]},
 boulders:{count:90,size:3.5,albedo:[[.32,.27,.2],[.28,.24,.18],[.36,.31,.24],[.24,.21,.17]],x:[-600,1400],band:[-10,6]},
};

/** Snapper Rocks (Rainbow Bay, Coolangatta): apartment towers and older brick and
 * plaster homes, Norfolk Island pines along the beachfront, casuarinas, pandanus and
 * spinifex on the dune, the basalt of Snapper Rocks, a surf club lifeguard tower. */
const snapper:CoastFeatureProfile={
 seed:2816,spacing:6,
 palette:{
  real:{paint:{grass:[0x5a6c40,.55],park:[0x566a3e,.6],residential:[0x5e6a46,.4],farm:[0x7a8a4a,.5],scrub:[0x52683a,.45],wood:[0x3e5a30,.4],sand:[0xe3cc9e,.9],beach:[0xe3cc9e,.9],paved:[0x9a978e,.85],road:[0x46464a,.92],water:[0x3a6f86,.8],wetland:[0x4f6e48,.6]},
   walls:[0xf2f0ea,0xe8e4da,0xd8d4c8,0xc8bca8,0xb8a48c,0xe0d8c4,0xd0d8dc],roofs:[0x6a6c6e,0x8a8c8c,0x7a4a3a,0x5a5c60,0xa09890],flatRoof:0xc8c4bc},
  toon:{paint:{grass:[0x52d85a,1],park:[0x52d85a,1],residential:[0x6ee070,.9],farm:[0xa8e060,.9],scrub:[0x46c04e,.9],wood:[0x22a050,.8],sand:[0xffe49a,1],beach:[0xffe49a,1],paved:[0xd8d2c6,1],road:[0x4a4e66,1],water:[0x2ad8f0,1],wetland:[0x40c0a0,1]},
   walls:[0xffffff,0xfff0d8,0xe0f0ff,0xffd8c0],roofs:[0x2e6cff,0xe84a28,0x5a6a8a,0xffb000],flatRoof:0xf0f0f0},
 },
 plant(kind,y,slope,r,inland){
  if(slope>.7)return null;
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
 tints:{palm:[0x6a7a4c],ironwood:[0x8e9a82,0x84907a],broadleaf:[0x5a7442,0x4e6a3c],shrub:[0x6a7e52],mound:[0x6a8458],sycamore:[0x5e7650],pandanus:[0x6a7a58],pine:[0x2c4a2a]},
 toon:{palm:[0xffffff],ironwood:[0x1fa860,0x28b868],broadleaf:[0x2ec848,0x46d850],shrub:[0x46d850],mound:[0x5ae060],sycamore:[0x5ae060],pandanus:[0x46d850],pine:[0x1c8a48],grass:[0x9ad048]},
 ez:{broadleaf:'monkeypod',ironwood:'ironwood',shrub:'scrub',pine:'norfolk'},
 grown:{broadleaf:'tree',palm:'palm',pandanus:'pandanus',grass:'grass'},
 impostor:{broadleaf:['tree',2],palm:['palm',1],pandanus:['pandanus',1]},
 boulders:{count:70,size:4.5,albedo:[[.07,.064,.058],[.085,.078,.07],[.06,.056,.052]],x:[-900,200],band:[-12,8]},
 lifeguard:{color:0xd8a020,x:420,inland:30},
};

export const FEATURE_PROFILES:Record<FeatureProfile,CoastFeatureProfile>={pipeline,lowers,teahupoo,jbay,snapper};
