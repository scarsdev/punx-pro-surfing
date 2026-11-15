import test from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,breakPosition,breakPeelTime,type BreakId} from './break-profile';
import {ridingDefaults,waveColumn,sampleWaveAt,type WaveColumn} from './wave';
import {ROUND_BARREL_STORAGE,ROUND_TUBE_COBALT,roundBarrelChoice,roundBarrelParam,roundTubeChoice,roundTubeColours,roundTubeWater,setRoundTubeWater,type RoundBarrel} from './round-tube';

// ROUND TUBE (round-tube.ts, ?barrel=round): the round O everywhere but Teahupoʻo and Pipeline, from where the lip falls.
function column(id:BreakId,roundTube:boolean,q:number,distance:number,height=4){
 const s={...ridingDefaults,height,profile:createBreakProfile(id,1),roundTube},x=breakPosition(s.profile,q);
 return waveColumn(x,breakPeelTime(s.profile,x+distance,s.speed),s,1);
}
const at=(c:WaveColumn,u:number)=>{const p=sampleWaveAt(c,u);return [p[2],p[1]];};
/** The cavity from the face's foot (u 1/7) to the lip's tip (u 3/7): its width over its height. */
function cavity(c:WaveColumn){
 let z0=Infinity,z1=-Infinity,top=-Infinity;
 for(let i=0;i<=80;i++){const [z,y]=at(c,1/7+i/80*(2/7));z0=Math.min(z0,z);z1=Math.max(z1,z);top=Math.max(top,y);}
 return (z1-z0)/top;
}

test('the tube curls over as a round O, a touch wider than tall',()=>{
 for(const id of ['cloudbreak','g-land','desert-point'] as BreakId[])for(const height of [2.5,4,6])for(const distance of [-2,2,6]){
  const ratio=cavity(column(id,true,.3,distance,height));
  assert.ok(ratio>.95&&ratio<1.15,`${id} ${height} m, ${distance} m: ${ratio.toFixed(2)} wide for its height`);
 }
});

test("Teahupoʻo and Pipeline keep their wide pitching tube",()=>{
 for(const id of ['teahupoo','pipeline'] as BreakId[])for(const distance of [-6,-2,2,6]){
  const on=column(id,true,.2,distance),off=column(id,false,.2,distance);
  for(let u=1/7;u<=3/7+1e-9;u+=1/70)assert.deepEqual(at(on,u).map(v=>+v.toFixed(6)),at(off,u).map(v=>+v.toFixed(6)),`${id} ${distance} m, u ${u.toFixed(3)}`);
  assert.ok(on.th>off.th*1.2,`${id}: its lip thickens (${off.th.toFixed(2)} -> ${on.th.toFixed(2)} m)`);
 }
});

test('the lip thickens to a fifth of the wave at most, a heavy lip keeping its own',()=>{
 for(const id of ['cloudbreak','g-land','teahupoo'] as BreakId[])for(const distance of [-2,4]){
  const on=column(id,true,.2,distance),off=column(id,false,.2,distance);
  assert.ok(on.th>=off.th-1e-9&&on.th<=Math.max(off.th,.2*on.h)+1e-9,`${id} ${distance} m: ${off.th.toFixed(2)} -> ${on.th.toFixed(2)} m on a ${on.h.toFixed(1)} m wave`);
 }
});

test('the face ahead of the falling lip, where riders turn and launch, keeps its shape',()=>{
 for(const id of ['cloudbreak','g-land','snapper','teahupoo'] as BreakId[])for(const distance of [-30,-16,-11]){
  const on=column(id,true,.3,distance),off=column(id,false,.3,distance);
  for(let u=1/7;u<=2/7+1e-9;u+=1/70)assert.deepEqual(at(on,u).map(v=>+v.toFixed(6)),at(off,u).map(v=>+v.toFixed(6)),`${id} ${distance} m, u ${u.toFixed(3)}`);
 }
});

