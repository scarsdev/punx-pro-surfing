import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SWELL_FRONTS,frontZ,frontsBetween,solveSwellFronts} from './swell-fronts';

// (Seabeds from the sea at -z: an open floor 12 m deep, a beach shoaling to dry sand at z = 400.)
const area={x0:-200,x1:200,z0:-300,z1:450};
const beach=(z:number)=>z<300?12:12-(z-300)*.12;

test('over an even floor the lines stay straight, past the area too',()=>{
 const f=solveSwellFronts(()=>12,area,16);
 for(const x of [-150,0,150])for(const b of [-200,0,300,600])assert.ok(Math.abs(frontZ(f,x,b)-b)<.5,`x ${x} base ${b}: ${frontZ(f,x,b)}`);
});

test('a line slowed over a shoaling beach goes on in to the sand and past it, however far behind it runs',()=>{
 const f=solveSwellFronts((x,z)=>beach(z),area,16);
 // (Slowed: behind where it would be by the time it is in the shallows.)
 assert.ok(frontZ(f,0,380)<375,`lags in the shallows: ${frontZ(f,0,380)}`);
 // (On in to the sand and over it, so the game's wave meets its shoreline and dies there: never stuck short of it, as
 // when the table ended at the area, or held at the water's edge, where the wave stood against the rock.)
 let ashore:number|undefined;for(let b=380;b<=area.z1+600&&ashore===undefined;b+=5)if(frontZ(f,0,b)>405)ashore=b;
 assert.ok(ashore!==undefined,'goes on over the sand');
 assert.ok(frontZ(f,0,ashore!+50)>frontZ(f,0,ashore!)+10,'on at the shallows\' speed once ashore, not held');
 // (Not faster than in the shallows just before: a line racing the last few metres to the rock hooked along it.)
 assert.ok(frontZ(f,0,ashore!+50)-frontZ(f,0,ashore!)<frontZ(f,0,ashore!)-frontZ(f,0,ashore!-50)+5,'no faster ashore');
 const [lo,hi]=frontsBetween(f,-50,50);assert.ok(lo<-10&&hi<=1,`range ${lo} ${hi}`);
});

test('the seabed out past the shallows does not bend the lines: only the shallows near the shore do',()=>{
 // (Lumps and holes 300 m out, 10-22 m deep: the scene's stand-in for the open sea.)
 const lumpy=(x:number,z:number)=>z<0?(Math.abs(x)<40?22:Math.abs(x-100)<30?10.5:12):beach(z);
 const f=solveSwellFronts(lumpy,area,16);
 for(const b of [-100,0,60])assert.ok(Math.abs(frontZ(f,-100,b)-frontZ(f,0,b))<1&&Math.abs(frontZ(f,100,b)-frontZ(f,0,b))<1,`straight at ${b}`);
});

test('lines straight out at sea wrap round a headland once they come within reach of it',()=>{
 // (A point out from the beach, its tip at z = 100, in the same 12 m open water: the floor shoals toward it.)
 const point=(x:number,z:number)=>Math.abs(x)<=30&&z>=100?-3:beach(z);
 const f=solveSwellFronts(point,area,16),lag=(b:number)=>(frontZ(f,-150,b)+frontZ(f,150,b))/2-frontZ(f,0,b);
 assert.ok(Math.abs(lag(-250))<2,`straight far out: ${lag(-250)}`);
 assert.ok(lag(80)>15,`bent round the tip: ${lag(80)}`);
 assert.ok(lag(150)>lag(80),'more the further in');
});

test('past a headland standing in a column the line wraps round into the water behind it',()=>{
 const rock=(x:number,z:number)=>Math.abs(x)<=20&&z>=100&&z<=160;
 const f=solveSwellFronts((x,z)=>rock(x,z)?-3:beach(z),area,16);
 // (On in past the rock's seaward face, where the game's wave dies, then behind it once the front has come round: slowly,
 // the floor shoaling toward the rock.)
 let face:number|undefined;for(let b=0;b<=1200&&face===undefined;b+=5)if(frontZ(f,0,b)>100)face=b;
 assert.ok(face!==undefined,'goes on past the rock\'s face');
 let behind:number|undefined;for(let b=face!;b<=1200&&behind===undefined;b+=5)if(frontZ(f,0,b)>165)behind=b;
 assert.ok(behind!==undefined,'the line comes round behind the rock');
 // (Behind it, near where the open line beside it is: a line round the rock, not a step.)
 const b=behind!+40,mid=frontZ(f,0,b),side=frontZ(f,-60,b);
 assert.ok(Math.abs(mid-side)<40,`behind the rock ${mid} vs beside it ${side}`);
});

test('a sharp V where two bent fronts meet is evened out at sea, and left as solved near the shore',()=>{
 // (A rock islet out at sea: fronts slowed round it meet behind it in a V.)
 const ridge=(x:number,z:number)=>Math.abs(x)<10&&z>-150&&z<-120?-1:beach(z);
 // (Slowed right down at the rock, as the shallows once were, so the V is sharp.)
 const raw=solveSwellFronts(ridge,area,16,{...SWELL_FRONTS,slowest:.3,soften:0,even:{...SWELL_FRONTS.even,sigma:0,close:0}});
 const even=solveSwellFronts(ridge,area,16,{...SWELL_FRONTS,slowest:.3});
 const kink=(f:typeof raw,b:number)=>Math.abs(frontZ(f,-20,b)+frontZ(f,20,b)-2*frontZ(f,0,b));
 assert.ok(kink(even,300)<kink(raw,300)*.3,`evened: ${kink(even,300)} vs ${kink(raw,300)}`);
 // (Within `near` of the sand, as solved: the travel time softened, the lines not evened.)
 const solved=solveSwellFronts(ridge,area,16,{...SWELL_FRONTS,slowest:.3,even:{...SWELL_FRONTS.even,sigma:0,close:0}});
 assert.ok(Math.abs(frontZ(even,0,700)-frontZ(solved,0,700))<1);
});
