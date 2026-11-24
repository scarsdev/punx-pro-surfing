import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AUDIO_EVENTS} from './audio-allocations';
import {LIP_SPRAY,RIDE_WATER,RIDE_WATER_EVENTS,wakeRate,carveLevel,createRideWaterSound,landingSlap,lensShare,planeLevel,planeTone,railLoad,rideWaterLevel} from './ride-water-sound';

test('the hull hisses louder and brighter with speed, and not at all in the air or at a crawl',()=>{
 assert.equal(planeLevel(12,false),0,'silent in the air');
 assert.equal(planeLevel(1,true),0,'silent while he is barely moving');
 let previous=0;
 for(let v=2;v<=13;v+=.5){const level=planeLevel(v,true);assert.ok(level>=previous&&level<=1);previous=level;}
 assert.equal(planeLevel(30,true),1);
 assert.ok(planeTone(12)>planeTone(4));assert.ok(planeTone(0)>=250&&planeTone(40)<=900,'a low wake, not a hiss');
});

test('trim is silent on the rail; a carve cuts in with its bank, either rail alike',()=>{
 assert.equal(railLoad(.1),0);assert.equal(railLoad(RIDE_WATER.bank[1]),1);
 assert.ok(railLoad(.6)>railLoad(.35));assert.equal(railLoad(-.5),railLoad(.5));
 assert.equal(carveLevel(.05,0,9,true),0,'trimming');
 assert.ok(carveLevel(.6,0,9,true)>carveLevel(.3,0,9,true));
 assert.ok(carveLevel(.6,0,9,true)>carveLevel(.6,0,4,true),'a slow lean barely cuts');
 assert.equal(carveLevel(.7,3,9,false),0,'no rail in the air');
});

test('going rail to rail slashes even through the flat of the board',()=>{
 assert.ok(carveLevel(0,4,9,true)>0);
 assert.ok(carveLevel(.5,4,9,true)>carveLevel(.5,0,9,true));
 assert.ok(carveLevel(.75,99,30,true)<=1.3);
});

test('a landing slaps harder from higher and faster, and a far lens still hears the board',()=>{
 assert.ok(landingSlap(2.5,10)>landingSlap(.4,10));assert.ok(landingSlap(1,12)>landingSlap(1,3));
 assert.ok(landingSlap(0,0)>0&&landingSlap(9,40)<=1);
 assert.ok(lensShare(3)===1&&lensShare(40)<lensShare(10)&&lensShare(500)>=.4);
});

test('?ridesound= switches it off or sets its level',()=>{
 assert.equal(rideWaterLevel(null),1);assert.equal(rideWaterLevel('off'),0);assert.equal(rideWaterLevel('0'),0);
 assert.equal(rideWaterLevel('150'),1.5);assert.equal(rideWaterLevel('9999'),3);assert.equal(rideWaterLevel('loud'),1);
});

test('without an audio context it follows the ride and does nothing',()=>{
 const sound=createRideWaterSound();
 const frame={active:true,suspended:false,speed:9,bank:0,grounded:true,tube:0,airHeight:0,landings:0,pan:0,distance:12};
 sound.update(frame,1/60);sound.update({...frame,bank:.2},1/60);
 assert.ok(sound.status.bankRate>0,'the bank rate follows the lean');
 sound.update({...frame,grounded:false,airHeight:2},1/60);sound.update({...frame,landings:1},1/60);
 assert.equal(sound.status.slaps,0,'no context, no slap');assert.equal(sound.status.ready,false);
 sound.dispose();
});

test('a Square lip hit lands heavier, a Triangle one throws the sharper, longer fan',()=>{
 const {square,triangle}=LIP_SPRAY;
 assert.ok(square.hit>triangle.hit&&square.thump<triangle.thump);
 assert.ok(triangle.to>square.to&&triangle.fan>square.fan&&triangle.rain>square.rain);
 const sound=createRideWaterSound();assert.equal(sound.spray('square'),false,'no context, no spray');sound.dispose();
});

test('the wake and the rail each have a slot in Audio Settings, and a recording runs a little faster at speed',()=>{
 for(const id of Object.values(RIDE_WATER_EVENTS)){const e=AUDIO_EVENTS.find(e=>e.id===id);assert.ok(e,id);assert.equal(e!.category,'Ride & effects');assert.match(e!.note??'',/until you assign a recording/);}
 assert.ok(wakeRate(18)>wakeRate(5));assert.ok(wakeRate(0)>=.85&&wakeRate(99)<=1.15,'never far enough to sound pitched');
});
