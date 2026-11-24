import type {BreakSection} from './break-profile';

/** First-pass game pacing and scenic proportions, not measured bathymetry.
 * Observed identity / sources: design/TEN-BREAKS-REFERENCES.md. */
export const INITIAL_BREAK_IDS=['skeleton-bay','g-land','nias','temae','sunset','pipeline','waimea','duranbah','lowers','macaronis','beran','angourie'] as const;
export type InitialBreakId=typeof INITIAL_BREAK_IDS[number];
export const isInitialBreak=(id:unknown):id is InitialBreakId=>typeof id==='string'&&(INITIAL_BREAK_IDS as readonly string[]).includes(id);
export interface InitialSection {at:number;shape:BreakSection;cue?:'barrel'|'air'}
export interface InitialBreak {
 /** A-frame peak: the wave also peels the other way, and the surfer picks a shoulder. */
 aFrame?:boolean;
 name:string;region:string;country:string;hand:1|-1;archetype:'point'|'reef'|'beach'|'slab';substrate:'sand'|'rock'|'boulder'|'coral';
 /** Seaward bank depth in metres, when it differs from the substrate default. */
 bankDepth?:number;
 /** Wave x up the line of which the reef ends: its edge sweeps in toward the beach, deep water beyond
  * (no shelf stretching on up the line where nobody surfs). */
 reefEnd?:number;
 /** The reef shoals down the line: from `from` of the ride on, its flat sits only `depth` m down (to ~0.3 m
  * deeper), its coral paler: the light aqua water of a Pacific reef going super shallow. Keep it below the
  * trough's draw-down (reef-draw.ts: ~1.1 m under a 4 m wave at Temae). */
 shoal?:{from:number;depth:number;
  /** The inside: from `from` of the ride the flat rises to `depth` m and runs `out` m further seaward, under
   * the wave itself (the trough draws over coral, reef-draw.ts keeping 0.8 m of water on it). */
  inside?:{from:number;depth:number;out:number}};
 /** A ledge at the takeoff: over the first `to` of the ride the reef's flat sits only `depth` m down, rising off deep
  * water in a sharp step (its outer edge drops away within ~25 m, not the usual ~60): the set jacks onto it
  * (Angourie's Ledge, the user: "going from 5-6m to .3m deep over the first reef"). Keep `depth` above the draw-down's
  * film (reef-draw.ts reefDrawSeabedCap): a flat right at the surface stops the trough sucking off it. */
 ledge?:{to:number;depth:number};
 /** The reef's flat under the ride (m down), when it differs from 2.8 (Nias's deeper, so its freight train draws
  * further below sea level and still over water: reef-draw.ts). */
 flat?:number;
 /** Deep water under the ride up to `to` of it and from `from` on: the reef there drops away to `depth` m, before and
  * after (Nias: the paddle-in out of deep water, then the bay's channel the wave fizzles out into). */
 deep?:{to:number;from:number;depth:readonly [number,number]};
 /** Share of a rock or boulder bed that is bare rock rather than sand between it (default .58). */
 rockCover?:number;
 /** A performance wave: walls for turns and airs that rarely barrel (Lowers). Its sections soften the wave as well
  * as strengthen it (wave.ts, as a paced break's do), down to this hollow, under the tube (surf-barrel.ts forms one
  * over .15), and this share of the usual throw: the lip pitches short and low over a clean face, no foam spilling
  * down it, and its landing throws up `plume` of the usual impact plume (whitewater.ts). On `coverUp.chance` of its
  * waves, one short hollow section (`shape`, about `length` m) somewhere in `window` (ride progress): a quick cover-up.
  * `white.pour` (wave.ts foamColumn, 0-1): the whitewater pours down the face as soon as the lip lands. */
 performance?:{hollow:number;throw:number;plume:number;white:{pour:number};coverUp:{chance:number;window:readonly [number,number];length:number;shape:readonly [number,number,number,number,number,number,number,number]}};
 length:number;minLength:number;maxLength:number;recommendedHeight:number;intent:string;lon:number;lat:number;offset:[number,number];
 swell:string;description:string;source:string;clarity:number;fog:number;
 coast:{shore:number;curve:number;slope:number;beach:number;hill:number;vegetation:number;palms:number;houses:number;seed:number;sand:number;green:number};
 sections:readonly InitialSection[];
}
const section=(at:number,label:string,values:readonly [number,number,number,number,number,number,number,number],cue?:'barrel'|'air'):InitialSection=>({at,shape:{pace:values[0],height:values[1],wall:values[2],steepness:values[3],projection:values[4],hollow:values[5],pitch:values[6],box:values[7],label},cue});
export const INITIAL_BREAKS:Record<InitialBreakId,InitialBreak>={
 'skeleton-bay':{
  name:'Skeleton Bay',region:'Namibia',country:'Namibia',hand:1,archetype:'point',substrate:'sand',length:910,minLength:390,maxLength:1560,recommendedHeight:3,
  intent:'Pump through racing sand-bottom tubes; use each short opening to reconnect.',lon:14.42,lat:-22.94,offset:[-116,-34],swell:'S–SW groundswell',
  description:'A long desert sandspit, pale wind-shaped dunes and sand-laden brown Atlantic water. Fast left-hand tubes follow the sandbank.',source:'https://www.wavesafari.com/skeleton-bay/',clarity:.12,fog:0x625b36,
  coast:{shore:90,curve:4,slope:.36,beach:60,hill:16,vegetation:0,palms:0,houses:0,seed:1901,sand:0xb9a680,green:0x77745b},
  sections:[section(0,'Sandspit entry · set your line',[1.13,1,.87,.92,1.25,.82,.88,.15]),section(.12,'First sand tube · accelerate',[1.34,1.02,.98,.99,1.47,.99,1,.36],'barrel'),section(.31,'Breathing wall · pump and reconnect',[1.19,.94,.72,.82,.78,.43,.54,.04]),section(.39,'Racing tube · outrun the curtain',[1.42,1.05,1,1,1.53,1,1,.43],'barrel'),section(.62,'Link window · keep speed',[1.24,.97,.76,.86,.88,.52,.62,.1]),section(.69,'Deep sand runner · hold the line',[1.44,1.07,1,1,1.56,1,1,.49],'barrel'),section(.94,'Sandspit runout · release',[1.05,.86,.68,.76,.68,.3,.39,.04])],
 },
 'g-land':{
  name:'G-Land',region:'Java',country:'Indonesia',hand:1,archetype:'reef',substrate:'coral',length:780,minLength:260,maxLength:1170,recommendedHeight:4,
  intent:'Draw turns at Kongs, thread Money Trees, then commit to Speedies.',lon:114.35,lat:-8.73,offset:[-110,-24],swell:'S–SW groundswell',
  description:'Plengkung’s long shallow reef beneath the dense Alas Purwo jungle. Sparse surf-camp roofs sit behind the coral shore.',source:'https://www.surfertoday.com/surfing/g-land-the-magical-indonesian-reef-break',clarity:.78,fog:0x327779,
  coast:{shore:180,curve:20,slope:.44,beach:22,hill:22,vegetation:1,palms:.22,houses:5,seed:1902,sand:0xb4ad85,green:0x23452a},
  sections:[section(0,'Kongs · outside wall',[.82,1.02,.68,.78,.72,.35,.43,.1]),section(.2,'Kongs shoulder · draw a turn',[.91,1,.76,.83,.89,.51,.60,.15],'air'),section(.38,'Money Trees · long reef tube',[1.20,1.05,.98,.98,1.43,.96,1,.58],'barrel'),section(.6,'Launching Pad · set the next line',[1.13,1.13,.91,.96,1.29,.82,.92,.4]),section(.76,'Speedies · drive through',[1.43,1.08,1,1,1.61,1,1,.66],'barrel'),section(.97,'Inside reef · exit clean',[1.02,.88,.74,.80,.74,.4,.48,.13])],
 },
 nias:{
  name:'Nias',region:'Lagundri Bay',country:'Indonesia',hand:-1,archetype:'reef',substrate:'coral',length:364,minLength:160,maxLength:650,recommendedHeight:4,
  // A big fat paddle-in out of deep water, the suck's shelf (suck-shelf.ts), the freight train over a deeper flat, then
  // the bay's deep channel it fizzles out into (the user, Oct 27 2026; break-pacing.ts).
  flat:4.2,deep:{to:.06,from:.8,depth:[8,14]},
  intent:'Commit to the outside ledge and stay high through the concentrated right-hand bowl.',lon:97.74,lat:.58,offset:[-128,-60],swell:'S–SW groundswell',
  description:'Lagundri’s sheltered bay on southern Nias: a concentrated right reef, coconut fringe, village roofs and low green hills.',source:'https://www.surfindonesia.com/nias-surf-spots/lagundri-bay/',clarity:.75,fog:0x267780,
  coast:{shore:160,curve:72,slope:.5,beach:29,hill:74,vegetation:.8,palms:.7,houses:24,seed:1903,sand:0xc5b895,green:0x345334},
  sections:[section(0,'Outside ledge · commit to the drop',[1.02,1.06,.89,.96,1.27,.83,.91,.4]),section(.2,'Main bowl · deep right tube',[1.17,1.13,1,1,1.65,1,1,.78],'barrel'),section(.54,'Almond wall · keep the high line',[1.15,1.02,.94,.94,1.34,.89,.94,.31],'barrel'),section(.8,'Bay shoulder · power turn',[.87,.94,.65,.74,.65,.3,.37,.06]),section(.96,'Inside finish · release',[.94,.84,.73,.82,.82,.4,.48,.08],'air')],
 },
 temae:{
  // Taking off at the tip of the point for a longer ride down the length of Temae beach (user, Oct 2026; was 338 m).
  name:'Temae',region:'Moorea',country:'French Polynesia',hand:-1,archetype:'reef',substrate:'coral',length:520,minLength:150,maxLength:832,recommendedHeight:3,
  // The reef ends just up the line of the takeoff at the point, deep water beyond (user, Oct 2026: the
  // shelf ran on ~450 m up the line to a straight cut, a fake-looking A-frame of reef).
  reefEnd:-10,
  // Super shallow across the last half of the wave, the light aqua water of the photos (user, Oct 2026).
  // The last quarter very shallow, the wave standing on the coral (user, Oct 2026: "feels way too deep").
  shoal:{from:.5,depth:1.6,inside:{from:.75,depth:.95,out:110}},
  intent:'A compact right reef: make the ledge, tuck into the sprint, then find the exit.',lon:210.24,lat:-17.49,offset:[70,-26],swell:'S–SE swell · provisional tuning',
  description:'White coral shore, exposed reef flats and coastal trees. A distant Tahiti silhouette sits across the channel, as in the supplied photographs.',source:'https://www.youtube.com/watch?v=Bf43ycNWaKE',clarity:.95,fog:0x337c8d,
  coast:{shore:220,curve:12,slope:.48,beach:35,hill:18,vegetation:.55,palms:.18,houses:3,seed:1904,sand:0xd4cfb3,green:0x3e5633},
  // Refracting (user, Oct 2026: "start more open and then square up"): an open face off the point that
  // wraps in and squares up to the beach, the peel quickening down the line (the crest's angle to the reef
  // is the wave's speed against the peel's), the inside section racing and barrelling just off the sand.
  sections:[section(0,'Temae ledge · open face off the point',[.86,1.02,.90,.96,1.30,.86,.92,.42]),section(.22,'Hollow reef sprint · tuck and drive',[1.02,1.07,1,1,1.58,1,1,.66],'barrel'),section(.51,'Reef shoulder · wrapping in',[1.14,.96,.76,.85,.92,.52,.6,.18]),section(.69,'Inside pocket · squaring up',[1.42,1.04,1,1,1.6,1.02,1.04,.7],'barrel'),section(.94,'Inside close-out · on the sand',[1.6,.9,.78,.9,1.05,.55,.68,.2])],
 },
 sunset:{
  // Real-sized (user, Nov 2026: "have a go at making Sunset match reality"): ~240 m from the peak to the channel, as the
  // guides' 200+ yards (it was 520, a ~100 s ride; break-pacing.ts pace and travel make it ~27 s).
  name:'Sunset Beach',region:'Oʻahu',country:'Hawaiʻi',hand:-1,archetype:'reef',substrate:'coral',bankDepth:30,length:240,minLength:120,maxLength:400,recommendedHeight:5,
  // The reef ends just up the line of the outside peak, deep ocean beyond: with the NW swell (real-coast.ts) the
  // line up the line of the takeoff runs out to sea, away from the coast, where Sunset has no reef.
  reefEnd:-40,
  intent:'Read the outside peak, draw powerful turns and prepare for the inside bowl.',lon:202.96,lat:21.68,offset:[54,-64],swell:'NW groundswell',
  description:'A broad North Shore reef with a shifting outside peak and powerful inside bowl. Golden sand, coastal homes, palms and an inland ridge.',source:'https://www.surfline.com/surf-report/sunset-beach/5842041f4e65fad6a770888d/spot-guide',clarity:.55,fog:0x377c88,
  coast:{shore:210,curve:28,slope:.54,beach:52,hill:76,vegetation:.7,palms:.48,houses:22,seed:1905,sand:0xc5ad7d,green:0x465d39},
  sections:[section(0,'West peak · committed outside drop',[.98,1.22,.8,.91,.91,.47,.60,.17]),section(.23,'Outside wall · power and flow',[.85,1.13,.65,.77,.67,.27,.37,.05]),section(.51,'Wrapping shoulder · line up the bowl',[1.04,1.07,.78,.88,.97,.59,.68,.16]),section(.73,'Inside bowl · thick right barrel',[1.27,1.2,.99,1,1.54,.97,1,.63],'barrel'),section(.96,'Inside release · finish the wall',[1.04,.91,.74,.83,.83,.42,.49,.13])],
 },
 pipeline:{
  name:'Pipeline',region:'Oʻahu',country:'Hawaiʻi',hand:1,archetype:'slab',substrate:'coral',bankDepth:30,length:140,minLength:130,maxLength:520,recommendedHeight:5,
  intent:'A steep left drop into a deep reef barrel. Commit early and time the short exit.',lon:202.95,lat:21.665,offset:[-142,-22],swell:'W–NW groundswell',
  description:'The concentrated left at ʻEhukai: shallow lava reef, a close golden beach and a low line of palms and North Shore homes. Backdoor is not part of this initial line.',source:'https://www.gohawaii.com/islands/oahu/things-to-do/beaches',clarity:.7,fog:0x2b7685,
  coast:{shore:104,curve:9,slope:.48,beach:47,hill:42,vegetation:.68,palms:.55,houses:18,seed:1906,sand:0xcab180,green:0x3d5535},
  sections:[section(0,'First reef ledge · commit',[1.02,1.04,.95,1,1.48,.95,1,.62]),section(.18,'Pipeline bowl · deep left tube',[1.18,1.16,1,1,1.79,1,1,.88],'barrel'),section(.58,'Reef cylinder · hold your line',[1.24,1.06,.98,1,1.62,.98,1,.66],'barrel'),section(.88,'Short exit · punch out',[1.02,.95,.79,.86,.94,.58,.67,.18]),section(.99,'Beachward finish',[1.08,.86,.80,.88,1.03,.56,.68,.18])],
 },
 waimea:{
  name:'Waimea Bay',region:'Oʻahu',country:'Hawaiʻi',hand:-1,archetype:'reef',substrate:'coral',bankDepth:30,length:416,minLength:200,maxLength:728,recommendedHeight:6,
  intent:'Make the big outside drop, carry speed across the open shoulder and respect the inside.',lon:202.97,lat:21.64,offset:[-84,44],swell:'NW–N groundswell',
  description:'A broad crescent beach enclosed by rocky headlands and the green Waimea valley. The outside right is a big-wave drop and open-face ride, not a continuous tube.',source:'https://www.gohawaii.com/islands/oahu/things-to-do/beaches',clarity:.35,fog:0x436f78,
  coast:{shore:265,curve:110,slope:.59,beach:70,hill:130,vegetation:.78,palms:.15,houses:4,seed:1907,sand:0xbfa478,green:0x435938},
  sections:[section(0,'Outside Waimea · big committed drop',[1.02,1.45,.82,.94,.93,.35,.52,.12]),section(.22,'Open mountain · settle the board',[1.07,1.36,.74,.84,.75,.2,.3,.02]),section(.51,'Bay shoulder · speed and power',[.95,1.20,.62,.73,.61,.16,.24,0]),section(.78,'Inside bowl · hold the edge',[1.18,1.05,.91,.95,1.18,.74,.88,.35],'barrel'),section(.97,'Bay runout · ride it clear',[1,.92,.68,.80,.74,.3,.4,.08])],
 },
 duranbah:{
  aFrame:true,
  // Longer than the real banks so each shoulder of the A-frame is a full ride (~90 s).
  name:'Duranbah (Dbah)',region:'Tweed Heads',country:'Australia',hand:-1,archetype:'beach',substrate:'sand',length:390,minLength:130,maxLength:520,recommendedHeight:2,
  intent:'Pick the left or right off the sandbank peak, hit the lip and land back on the face.',lon:153.551,lat:-28.166,offset:[62,74],swell:'E–SE swell',
  description:'Short, punchy sandbanks between Point Danger and the Tweed River breakwall. The peak is an A-frame over a sand bank: go left or right.',source:'https://www.surfline.com/surf-report/duranbah/5842041f4e65fad6a7708c11/spot-guide',clarity:.2,fog:0x478c93,
  coast:{shore:115,curve:38,slope:.57,beach:46,hill:35,vegetation:.43,palms:.06,houses:8,seed:1908,sand:0xcbb588,green:0x53633f},
  sections:[section(0,'Dbah wedge · build speed',[.85,.98,.76,.88,.92,.57,.66,.1]),section(.20,'Sandbank pocket · quick tube',[1.02,1,.91,.96,1.22,.82,.93,.24],'barrel'),section(.39,'Open face · release the rail',[.74,.89,.52,.65,.51,.15,.21,0]),section(.62,'Air section · attack the lip',[.91,1,.77,.88,.98,.4,.56,.1],'air'),section(.79,'Landing wall · reconnect',[.78,.87,.58,.7,.6,.22,.29,.03]),section(.97,'Inside lip · final hit',[1.05,.95,.84,.92,1.10,.57,.71,.13],'air')],
 },
 // A performance wave (user, Oct 2026: "trestles doesnt barrel its a high performance, turn and air wave but is
 // rarely hollow enough to get barrelled"): its walls stay under the tube, one wave in eight has a quick cover-up.
 lowers:{
  aFrame:true,performance:{hollow:.06,throw:.32,plume:.55,white:{pour:1},coverUp:{chance:.125,window:[.3,.8],length:24,shape:[.95,1.02,.86,.9,.92,.48,.7,.08]}},
  name:'Lower Trestles',region:'California',country:'United States',hand:-1,archetype:'beach',substrate:'boulder',length:416,minLength:180,maxLength:728,recommendedHeight:3,
  intent:'Pick the left or right off the peak, build speed, link rail turns and release off the lip.',lon:242.411,lat:33.381,offset:[-123,47],swell:'S–SW groundswell',
  description:'A cobblestone and sand bank with an A-frame peak and repeatable performance walls both ways. Low coastal bluffs, dry scrub and the railway bridge frame the shore.',source:'https://content.govdelivery.com/accounts/CNRA/bulletins/422522e',clarity:.22,fog:0x69888b,
  coast:{shore:126,curve:26,slope:.55,beach:30,hill:31,vegetation:.25,palms:0,houses:0,seed:1909,sand:0xa89b7d,green:0x797b4c},
  // (Walls under the tube (performance.hollow) with a short throw: the lip pitches a small curl, too tight to ride in.)
  sections:[section(0,'Lowers peak · find the rhythm',[.84,.98,.66,.76,.41,.1,.35,0]),section(.24,'Performance wall · rail to rail',[.78,1,.66,.75,.38,.08,.32,0]),section(.41,'First lip · hit it or release',[.93,1.02,.76,.84,.46,.12,.48,0],'air'),section(.58,'Open shoulder · connect the turns',[.75,.95,.55,.68,.34,.06,.24,0]),section(.76,'Rippable wall · build again',[.83,.98,.68,.78,.41,.1,.34,0]),section(.96,'Inside ramp · finish in the air',[.98,1,.81,.88,.49,.12,.58,0],'air')],
 },
 macaronis:{
  name:'Macaronis',region:'Mentawai',country:'Indonesia',hand:1,archetype:'reef',substrate:'coral',length:416,minLength:180,maxLength:728,recommendedHeight:3,
  intent:'Thread the opening tube, then link the repeatable left-hand performance wall.',lon:99.996,lat:-2.788,offset:[50,40],swell:'S–SW groundswell',
  description:'A compact, consistent left over flat coral beside low palm-covered islands, a sheltered lagoon and sparse surf-camp buildings.',source:'https://www.macaronisresort.com/surf/',clarity:.92,fog:0x267e85,
  coast:{shore:166,curve:52,slope:.46,beach:25,hill:14,vegetation:.8,palms:.9,houses:7,seed:1910,sand:0xc1b997,green:0x335634},
  sections:[section(0,'Macas takeoff · set up the tube',[.94,1,.87,.92,1.19,.81,.9,.35]),section(.16,'Opening tube · hold the pocket',[1.10,1.03,.96,.97,1.42,.95,.99,.52],'barrel'),section(.37,'Mechanical wall · rail and flow',[.78,.97,.58,.7,.59,.23,.30,.04]),section(.57,'Lip section · project',[.96,1.02,.78,.87,.95,.44,.58,.12],'air'),section(.74,'Workable wall · link another turn',[.80,.95,.63,.75,.69,.29,.39,.07]),section(.96,'Inside ramp · finish clean',[1.02,.97,.83,.91,1.09,.53,.66,.2],'air')],
 },
 // Beran Island (user, Oct 2026: "a right hander in Micronesia ... natural selection did their season 1 surf tour
 // there"). The resort islet on Ailinglaplap Atoll's north rim (OSM "Berangu", 7.473N 168.682E); the right comes
 // out of the deep reef pass at the rim's corner and peels west along it, ~300 m off the islet (Sentinel-2,
 // 2021-12-30). "Drawing like Teahupoo and running like Kirra" (Soli Bailey, 2025): thick, square, double
 // sections, a long way down a shallow reef. Sections as authored; break-pacing.ts paces each wave.
 beran:{
  name:'Beran Island',region:'Ailinglaplap',country:'Marshall Islands',hand:-1,archetype:'reef',substrate:'coral',length:600,minLength:240,maxLength:900,recommendedHeight:5,
  intent:'Out of the pass it stands up thick and square: draw like Teahupoʻo, then run the tube down the reef like Kirra.',lon:168.684,lat:7.476,offset:[52,-38],swell:'N–NE groundswell, trade winds',
  description:'A private 45-acre islet of coconut palms on the north rim of Ailinglaplap Atoll: a heavy right out of a deep reef pass, running down the shallow rim, a wide reef flat and a calm lagoon behind. Natural Selection Surf’s first season stop (2025).',source:'https://www.beranisland.com/',clarity:.96,fog:0x2b6c93,
  coast:{shore:270,curve:18,slope:.5,beach:22,hill:4,vegetation:.9,palms:1,houses:6,seed:1911,sand:0xe9e2cf,green:0x2c4f26},
  sections:[section(0,'The pass · out of deep water it stands up square',[1.12,1.2,1,1,1.75,.98,1,.8],'barrel'),section(.14,'Running like Kirra · the long tube in front of the island',[1.38,1.1,1,1,1.6,1,1,.6],'barrel'),section(.5,'Double-section · a second barrel stacks up',[1.2,1.3,1,1,1.85,1,1,.75],'barrel'),section(.72,'Down the reef · it keeps running over shallow coral',[1.32,1,.95,.97,1.35,.9,.95,.4],'barrel'),section(.96,'Inside · it closes down on the flat',[1.4,.95,.85,.9,1.1,.6,.75,.2])],
 },
 // Angourie Point (user, Oct 2026: "my home break and a top 20 wave world wide"). Yaegl Country, 5 km south of
 // Yamba on the NSW north coast; Australia's second National Surfing Reserve (2007), Nat Young's break, Morning of
 // the Earth's coast. A right over boulders: east-to-south-east swell wraps the north-east corner of the point's rock
 // outcrop (a grassy platform on a sand neck) and peels west-north-west (288 deg) along the boulder shelf off its
 // north side to Angourie Point Beach, then on up the rocks past the Blue and Green Pools (NSW imagery; the user's
 // aerial), from the ledge at the very tip (user: "run moreso from the tip down ... 'the ledge' section at the very tip"). Steep and hollow on east swells, a fatter, more sloping wall on big south swells; offshore in a
 // south-westerly. Sections as authored; break-pacing.ts paces each wave.
 angourie:{
  // Deep water off and past the tip of the point (the user: "water off the end of the tip of the headland is quite
  // deep irl"): the reef ends just up the line of the takeoff and the bank stands out of 14 m. The Ledge: the first
  // reef rises off it to ~1 m (0.3 m at low tide in life; the game's draw-down needs some water over it).
  // (Its rock: dark weathered rock with sand pockets; the pale river cobbles of Lowers' bed lit the Ledge up like a flat.)
  // Behind the Ledge's strip the boulder shelf sits ~5.5 m down all along (the user: 5-6 m outside the Ledge): shallower, the water model's surf-stirred sand
  // (under ~3 m) turned the whole lineup a milky turquoise flat, and the Ledge across the whole flat made a pale tongue
  // of shallow water off the tip.
  reefEnd:0,bankDepth:14,ledge:{to:.12,depth:1},rockCover:.9,shoal:{from:-.12,depth:5.5},
  name:'Angourie Point',region:'Yamba',country:'Australia',hand:-1,archetype:'point',substrate:'rock',length:430,minLength:160,maxLength:700,recommendedHeight:3,
  intent:'Take off on the ledge at the tip, race round the corner and along the boulders, then draw your turns to the beach.',lon:153.369,lat:-29.483,offset:[68,-58],swell:'E–SE groundswell, SW offshore',
  description:'A rock outcrop on a sand neck at the tip of Yuraygir National Park: a powerful right grinding over a boulder shelf, deep navy water off the point, emerald over the sand in the bay, coastal heath, Angourie village and the Blue and Green Pools behind. Australia’s second National Surfing Reserve (2007).',source:'https://www.surfingreserves.org/angourie/',clarity:.62,fog:0x2f6f86,
  coast:{shore:150,curve:16,slope:.5,beach:26,hill:60,vegetation:.85,palms:0,houses:10,seed:1912,sand:0xdcc9a0,green:0x2f4a2c},
  sections:[section(0,'The Ledge · it jacks into a huge takeoff barrel',[1.08,1.45,1,1,2.1,1,1,.85],'barrel'),section(.12,'The corner · it wraps and races along the boulders',[1.3,1.06,1,1,1.6,1,1,.5],'barrel'),section(.186,'The fat · it backs off, pump and carve',[.7,.86,.5,.6,.5,.14,.24,0]),section(.326,'The second bowl · it jacks and sucks dry',[1.25,1.35,1,1,1.9,1,1,.72],'barrel'),section(.512,'The run · fast, hit the wedges',[1.4,1.08,.96,.98,1.05,.55,.8,.15],'air'),section(.7,'The bowl · hit your turns',[.9,1.06,.8,.85,.72,.28,.5,0]),section(.786,'The ramp · launch an air',[1.3,1.14,.92,.95,.95,.5,.75,.1],'air'),section(.907,'Point Beach closeout · hit it for a closeout trick',[1,1.15,1,1,1.2,.7,.9,.3],'air')],
 },
};

