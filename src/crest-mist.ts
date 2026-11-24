import * as THREE from 'three';
import {followLight} from './effect-light';
import {barrelDimensions,breakDistance,peelPosition,sampleTravellingWave,smooth,waveLifecycle,type WaveSettings} from './wave';
import {CALM,type WindVector} from './wind';

const rand=(n:number)=>{const x=Math.sin(n*127.1+17.7)*43758.5453;return x-Math.floor(x);};
const lerp=(r:readonly [number,number],t:number)=>r[0]+(r[1]-r[0])*t;

/**
 * V4 · LV curtain's crest mist (water-v5.ts; the user, Oct 2026, of Louis Vuitton's SS27 wave: "add the inner wall
 * scales and the crest mist too"). In the clip a thin haze streams back off the crest top all along the wave, rising
 * slowly as it goes. Here: puffs born on the crest, from `behind` m behind the curl to `ahead` m ahead of it (crowded
 * by the curl), each living `life` s; rising at `rise` m/s and drifting back over the crest, offshore, at `back` m/s
 * (the wave carries them shoreward as it goes); `size` m across as they leave it (wider than tall: streaming back),
 * swelling `grow` times by their end, at most `alpha` thick. Born just shoreward of the crest's top, so they hang over
 * it as in the clip rather than hiding behind it; warm cream, the sunlit haze against the sky.
 */
export const CREST_MIST={count:220,life:[2.2,4] as const,behind:25,ahead:160,rise:[.25,.7] as const,back:[1.2,2.6] as const,
 size:[1.8,3.4] as const,grow:2.6,alpha:.55};
/** How thick the lip veil is where the lip has fallen `drop` of the crest's height below it (0 where it has not yet
 * pitched), `d` m behind the curl's landing (wave.ts breakDistance; ahead of it below 0): the user, Oct 2026, "the
 * vertical sprays should be predominantly coming from the falling lip (the curtain of the barrel) with tapering off
 * lesser intensity the further out to the shoulder", and "5m or more from the lip, barrel curtain apex it should be
 * getting quite minimal". In full off the falling curtain, from its apex (where the lip starts to drop) to where it
 * lands, dying away over the tube behind (by 14 m, or where it closes); ahead of the apex, where the lip stands, a
 * tenth, dying away 40 m out. (The plumes it throws trail on behind it as the curl peels on.) */
export function lipVeilShare(drop:number,d:number,closure:number){
 const curtain=smooth(.03,.2,drop)*(1-smooth(-2,Math.min(14,closure),d));
 return Math.max(curtain,d<4?.1*smooth(-40,-12,d):0);
}
/**
 * V5 · Wind & light's lip veil at the heavy reefs (water-v5.ts V5_CURTAIN; the user, Oct 2026, with photos of Pipeline
 * and big reef waves on an offshore day: "add this lip and barrel curtain look"). The wind up the face tears spray off
 * the top of the lip and blows it up and back over the crest in tall streaky plumes, a veil of white strands standing
 * up to one and a half wave heights over it, off the curl's falling lip (lipVeilShare), a little way on toward the
 * shoulder. Each column `size` m across, `aspect` times as tall, rising
 * `rise` m/s as it streams back offshore at `back` m/s; white, the sunlit spray against the sky.
 */
export const LIP_VEIL={count:300,life:[1.6,2.8] as const,behind:24,ahead:26,rise:[3.2,5.6] as const,back:[.4,1.2] as const,
 size:[1.6,3.4] as const,grow:2.4,alpha:.9,fade:.25,aspect:1.4,foot:.45,forward:.2,crowd:1,bursts:.6,anchor:1,curtain:true,streaks:1,tint:[1,1,1] as const};
/** A haze off the crest (CREST_MIST's fields), and optionally: `aspect` its height over its width (wider than tall,
 * .45, by default), `foot` how much of its height stands above the crest at birth (0: centred just over it), `forward`
 * m shoreward of the crest's top it is born (.6), `crowd` how it crowds toward the curl (1.6; 1 = evenly along the
 * wave), `thin` the share of `ahead` from which it thins out (.55), `bursts` how much it comes in gusts along the
 * wave, thick plumes with clearer air between (0: evenly), `anchor` the share of its rise that stretches it up from
 * where it left rather than lifting it off (0: the whole puff rises), `curtain` thick only off the curl's falling lip
 * (lipVeilShare; otherwise thinning out from `thin` of `ahead`), `fade` the share of its life from which it fades
 * (.45: a plume thins out early, before the curl has peeled far on from it), `streaks` drawn as streaky columns (0: soft
 * puffs), `tint` its colour (warm cream). */
