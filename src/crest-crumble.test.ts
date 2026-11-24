import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,setBreakVariant,type BreakId} from './break-profile';
import {breakDistance,peelPosition,ridingDefaults,travellingWaveColumn,waveLifecycle,type WaveSettings} from './wave';
import {CREST_CRUMBLE,createCrestCrumble,crestCrumbleDegree,crumbleWind} from './crest-crumble';
import {TEN_KNOTS,type WindVector} from './wind';

const ride=(id:BreakId,natural:boolean,variant=3):WaveSettings=>{
 const profile=createBreakProfile(id,1);setBreakVariant(profile,variant);
 return {...ridingDefaults,height:4,profile,waveVariant:variant,naturalCrest:natural||undefined};
};
const midRide=(s:WaveSettings)=>{for(let t=4;t<60;t+=.5)if(waveLifecycle(t,s).breaking>.99)return t+6;return 20;};
const CALM:WindVector=[0,0],OFFSHORE:WindVector=[0,-TEN_KNOTS],ONSHORE:WindVector=[0,TEN_KNOTS];
/** The crumble at `ahead` m along the line from the curl. */
const at=(s:WaveSettings,time:number,ahead:number,wind=CALM)=>{
 const state=waveLifecycle(time,s),x=peelPosition(state.peelTime,s)+ahead,c=travellingWaveColumn(x,time,s,state);
 return {deg:crestCrumbleDegree(x,time,s,wind,breakDistance(x,state.peelTime,s),c.column.curl,state.breaking),d:breakDistance(x,state.peelTime,s)};
};

test('off unless chosen, and none out on the shoulder or behind the curl',()=>{
 for(const id of ['jbay','temae','lowers','snapper','pipeline'] as BreakId[])for(const variant of [1,3,7]){
  const off=ride(id,false,variant),on=ride(id,true,variant),time=midRide(on);
  for(let a=-30;a<=140;a+=1.5){
   assert.equal(at(off,time,a).deg,0);
   const {deg,d}=at(on,time,a);
   assert.ok(deg>=0&&deg<=1);
   if(d<-CREST_CRUMBLE.reach||d>CREST_CRUMBLE.at[1])assert.equal(deg,0,`${id} ${variant}: clean at ${d.toFixed(1)} m`);
  }
 }
});

test('it crumbles more the nearer the curl, in stretches along the line',()=>{
 let near=0,mid=0,nNear=0,nMid=0,clean=0,hard=0;
 for(const id of ['jbay','lowers','snapper','temae','cloudbreak'] as BreakId[])for(const variant of [1,2,3,4,5,6]){
  const on=ride(id,true,variant),time=midRide(on);
  for(let a=0;a<=70;a+=1){
   const {deg,d}=at(on,time,a);
   if(d>-22&&d<-10){near+=deg;nNear++;}
   if(d>-55&&d<-35){mid+=deg;nMid++;}
   if(d>-40&&d<-8){if(deg<.35)clean++;if(deg>.7)hard++;}
  }
 }
 near/=nNear;mid/=nMid;
 assert.ok(near>mid*1.3,`nearer the curl crumbles harder (${near.toFixed(2)} vs ${mid.toFixed(2)} a metre)`);
 assert.ok(clean>40&&hard>40,`some stretches barely crumbling, some crumbling hard (${clean} light, ${hard} hard)`);
});

test('an onshore wind crumbles a crest more, an offshore holds it up',()=>{
 assert.ok(crumbleWind(ONSHORE)>crumbleWind(CALM)&&crumbleWind(CALM)>crumbleWind(OFFSHORE));
 assert.ok(Math.abs(crumbleWind(CALM)-CREST_CRUMBLE.calm)<1e-12&&Math.abs(crumbleWind(OFFSHORE)-CREST_CRUMBLE.offshore)<1e-12);
 assert.ok(crumbleWind([0,-3*TEN_KNOTS])>=CREST_CRUMBLE.offshore-1e-12&&crumbleWind([0,3*TEN_KNOTS])<=CREST_CRUMBLE.onshoreMost+1e-12);
});

test('a hollow lip pitches clean once it throws; a soft one crumbles on',()=>{
 const on=ride('temae',true),time=midRide(on),state=waveLifecycle(time,on),x=peelPosition(state.peelTime,on)+15,d=-15;
 const thrown=crestCrumbleDegree(x,time,on,CALM,d,.9,1),standing=crestCrumbleDegree(x,time,on,CALM,d,0,1);
 assert.ok(thrown<=standing*.2+1e-9,`thrown ${thrown} vs standing ${standing}`);
});

test('every particle is a function of the time: a replay draws it as it was',()=>{
 const on=ride('jbay',true),time=midRide(on);
 const a=createCrestCrumble(),b=createCrestCrumble();
 for(let t=time-2;t<time;t+=1/30)a.update(t,on,900);
 a.update(time,on,900);b.update(time,on,900);
 const pa=a.points.geometry.getAttribute('position').array,pb=b.points.geometry.getAttribute('position').array;
 const aa=a.points.geometry.getAttribute('foamAlpha').array,ab=b.points.geometry.getAttribute('foamAlpha').array;
 assert.deepEqual(Array.from(aa),Array.from(ab));assert.deepEqual(Array.from(pa),Array.from(pb));
 let shown=0;for(let i=0;i<aa.length;i++)if(aa[i]>.05){shown++;assert.ok(Number.isFinite(pa[i*3+1])&&pa[i*3+1]>-1&&pa[i*3+1]<12);}
 assert.ok(shown>100,`it shows (${shown})`);
 const off=createCrestCrumble();off.update(time,ride('jbay',false),900);assert.equal(off.points.visible,false);
 a.dispose();b.dispose();off.dispose();
});
