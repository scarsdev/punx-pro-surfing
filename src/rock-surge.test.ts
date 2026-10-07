import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ROCK_SURGE,createRockField,createRockSurge,insideOutline,shoreSwell,shoreWaves,type RockOutline} from './rock-surge';
import {createBreakProfile,type BreakId} from './break-profile';
import {ridingDefaults,type WaveSettings} from './wave';
import {PerspectiveCamera} from 'three';

// A 4 m x 20 m rock standing in the surf, its length along z.
const rock:RockOutline={poly:Float32Array.from([0,0,4,0,4,20,0,20]),bounds:[0,4,0,20]};
const at=(f:ReturnType<typeof createRockField>,x:number,z:number)=>Math.round((z-f.z0)/f.dx)*f.nx+Math.round((x-f.x0)/f.dx);
/** The first water cell off the rock's +x face, at z. */
const faceCell=(f:ReturnType<typeof createRockField>,z:number)=>{let k=at(f,2,z);while(f.solid[k])k++;return k;};

test('the rock is a solid wall in the field, its edge cells facing out of it',()=>{
 const f=createRockField(rock);
 assert.equal(insideOutline(rock.poly,2,10),true);assert.equal(insideOutline(rock.poly,6,10),false);
 assert.equal(f.solid[at(f,2,10)],1);assert.equal(f.solid[at(f,8,10)],0);
 const k=faceCell(f,10);assert.equal(f.edge[k],1,'the cell against the face');
 assert.ok(f.nxs[k]>.9,'its normal points away from the rock (+x)');
 assert.equal(f.edge[at(f,12,10)],0);
});

// The player (Oct 2026): fluid dynamics round the rock. Water rising against it piles up and radiates back out.
test('a wave rising against the rock piles up on it and radiates out round it, then settles, never blowing up',()=>{
 const f=createRockField(rock),n=f.nx*f.nz,now=new Float32Array(n),then=new Float32Array(n),dt=1/60;
 const away=at(f,14,10),far=faceCell(f,10);let peakAway=0,peakFace=0;
 for(let s=0;s<60*6;s++){
  then.set(now);const t=s*dt,level=Math.min(1.2,Math.max(0,(t-.2)*2)); // the wave's water rises 1.2 m over 0.6 s
  now.fill(level);f.step(dt,now,then);
  peakFace=Math.max(peakFace,f.h[far]);peakAway=Math.max(peakAway,Math.abs(f.h[away]));
  for(let k=0;k<n;k+=97)assert.ok(Number.isFinite(f.h[k])&&Number.isFinite(f.v[k]));
 }
 assert.ok(peakFace>.05,`piled up against the face (${peakFace.toFixed(3)} m)`);
 assert.ok(peakAway>.005,`reflected swell reached 10 m out (${peakAway.toFixed(4)} m)`);
 // Settled once the water stops rising (damped, the sponge soaks it at the edges).
 let energy=0;for(let k=0;k<n;k++)energy+=f.h[k]*f.h[k]+f.v[k]*f.v[k];
 for(let s=0;s<60*8;s++){then.set(now);f.step(dt,now,then);}
 let after=0;for(let k=0;k<n;k++)after+=f.h[k]*f.h[k]+f.v[k]*f.v[k];
 assert.ok(after<energy*.2,`it settles (${after.toExponential(2)} from ${energy.toExponential(2)})`);
});

test('foam whitens where the water hits, stays bounded and drains; spray only off a hard hit',()=>{
 const f=createRockField(rock),n=f.nx*f.nz,now=new Float32Array(n),then=new Float32Array(n),dt=1/60;
 let bursts=0;const burst=()=>{bursts++;};
 // A slow rise (.3 m/s): foam, no spray.
 for(let s=0;s<60;s++){then.set(now);now.fill(s*dt*.3);f.step(dt,now,then,burst);}
 assert.equal(bursts,0,'no spray off a gentle rise');
 const face=faceCell(f,10);assert.ok(f.foam[face]>0);
 // A hard hit (2 m/s): spray, and the foam stays within bounds.
 for(let s=0;s<30;s++){then.set(now);now.fill(.3+s*dt*2);f.step(dt,now,then,burst);}
 assert.ok(bursts>0,'spray off a hard hit');assert.ok(ROCK_SURGE.splashRise<2);
 let most=0;for(let k=0;k<n;k++)most=Math.max(most,f.foam[k]);assert.ok(most<=1.6);
 let peak=f.foam[face];
 for(let s=0;s<60*6;s++){then.set(now);f.step(dt,now,then,burst);peak=Math.max(peak,f.foam[face]);}
 assert.ok(f.foam[face]<peak*.25,`it drains away (${f.foam[face].toFixed(3)} of ${peak.toFixed(3)})`);
 assert.equal(f.foam[at(f,2,10)],0,'none on the rock itself');
});

