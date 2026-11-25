import type {BmRow} from './brush-menu';

/** Everything in the game that came from someone else, and the terms it came under: the pause menu's Credits tab
 * (user, 24 Nov 2026, ahead of selling the game). Several of these licences ask for exactly this notice: the MIT
 * and OFL copyright lines, OpenStreetMap's and Copernicus's attribution. The full licence texts ship beside the
 * sources (THIRD_PARTY_NOTICES/, src/vendor/, public/assets/…): add a line here whenever one is added there. */
export interface Credit {name:string;/** Who made it. */by:string;/** The terms, as the row's value. */licence:string;/** What the game uses it for. */use:string}
export interface CreditGroup {title:string;note?:string;credits:readonly Credit[]}
const MIT='MIT',OFL='SIL OFL 1.1',CC0='CC0';
export const GAME_CREDITS:readonly CreditGroup[]=[
 {title:'The Game',credits:[
  {name:'Punkworks Engineering',by:'© 2026 Punkworks Engineering',licence:'All rights reserved',use:'Game design, surfing, artwork, animation and voices.'},
 ]},
 {title:'Engine',credits:[
  {name:'three.js',by:'© 2010-2026 three.js authors',licence:MIT,use:'The 3D engine the whole game is drawn with.'},
  {name:'EZ-Tree',by:'© 2024 Daniel Greenheck',licence:MIT,use:'The trees along the coasts.'},
 ]},
 {title:'Water & Weather',note:'Techniques studied and rebuilt for this game, with thanks to their authors.',credits:[
  {name:'Kelingking',by:'© 2026 Samnang Aing',licence:MIT,use:'Coastal water and vegetation techniques.'},
  {name:'ShoreBreak',by:'© 2026 Christopher Canavan',licence:MIT,use:'The breaking wave’s profile and its foam noise.'},
  {name:'ocean-simulation',by:'© 2026 Techartist',licence:MIT,use:'Spectral waves, coastal wave travel, carried foam and caustics.'},
  {name:'Clearwater',by:'© 2026 Lumaris',licence:MIT,use:'Small-wave detail, sun glitter, caustics and underwater light.'},
  {name:'NAGI ocean sim',by:'© 2026 NAGI contributors',licence:MIT,use:'The open-ocean swell of water model D.'},
  {name:'web-ocean',by:'© 2026 Maksymilian Dendura',licence:MIT,use:'The sea and sky of water model E.'},
  {name:'Open Water',by:'© 2026 Leonxlnx',licence:MIT,use:'Rain on the water.'},
  {name:'napali',by:'© 2026 Leon Lin',licence:MIT,use:'The erosion flutes on the mountains.'},
  {name:'Ultra-Water',by:'© 2026 Humpalumps',licence:MIT,use:'Impact ripple rings and the graphics benchmark.'},
  {name:'ABYSSAL',by:'© 2026 Davi (Token-Gremlin)',licence:MIT,use:'Lightning, cloud shadows, sharpening and automatic quality.'},
  {name:'Solstice',by:'SamG-Coder',licence:MIT,use:'Flowing froth, distance thinning of forests, compressed textures and upscaling.'},
 ]},
 {title:'Maps & Terrain',credits:[
  {name:'OpenStreetMap',by:'© OpenStreetMap contributors',licence:'ODbL 1.0',use:'Roads, buildings, coastlines and land cover at every break. openstreetmap.org/copyright'},
  {name:'Copernicus Sentinel-2',by:'European Union / ESA',licence:'Open data',use:'Contains modified Copernicus Sentinel data 2021-2026: the reef depths and the base of the map plates.'},
  {name:'Copernicus DEM GLO-30',by:'© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018',licence:'Copernicus',use:'Teahupoʻo’s mountains. Provided under COPERNICUS by the European Union and ESA; all rights reserved.'},
  {name:'Terrain Tiles',by:'Mapzen, on AWS Open Data',licence:'Open data',use:'The height of the land behind each break. Built from SRTM (NASA, USGS), GMTED2010 (USGS), ETOPO1 (NOAA) and national surveys.'},
  {name:'The National Map',by:'U.S. Geological Survey',licence:'Public domain',use:'Orthoimagery under the Hawaiian and Californian map plates.'},
 ]},
 {title:'Models & Textures',credits:[
  {name:'Universal Base Characters',by:'Quaternius',licence:CC0,use:'The base bodies and hair of the surfers and the beach crowd. quaternius.com'},
  {name:'Monkey',by:'tomk, OpenGameArt',licence:CC0,use:'The monkeys.'},
  {name:'Poly Haven',by:'polyhaven.com',licence:CC0,use:'Ground textures and rocks.'},
 ]},
 {title:'Typefaces',credits:[
  {name:'Michroma',by:'© 2011 The Michroma Project Authors',licence:OFL,use:'Menu lettering.'},
  {name:'Zen Kaku Gothic New',by:'© 2022 The Zen Kaku Gothic Project Authors',licence:OFL,use:'Menu lettering.'},
  {name:'Caveat',by:'© 2014 The Caveat Project Authors',licence:OFL,use:'The brush-painted page titles.'},
  {name:'Montserrat',by:'© 2011 The Montserrat Project Authors',licence:OFL,use:'The settings pages.'},
  {name:'Barlow',by:'© 2017 The Barlow Project Authors',licence:OFL,use:'The collectible letters.'},
  {name:'Kanit',by:'© 2020 The Kanit Project Authors',licence:OFL,use:'The letters of the PUNX logo.'},
 ]},
];
/** The credits as a tab's rows: each one can be highlighted (so a pad scrolls the list), with what it is used for in
 * the help line. */
export function creditRows():BmRow[]{
 return GAME_CREDITS.flatMap((group,g)=>[
  {kind:'section',label:group.title} satisfies BmRow,
  ...(group.note?[{kind:'note',text:group.note} satisfies BmRow]:[]),
  ...group.credits.map((c,i)=>({kind:'action',id:`pause-credit-${g}-${i}`,label:c.name,sub:c.by,value:c.licence,mark:'',help:c.use,run:()=>{}}) satisfies BmRow),
 ]);
}
