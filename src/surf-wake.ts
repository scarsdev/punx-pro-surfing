import {effectLight} from './effect-light';
import * as T from 'three';
import {faceContact,projectToFace} from './surf-contact';
import {BOARD,boardBottom,boardWidth} from './surf-board';
import type {WaveSettings} from './wave';
import type {SurfMotion} from './surf-motion';
import {CALM,windDrift,type WindVector} from './wind';
import {createSurfSprayMaterial,sizeSurfSpray} from './surf-spray-material';
import {createRailSprayCurls} from './surf-rail-curls';
const CAPACITY=128,DROPS=144,JETS=576;
/** How strong the foam trail is drawn (0-1 of its strength): .5 drew the faint arcade line; the user's reference clips of
 * Teahupoʻo (Nov 1 2026: "both are insane examples of how the surfers wake should look") carry a bold white trail. */
const WAKE_INTENSITY=.9;
/** How far the foam trail is drawn toward the camera along each sight line (m, plus a share of the distance): enough to
 * clear the wave's flat triangles on a curved face without showing through the rider or the lip in front of it. */
export const WAKE_DEPTH_BIAS={metres:.2,perMetre:.0012} as const;
/** Seconds until a wake trail has faded to nothing: short, so a turn leaves no long painted trail behind (the user,
 * Nov 1 2026: "make sure the wake fades away fast enough so it doesnt look like a rally car trail"). */
export const WAKE_LIFE=2.2;
/** How far behind the board's tail the trail starts (m): an inch (the user, Nov 1 2026: "why is there a 12 inch gap from
 * the board to the wake it will look more real if it was one inch behind"). Its head is where he is now, every frame:
 * the path is recorded every 60 ms, so its newest point lay up to a board length behind him at speed. Every point is
 * off the tail where it was as that point was laid down (only the head off the tail, the trail bent across to meet it
 * through a cutback: "the trajectory is misaligned"). */
export const WAKE_ROOT=.025;
/** The trail's first `reach` s leave the tail straight back along the board, easing onto his track behind: in the tube the
 * board is posed pointing off his line (16° at Teahupoʻo, ~75° down the face at Cloudbreak), so laid along his track the
 * trail ran off the tail at an angle (the user, Nov 1 2026: "barrel wake needs more work", then "the wake angle isnt
 * correct"). Out on the face only while the board points within `most` (rad) of his track (a cutback's pivot, the turns
 * the user passed, keeps the track); in the tube at any angle, over `tubeReach` s. */
export const WAKE_ALIGN={reach:.45,most:.6,tubeReach:.8} as const;
/** In the tube the trail is churned water (the user's GoPro clip from deep in a Teahupoʻo tube, Nov 1 2026: a wide band of
 * lace and holes boiling off the tail, not a clean stripe; then "barrel wake needs more work"): `wider` by that share,
 * its lace lasting `churn` s (.7 out on the face), its white cut softened by `soft`; eased in and out over `ease` s. */
export const WAKE_TUBE={wider:.5,churn:1.6,soft:.35,ease:.35} as const;
export let LEGACY_SPRAY=false;
/** Tests of the old analytic droplets can switch them back on. */
export function setLegacySpray(on:boolean){LEGACY_SPRAY=on;}
// In the board frame +bank loads -Z (the rider leans into -side).
// The displaced water exits toward +Z: opposite the loading force. This is
// board-relative, so toe/heel and left/right break reflections need no flip.
const sprayExitSide=(bank:number)=>Math.abs(bank)>.035?Math.sign(bank):0;
export type WakeBoard={position:T.Vector3;quaternion:T.Quaternion;grounded:boolean;lipSlide?:number;/** 0-1 tail blast: a much bigger fan thrown off the tail. */blast?:number;/** 1 while he's in the tube (WAKE_TUBE). */tube?:number;surface?:(p:T.Vector3,hint:number)=>{position:T.Vector3;normal:T.Vector3}|undefined};
const clamp=T.MathUtils.clamp,seed=(n:number)=>{const x=Math.sin(n*127.1+19.7)*43758.5453;return x-Math.floor(x);};
/** Foam follows the moving face; spray leaves it with gravity and wind.
 * Analytic simulation-age evaluation keeps pause/replay deterministic. */
/** Ribbon rows per path station: the trail is drawn through a smooth curve between stations. */
export const WAKE_RIBBON_ROWS=6;
const RIB=WAKE_RIBBON_ROWS,ROWS=(CAPACITY-1)*RIB+1;
/** Gaussian smoothing of a per-station value along one continuous strip [s0, s1); the window narrows
 * to nothing at the strip's ends, so the root by the board stays as tight as it is. */