/** A performance wave's settings (InitialBreak.performance), if the break is one. */
export const performanceWave=(id:unknown)=>isInitialBreak(id)?INITIAL_BREAKS[id].performance:undefined;
/** Smooth section transitions, with correlated seed variation applied by sampleBreak. */
export function sampleInitialBreak(id:InitialBreakId,progress:number):BreakSection{
 const list=INITIAL_BREAKS[id].sections;
 let index=0;while(index<list.length-1&&progress>=list[index+1].at)index++;
 const a=list[index],b=list[Math.min(index+1,list.length-1)];
 const blendStart=Math.max(a.at,b.at-.085),t=Math.max(0,Math.min(1,(progress-blendStart)/Math.max(.001,b.at-blendStart))),ease=t*t*(3-2*t);
 const result={...a.shape};
 for(const key of ['pace','height','wall','steepness','projection','hollow','pitch','box'] as const)result[key]=a.shape[key]+(b.shape[key]-a.shape[key])*ease;
 result.label=ease>.5?b.shape.label:a.shape.label;return result;
}
export const initialBreakRecord=<T>(make:(id:InitialBreakId,data:InitialBreak)=>T)=>Object.fromEntries(INITIAL_BREAK_IDS.map(id=>[id,make(id,INITIAL_BREAKS[id])])) as Record<InitialBreakId,T>;
