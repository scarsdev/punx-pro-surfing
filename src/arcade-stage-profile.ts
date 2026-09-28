export type ArcadeRegion={kind:'rect';x0:number;y0:number;x1:number;y1:number}|{kind:'ellipse';cx:number;cy:number;rx:number;ry:number};
export type ArcadeStageId='cloudbreak'|'jbay'|'hts'|'teahupoo';
export type ArcadeStageProfile={
 id:ArcadeStageId;
 label:string;
 source:string;
 width:number;
 height:number;
 hand:1|-1;
 cycleSeconds:number;
 waterRegions:readonly ArcadeRegion[];
 airRegions:readonly ArcadeRegion[];
 foliageRegions:readonly ArcadeRegion[];
 rigidRegions:readonly ArcadeRegion[];
 depth:{foregroundStart:number;rigid:number;foliage:number;air:number;water:number};
 qa:{water:string;air:string;foliage:string;static:string};
};

const rect=(x0:number,y0:number,x1:number,y1:number):ArcadeRegion=>({kind:'rect',x0,y0,x1,y1});
const ellipse=(cx:number,cy:number,rx:number,ry:number):ArcadeRegion=>({kind:'ellipse',cx,cy,rx,ry});

/** Authored plates are kept in their supplied aspect ratio and use only local,
 * normalized masks for motion. Rigid regions are deliberately broad where a
 * silhouette contains boats, roofs, mountains, or baked shoreline detail. */
export const ARCADE_STAGE_PROFILES:Record<ArcadeStageId,ArcadeStageProfile>={
 cloudbreak:{
  id:'cloudbreak',label:'Cloudbreak · Fiji',source:'/assets/arcade-stages/cloudbreak.png',width:1670,height:941,hand:1,cycleSeconds:18,
  waterRegions:[rect(0,.285,1,.70),rect(.02,.25,.60,.60)],
  airRegions:[rect(.12,.015,.84,.285)],
  foliageRegions:[rect(0,0,.18,.76),rect(.84,0,1,.85),rect(.60,.11,.99,.34)],
  rigidRegions:[rect(.56,.17,1,.415),rect(0,.61,1,1)],
  depth:{foregroundStart:.61,rigid:.26,foliage:.42,air:-.28,water:0},
  qa:{water:'(.42,.46),(.74,.52)',air:'(.48,.12)',foliage:'(.08,.22),(.91,.18)',static:'(.255,.18),(.72,.29),(.48,.76)'}
 },
 jbay:{
  id:'jbay',label:'J-Bay · South Africa',source:'/assets/arcade-stages/jbay.png',width:1672,height:941,hand:-1,cycleSeconds:18,
  waterRegions:[rect(0,.30,1,.76)],
  airRegions:[rect(.09,.015,.95,.285)],
  foliageRegions:[ellipse(.96,.47,.065,.17)],
  rigidRegions:[ellipse(.055,.292,.040,.040),rect(.45,.25,.90,.59),rect(0,.61,1,1)],
  depth:{foregroundStart:.59,rigid:.32,foliage:.48,air:-.30,water:0},
  qa:{water:'(.26,.49),(.58,.43)',air:'(.40,.14)',foliage:'(.92,.48)',static:'(.055,.292),(.73,.35),(.48,.78)'}
 },
 hts:{
  id:'hts',label:'HT’s · Mentawai',source:'/assets/arcade-stages/hts.png',width:1672,height:941,hand:-1,cycleSeconds:18,
  waterRegions:[rect(0,.36,1,.98)],
  airRegions:[rect(.02,.015,.63,.30)],
  foliageRegions:[rect(.52,0,1,.40)],
  rigidRegions:[rect(.50,.17,1,.54),rect(0,.30,.50,.46)],
  depth:{foregroundStart:.90,rigid:.34,foliage:.46,air:-.30,water:0},
  qa:{water:'(.28,.61),(.76,.68)',air:'(.33,.12)',foliage:'(.74,.13)',static:'(.72,.24),(.78,.46),(.30,.38)'}
 },
 teahupoo:{
  id:'teahupoo',label:'Teahupoʻo · Tahiti',source:'/assets/arcade-stages/teahupoo.png',width:1672,height:941,hand:1,cycleSeconds:18,
  waterRegions:[rect(0,.39,1,1)],
  airRegions:[rect(.60,.015,1,.36),rect(.20,.015,.59,.18)],
  foliageRegions:[rect(.005,.16,.19,.36)],
  rigidRegions:[rect(.18,.05,.63,.40),ellipse(.67,.285,.060,.040),ellipse(.74,.340,.100,.070),ellipse(.80,.395,.070,.050),rect(0,.33,.53,.55)],
  depth:{foregroundStart:.92,rigid:.40,foliage:.52,air:-.34,water:0},
  qa:{water:'(.74,.66),(.30,.74)',air:'(.78,.16),(.47,.09)',foliage:'(.10,.25)',static:'(.38,.18),(.66,.29),(.73,.35),(.26,.43),(.74,.35)'}
 }
};