test("the tube's cobalt takes a break's own water: Angourie a darker blue-green, Skeleton Bay its sandy brown",()=>{
 const sum=(c:readonly number[])=>c[0]+c[1]+c[2];
 assert.equal(roundTubeWater('cloudbreak'),ROUND_TUBE_COBALT);assert.equal(roundTubeWater(undefined),ROUND_TUBE_COBALT);
 const ang=roundTubeWater('angourie'),skel=roundTubeWater('skeleton-bay');
 for(const k of ['deep','mid','thin'] as const){
  assert.ok(sum(ang[k])<sum(ROUND_TUBE_COBALT[k]),`Angourie's ${k} darker than the cobalt`);
  assert.ok(ang[k][1]>=ang[k][2]*.8&&ang[k][1]>ang[k][0]*3,`Angourie's ${k} blue-green, not blue: ${ang[k]}`);
  assert.ok(skel[k][0]>skel[k][1]&&skel[k][1]>skel[k][2]*2,`Skeleton Bay's ${k} brown: ${skel[k]}`);
 }
 setRoundTubeWater('angourie');assert.deepEqual(roundTubeColours.roundTubeMid.value,[...ang.mid]);
 setRoundTubeWater('teahupoo');assert.deepEqual(roundTubeColours.roundTubeMid.value,[...ROUND_TUBE_COBALT.mid]);
});

test("the pause menu's Round Barrel is remembered, and a link's barrel= wins over it",()=>{
 const stored=(v:string|null)=>({getItem:(k:string)=>k===ROUND_BARREL_STORAGE?v:null});
 assert.equal(roundTubeChoice(new URLSearchParams(''),stored(null)),false);
 assert.equal(roundTubeChoice(new URLSearchParams(''),stored('on')),true);
 assert.equal(roundTubeChoice(new URLSearchParams(''),stored('off')),false);
 assert.equal(roundTubeChoice(new URLSearchParams('barrel=round'),stored('off')),true);
 assert.equal(roundTubeChoice(new URLSearchParams('barrel=oval'),stored('on')),false);
 assert.equal(roundTubeChoice(new URLSearchParams(''),{getItem:()=>{throw new Error('blocked');}}),false);
});

test("Round Barrel's REAL keeps the O without the arcade paint, and survives a reload and a shared link",()=>{
 const stored=(v:string|null)=>({getItem:(k:string)=>k===ROUND_BARREL_STORAGE?v:null});
 // (The old On/Off row saved 'on': that was the painted look.)
 assert.equal(roundBarrelChoice(new URLSearchParams(''),stored('on')),'arcade');
 for(const choice of ['off','arcade','real'] as RoundBarrel[]){
  assert.equal(roundBarrelChoice(new URLSearchParams(''),stored(choice)),choice,`saved ${choice}`);
  const param=roundBarrelParam(choice),link=new URLSearchParams(param?`barrel=${param}`:'');
  assert.equal(roundBarrelChoice(link,stored(choice==='real'?'arcade':'real')),param?choice:choice==='real'?'arcade':'real',`link for ${choice}`);
  assert.equal(roundTubeChoice(link,stored(null)),choice!=='off',`${choice} rounds the tube`);
 }
 assert.equal(roundBarrelChoice(new URLSearchParams('barrel=round-real'),stored('arcade')),'real');
 assert.equal(roundBarrelChoice(new URLSearchParams('barrel=oval'),stored('real')),'off');
});

test("Lowers' crumbling wave and Waimea's bay wall are untouched",()=>{
 for(const id of ['lowers','waimea'] as BreakId[])for(const distance of [-12,-2,4]){
  const on=column(id,true,.3,distance),off=column(id,false,.3,distance);
  for(let u=0;u<=1+1e-9;u+=1/35)assert.deepEqual(sampleWaveAt(on,u),sampleWaveAt(off,u),`${id} ${distance} m, u ${u.toFixed(3)}`);
 }
});
