import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FIRELIGHT,createFirelight,fireSpots} from './firelight';

// A straight beach along z = 100: sea seaward of it, sand rising 1 m in 20 inland to a 6 m flat.
const beach=(x:number,z:number)=>Math.abs(x)>3000||Math.abs(z)>3000?undefined:Math.min(6,(z-100)/20);

test('the fires stand in the trees behind the sand near the break, on low dry ground (user, Oct 2026)',()=>{
 const spots=fireSpots(beach,[100,0],0);
 assert.ok(spots.length>=4&&spots.length<=FIRELIGHT.count,`${spots.length} fires`);
 for(const p of spots){
  const inland=p.z-100;
  assert.ok(inland>=FIRELIGHT.inland[0]-3&&inland<=FIRELIGHT.inland[1]+3,`behind the beach: ${inland.toFixed(1)} m in`);
  assert.ok(p.x>=FIRELIGHT.reach[0]&&p.x<=FIRELIGHT.reach[1],'near the break');
  const ground=beach(p.x,p.z)!;assert.ok(p.y-ground>=FIRELIGHT.height[0]-1e-9&&p.y-ground<=FIRELIGHT.height[1]+1e-9,'flame off the ground');
 }
 for(let i=1;i<spots.length;i++)assert.ok(spots[i].x-spots[i-1].x>=FIRELIGHT.spacing[0]-1e-9,'spread along the shore');
});

test('the waterline is found either side of the shore line, and there are none on a cliff or off the grid',()=>{
 // The real waterline 200 m inland of the game's shore line, and 150 m seaward of it.
 const inland=fireSpots((x,z)=>beach(x,z-200),[100,0],0),seaward=fireSpots((x,z)=>beach(x,z+150),[100,0],0);
 assert.ok(inland.length&&inland.every(p=>p.z>300+FIRELIGHT.inland[0]-3),'walked in to it');
 assert.ok(seaward.length&&seaward.every(p=>p.z<-50+FIRELIGHT.inland[1]+3),'walked out to it');
 assert.deepEqual(fireSpots((_x,z)=>z<100?-5:40,[100,0],0),[],'a sheer 40 m cliff: none');
 assert.deepEqual(fireSpots(()=>undefined,[100,0],0),[],'no ground: none');
});

test('the fires are drawn only while lit',()=>{
 const fires=createFirelight(fireSpots(beach,[100,0],0));
 assert.equal(fires.group.visible,false,'by day');
 fires.setLit(1);assert.equal(fires.group.visible,true,'by moonlight');fires.update(3.2);
 fires.setLit(0);assert.equal(fires.group.visible,false);
 const none=createFirelight([]);none.setLit(1);assert.equal(none.group.visible,false,'nothing to draw');
 fires.dispose();none.dispose();
});