// Between the main waves the beach's own shorebreak drives the rock's water, on the beach's clock (shore-water.ts).
test('the shorebreak keeps the beach\'s clock: each wave runs in, grows to its break, lands on the waterline on time, gone up the sand',()=>{
 const shore={period:14,height:2.4,root:[0,0] as const,seaward:[0,-1] as const,p:[120,340] as const},o=ROCK_SURGE.shore;
 const tracks=new Map<number,{t:number,tau:number,crest:number,height:number}[]>();
 for(let t=200;t<320;t+=.05){
  for(const w of shoreWaves(t,shore)){if(!tracks.has(w.id))tracks.set(w.id,[]);tracks.get(w.id)!.push({t,tau:w.tau,crest:w.crest,height:w.height});}
  assert.ok(shoreSwell(-20,t,shore)<1e-3,'nothing far up the beach');
 }
 const landed:number[]=[];
 for(const [id,track] of tracks){
  if(track[0].tau>-14||track.at(-1)!.tau<1)continue; // only waves followed all the way in
  for(let i=1;i<track.length;i++)assert.ok(track[i].crest<=track[i-1].crest+1e-9,`wave ${id} only comes in`);
  const peak=track.reduce((a,b)=>b.height>a.height?b:a);
  assert.ok(peak.tau>=-o.Tb-.06&&peak.tau<=.06,`wave ${id} is at its highest as it breaks (tau ${peak.tau.toFixed(2)})`);
  assert.ok(peak.height>.4&&peak.height<4.6,`a Waimea-sized shorebreak (${peak.height.toFixed(2)} m)`);
  assert.ok(track[0].height<peak.height*.95&&track[0].crest>40,`it comes from the open water (${track[0].crest.toFixed(0)} m out) and steepens`);
  const land=track.find(p=>p.tau>=0)!;assert.ok(Math.abs(land.crest-.2)<.25,`its bore reaches the waterline at tau 0 (${land.crest.toFixed(2)} m)`);
  assert.ok(track.at(-1)!.height<peak.height*.2,'and fades up the sand');
  landed.push(land.t);
 }
 assert.ok(landed.length>=6,`waves followed in (${landed.length})`);
 landed.sort((a,b)=>a-b);
 for(let i=1;i<landed.length;i++){const gap=landed[i]-landed[i-1];assert.ok(gap>shore.period*.5&&gap<shore.period*1.6,`about a period apart, not a metronome (${gap.toFixed(1)} s)`);}
});

test('the beach round the rock takes no foam and is no face; foam keeps to the rock',()=>{
 const f=createRockField({...rock,ground:(_x,z)=>z>28?.6:-2}),n=f.nx*f.nz,now=new Float32Array(n),then=new Float32Array(n),dt=1/60;
 const sand=at(f,2,32),water=at(f,2,27);
 assert.equal(f.land[sand],1);assert.equal(f.land[water],0);assert.equal(f.edge[sand],0,'no rock face on the beach');
 assert.equal(f.edge[at(f,2,28.4)],0);
 for(let s=0;s<60*4;s++){then.set(now);now.fill(Math.min(1.2,s*dt*1.5));f.step(dt,now,then);}
 for(let k=0;k<n;k++)if(f.land[k])assert.equal(f.foam[k],0);
 assert.equal(f.near[sand],0);assert.ok(f.near[faceCell(f,10)]>.99,'full foam against the face');
 assert.equal(f.near[at(f,4+ROCK_SURGE.foamNear[1]+1,10)],0,'none out in the open');
});

test('rendered, the surge stays finite and bounded, throws spray when a wave hits, and rests unseen',()=>{
 const p=createBreakProfile('waimea' as BreakId,1),s={...ridingDefaults,profile:p} as WaveSettings;
 const shore={period:14,height:2.4,root:[2,-1] as const,seaward:[0,-1] as const,p:[120,340] as const};
 const surge=createRockSurge({...rock,poly:Float32Array.from([0,-1,4,-1,4,-45,0,-45]),bounds:[0,4,-45,-1]},shore);
 let spray=0,surgeUp=0;
 const started=performance.now();
 for(let i=0;i<60*30;i++){surge.update(1/60,100+i/60,s);const st=surge.stats;spray=Math.max(spray,st.spray);surgeUp=Math.max(surgeUp,st.surge);
  assert.ok(Number.isFinite(st.pile)&&st.pile<3&&st.foam<=1.6);}
 const each=(performance.now()-started)/(60*30);
 assert.ok(spray>0,'spray off the shorebreak hitting it');assert.ok(surgeUp>.3,`the water surges up its face (${surgeUp.toFixed(2)} m)`);
 const colour=(surge.root.children[0] as import('three').Mesh).geometry.getAttribute('color');
 for(let k=3;k<colour.array.length;k+=4)assert.ok(colour.array[k]>=0&&colour.array[k]<=1);
 assert.ok(each<6,`cheap enough to run every frame (${each.toFixed(2)} ms)`);
 // Looked away from, it is hidden and soon rests, cleared.
 const away=new PerspectiveCamera(50,1,.1,2000);away.position.set(0,5,600);away.lookAt(0,5,1200);away.updateMatrixWorld();
 for(let i=0;i<60*5;i++)surge.update(1/60,130+i/60,s,away);
 assert.equal(surge.root.visible,false);assert.equal(surge.stats.pile,0);assert.equal(surge.stats.foam,0);
 surge.dispose();
});