export type MistStyle={readonly count:number;readonly life:readonly [number,number];readonly behind:number;readonly ahead:number;
 readonly rise:readonly [number,number];readonly back:readonly [number,number];readonly size:readonly [number,number];
 readonly grow:number;readonly alpha:number;readonly aspect?:number;readonly foot?:number;readonly forward?:number;
 readonly crowd?:number;readonly thin?:number;readonly bursts?:number;readonly anchor?:number;readonly curtain?:boolean;readonly fade?:number;readonly streaks?:number;readonly tint?:readonly [number,number,number]};

/** One puff's life (deterministic: scrubbing the timeline needs no history). */
export function mistLife(index:number,time:number,c:MistStyle=CREST_MIST){
 const life=lerp(c.life,rand(index+401));
 const clock=time/life+rand(index+613),cycle=Math.floor(clock);
 const birth=(cycle-rand(index+613))*life,age=time-birth;
 return {life,age,birth,progress:age/life,seed:index+cycle*7919};
}
/** The crest's top at x (wave-local): the highest of the crest's samples, from the lip's tip over to the back. */
export function crestTop(x:number,time:number,s:WaveSettings){
 let best:[number,number,number]=[x,-Infinity,0];
 for(const u of [2.5/7,3/7,3.5/7,4/7,4.5/7,5/7]){const p=sampleTravellingWave(x,u,Math.max(0,time),s);if(p[1]>best[1])best=[p[0],p[1],p[2]];}
 return best;
}
/** How far the lip at x has fallen below the crest, as a share of the crest's height (0 before it pitches). */
export function lipDrop(x:number,time:number,s:WaveSettings){
 const tip=sampleTravellingWave(x,4/7,Math.max(0,time),s)[1],roof=sampleTravellingWave(x,5/7,Math.max(0,time),s)[1];
 return Math.max(0,roof-tip)/Math.max(1,roof);
}
/** Where the puff `index` was born and how strong, at its birth (only the wave's own shape: cached per life). */
function mistLaunch(index:number,birth:number,seed:number,s:WaveSettings,c:MistStyle=CREST_MIST){
 const state=waveLifecycle(birth,s),pocket=peelPosition(state.peelTime,s);
 const f=Math.pow((index+rand(seed+7))/c.count,c.crowd??1.6);
 const x=pocket-c.behind+(c.behind+c.ahead)*f;
 // (In gusts along the wave, as the wind tears the lip: thick plumes, clearer air between, drifting down the line.)
 const gust=c.bursts?1-c.bursts+c.bursts*smooth(.15,.75,.5+.5*Math.sin(x*.11+birth*.7)*Math.sin(x*.037-birth*.31+1.3)):1;
 const along=c.curtain?lipVeilShare(lipDrop(x,birth,s),breakDistance(x,state.peelTime,s),barrelDimensions(s,x).closure):1-smooth(c.ahead*(c.thin??.55),c.ahead,x-pocket);
 const strength=birth<0||s.secret?0:smooth(.08,.65,state.breaking)*along*gust;
 return {base:crestTop(x,birth,s),strength};
}
/** A puff as it is at this time: where (wave-local), its size and how thick. */
export function mistPuff(index:number,time:number,s:WaveSettings,wind:WindVector=CALM,launch?:ReturnType<typeof mistLaunch>,c:MistStyle=CREST_MIST){
 const e=mistLife(index,time,c),l=launch??mistLaunch(index,e.birth,e.seed,s,c);
 const r=rand(e.seed+29),grow=1+(c.grow-1)*e.progress,size=lerp(c.size,rand(e.seed+11)),lift=e.age*lerp(c.rise,r),anchor=c.anchor??0;
 // (Anchored, a plume stays rooted where it tore off and stretches up; a puff rises whole.)
 const height=size*(c.aspect??.45)*grow+anchor*lift;
 return {x:l.base[0]+wind[0]*e.age*.35+Math.sin(e.seed)*e.age*.15,
  y:l.base[1]+.35+(c.foot??0)*height+(1-anchor)*lift,
  z:l.base[2]+(c.forward??.6)+e.age*(s.waveSpeed/3.6-lerp(c.back,rand(e.seed+43)))+wind[1]*e.age*.35,
  width:size*grow,height,
  alpha:c.alpha*l.strength*smooth(0,.15,e.progress)*(1-smooth(c.fade??.45,1,e.progress))*(.6+.4*rand(e.seed+53)),
  seed:rand(e.seed+91),seedKey:e.seed};
}

