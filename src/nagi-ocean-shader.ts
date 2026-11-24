import type {IUniform,Material} from 'three';
import {NAGI_FOAM_MEAN,NAGI_FOAM_TEXEL,NAGI_LAYER_SWELL,NAGI_LINE_SAMPLES,type NagiOceanUniforms} from './nagi-ocean';
/** How much more a trade-wind sea's whitecap events stand out from the average (scales the history's
 * departure from its mean by 1 + this). */
export const NAGI_TRADE_CAPS=9;
/** A wave sheet's water is the open sea's while it's still a swell: its chop, out the back and on the lines coming in,
 * the same as the sea round them (the user, Nov 1 2026: "make the swell lines coming to shore have the same water effect
 * as the rest of the ocean with the bumps and whitewater caps as it looks weird that the swell lines are not affected at
 * all"). Not its whitecaps: on the swell they lay in flat white blotches over the wave's back, the top of its face and
 * the line ahead, cut sharp at a trade break (the user, Nov 3 2026: "we have to remove this blotchy white foam froth its
 * takign away from the game design"). A sheet takes the sea's caps only where it has flattened into the sea
 * (wave-body-foam.ts), so they carry on across the seam. As a wave stands up its face takes C's ripples instead: all the sea's up to `full`
 * (surface slope, degrees), none of it past `none`. Not once it breaks: from `ahead` m in front of its peel back, the
 * water round the curl (the floor under the barrel, the trough, the face and back) keeps C's ripples, as before. The
 * sea's chop there, flat as it lies, glittered with the sun under the curl and through the lip's curtain (the user,
 * Nov 2 2026, at Snapper: "never this visible before"). */
export const NAGI_SWELL_LINE={full:12,none:28,ahead:9};
/** Few white horses inside the break: shoreward of the line the set's waves first break on (break-line-calm.ts), the
 * water between the broken waves keeps only a fifth of the sea's whitecaps (the user, Nov 22 2026: "can we make it so
 * NAGI white horses etc doesnt apply to the water between broken waves as the waves IRL clean that water up and make it
 * smooth"; then, with none: "we need a tiny bit white horses maybe 20% of original ... as 0% looks unreal"). Whole caps,
 * as white as ever, where a value noise `cell` m across passes `keep` (about 20% of the water; at 14 m a whole near patch of caps could stay); fading every cap to a
 * fifth would grey them. Only the caps: its chop, trade swell and rough reflection stay. Without them too (C's ripples
 * alone) it read as worse than before, "too perfect". Eased in from `from` to `to` m inside the line (square to it),
 * which runs `before` m behind the takeoff and `after` m past the ride's end. */
export const NAGI_CALM={from:0,to:30,before:250,after:120,keep:.7,cell:7};
import {reefOpticsDeclarations} from './reef-optics';
import {seaFoamOnSheetGLSL} from './wave-body-foam';

/** Water model D on the game's water materials: NAGI ocean study's open-ocean
 * surface (c) 2026 NAGI contributors, MIT (THIRD_PARTY_NOTICES/NAGI.md).
 * The flat sea mesh carries the long cascade as geometry offshore, in deep
 * water; every flat water surface (the sea, and the flat water either side of
 * each wave sheet, so their seams match, and a sheet's swell: NAGI_SWELL_LINE)
 * takes the three cascades' normals, NAGI's whitecaps (not a sheet's swell)
 * and its light through the crests. Standing wave faces keep C's Clearwater
 * ripples. Light transport, sky, seabed and foam shading stay C's.
 * Texture budget: the water shaders already sample up to 14 of the 16
 * fragment texture units (a wave sheet with the sun's shadow map, 13; the sea
 * 12 without the distant-ocean trial). D adds one array texture for all its
 * cascades and, on the sea only, the whitecap history: at 16 a shadow map
 * stopped the water compiling, which left bare seabed (Skeleton Bay's pale
 * sand). Its code is compiled only while D is chosen (createNagiPrograms). */
