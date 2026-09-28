import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MAP_ARRIVAL_AUDIO} from './map-arrival-audio';
import {MAP_FLIGHT_AUDIO_VARIANTS} from './map-flight-audio';

// Measure the actual delivered audio, including the runtime engine fade.
// Matching file lengths alone misses quiet padding between the two sounds.
function audibleBounds(url:string,volume:number,fadeOut=0){
 const bytes=readFileSync(new URL('../public'+url,import.meta.url));
 let rate=0,channels=0,data=Buffer.alloc(0);
 for(let offset=12;offset+8<=bytes.length;){
  const size=bytes.readUInt32LE(offset+4),start=offset+8;
  if(bytes.toString('ascii',offset,offset+4)==='fmt '){
   assert.equal(bytes.readUInt16LE(start),1);assert.equal(bytes.readUInt16LE(start+14),16);
   channels=bytes.readUInt16LE(start+2);rate=bytes.readUInt32LE(start+4);
  }
  if(bytes.toString('ascii',offset,offset+4)==='data')data=bytes.subarray(start,start+size);
  offset=start+size+(size%2);
 }
 assert.ok(rate&&channels&&data.length);
 const frames=data.length/(channels*2),duration=frames/rate,hop=Math.floor(rate*.005),levels:number[]=[];
 for(let frame=0;frame<frames;frame+=hop){
  let squares=0,count=0;
  for(let i=frame;i<Math.min(frame+hop,frames);i++){
   const gain=volume*(fadeOut?Math.min(1,(duration-i/rate)/fadeOut):1);
   for(let c=0;c<channels;c++){const value=data.readInt16LE((i*channels+c)*2)/32768*gain;squares+=value*value;count++;}
  }
  levels.push(Math.sqrt(squares/count));
 }
 const threshold=Math.max(10**(-45/20),Math.max(...levels)*10**(-30/20));
 const first=levels.findIndex(level=>level>=threshold),last=levels.findLastIndex(level=>level>=threshold);
 assert.ok(first>=0,`${url} has audible content`);
 return {start:first*hop/rate,tail:Math.max(0,duration-(last+1)*hop/rate)};
}

test('plane fade hands off to every location name with less than 120ms of quiet',()=>{
 for(const plane of MAP_FLIGHT_AUDIO_VARIANTS){
  const engine=audibleBounds(plane.url,.7,.08);
  for(const [destination,url] of Object.entries(MAP_ARRIVAL_AUDIO)){
   const voice=audibleBounds(url,.9);
   // Allow the maximum 7% runtime rate correction between prepared durations.
   const gap=engine.tail/.93+voice.start;
   assert.ok(gap<=.12,`${plane.url} → ${destination}: ${(gap*1000).toFixed(0)}ms quiet`);
  }
 }
});