export function isArcadeStageId(value:string|null):value is ArcadeStageId{return value==='cloudbreak'||value==='jbay'||value==='hts'||value==='teahupoo';}

function rectMask(region:Extract<ArcadeRegion,{kind:'rect'}>,x:number,y:number){return x>=region.x0&&x<=region.x1&&y>=region.y0&&y<=region.y1?1:0;}
function ellipseMask(region:Extract<ArcadeRegion,{kind:'ellipse'}>,x:number,y:number){const d=Math.hypot((x-region.cx)/region.rx,(y-region.cy)/region.ry);return Math.max(0,Math.min(1,1-(d-.68)/.4));}
export function arcadeRegionValue(region:ArcadeRegion,x:number,y:number){return region.kind==='rect'?rectMask(region,x,y):ellipseMask(region,x,y);}
export function arcadeUnion(regions:readonly ArcadeRegion[],x:number,y:number){return Math.max(0,...regions.map(region=>arcadeRegionValue(region,x,y)));}
export function arcadeStaticMask(profile:ArcadeStageProfile,x:number,y:number){return Math.max(arcadeUnion(profile.rigidRegions,x,y),arcadeUnion(profile.foliageRegions,x,y));}
export function arcadeWaterMask(profile:ArcadeStageProfile,x:number,y:number){return arcadeUnion(profile.waterRegions,x,y)*(1-arcadeStaticMask(profile,x,y));}
export function arcadeAirMask(profile:ArcadeStageProfile,x:number,y:number){return arcadeUnion(profile.airRegions,x,y)*(1-arcadeStaticMask(profile,x,y));}
export function arcadeFoliageMask(profile:ArcadeStageProfile,x:number,y:number){return arcadeUnion(profile.foliageRegions,x,y)*(1-arcadeUnion(profile.rigidRegions,x,y));}
export function arcadeDepthAt(profile:ArcadeStageProfile,x:number,y:number){
 const foreground=Math.min(1,Math.max(0,(y-profile.depth.foregroundStart)/.16));
 const staticDepth=arcadeUnion(profile.rigidRegions,x,y)*profile.depth.rigid;
 const foliage=arcadeFoliageMask(profile,x,y)*profile.depth.foliage;
 const horizon=y<.34?profile.depth.air:profile.depth.water;
 return Math.max(horizon,foreground*.58,staticDepth,foliage);
}

function glslRegion(region:ArcadeRegion){return region.kind==='rect'?`rectMask(p,vec4(${region.x0.toFixed(4)},${region.y0.toFixed(4)},${region.x1.toFixed(4)},${region.y1.toFixed(4)}))`:`ellipseMask(p,vec2(${region.cx.toFixed(4)},${region.cy.toFixed(4)}),vec2(${region.rx.toFixed(4)},${region.ry.toFixed(4)}))`;}
function glslUnion(name:string,regions:readonly ArcadeRegion[]){return `float ${name}(vec2 p){float m=0.;${regions.map(region=>`m=max(m,${glslRegion(region)});`).join('')}return clamp(m,0.,1.);}`;}
export function arcadeMaskGlsl(profile:ArcadeStageProfile){return `${glslUnion('waterBase',profile.waterRegions)}${glslUnion('airBase',profile.airRegions)}${glslUnion('foliageBase',profile.foliageRegions)}${glslUnion('rigidBase',profile.rigidRegions)}float staticMask(vec2 p){return max(rigidBase(p),foliageBase(p));}float waterMask(vec2 p){return waterBase(p)*(1.-staticMask(p));}float airMask(vec2 p){return airBase(p)*(1.-staticMask(p));}float foliageMask(vec2 p){return foliageBase(p);}`;}