const declarations=`uniform highp sampler2DArray noCascades;uniform sampler2D noFoam;uniform float noEnabled,noBoundary,noFoamReady,noWindSpeed,noWhitecaps,noTrade,noInside,noTradeDeep;uniform vec2 noWind,noFoamAnchor;
varying vec2 noRest;varying float noSwell,noHeight;
`;
// x: the long swell (geometry, its normals and whitecaps): deep open water
// offshore of the surf sheet, as the distant-ocean trial (ooMask). y: the
// short chop, everywhere, a little calmer over the shallows. z: a trade-wind
// sea's own water: off the reef, deeper than the reef top the wave breaks on
// (the takeoffs sit in 3-6 m; Cloudbreak's shelf up the point in 5-10 m is the
// trades' too): from 5-9 m down, or deeper where a patchy shelf would break the
// sea into islands (noTradeDeep: J-Bay's rocks). Fixed to the seabed: the surf
// sheet's edge (noBoundary) moves with each wave and jumps out with the hidden
// set. Pools: none.
const mask=`
vec3 noMask(vec2 p){
 vec2 uv=reefUV(vec2(p.x*reefShape.z,p.y));
 float bed=mix(-40.,texture2D(reefMap,clamp(uv,0.,1.)).a*56.-40.,reefInside(uv)*reefShape.x);
 float open=noEnabled*(1.-step(.5,reefBottom.y));
 // (On the reef and inside it, against a trade sea outside, only the local wind's share of the chop.)
 float offReef=smoothstep(noTradeDeep-2.,noTradeDeep+2.,-bed);
 return open*vec3(smoothstep(6.,20.,-bed)*smoothstep(25.,125.,noBoundary-p.y),mix(.45,1.,smoothstep(.5,4.,-bed))*mix(noInside,1.,offReef),offReef);
}`;
// 0-1, how far inside the break line (NAGI_CALM) a point of the water lies: between the set's broken waves.
const calm=`
uniform vec4 noLine[${NAGI_LINE_SAMPLES/4}],noLineFrame,noLineEnds;
float noLineZ(int i){return noLine[i>>2][i&3];}
float noCalm(vec2 p){
 if(noLineFrame.y<=0.)return 0.;
 // (Wave-local x; an A-frame's opposite shoulder reads the ride's side of its peak.)
 float x=p.x*noLineFrame.z;x=max(x,2.*noLineFrame.w-x);
 float f=clamp((x-noLineFrame.x)*noLineFrame.y,0.,${NAGI_LINE_SAMPLES-1}.-.001);int i=int(f);
 float a=noLineZ(i),b=noLineZ(i+1),slope=(b-a)*noLineFrame.y,inside=(p.y-mix(a,b,f-float(i)))/sqrt(1.+slope*slope);
 vec2 ends=clamp(vec2(x-noLineEnds.x,noLineEnds.w-x)/vec2(noLineEnds.y-noLineEnds.x,noLineEnds.w-noLineEnds.z),0.,1.);
 return smoothstep(${NAGI_CALM.from.toFixed(1)},${NAGI_CALM.to.toFixed(1)},inside)*smoothstep(0.,1.,ends.x)*smoothstep(0.,1.,ends.y);
}`;
// NAGI's filtered field lookup (the long cascade's motion, on the sea only):
// bicubic when the texel is larger than the pixel, mip-filtered otherwise.
const sampling=`
const float NO_SIZE=256.,NO_SWELL=${NAGI_LAYER_SWELL}.;
vec4 noCubicWeights(float f){float a=1.-f;return vec4(a*a*a,3.*f*f*f-6.*f*f+4.,-3.*f*f*f+3.*f*f+3.*f+1.,f*f*f)/6.;}
vec4 noSwellAt(vec2 uv,float domain,float footprint){
 float lod=max(log2(max(footprint,.0001)/(domain/NO_SIZE)),0.);
 if(lod>=.5)return textureLod(noCascades,vec3(uv,NO_SWELL),lod);
 vec2 p=uv*NO_SIZE-.5,base=floor(p),f=fract(p);vec4 wx=noCubicWeights(f.x),wy=noCubicWeights(f.y);
 vec2 gx=vec2(wx.x+wx.y,wx.z+wx.w),gy=vec2(wy.x+wy.y,wy.z+wy.w);
 vec2 hx=vec2(base.x-1.+wx.y/gx.x,base.x+1.+wx.w/gx.y)+.5;
 vec2 hy=vec2(base.y-1.+wy.y/gy.x,base.y+1.+wy.w/gy.y)+.5;
 vec4 a=textureLod(noCascades,vec3(vec2(hx.x,hy.x)/NO_SIZE,NO_SWELL),0.),b=textureLod(noCascades,vec3(vec2(hx.y,hy.x)/NO_SIZE,NO_SWELL),0.);
 vec4 c=textureLod(noCascades,vec3(vec2(hx.x,hy.y)/NO_SIZE,NO_SWELL),0.),d=textureLod(noCascades,vec3(vec2(hx.y,hy.y)/NO_SIZE,NO_SWELL),0.);
 return mix((a*gx.x+b*gx.y)*gy.x+(c*gx.x+d*gx.y)*gy.y,textureLod(noCascades,vec3(uv,NO_SWELL),lod),smoothstep(0.,.5,lod));
}`;
const surface=(displace:boolean)=>`
vec4 noNormalAt(float layer,vec2 rest,float domain,float footprint){return textureLod(noCascades,vec3(rest/domain+.5,layer),max(log2(max(footprint,.0001)/(domain/NO_SIZE)),0.));}
// Slope (dh/dx, dh/dz) and its unresolved variance of the three cascades.
// The shorter cascades ride on the long
// swell's horizontal motion where the sea carries it, as in NAGI's
// spectralSurface (NAGI also moves the shortest with the middle one).
vec4 noSurface(vec2 rest,float footprint,float swell){
 vec4 a=noNormalAt(0.,rest,1024.,footprint);
 vec2 q=rest${displace?'+noSwellAt(rest/1024.+.5,1024.,footprint).yz*swell':''};
 vec4 b=noNormalAt(1.,q,96.,footprint);
 // (The 9 m cascade without its repeat, as C's ripple patch (clearwater-optics.ts cwUntiled; the user, Oct 24, of
 // Angourie's Carpark view): each stretch of sea a few of it across at its own offset, blended across each step.)
 float k=cwNoise(q/63.+5.1)*5.,i=floor(k),t=smoothstep(.3,.7,fract(k));
 vec4 c=mix(noNormalAt(2.,q+sin(vec2(3.,7.)*i)*9.,9.,footprint),noNormalAt(2.,q+sin(vec2(3.,7.)*(i+1.))*9.,9.,footprint),t);
 vec3 na=a.xyz*2.-1.,nb=b.xyz*2.-1.,nc=c.xyz*2.-1.;
 // (Far off the short one settles into its sheen, as C's ripples (clearwater-optics.ts CW_FAR): what its slope loses
 // goes into the roughness.)
 vec2 sc=nc.xz/max(nc.y,.2);float keep=mix(1.,CW_FAR.z,smoothstep(CW_FAR.x,CW_FAR.y,length(cameraPosition-waterWorld)));
 vec2 slope=-(swell*na.xz/max(na.y,.2)+nb.xz/max(nb.y,.2)+sc*keep);
 // A mip-averaged normal shortens with the slopes it averages (Toksvig).
 float la=max(length(na),.3),lb=max(length(nb),.3),lc=max(length(nc),.3);
 float variance=swell*swell*(1./(la*la)-1.)+(1./(lb*lb)-1.)+(1./(lc*lc)-1.)+(1.-keep*keep)*dot(sc,sc);
 return vec4(slope,clamp(variance,0.,1.),0.);
}`;
// NAGI's lace: whitecap foam is a net of bubbles with holes, averaging out
// to its mean coverage as the pixel footprint grows (no sparkle far away).
const foam=(displace:boolean)=>`${displace?'':NAGI_FOAM_TEXEL}
float noLaceAverage(float wall){float r2=wall*wall;return 1.-PI*(r2+.001125)+(15.-14.2*wall)*r2*r2*r2;}
uint noHashBits(uint h){h^=h>>16;h*=0x7feb352du;h^=h>>15;h*=0x846ca68bu;h^=h>>16;return h;}
float noMark(vec2 cell,uint salt){uvec2 q=uvec2(ivec2(cell));uint h=noHashBits(q.x*0x9e3779b9u^q.y*0x85ebca6bu^salt);return(float(h>>9)+.5)*(1./8388608.);}
float noLace(vec2 uv,float footprint,float wall){
 float mean=clamp(noLaceAverage(wall),.08,.96);
 float fade=1.-smoothstep(.2,1.4,footprint*2.2);
 if(fade<=0.)return mean;
 const float density=1.4944508;
 float radius=sqrt(-log(mean)/(PI*density));
 vec2 p=uv*2.2+vec2(fbm(uv*.91),fbm(uv*.97+vec2(17.3,41.8)))*1.15,cell=floor(p),f=fract(p);
 float width=min(sqrt(.045*.045+pow(footprint*2.2*.65,2.)),.24);
 float nearest=2.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  vec2 offset=vec2(float(x),float(y)),id=cell+offset;
  float countSeed=noMark(id,0x73ac29b1u);
  int count=countSeed<.22313016?0:countSeed<.55782540?1:countSeed<.80884683?2:countSeed<.93435755?3:countSeed<.98142406?4:5;
  for(int j=0;j<5;j++){
   if(j>=count)break;
   uint salt=uint(j)*0x4cf5ad43u;
   vec2 center=vec2(noMark(id,salt^0x12de6a91u),noMark(id,salt^0x783fa711u));
   float scale=exp(mix(-.7,.7,noMark(id,salt^0xb491c3d5u)))/1.166258;
   vec2 delta=offset+center-f;float angle=6.2831853*noMark(id,salt^0x913bc72du);float eccentricity=exp(mix(-.52,.52,noMark(id,salt^0xadd17253u)));vec2 axis=vec2(cos(angle),sin(angle));
   vec2 local=vec2(dot(delta,axis),dot(delta,vec2(-axis.y,axis.x)))*vec2(eccentricity,1./eccentricity);
   nearest=min(nearest,length(local)-radius*scale);
  }
 }
 return mix(mean,smoothstep(-width,width,nearest),fade);
}
// Whitecap cover: NAGI's history of folding, downwind-facing crests (its time
// average is what keeps the cover sparse: every downwind face at once read as
// grey camouflage); past the history's window, that average. Scaled by the
// local wind, cut into lace; plus old foam streaks once the wind is up. (A
// wave sheet reads the history from its layer of the cascades: it has no
// texture unit left for it.)
const float TRADE_CAPS=${NAGI_TRADE_CAPS.toFixed(2)};
const float NO_FOAM_MEAN=${NAGI_FOAM_MEAN.toFixed(2)};
float noWhitecapCover(vec2 rest,float boost){
 vec2 crossWind=vec2(-noWind.y,noWind.x);
 vec2 window=1.-smoothstep(vec2(152.),vec2(200.),abs(rest-noFoamAnchor)),foamUV=clamp((rest-noFoamAnchor)/400.+.5,.001,.999);
 float history=mix(NO_FOAM_MEAN,${displace?'texture2D(noFoam,foamUV).r':'noFoamLayer(foamUV)'},window.x*window.y*noFoamReady)*noWhitecaps;
 // (A boost sharpens the events, not the average: far off, past the history's window, it stays put.)
 float mean=NO_FOAM_MEAN*noWhitecaps;history=mean+(history-mean)*boost;
 float breaking=0.;
 // (Its lace is evaluated only where it can show: at .1 the threshold is already past the brightest lace's .84.)
 if(history>.1){
  vec2 uv=(noWind*dot(rest,noWind)*.53+crossWind*dot(rest,crossWind))/9.1*20.93;float footprint=max(length(dFdx(uv)),length(dFdy(uv)));
  float red=clamp(.50+.22*noLace(uv,footprint,.50)+.12*noLace(uv*5.3+vec2(71.9,-23.7),footprint*5.3,.49),0.,1.);
  float threshold=1.-1.6*history;breaking=clamp(red*smoothstep(threshold,threshold+.6,red)*.6,0.,1.);
 }
 float streaks=smoothstep(8.,14.,noWindSpeed);
 if(streaks>0.){
  vec2 uv=rest*.70;float footprint=max(length(dFdx(uv)),length(dFdy(uv)));
  // (And only near enough to: further off its lace has faded so far into its .32 mean that it stays under the
  // streaks' threshold.)
  if(footprint<.21){
   float red=clamp(.45+.37*noLace(uv,footprint,.51),0.,1.);
   breaking+=red*smoothstep(.79,.94,red)*.3*streaks;
  }
 }
 return clamp(breaking,0.,1.);
}`;