function smoothAlong(v:Float32Array,s0:number,s1:number,radius:number,out:Float32Array){
 for(let k=s0;k<s1;k++){const r=Math.min(radius,k-s0,s1-1-k);let t=0,n=0;for(let j=-r;j<=r;j++){const w=Math.exp(-j*j/(radius*radius*.5));t+=v[k+j]*w;n+=w;}out[k]=t/n;}
}
export function createSurfWake(){
 const geometry=new T.BufferGeometry(),positions=new Float32Array(ROWS*6),coords=new Float32Array(ROWS*4),alphas=new Float32Array(ROWS*2);
 geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));geometry.setAttribute('uv',new T.BufferAttribute(coords,2).setUsage(T.DynamicDrawUsage));geometry.setAttribute('strength',new T.BufferAttribute(alphas,1).setUsage(T.DynamicDrawUsage));
 const indices=[];for(let i=0;i<ROWS-1;i++){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}geometry.setIndex(indices);geometry.setDrawRange(0,0);
 // Per station: the trail's centre, its side and normal, width, offset to the turn's outside, strength, age.
 const st={cx:new Float32Array(CAPACITY),cy:new Float32Array(CAPACITY),cz:new Float32Array(CAPACITY),sx:new Float32Array(CAPACITY),sy:new Float32Array(CAPACITY),sz:new Float32Array(CAPACITY),
  w:new Float32Array(CAPACITY),o:new Float32Array(CAPACITY),a:new Float32Array(CAPACITY),age:new Float32Array(CAPACITY)};
 const sm={cx:new Float32Array(CAPACITY),cy:new Float32Array(CAPACITY),cz:new Float32Array(CAPACITY),sx:new Float32Array(CAPACITY),sy:new Float32Array(CAPACITY),sz:new Float32Array(CAPACITY),w:new Float32Array(CAPACITY),o:new Float32Array(CAPACITY),a:new Float32Array(CAPACITY)};
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{wakeTime:{value:0},wakeTube:{value:0},effectLight},
 // Drawn a little toward the camera along its line of sight (WAKE_DEPTH_BIAS: unchanged on screen): it lies a few
 // centimetres off the analytic face, but the rendered wave is flat triangles, whose chords on a curved barrel cut through
 // it and clipped it triangle by triangle into stair-steps (the user's "pixellated wake", Oct 2026).
 vertexShader:'attribute float strength;varying vec2 vUv;varying float vStrength;void main(){vUv=uv;vStrength=strength;vec4 mv=modelViewMatrix*vec4(position,1.);float d=length(mv.xyz);mv.xyz*=max(.5,1.-('+WAKE_DEPTH_BIAS.metres.toFixed(3)+'+'+WAKE_DEPTH_BIAS.perMetre.toFixed(4)+'*d)/max(d,.001));gl_Position=projectionMatrix*mv;}',
 fragmentShader:`uniform vec3 effectLight;uniform float wakeTime,wakeTube;varying vec2 vUv;varying float vStrength;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 float foamCells(vec2 p){vec2 cell=floor(p),f=fract(p);float first=8.,second=8.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 offset=vec2(float(x),float(y)),key=cell+offset;
 vec2 jitter=vec2(hash(key),hash(key+vec2(31.,17.)));vec2 d=offset+jitter-f;float v=dot(d,d);
 if(v<first){second=first;first=v;}else second=min(second,v);}
 return 1.-smoothstep(.025,.11,second-first);}
 void main(){float x=vUv.x*2.-1.,cs=abs(x),age=max(0.,wakeTime-vUv.y);
 // As in the user's reference clips (Teahupoʻo, Nov 2026): a bright white cut at the tail, as wide as the tail, its
 // water churned to lace for the first moments behind the board, two rail lines fanning out of it into a V, and a
 // milky sheet spreading either side and on behind, soft-edged, that lingers as the white fades. Its streaks run
 // ALONG the path (very low frequency in path time) so the trail stays one continuous wake, never patches; the lace
 // is only where it is fresh, at the board.
 float along=vUv.y*2.2;
 float s1=noise(vec2(x*6.,along)+vec2(0.,-wakeTime*.05));
 float s2=noise(vec2(x*17.,along*1.6)+vec2(3.,wakeTime*.04));
 float streak=smoothstep(.3,.72,s1*.55+s2*.45);
 // (In the tube, WAKE_TUBE: churned to lace for longer, its cut softer.)
 float open=smoothstep(0.,1.6,age),fresh=1.-smoothstep(.05,mix(.7,${WAKE_TUBE.churn.toFixed(2)},wakeTube),age);
 // The cut: bright by the board, broadening and settling to milk within a second or so.
 float core=exp(-pow(cs/mix(.24,.46,open),2.))*(.15+.85*exp(-age/.8))*(1.-${WAKE_TUBE.soft.toFixed(2)}*wakeTube);
 // The rail lines fanning out of it, a V at the board only (held longer, they ran round a turn as two parallel lines).
 float arms=exp(-pow((cs-mix(.12,.5,smoothstep(0.,.8,age)))/.09,2.))*exp(-age/.5);
 // The milky sheet, see-through, its aerated water varying only broadly (finer streaks across it ran round a turn
 // as stripes).
 float milk=noise(vec2(x*2.5,along*.9)+vec2(7.,-wakeTime*.03));
 float sheet=(1.-smoothstep(.2,1.,cs))*(.10+.22*milk);
 // Fresh churn at the board: bubbly lace with dark holes (fine cells, gone within the first second).
 float lace=foamCells(vec2(x*4.5,vUv.y*26.)+vec2(0.,wakeTime*.6));
 float churn=mix(1.,.55+.75*lace,fresh*mix(.85,1.,wakeTube));
 float foam=clamp((core*(.85+.2*streak)+arms*.5+sheet*(1.-open*.55))*churn,0.,1.);
 float outer=1.-smoothstep(.6,1.,cs);
 float alpha=clamp(foam*outer*vStrength*1.2,0.,.92);if(alpha<.01)discard;
 vec3 sea=mix(vec3(.05,.33,.45),vec3(.10,.46,.58),s1);
 vec3 color=mix(sea,vec3(.94,.97,1.),clamp(foam*1.6,0.,1.))*effectLight;
 gl_FragColor=vec4(color,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});material.allowOverride=false;
 const plumeMaterial=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{wakeTime:{value:0},effectLight},
 vertexShader:'attribute float strength;varying vec2 vUv;varying float vStrength;void main(){vUv=uv;vStrength=strength;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform vec3 effectLight;uniform float wakeTime;varying vec2 vUv;varying float vStrength;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 void main(){float age=max(0.,wakeTime-vUv.y),reach=clamp((vUv.x-.10)/.80,0.,1.);
 // A see-through curtain thrown off the rail (as in the arcade classics):
 // fine streaks run OUTWARD from the rail, one per flung jet of water, so a
 // curving turn never draws concentric rings; the tip frays and it thins as
 // it disperses. Light water colours only (dark teal read as shards where a
 // tight turn folds the sheet over itself).
 float jets=noise(vec2(vUv.y*46.,reach*1.4-age*.9));
 float fine=noise(vec2(vUv.y*120.,reach*3.-age*1.6));
 // Crisp, separate white strands in a nearly clear sheet (classic-surf-game-
 // style curtain), brightest along the leading tip.
 float strands=smoothstep(.56,.92,jets*.65+fine*.35);
 float streak=strands;
 float fray=noise(vec2(vUv.y*9.,age*2.));
 float root=smoothstep(0.,.18,reach),edge=1.-smoothstep(.40+.30*fray,1.,reach);
 float tip=smoothstep(.45,.80,reach)*(1.-smoothstep(.80+.12*fray,1.,reach));
 // Frayed ends along the path too, so the sheet never starts on a hard edge.
 float ends=smoothstep(.0,.25,fray+.08);
 float disperse=smoothstep(.05,1.1,age);
 float body=(.05+.95*strands+.35*tip*strands)*ends*(1.-disperse*.8);
 // Folded or wildly stretched triangles (tight turns) fade out, not flash.
 float fold=1.-smoothstep(.35,1.4,fwidth(vUv.y)*60.);
 float alpha=clamp(root*edge*body*vStrength*fold*1.35,0.,.55);if(alpha<.01)discard;
 vec3 col=mix(vec3(.72,.86,.92),vec3(.97,.99,1.),.55+.45*streak)*effectLight;
 gl_FragColor=vec4(col,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});plumeMaterial.allowOverride=false;
 const mesh=new T.Mesh(geometry,material);mesh.name='Surfer foam wake';mesh.frustumCulled=false;mesh.renderOrder=3;
 const PLUME_BANDS=12,plumeGeo=new T.BufferGeometry(),plumePos=new Float32Array(CAPACITY*PLUME_BANDS*3),plumeUv=new Float32Array(CAPACITY*PLUME_BANDS*2),plumeAlpha=new Float32Array(CAPACITY*PLUME_BANDS),plumeIndex:number[]=[];
 for(let i=0;i<CAPACITY-1;i++)for(let band=0;band<PLUME_BANDS-1;band++){const a=i*PLUME_BANDS+band;plumeIndex.push(a,a+1,a+PLUME_BANDS,a+1,a+PLUME_BANDS+1,a+PLUME_BANDS);}
 plumeGeo.setAttribute('position',new T.BufferAttribute(plumePos,3).setUsage(T.DynamicDrawUsage));plumeGeo.setAttribute('uv',new T.BufferAttribute(plumeUv,2).setUsage(T.DynamicDrawUsage));plumeGeo.setAttribute('strength',new T.BufferAttribute(plumeAlpha,1).setUsage(T.DynamicDrawUsage));plumeGeo.setIndex(plumeIndex);plumeGeo.setDrawRange(0,0);
 const plume=new T.Mesh(plumeGeo,plumeMaterial);plume.name='Loaded-turn foam sheet';plume.frustumCulled=false;plume.renderOrder=4;
 // The ribbon sheet folds and tears into shards in tight turns and at the lip;
 // the carve curtain is now built from the streaked spray particles instead.
 plume.visible=false;mesh.add(plume);
 const curls=createRailSprayCurls(CAPACITY);mesh.add(curls.mesh);
 // The stamped rail splashes read as spiky grass; the thrown curtain and fine
 // mist carry the turn's spray (as in the arcade classics).
 curls.mesh.visible=false;curls.mesh.layers.disableAll();
 const count=CAPACITY*DROPS+JETS,sprayGeometry=new T.BufferGeometry(),sprayPositions=new Float32Array(count*3),sprayAlpha=new Float32Array(count),radii=new Float32Array(count),mist=new Float32Array(count),velocities=new Float32Array(count*3);
 for(const [name,array,itemSize] of [['position',sprayPositions,3],['strength',sprayAlpha,1],['radius',radii,1],['mist',mist,1],['velocity',velocities,3]] as const)sprayGeometry.setAttribute(name,new T.BufferAttribute(array,itemSize).setUsage(T.DynamicDrawUsage));
 sprayGeometry.setDrawRange(0,0);const sprayMaterial=createSurfSprayMaterial(0,.8),spray=new T.Points(sprayGeometry,sprayMaterial);spray.name='Rail droplets and mist';spray.frustumCulled=false;spray.renderOrder=4;sizeSurfSpray(spray);mesh.add(spray);
 const fwd=new T.Vector3(),track=new T.Vector3(),onAxis=new T.Vector3(),tangent=new T.Vector3(),side=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),velocity=new T.Vector3(),ejection=new T.Vector3();
 let visibleDrops=0;
 // In the tube (WAKE_TUBE), eased in and out on the ride's own clock.
 let tubeLook=0,lookAge=NaN;
 // Where the board's tail was as each station was laid down, in that station's frame along and across his path (WAKE_ROOT).
 const tailAt=new WeakMap<object,{along:number;across:number}>();
 return {mesh,sprayMaterial,get metrics(){return {stations:geometry.drawRange.count?geometry.drawRange.count/6+1:0,visibleDrops,capacity:count,drawCalls:4};},update(m:SurfMotion|undefined,time:number,s:WaveSettings,wind:WindVector=CALM,board?:WakeBoard){
  mesh.visible=!!m;if(!m)return;material.uniforms.wakeTime.value=m.age;
  const step=Number.isFinite(lookAge)?Math.max(0,Math.min(.1,m.age-lookAge)):0;lookAge=m.age;
  tubeLook+=((board?.tube??0)-tubeLook)*Math.min(1,step/WAKE_TUBE.ease);material.uniforms.wakeTube.value=tubeLook;plumeMaterial.uniforms.wakeTime.value=m.age;visibleDrops=0;alphas.fill(0);plumeAlpha.fill(0);sprayAlpha.fill(0);
  // (Its head where the board is now, on the water: WAKE_ROOT.)
  const recorded=m.path.slice(-CAPACITY),newest=recorded[recorded.length-1],live=!!board?.grounded&&!!newest&&m.age-newest.age>1e-3;
  const path=live?[...recorded.slice(1-CAPACITY),{...newest,x:m.x,u:m.u,age:m.age,bank:m.bank,speed:m.speed}]:recorded;
  // (The droplet pool keeps one slot run per recorded station: the live head throws none of its own.)
  const stations=path.length-(live?1:0);
  curls.begin();const contacts=path.map(h=>faceContact(h.x,h.u,time,s));
  path.forEach((h,i)=>{
   const c=contacts[i],next=path[Math.min(i+1,path.length-1)],prev=path[Math.max(0,i-1)],nextContact=contacts[Math.min(i+1,path.length-1)];
   tangent.copy(nextContact.position).sub(contacts[Math.max(0,i-1)].position);
   const length=tangent.length(),interval=next.age-prev.age;if(length<1e-6)tangent.copy(c.along);else tangent.multiplyScalar(1/length);
   side.crossVectors(tangent,c.normal).normalize();
   // Ordinary face turns already plane hard enough to throw a substantial
   // wake; reserve the upper end of the ramp for genuinely fast sections.
   // A believable wake should build at normal surfing speeds, not only during
   // a near-max-speed boost. Keep low-speed paddling quiet, then plane earlier.
   const speed=clamp(h.speed??(interval>0?length/interval:m.speed),0,24),planing=T.MathUtils.smoothstep(speed,.45,4.4);
   const rail=clamp(Math.abs(h.bank)/.6,0,1),carve=clamp(h.spray??rail*.42,0,1),load=clamp(Math.sqrt(rail)*.80+Math.sqrt(carve)*.45,0,1)*planing;
   const age=Math.max(0,m.age-h.age),gap=next.age-h.age,distance=age*speed;
   // The newest wash hugs the board, then broadens as projected water travels
   // away from the rail. Distance, rather than time alone, keeps faster rides
   // throwing a larger wake without making the near-board root oversized.
   // (As wide as the tail at the board, then spreading: a milky trail a couple of metres across 10 m back, as in the
   // user's reference clips, Nov 2026.)
   const growth=.55+.45*T.MathUtils.smoothstep(distance,.25,8.5),throwGrowth=.20+.80*T.MathUtils.smoothstep(distance,.25,8.5);
   // (No per-station jitter: it wobbled the edges into teeth; the user wants a clean, vector-smooth arc, Oct 2026.)
   const width=(.2+rail*.24+carve*.30+Math.min(distance,14)*.07)*1.25*growth*(1+WAKE_TUBE.wider*tubeLook);
   const turnSide=sprayExitSide(h.bank);
   // (The ribbon leans to the turn's outside by how far the board is banked, continuously: a hard sign
   // flipped station to station in trim and drew the trail as a zigzag.)
   // (Easing in behind the board: leant out at the tail, the trail swept past it on a turn's outside instead of leaving it.)
   const outside=clamp(h.bank/.12,-1,1)*(.13+rail*.16+carve*.12)*growth*T.MathUtils.smoothstep(age,0,.35);
   // Off the board's own tail (WAKE_ROOT): where it was as this station was laid down, kept with the station; its head,
   // where it is now. A turn swings the tail off his line of travel, so laid straight behind him along his path the
   // trail missed the tail through a cutback (the user: "look closely at the wake alignment next to the tail"). A station
   // laid without the board (a replay) sits straight behind him.
   let along=BOARD.tail-WAKE_ROOT,across=0;
   if(i===path.length-1&&board?.grounded){
    b.set(BOARD.tail-WAKE_ROOT,0,0).applyQuaternion(board.quaternion).add(board.position).sub(c.position);along=b.dot(tangent);across=b.dot(side);
    if(!live)tailAt.set(h,{along,across});
   }else{const o=tailAt.get(h);if(o){along=o.along;across=o.across;}}
   a.copy(c.position).addScaledVector(tangent,along).addScaledVector(side,across).addScaledVector(c.normal,.045);
   st.cx[i]=a.x;st.cy[i]=a.y;st.cz[i]=a.z;st.sx[i]=side.x;st.sy[i]=side.y;st.sz[i]=side.z;st.w[i]=width;st.o[i]=outside;st.age[i]=h.age;
   // Fade BOTH ends, including the last water contact left behind at takeoff.
   // Bring the fresh water up to the tail; a 90 ms fade left a visible
   // board-length gap at speed before the wake became readable.
   // (With its head at the board, no fade at the board: the water is white right off the tail.)
   const ends=T.MathUtils.smoothstep(h.age-path[0].age,0,.16)*(live?1:T.MathUtils.smoothstep(age,0,.025));
   const lipFade=1-T.MathUtils.smoothstep(h.u,.245,.275); // the trail never wraps over the folding lip
   const fade=Math.max(0,1-age/WAKE_LIFE)*lipFade,foamStrength=clamp(ends*Math.pow(fade,1.6)*planing*(.88+load*.34)*WAKE_INTENSITY,0,1);st.a[i]=foamStrength;
   // The rail roots a compact, curled sheet; the crest rolls outward and
   // slightly back instead of stretching into a triangular billboard.
   const plumeLoad=T.MathUtils.smoothstep(load,.05,.6),plumeFade=Math.pow(Math.max(0,1-age/1.25),1.1);
   // The lofted throw is a fresh burst, not a second long-lived wake ribbon.
   // Keeping it short prevents the widening fan from stretching into a flat
   // triangular panel over several seconds of path history.
   const sheet=ends*plumeFade*plumeLoad*planing*Math.abs(turnSide)*WAKE_INTENSITY,flutter=Math.sin(h.age*9.7)*.12;
   const burst=.9+.1*Math.sin(h.age*3.1); // smooth along the path; per-station random sizes read as segments
   // Square power carves throw a far bigger curtain than an ordinary turn.
   const power=.7+.9*carve;
   const lateral=[-.025,.015+load*.045,.065+load*.12,.12+load*.22,.19+load*.35,.27+load*.50,.36+load*.67,.46+load*.84,.56+load*1.0,.65+load*1.12,.65+load*1.05,.48+load*.72];
   const lift=[.018,.045+load*.09,.10+load*.21,.18+load*.38,.29+load*.60,.41+load*.83,.51+load*1.05,.58+load*1.23,.61+load*1.35,.59+load*1.39,.38+load*1.08,.16+load*(.70+flutter+speed/24*.08)];
   const trail=[.22,.25,.29,.34,.39,.44,.49,.54,.58,.63,.66,.58],bandAlpha=[.94,.98,1,1,.99,.97,.94,.89,.82,.76,.61,.42];
   for(let band=0;band<PLUME_BANDS;band++){
    const vertex=i*PLUME_BANDS+band;
    const crossShift=outside+turnSide*lateral[band]*2.08*throwGrowth*burst*power;
    a.copy(c.position).addScaledVector(tangent,BOARD.tail+.16-trail[band]*.18).addScaledVector(c.normal,.025).addScaledVector(side,crossShift);
    // Lateral distance lies along the sloping face, but thrown water rises
    // into the air; cancel the face's vertical component before adding lift.
    const fall=4.905*Math.max(0,age-.40)**2*(band/(PLUME_BANDS-1));
    a.y+=Math.max(.015,lift[band]*2.02*throwGrowth*burst*power-fall)-side.y*crossShift;
    a.toArray(plumePos,vertex*3);
    // The shared foam shader feathers at u=0 and u=1. Keep this narrower
    // plume profile inside its soft region so the rail root and crest render.
    plumeUv[vertex*2]=.10+band/(PLUME_BANDS-1)*.80;plumeUv[vertex*2+1]=h.age;
    plumeAlpha[vertex]=sheet*bandAlpha[band]*(.75+.45*carve);
   }
   if(gap>.2){st.a[i]=0;for(let band=0;band<PLUME_BANDS;band++)plumeAlpha[i*PLUME_BANDS+band]=0;}
   if(age>1.9)return;
   const emissionTime=time-age,origin=faceContact(h.x,h.u,emissionTime,s),nextOrigin=gap>0&&gap<.2?faceContact(next.x,next.u,emissionTime+gap,s):origin;
   const before=faceContact(h.x,h.u,emissionTime-.02,s),after=faceContact(h.x,h.u,emissionTime+.02,s);
   const waterVelocity=after.position.sub(before.position).multiplyScalar(25);
   if(turnSide&&planing>.1){
    a.copy(origin.position).addScaledVector(tangent,BOARD.tail+.14).addScaledVector(side,turnSide*.16).addScaledVector(origin.normal,.035);
    curls.emit(a,waterVelocity,ejection.copy(side).multiplyScalar(turnSide),origin.normal,age,load,h.age,wind);
   }
   // Turn spray is now a real particle stream (surf-carve-spray.ts); these
   // path-derived droplets drew one fan per path station: a comb of spokes.
   if(!LEGACY_SPRAY||i>=stations)return;
   for(let j=0;j<DROPS;j++){
    const index=i*DROPS+j,r=seed(Math.round(h.age*120)*71+j),r2=seed(j*131+Math.round(h.age*120)*47),isMist=j<Math.floor(DROPS*(.84+.12*load));
    // No interval can bridge a flight or invent new water contacts.
    const between=gap>0&&gap<.2?(j+.5)/DROPS:0,particleAge=age-gap*between;
    const life=isMist?1.15+load*.72:.44+load*.68;
    if(particleAge<0||particleAge>life||planing<.01||r2>(.15+load*.85))continue;
    const sign=turnSide||(j%2?1:-1),fan=.25+r*.75;
    // Keep the spray mass near its source: the old 10+ m/s lateral throw made
    // bright, isolated beads that sailed away from the rail like confetti.
    // A slower, heavier arc lets the connected foam curtain read first, with
    // a fine salt mist lifting above it and falling back onto the face.
    const sideThrow=isMist?1.5+load*(6+r*2.4):1.2+load*(4.2+r*1.8),liftThrow=isMist?1.4+load*(3+r*1.7):1.2+load*(2+r*1.6);
    velocity.copy(waterVelocity).addScaledVector(tangent,speed*.10-.8).addScaledVector(side,sign*sideThrow*fan).addScaledVector(origin.normal,liftThrow);
    a.lerpVectors(origin.position,nextOrigin.position,between).addScaledVector(tangent,BOARD.tail+.14+(r2-.5)*.16).addScaledVector(side,sign*.18).addScaledVector(origin.normal,.035).addScaledVector(velocity,particleAge);
    a.y-=4.905*particleAge*particleAge;const drift=windDrift(particleAge,isMist?.8:.25);a.x+=wind[0]*drift;a.z+=wind[1]*drift;
    const clearance=b.copy(a).sub(c.position).dot(c.normal),settle=T.MathUtils.smoothstep(clearance,-.03,.10);
    const fadeIn=T.MathUtils.smoothstep(particleAge,0,.045),fadeOut=Math.pow(Math.max(0,1-particleAge/life),isMist?1.2:.65);
    sprayAlpha[index]=settle*fadeIn*fadeOut*planing*(isMist?.30+load*.55:.72)*(.5+load*.5)*WAKE_INTENSITY;if(sprayAlpha[index]>.001)visibleDrops++;
    a.toArray(sprayPositions,index*3);velocity.y-=9.81*particleAge;velocity.toArray(velocities,index*3);mist[index]=isMist?1:0;
    // Fine mist stays as airy grain; coarse drops remain readable but small.
    radii[index]=isMist?(.055+Math.min(particleAge,1.1)*.075+r*.02)*(.8+.6*load):.009+r*.020;
   }
  });
  let jetCount=0;
  if(LEGACY_SPRAY&&board?.grounded&&m.speed>1){
   const contact=faceContact(m.x,m.u,time,s),load=clamp(Math.max(Math.sqrt(Math.abs(m.bank)/.6),board.lipSlide??0,board.blast??0),0,1),speed=T.MathUtils.smoothstep(m.speed,.45,4.4);
   tangent.set(1,0,0).applyQuaternion(board.quaternion);side.crossVectors(tangent,contact.normal).normalize();
   const wet=(local:T.Vector3)=>{const p=local.applyQuaternion(board.quaternion).add(board.position),water=board.surface?.(p,m.u)??projectToFace(p,m.u,time,s);return {water,gap:p.sub(water.position).dot(water.normal)};};
   // Keep live spray at the tail. A rail-long wash used to put a milky strip
   // directly beneath the board and made it look as if the board was dragging foam.
   const origins=[-1,1].map(sign=>{
    const x=BOARD.tail+.14,z=sign*boardWidth((x-BOARD.tail)/BOARD.length)*.9,tail=wet(new T.Vector3(x,boardBottom(x,z),z));
    // Lip-slides can lift the rear rail clear of the analytic face; keep their
    // displaced-water jet anchored to the projected tail contact.
    return Math.max(board.lipSlide??0,board.blast??0)>.5?{water:tail.water,gap:0}:tail;
   });
   const exitSide=sprayExitSide(m.bank),tailWet=origins.some(origin=>origin.gap<=.09);
   for(let j=0;j<JETS;j++){
    // A carve displaces water under the hull and out of the opposite tail
    // edge. That exit may be above the face while the loaded rail is wet.
    // Never replace it with a jet on the clean/inside edge just because that
    // edge is lower. In trim both wet tail corners can leave a narrow trail.
    const edge=exitSide?(exitSide>0?1:0):j%2,{water,gap}=origins[edge];
    if(exitSide?!tailWet:gap>.09)continue;
    const r=seed(j*23),r2=seed(j*17+5),grain=seed(j*43+19),fine=j<Math.floor(JETS*(.94+.04*load)),life=(fine?.52:.34)+r2*(fine?.22:.11);
    // Irrational phase spacing avoids the dotted clockwork arc of a regular
    // emitter. A loaded carve uses only the outward tail exit; straight-line
    // spray still fans from both rails behind the tail.
    const phase=((m.age*(fine?2.15:2.65)+seed(j*7+31)*.61803398875)%1+1)%1,t=phase*life,index=stations*DROPS+j;
    const sign=exitSide||(edge?1:-1),sideJitter=(r-.5)*(.10+load*.30),blastThrow=1+.9*(board.blast??0),sideThrow=(fine?1.1+load*(5.6+grain*2.4):1.0+load*(4.2+grain*2.0))*blastThrow,liftThrow=(fine?.9+load*(3+grain*1.8):.8+load*(2.2+grain*1.5))*(1+1.1*(board.blast??0));
    velocity.copy(tangent).multiplyScalar(-m.speed*(.58+r*.38)).addScaledVector(side,sign*sideThrow+sideJitter).addScaledVector(water.normal,liftThrow);
    a.copy(water.position).addScaledVector(water.normal,.025).addScaledVector(side,sideJitter*.45).addScaledVector(velocity,t);a.y-=4.905*t*t;const drift=windDrift(t,fine?.9:.42);a.x+=wind[0]*drift;a.z+=wind[1]*drift;a.toArray(sprayPositions,index*3);velocity.y-=9.81*t;velocity.toArray(velocities,index*3);
    mist[index]=fine?1:0;radii[index]=fine?.065+t*.10+grain*.025:.009+r2*.020;
    sprayAlpha[index]=speed*T.MathUtils.smoothstep(t,0,.012)*Math.pow(Math.max(0,1-t/life),fine?.72:.58)*(fine?.34+load*.15:.64)*WAKE_INTENSITY;if(sprayAlpha[index]>.001)visibleDrops++;
   }
   jetCount=JETS;
  }
  // Off the tail straight back along the board for its first stretch (WAKE_ALIGN), then onto his track.
  if(board?.grounded&&path.length>1){
   const n=path.length-1;fwd.set(1,0,0).applyQuaternion(board.quaternion);
   track.set(st.cx[n]-st.cx[n-1],st.cy[n]-st.cy[n-1],st.cz[n]-st.cz[n-1]);
   const share=Math.max(tubeLook,track.lengthSq()>1e-8?1-T.MathUtils.smoothstep(fwd.angleTo(track),WAKE_ALIGN.most*.7,WAKE_ALIGN.most):0);
   const reach=WAKE_ALIGN.reach+(WAKE_ALIGN.tubeReach-WAKE_ALIGN.reach)*tubeLook;
   if(share>0){
    const head=contacts[n].normal,across=onAxis.crossVectors(fwd,head).normalize(),tx=st.cx[n],ty=st.cy[n],tz=st.cz[n];
    const ax=across.x,ay=across.y,az=across.z;
    for(let k=n-1;k>=0;k--){
     const age=m.age-path[k].age;if(age>reach||path[k+1].age-path[k].age>.2)break; // (not across a flight)
     const w=share*(1-T.MathUtils.smoothstep(age,reach*.3,reach));
     // (Its point on the board's line behind the tail, as far back as it is: measured along that line, a board pointing far
     // off his track squeezed the trail into a stub at the tail.)
     const back=Math.hypot(tx-st.cx[k],ty-st.cy[k],tz-st.cz[k]);
     st.cx[k]+=(tx-fwd.x*back-st.cx[k])*w;st.cy[k]+=(ty-fwd.y*back-st.cy[k])*w;st.cz[k]+=(tz-fwd.z*back-st.cz[k])*w;
     const flip=st.sx[k]*ax+st.sy[k]*ay+st.sz[k]*az<0?-1:1;
     st.sx[k]+=(ax*flip-st.sx[k])*w;st.sy[k]+=(ay*flip-st.sy[k])*w;st.sz[k]+=(az*flip-st.sz[k])*w;
    }
    const flip=st.sx[n]*ax+st.sy[n]*ay+st.sz[n]*az<0?-1:1;st.sx[n]=ax*flip;st.sy[n]=ay*flip;st.sz[n]=az*flip;
   }
  }
  // The foam ribbon, one continuous strip per stretch of water contact (a new landing begins a
  // separate strip; never span the airborne interval): the centre line, width, lean and strength
  // smoothed along it, then drawn through a Catmull-Rom curve, RIB rows between stations, so the
  // trail bends in flowing curves instead of the 16 Hz stations' straight segments and steps.
  let indexCount=0,plumeIndexCount=0,row=0;const index=geometry.index!,plumeIndexAttribute=plumeGeo.index!;
  const P=(arr:Float32Array,k:number,s0:number,s1:number)=>arr[Math.min(s1-1,Math.max(s0,k))];
  for(let s0=0;s0<path.length;){
   let s1=s0+1;while(s1<path.length&&path[s1].age-path[s1-1].age<=.2)s1++;
   smoothAlong(st.cx,s0,s1,2,sm.cx);smoothAlong(st.cy,s0,s1,2,sm.cy);smoothAlong(st.cz,s0,s1,2,sm.cz);
   smoothAlong(st.w,s0,s1,6,sm.w);smoothAlong(st.o,s0,s1,6,sm.o);smoothAlong(st.a,s0,s1,2,sm.a);
   // (Its sides smoothed and curved too: linear between stations, they kinked the edges at every one, a sawtooth.)
   smoothAlong(st.sx,s0,s1,3,sm.sx);smoothAlong(st.sy,s0,s1,3,sm.sy);smoothAlong(st.sz,s0,s1,3,sm.sz);
   const first=row;
   for(let k=s0;k<s1;k++)for(let r=0;r<(k<s1-1?RIB:1);r++){
    const t=r/RIB,t2=t*t,t3=t2*t,c=(arr:Float32Array)=>{const p0=P(arr,k-1,s0,s1),p1=P(arr,k,s0,s1),p2=P(arr,k+1,s0,s1),p3=P(arr,k+2,s0,s1);
     return .5*(2*p1+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t2+(-p0+3*p1-3*p2+p3)*t3);},l=(arr:Float32Array)=>P(arr,k,s0,s1)+(P(arr,k+1,s0,s1)-P(arr,k,s0,s1))*t;
    side.set(c(sm.sx),c(sm.sy),c(sm.sz)).normalize();
    const w=c(sm.w),o=c(sm.o);velocity.set(c(sm.cx),c(sm.cy),c(sm.cz));
    a.copy(velocity).addScaledVector(side,o-w);b.copy(velocity).addScaledVector(side,o+w);
    a.toArray(positions,row*6);b.toArray(positions,row*6+3);const ag=l(st.age);coords.set([0,ag,1,ag],row*4);alphas[row*2]=alphas[row*2+1]=Math.max(0,l(sm.a));
    if(row>first){const q=(row-1)*2;for(const v of [q,q+1,q+2,q+1,q+3,q+2])index.setX(indexCount++,v);}
    row++;
   }
   s0=s1;
  }
  for(let i=0;i<path.length-1;i++)if(path[i+1].age-path[i].age<=.2){for(let band=0;band<PLUME_BANDS-1;band++){const n=i*PLUME_BANDS+band;for(const v of [n,n+1,n+PLUME_BANDS,n+1,n+PLUME_BANDS+1,n+PLUME_BANDS])plumeIndexAttribute.setX(plumeIndexCount++,v);}}
  index.needsUpdate=true;plumeIndexAttribute.needsUpdate=true;geometry.setDrawRange(0,indexCount);plumeGeo.setDrawRange(0,plumeIndexCount);for(const attribute of Object.values(geometry.attributes))attribute.needsUpdate=true;for(const attribute of Object.values(plumeGeo.attributes))attribute.needsUpdate=true;
  curls.commit();sprayGeometry.setDrawRange(0,stations*DROPS+jetCount);for(const attribute of Object.values(sprayGeometry.attributes))attribute.needsUpdate=true;
 },dispose(){curls.dispose();mesh.removeFromParent();geometry.dispose();plumeGeo.dispose();material.dispose();plumeMaterial.dispose();sprayGeometry.dispose();sprayMaterial.dispose();}};
}
