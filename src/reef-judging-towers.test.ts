import test from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_CONFIG,breakPosition,createBreakProfile,teahupooEndBowlStart} from './break-profile';
import {ridingDefaults,sampleTravellingWave} from './wave';
import {fitRideGeography,geographyShift,pocketArrivalTime} from './ride-geography';
import {REEF_TOWERS,breakingLineZ,reefTowerPlacement} from './reef-judging-towers';

test('the reef judges’ towers stand on the end section just inside the wave, clear of its face and trough, facing it',()=>{
 for(const id of ['cloudbreak','teahupoo'] as const){
  const c=BREAK_CONFIG[id],spot=REEF_TOWERS[id]!;
  for(const length of [c.minLength,c.length,c.maxLength])for(const seed of [1,2,17])for(const height of [2.5,4.2,6]){
   const profile=createBreakProfile(id,seed,length,c.start),s={...ridingDefaults,profile,height},fit=fitRideGeography(s);
   const worldZ=(x:number,z:number)=>z*fit.across+geographyShift(fit,x),at=reefTowerPlacement(s,worldZ)!,label=`${id} ${length} #${seed} ${height} m`;
   // On the ride's last stretch, in from the lip's line by the set distance.
   assert.ok(at.x>breakPosition(profile,.6)&&at.x<breakPosition(profile,1)+(id==='teahupoo'?4:0),`${label}: on the end section`);
   // (Teahupoʻo's 40 m up from the ride's end, where its bowl starts bending round (crest-bend.ts), before the bowl shuts:
   // the rider rides past it into the bend.)
   if(id==='teahupoo')assert.ok(Math.abs(at.x-(breakPosition(profile,1)-REEF_TOWERS.teahupoo!.back!))<10&&at.x<breakPosition(profile,teahupooEndBowlStart(length)),`${label}: where the bowl starts bending`);
   assert.ok(at.z>breakingLineZ(s,at.x),`${label}: in from the line`);
   // The wave's face, to its foot, as the curl passes each spot up and down the line, stops `clear` m short of it; and
   // it stands no further in than it needs (close: the ride runs past it).
   let nearest=Infinity;
   for(let x=at.x-70;x<=at.x+30;x+=2){const foot=sampleTravellingWave(x,0,pocketArrivalTime(profile,x,s),s)[2];nearest=Math.min(nearest,Math.hypot(at.x-x,at.z-foot));
    if(Math.abs(x-at.x)<1)assert.ok(at.z>foot,`${label}: shoreward of the face`);}
   assert.ok(nearest>=spot.clear-1.5&&nearest<=spot.clear+3,`${label}: ${nearest.toFixed(1)} m from the face's foot`);
   assert.ok(at.bed<0,`${label}: piles below the water`);
   // Its front (local -z) faces out to the wave and up the line, toward the peel coming at it.
   const front=[-Math.sin(at.yaw),-Math.cos(at.yaw)],slope=(breakingLineZ(s,at.x+10)-breakingLineZ(s,at.x-10))/20;
   assert.ok(front[0]*slope-front[1]>0,`${label}: faces out to the wave`);
   assert.ok(-front[0]-front[1]*slope>0,`${label}: turned up the line, to the peel coming`);
  }
 }
 const jbay=createBreakProfile('jbay',1,BREAK_CONFIG.jbay.length,BREAK_CONFIG.jbay.start);
 assert.equal(reefTowerPlacement({...ridingDefaults,profile:jbay},(x,z)=>z),undefined,'none elsewhere');
});