/** The water materials that can carry D. They compile its code only while D
 * is chosen and recompile when the choice changes (`set`). */
export function createNagiPrograms(){
 const materials=new Set<Material>();let on=false;
 return {
  get on(){return on;},
  add(material:Material){materials.add(material);material.addEventListener('dispose',()=>materials.delete(material));},
  set(value:boolean){if(value===on)return;on=value;for(const m of materials)m.needsUpdate=true;},
 };
}
export type NagiPrograms=ReturnType<typeof createNagiPrograms>;
/** `displace`: the flat sea mesh, which carries the long swell as geometry.
 * Wave sheets take the surface detail only (their flat water meets the sea). */
export function addNagiOcean(shader:{vertexShader:string;fragmentShader:string;uniforms:Record<string,IUniform>},u:NagiOceanUniforms,displace:boolean){
 Object.assign(shader.uniforms,u);
 const reef=shader.vertexShader.includes('uniform sampler2D reefMap;')?'':reefOpticsDeclarations;
 shader.vertexShader=(declarations+reef+shader.vertexShader).replace('void main() {',mask+sampling+'\nvoid main() {');
 const project='#include <project_vertex>';
 if(!shader.vertexShader.includes(project))throw Error('Water projection hook changed; update the D adapter.');
 shader.vertexShader=shader.vertexShader.replace(project,`noRest=waterWorld.xz;noSwell=0.;noHeight=0.;
  ${displace?`if(noEnabled>.5){
   // 10 m mesh spacing: the long cascade's waves above ~20 m are geometry,
   // the rest are normals. Fade before the sparse horizon rows.
   // (A trade-wind sea runs right in behind the surf, over the reef's outer slope too.)
   vec3 noMv=noMask(waterWorld.xz);noSwell=max(noMv.x,noTrade*noMv.z)*(1.-smoothstep(650.,950.,max(abs(position.x),abs(position.z))));
   if(noSwell>.001){vec4 a=noSwellAt(waterWorld.xz/1024.+.5,1024.,10.);vec3 d=vec3(a.y,a.x,a.z)*noSwell;transformed+=d;waterWorld+=d;noHeight=d.y;}
  }`:''}
  ${project}`);
 shader.fragmentShader=shader.fragmentShader.replace('void main() {',declarations+mask+calm+(displace?sampling:'const float NO_SIZE=256.;\n')+surface(displace)+foam(displace)+'\nvoid main() {\n float noCrest=0.;');
 const normal='normal=normalize(mat3(viewMatrix)*cwNormal(N,waterWorld,cwCoord,cwMicro.xy));';
 if(!shader.fragmentShader.includes(normal))throw Error('D ocean requires the shared Clearwater normal adapter.');
 shader.fragmentShader=shader.fragmentShader.replace(normal,`
  if(noEnabled>.5){
   // The sea's water, and a wave sheet's while it's a swell (NAGI_SWELL_LINE): its standing face, and all of it
   // round the curl once it breaks (lipState: the peel), keep C's unwrapped ripples.
   float noSeaFlat=1.-smoothstep(.05,.6,vFlow.z),noFlat=max(noSeaFlat,smoothstep(${Math.cos(NAGI_SWELL_LINE.none*Math.PI/180).toFixed(4)},${Math.cos(NAGI_SWELL_LINE.full*Math.PI/180).toFixed(4)},N.y)${displace?'':`
    *(1.-smoothstep(-${NAGI_SWELL_LINE.ahead.toFixed(1)},0.,lipState.x-vFlow.x)*lipState.y)`});
   vec3 noM=noMask(noRest);
   float noW=noM.y*noFlat;
   // A trade-wind sea's rough reflection (cwSeaRough): on the open water and on the flat water either side
   // of each wave sheet and its swell, so the two match; not a standing wave's own face. Its chop runs up the
   // back of each wave too (from just behind the lip, u .58-.72, however steep): seen from the takeoff, a
   // glassy back read as calm water. (Normals only there, as on all of a sheet's swell: its caps are the sea's.)
   float noSheet=smoothstep(.05,.3,vFlow.z),noSheetFlat=clamp(1.-smoothstep(.06,.12,vFlow.y)+smoothstep(.72,.82,vFlow.y),0.,1.);
   float noTradeHere=noTrade*noM.z,noBack=noTradeHere*smoothstep(.58,.72,vFlow.y)*noSheet;
   cwSeaRough=noTradeHere*mix(1.,max(max(noSheetFlat,noFlat),smoothstep(.58,.72,vFlow.y)),noSheet);
   float noWn=max(noW,noBack*noM.y);
   if(noWn>.001){
    vec4 noS=noSurface(noRest,max(length(dFdx(noRest)),length(dFdy(noRest))),noSwell);
    cwMicro=mix(cwMicro,noS.xyz,noWn);
   }
   if(noW>.001){
    // A trade-wind sea offshore caps white far more often than the measured average (TRADE_CAPS), and
    // its caps are distinct and bright, not a veil of faint foam. (A wave sheet takes only those, the open
    // sea's: not their faint veil at a quarter strength over the reef and in the surf zone, whose lace costs as
    // much and where a sheet fills the near view at the takeoff: it cost ~7 ms there. And only where it has flattened
    // into the sea, wave-body-foam.ts: anywhere a wave still stands they lay as flat white blotches, NAGI_SWELL_LINE.)
    // A fifth of them between the set's broken waves (NAGI_CALM).
    float noOpen=max(noM.x,noTradeHere),noCapWeight=${displace?'noW':'noM.y*'+seaFoamOnSheetGLSL()}*mix(.25,1.,noOpen)${displace?'':'*smoothstep(0.,.15,noOpen)'};
    if(noCapWeight>.001){float noIn=noCalm(noRest);if(noIn>0.)noCapWeight*=1.-noIn*(1.-smoothstep(${(NAGI_CALM.keep-.05).toFixed(2)},${(NAGI_CALM.keep+.05).toFixed(2)},cwNoise(noRest/${NAGI_CALM.cell.toFixed(1)}+vec2(31.7,-12.3))));}
    if(noCapWeight>.001){
     float noCap=noWhitecapCover(noRest,1.+TRADE_CAPS*noTradeHere);
     noCap=mix(noCap,smoothstep(.1,.24,noCap),noTradeHere);
     foam=max(foam,noCap*noCapWeight);
    }
    noCrest=smoothstep(-.30,.85,noHeight)*noW;
   }
  }
  ${normal}`);
 // NAGI's light through the crests: blue-green where a crest stands between the eye and the sun.
 const body='opticalWater=cwWater(waterWorld,worldNormal,toEye,cwMicro.z);';
 if(!shader.fragmentShader.includes(body))throw Error('D ocean requires the Clearwater water body.');
 shader.fragmentShader=shader.fragmentShader.replace(body,body+`
   if(noCrest>0.){
    float noBack=pow(max(dot(toEye,-normalize(skySun+worldNormal*.4)),0.),2.);
    vec3 noSun=skyCloud*weatherSun*smoothstep(0.,.12,skySun.y);
    opticalWater+=vec3(.0159963,.1356333,.0908417)*noCrest*(.12+.6*noBack)*(skyAmbient(.5)*.4+noSun*1.6);
   }`);
}