export function createCrestMist(c:MistStyle=CREST_MIST,name='LV crest mist'){
 const count=c.count,centres=new Float32Array(count*12),corners=new Float32Array(count*8),data=new Float32Array(count*16),indices:number[]=[];
 for(let i=0;i<count;i++){corners.set([-1,-1,1,-1,-1,1,1,1],i*8);const k=i*4;indices.push(k,k+1,k+2,k+1,k+3,k+2);}
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(centres,3).setUsage(THREE.DynamicDrawUsage));
 geometry.setAttribute('uv',new THREE.BufferAttribute(corners,2));
 geometry.setAttribute('mistData',new THREE.BufferAttribute(data,4).setUsage(THREE.DynamicDrawUsage));geometry.setIndex(indices);
 // Soft, torn haze: thinner toward its edges, fraying into wisps, faded right at the camera (in the tube).
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,
  uniforms:{mistGain:{value:1},mistStreaks:{value:c.streaks??0},mistTint:{value:new THREE.Color(...(c.tint??[1,.96,.9]))}},
  vertexShader:`attribute vec4 mistData;uniform float mistStreaks;varying vec2 mistUv;varying float mistAlpha,mistSeed;
   void main(){mistUv=uv;mistAlpha=mistData.z;mistSeed=mistData.w;
    vec4 p=modelViewMatrix*vec4(position,1.);mistAlpha*=smoothstep(2.5,9.,-p.z);
    float a=(mistSeed-.5)*mix(.5,.25,mistStreaks);p.xy+=mat2(cos(a),-sin(a),sin(a),cos(a))*(uv*mistData.xy*.5);
    gl_Position=projectionMatrix*p;}`,
  fragmentShader:`uniform float mistGain,mistStreaks;uniform vec3 mistTint;varying vec2 mistUv;varying float mistAlpha,mistSeed;
   float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
   void main(){vec2 p=mistUv;float s=mistSeed*97.;
    float n=.6*noise(p*2.2+s)+.3*noise(p*5.1+s*1.7)+.1*noise(p*11.+s*2.3);
    float r=length(p*vec2(1.,1.15));
    float body=(1.-smoothstep(.25,1.,r+(n-.5)*.55))*(.35+.65*n);
    if(mistStreaks>0.){
     // Streaky columns (a lip veil): spray torn off the lip in fine vertical strands, thick at its foot where it
     // leaves the crest and thinning up into haze, frayed at the top and soft at the sides; never a round puff.
     // (A plume: narrow at its foot, fanning out and fraying as it rises; its top torn into wisps, never a flat edge.)
     float rise=.5+.5*p.y,cols=.55*noise(vec2(p.x*3.4+s,p.y*.5+s*.3))+.3*noise(vec2(p.x*9.+s*1.3,p.y*1.1))+.15*noise(vec2(p.x*23.-s,p.y*2.4+s));
     float wisp=noise(vec2(p.x*2.6-s,p.y*1.7+s*.7));
     float edge=1.-smoothstep(.2,1.,abs(p.x)/mix(.6,1.,rise)+(cols-.5)*.6);
     float top=1.-smoothstep(-.5,.95,p.y+(wisp-.5)*1.1),foot=smoothstep(-1.,-.94,p.y);
     float strands=(.25+.75*smoothstep(.35,.75,cols))*(.55+.45*noise(vec2(p.x*5.+s,p.y*3.2-s)));
     // (Glittering with drops, as in the user's photo: fine specks of white through it, most in its thinner parts.)
     float drops=smoothstep(.72,.92,noise(vec2(p.x*38.+s,p.y*24.-s)));
     body=mix(body,min(1.,edge*top*foot*(strands+drops*.5*(1.-strands))*mix(1.5,.3,rise)),mistStreaks);
    }
    body*=mistGain;
    if(body*mistAlpha<.003)discard;
    gl_FragColor=vec4(mistTint,mistAlpha*body);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});followLight(material);
 const mesh=new THREE.Mesh(geometry,material);mesh.name=name;mesh.frustumCulled=false;mesh.visible=false;
 // Where each puff was born is fixed for its life: only re-asked when a new life starts or the wave changes.
 const cache:({seed:number;launch:ReturnType<typeof mistLaunch>}|undefined)[]=new Array(count);let cachedSettings='';
 function update(time:number,s:WaveSettings,wind:WindVector=CALM){
  const key=JSON.stringify(s);if(key!==cachedSettings){cache.fill(undefined);cachedSettings=key;}
  for(let i=0;i<count;i++){
   const e=mistLife(i,time,c);let k=cache[i];
   if(!k||k.seed!==e.seed){k={seed:e.seed,launch:mistLaunch(i,e.birth,e.seed,s,c)};cache[i]=k;}
   const p=mistPuff(i,time,s,wind,k.launch,c);
   for(let j=0;j<4;j++){centres.set([p.x,p.y,p.z],i*12+j*3);data.set([p.width,p.height,p.alpha,p.seed],i*16+j*4);}
  }
  geometry.attributes.position.needsUpdate=true;geometry.attributes.mistData.needsUpdate=true;
 }
 return {mesh,material,update,dispose(){geometry.dispose();material.dispose();}};
}
