import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,setBreakVariant,type BreakId} from './break-profile';
import {breakDistance,naturalCrest,peelPosition,ridingDefaults,sampleTravellingWave,waveLifecycle,type WaveSettings} from './wave';
import {naturalFeatherEmission,NATURAL_FEATHER} from './crest-spray';
import {naturalCrestChoice} from './natural-crest';
import {TEN_KNOTS} from './wind';

const ride=(id:BreakId,natural:boolean,variant=3):WaveSettings=>{
 const profile=createBreakProfile(id,1);setBreakVariant(profile,variant);
 return {...ridingDefaults,height:4,profile,waveVariant:variant,naturalCrest:natural||undefined};
};
/** A moment well into the ride, the wave fully stood up and breaking. */
const midRide=(s:WaveSettings)=>{for(let t=4;t<60;t+=.5)if(waveLifecycle(t,s).breaking>.99)return t+6;return 20;};

test('the crest keeps its plain shape: only how the lip breaks up changes',()=>{
 for(const id of ['jbay','pipeline','temae'] as BreakId[]){
  const off=ride(id,false),on=ride(id,true),time=midRide(off),pocket=peelPosition(waveLifecycle(time,off).peelTime,off);
  assert.equal(naturalCrest(off),false);assert.equal(naturalCrest(on),true);
  for(let x=pocket-40;x<=pocket+160;x+=7.3)for(const u of [.1,2/7,.45,4/7,.8])
   assert.deepEqual(sampleTravellingWave(x,u,time,on),sampleTravellingWave(x,u,time,off),`${id} ${x} ${u}`);
 }
 assert.equal(naturalCrest({...ridingDefaults,naturalCrest:true,pool:true}),false,'the pool machine makes a clean wave');
});
test('the shoulder feathers in patches near the curl, none far out or onshore or when off',()=>{
 const off=ride('jbay',false),on=ride('jbay',true),time=midRide(on),state=waveLifecycle(time,on),pocket=peelPosition(state.peelTime,on);
 const offshore=[0,-TEN_KNOTS] as const,onshore=[0,TEN_KNOTS] as const;
 let some=0,none=0,gaps=0;
 for(let x=pocket;x<pocket+250;x+=.7){
  const d=breakDistance(x,state.peelTime,on),e=naturalFeatherEmission(x,time,on,offshore);
  assert.equal(naturalFeatherEmission(x,time,off,offshore),0);
  assert.equal(naturalFeatherEmission(x,time,on,onshore),0);
  if(d<-NATURAL_FEATHER.ahead[1]||d>-NATURAL_FEATHER.ahead[0])assert.equal(e,0);
  else if(d>-NATURAL_FEATHER.full&&d<-NATURAL_FEATHER.ahead[0]-6){if(e>.15)some++;else gaps++;}
  if(e===0)none++;
 }
 assert.ok(some>5,'it feathers near the curl');assert.ok(gaps>2,'in patches, not an even line');assert.ok(none>0);
 const calm=naturalFeatherEmission(pocket+20,time,on,[0,0]),full=naturalFeatherEmission(pocket+20,time,on,offshore);
 assert.ok(calm<=full);
});

test('crest=natural is remembered; crest=off turns it back off',()=>{
 const store=new Map<string,string>(),storage={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v);}};
 assert.equal(naturalCrestChoice(new URLSearchParams(''),storage),false);
 assert.equal(naturalCrestChoice(new URLSearchParams('crest=natural'),storage),true);
 assert.equal(naturalCrestChoice(new URLSearchParams(''),storage),true);
 assert.equal(naturalCrestChoice(new URLSearchParams('crest=off'),storage),false);
 assert.equal(naturalCrestChoice(new URLSearchParams(''),storage),false);
});
