import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FILMER_STAND,inFromRider,keepsStand,landClear,nearestShoreSpot,SHORELINE_SPOT,shorelineSpot,waveReachedStand} from './shoreline-spot';

// A beach rising inland (+z): water below z = 100, sand to 140, the beachfront from 140 (raised ground, houses); the
// wet edge (0.3 m up) at z = 106.
const beach=(z:number)=>z<100?-1:z<140?(z-100)*.05:8,EDGE=106;

test('from behind the beachfront the filmer walks out to the water and stands in the shallows at its edge',()=>{
 const s=shorelineSpot(beach,230,-20)!;
 assert.ok(s.z<EDGE&&s.z>=EDGE-SHORELINE_SPOT.shallows-1,`at the water's edge: ${s.z}`);
 assert.equal(s.y,SHORELINE_SPOT.height,'the camera keeps its height above the sea');
});
// An estimate over water (Duranbah: the Tweed behind the beach) now looks for the beach in from the rider, but only near
// it: a beach far behind a lagoon (Sunset, Teahupoo) still leaves the spot as it was (Oct 2026, "fix beach filmer at dbah").
test('a shoreline estimate over the water finds the beach in from the rider when it is near, else stays as it was',()=>{
 const s=shorelineSpot(beach,60,-20)!;assert.ok(s.z<EDGE&&s.z>=EDGE-SHORELINE_SPOT.shallows-1,`${s.z}`);
 assert.equal(shorelineSpot(beach,60,-20-SHORELINE_SPOT.fromRider),undefined,'a beach further in than the filmer looks');
 // Nor does a beach further out than the filmer would walk.
 const far=(z:number)=>z<-500?-1:4;
 assert.equal(shorelineSpot(far,230,-900),undefined);
});
test('in from the rider a sandbar awash isn\'t the beach; the first ground dry for a while is',()=>{
 const bar=(z:number)=>z>=40&&z<44?.5:beach(z);
 const s=inFromRider(bar,0,1)!;assert.ok(s.z<EDGE&&s.z>=EDGE-SHORELINE_SPOT.shallows-1,`${s.z}`);
});
test('no beach straight in (a river mouth): the nearest one along the coast, the nearer side first',()=>{
 // A river mouth between x = -60 and x = 40: water all the way in; the beach either side of it.
 const coast=(x:number,z:number)=>x>-60&&x<40?-2:beach(z);
 const s=nearestShoreSpot(coast,0,-20,1)!;
 assert.equal(s.x,48,'the nearer beach, east of the mouth');assert.ok(s.z<EDGE&&s.z>=EDGE-SHORELINE_SPOT.shallows-1);
 assert.equal(nearestShoreSpot(()=>-2,0,-20,1),undefined,'open water everywhere: none');
});
test('off a rock shelf the camera stands just out from its edge at its usual height',()=>{
 const shelf=(z:number)=>z<50?-2:6;
 const s=shorelineSpot(shelf,120,-20)!;
 assert.ok(s.z<51&&s.z>=50-SHORELINE_SPOT.shallows-1,`${s.z}`);assert.equal(s.y,SHORELINE_SPOT.height);
});
test('no real ground known: nothing changes',()=>{
 assert.equal(shorelineSpot(()=>undefined,230,-20),undefined);
 assert.equal(shorelineSpot(z=>z>200?3:undefined,230,-20),undefined);
});
test('the spot slides smoothly along a smooth beach (a step at a time would read as the filmer cutting to a new spot)',()=>{
 // The waterline creeping seaward as the filmer's x moves on: the spot must follow it by less than the 1 m cut each frame.
 let prev:number|undefined;
 for(let k=0;k<200;k++){const shift=k*.13,s=shorelineSpot(z=>beach(z+shift),230,-20)!;if(prev!==undefined)assert.ok(Math.abs(s.z-prev)<.5,`jumped ${s.z-prev}`);prev=s.z;}
});
test('a creek or park at sea level behind the beach isn\'t the sea: the filmer walks on to the real water\'s edge',()=>{
 // Low ground (a river mouth's flats) at 180-200, then the beach rising again, the sea below 100.
 const creek=(z:number)=>z>=180&&z<200?.1:beach(z);
 const s=shorelineSpot(creek,230,-20)!;
 assert.ok(s.z<EDGE&&s.z>=EDGE-SHORELINE_SPOT.shallows-1,`${s.z}`);
});

test('the filmer keeps a stand while it sees the rider, and moves on once they are well past or the land is in the way',()=>{
 // A beach at z 100 and up; a rock wall across the shore at x 500-515 (the Tweed's training wall at Duranbah).
 const ground=(x:number,z:number)=>x>=500&&x<=515&&z>-60?6:z>=100?1+(z-100)*.05:-3;
 const sees=(a:readonly number[],b:readonly number[])=>landClear(ground,a,b);
 const stand=[100,5,98];
 assert.ok(keepsStand(stand,[60,1,20],sees),'the rider coming toward it');
 assert.ok(keepsStand(stand,[100+FILMER_STAND.past-10,1,20],sees),'and on past it a way');
 assert.ok(!keepsStand(stand,[100+FILMER_STAND.past+10,1,20],sees),'not once they are well past');
 assert.ok(!keepsStand([490,5,98],[540,1,20],sees),'nor with the wall between them');
 assert.ok(landClear(ground,[100,5,98],[100,1,-200]),'straight out to sea is clear');
 assert.ok(!landClear(ground,[300,5,98],[600,1,40]),'along the shore through the wall is not');
 assert.ok(keepsStand(stand,[60,1,-600],sees),'however far out, in sight');
 // (Pipeline's beach meets the line: once the wave has come in to the stand the filmer would see its back.)
 assert.ok(!waveReachedStand(98,60,1)&&!waveReachedStand(98,98-FILMER_STAND.reached-1,1),'the wave still out beyond it');
 assert.ok(waveReachedStand(98,95,1)&&waveReachedStand(98,120,1)&&waveReachedStand(-98,-95,-1),'come in to it, or past it');
});