// The player (Oct 2026): "make the spray bigger on the big set waves".
test('a big set wave bursts far higher and thicker off the rock than an average one',()=>{
 const p=createBreakProfile('waimea' as BreakId,1),s={...ridingDefaults,profile:p} as WaveSettings;
 const shore={period:14,height:2.4,root:[2,-1] as const,seaward:[0,-1] as const,p:[120,340] as const};
 const landed=new Map<number,{t:number;size:number}>();
 for(let t=100;t<500;t+=.05)for(const w of shoreWaves(t,shore))if(w.tau>=0&&!landed.has(w.id))landed.set(w.id,{t,size:w.size/ROCK_SURGE.meanSet});
 const waves=[...landed.values()],set=waves.reduce((a,b)=>b.size>a.size?b:a),usual=waves.reduce((a,b)=>Math.abs(b.size-1)<Math.abs(a.size-1)?b:a);
 assert.ok(set.size>1.35&&Math.abs(usual.size-1)<.1,`a set (${set.size.toFixed(2)}) and an average wave (${usual.size.toFixed(2)})`);
 // Each from before it reaches the rock's tip until it has swept in to the sand.
 const burst=(t0:number)=>{const surge=createRockSurge({...rock,poly:Float32Array.from([0,-1,4,-1,4,-45,0,-45]),bounds:[0,4,-45,-1]},shore);let top=0,drops=0;
  for(let t=t0-13;t<t0+1.5;t+=1/60){surge.update(1/60,t,s);const st=surge.stats;top=Math.max(top,st.sprayTop);drops=Math.max(drops,st.spray);}surge.dispose();return {top,drops};};
 const big=burst(set.t),average=burst(usual.t);
 assert.ok(average.top>1,`an average wave throws some (${average.top.toFixed(1)} m)`);
 assert.ok(big.top>average.top*2.5,`the set throws it much higher (${big.top.toFixed(1)} m vs ${average.top.toFixed(1)} m)`);
 assert.ok(big.drops>average.drops*2,`and much more of it (${big.drops} vs ${average.drops})`);
 assert.ok(big.drops<=ROCK_SURGE.particles);
});

// In the game each new wave restarts the clock: the rock read the jump as water rising 100 m/s and threw
// spray 111 m up. A jump is a cut, and no drop leaves the face faster than splashTop.
test('a jump in the clock throws no spray, and none flies higher than the biggest set could throw it',()=>{
 const p=createBreakProfile('waimea' as BreakId,1),s={...ridingDefaults,profile:p} as WaveSettings;
 const shore={period:14,height:2.4,root:[2,-1] as const,seaward:[0,-1] as const,p:[120,340] as const};
 const surge=createRockSurge({...rock,poly:Float32Array.from([0,-1,4,-1,4,-45,0,-45]),bounds:[0,4,-45,-1]},shore);
 // A moment with a wave halfway along the rock, and one with none near it.
 let full=0,calm=0;for(let t=100;t<160&&!(full&&calm);t+=.1){const h=shoreSwell(25,t,shore);if(!full&&h>1.6)full=t;if(!calm&&shoreSwell(25,t,shore)<.05&&shoreSwell(5,t,shore)<.05&&shoreSwell(44,t,shore)<.05)calm=t;}
 assert.ok(full&&calm);
 for(let i=0;i<60;i++)surge.update(1/60,calm+i/60,s);
 const before=surge.stats.spray;
 surge.update(1/60,full,s); // the clock jumps to the wave mid-sweep
 assert.ok(surge.stats.spray<=before,`no burst off the jump (${before} -> ${surge.stats.spray})`);
 let top=0;for(let i=1;i<60*20;i++){surge.update(1/60,full+i/60,s);top=Math.max(top,surge.stats.sprayTop);}
 const most=ROCK_SURGE.splashTop**2/(2*9.81)+6;
 assert.ok(top>0&&top<most,`spray within reach (${top.toFixed(1)} m, at most ${most.toFixed(1)})`);
 surge.dispose();
});
