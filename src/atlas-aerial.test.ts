import {INITIAL_BREAK_IDS} from './initial-breaks';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ATLAS_AERIAL_PLATE_URLS,ATLAS_AERIAL_WAVE_ROUTES,TEAHUPOO_INCOMING_SWELL_FREQUENCY,atlasAerialCameraDistance,atlasAerialIsStatic,atlasAerialWaterMask,cloudbreakIncomingSwellLevel,cloudbreakIncomingSwellShadow,cloudbreakIncomingSwellTravel,cloudbreakNorthwestSetTravel,teahupooIncomingSwellLevel,teahupooIncomingSwellTravel} from './atlas-aerial';
import {TOUR_BREAK_IDS as BREAK_IDS,type BreakId} from './break-profile';

const aerialIds=['cloudbreak','jbay','hts','desert-point','teahupoo'] as const;

test('the five approved square plates are mapped without replacing Snapper',()=>{
 assert.deepEqual(Object.keys(ATLAS_AERIAL_PLATE_URLS).sort(),[...aerialIds,...INITIAL_BREAK_IDS].sort());
 assert.equal(ATLAS_AERIAL_PLATE_URLS.cloudbreak,'/assets/atlas/cloudbreak-full-reef-clean-v1.png');
 assert.equal(ATLAS_AERIAL_PLATE_URLS.hts,'/assets/atlas/hts-hollow-trees-katiet-deep-v2.png');
 for(const id of aerialIds.filter(id=>id!=='cloudbreak'&&id!=='hts'))assert.match(ATLAS_AERIAL_PLATE_URLS[id],new RegExp(`${id==='jbay'?'jeffreys-bay-supertubes':id==='desert-point'?'desert-point-bangko-bangko-lombok':'teahupoo-tahiti'}-clean\\.png$`));
 assert.equal((ATLAS_AERIAL_PLATE_URLS as Partial<Record<BreakId,string>>).snapper,undefined);
});

test('each route stays in the intended open-water strip and preserves handedness',()=>{
 const expected:Partial<Record<BreakId,[number,number]>>={cloudbreak:[1,1],jbay:[-1,-1],snapper:[0,0],hts:[-1,-1],'desert-point':[1,-1],teahupoo:[-1,-1]};
 for(const id of BREAK_IDS){
  const routes=ATLAS_AERIAL_WAVE_ROUTES[id];assert.ok(routes.length>=2,id);
  for(const route of routes){
   for(const [x,y] of route.points){
    assert.ok(x>=0&&x<=1&&y>=0&&y<=1,`${id}: point bounded`);
    if(id!=='snapper')assert.ok(atlasAerialWaterMask(id,x,y)>.05,`${id}: route point remains open water at ${x},${y}`);
   }
   for(let i=0;i<route.points.length-1;i++){
    const [ax,ay]=route.points[i],[bx,by]=route.points[i+1],dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy);
    const nx=-dy/len,ny=dx/len,cx=(ax+bx)/2,cy=(ay+by)/2;
    for(const side of [-.5,0,.5])assert.ok(atlasAerialWaterMask(id,cx+nx*route.width*side,cy+ny*route.width*side)>.01,`${id}: route width stays over water`);
   }
  }
  if(id==='snapper')continue;
  const [first,last]=[routes[0].points[0],routes[0].points.at(-1)!];
  const [dx,dy]=[Math.sign(last[0]-first[0]),Math.sign(last[1]-first[1])];
  assert.deepEqual([dx,dy],expected[id],`${id}: route direction`);
 }
});

test('known land, reef, lagoon and pass samples reject the wave overlay',()=>{
 const exclusions:[BreakId,number,number][]=[
  ['cloudbreak',.35,.015],['cloudbreak',.49,.10],['cloudbreak',.635,.211],['cloudbreak',.65,.62],['cloudbreak',.77,.96],
  ['jbay',.35,.50],['hts',.40,.60],['hts',.20,.50],
  ['desert-point',.65,.40],['desert-point',.31,.70],
  ['teahupoo',.42,.40],['teahupoo',.66,.46],['teahupoo',.71,.61],
 ];
 for(const [id,x,y] of exclusions)assert.ok(atlasAerialWaterMask(id,x,y)<.05,`${id}: excluded sample ${x},${y}`);
});

test('Cloudbreak carries a full-water SW-to-NE field that refracts into the lower reef',()=>{
 const p0=[.08,.90] as const,p1=[.16,.84] as const;
 const deepDelta=cloudbreakIncomingSwellTravel(p1[0],p1[1])-cloudbreakIncomingSwellTravel(p0[0],p0[1]);
 assert.ok(Math.abs(deepDelta-.10)<.005,'deep fronts are perpendicular to the SW-to-NE travel vector');
 const edgeTravel=[cloudbreakIncomingSwellTravel(.50,.48),cloudbreakIncomingSwellTravel(.515,.53),cloudbreakIncomingSwellTravel(.54,.61)];
 assert.ok(Math.max(...edgeTravel)-Math.min(...edgeTravel)<.03,'near-reef phase contours follow the lower reef edge');
 const openWater=[[.08,.90],[.28,.85],[.35,.60],[.50,.55]] as const;
 for(const [x,y] of openWater){let visible=false;for(let t=0;t<=30;t+=.25)visible ||= atlasAerialWaterMask('cloudbreak',x,y)*cloudbreakIncomingSwellLevel(x,y,t)>.5;assert.ok(visible,`incoming field reaches open water ${x},${y}`);}
 const exclusions=[[.35,.015],[.49,.10],[.635,.211],[.65,.62],[.77,.96]] as const;
 for(const [x,y] of exclusions)for(let t=0;t<=2;t+=.5)assert.equal(atlasAerialWaterMask('cloudbreak',x,y)*cloudbreakIncomingSwellLevel(x,y,t),0,`Cloudbreak exclusion ${x},${y}`);
});

test('Cloudbreak keeps each island and lower reef eastern lee in persistent shadow',()=>{
 const directEast=[[.442,.015],[.567,.10],[.704,.211],[.89,.62],[.977,.96]] as const;
 for(const [x,y] of directEast)assert.ok(cloudbreakIncomingSwellShadow(x,y)>.95,`direct eastern lee stays shadowed at ${x},${y}`);
 for(const [x,y] of [[.47,.015],[.64,.10],[.80,.21],[.89,.50],[.90,.85]] as const)
  assert.ok(cloudbreakIncomingSwellShadow(x,y)>.95,`downstream lee stays shadowed at ${x},${y}`);
 const edge=cloudbreakIncomingSwellShadow(.42,.02);
 assert.ok(edge>.2&&edge<.8,`lee edge transitions smoothly (${edge})`);
 for(const [x,y] of [[.35,.015],[.49,.10],[.635,.211],[.65,.62],[.77,.96]] as const){
  assert.ok(atlasAerialWaterMask('cloudbreak',x,y)<.05,`mass interior remains excluded at ${x},${y}`);
  assert.equal(atlasAerialWaterMask('cloudbreak',x,y)*cloudbreakIncomingSwellLevel(x,y,6),0,`mass interior has no overlay at ${x},${y}`);
 }
});

test('Teahupoo keeps reef-break activity on every visible patch but reserves the point peel',()=>{
 const routes=ATLAS_AERIAL_WAVE_ROUTES.teahupoo;
 assert.equal(routes[0].behavior,'point-peel');
 assert.equal(routes[1].behavior,'point-peel');
 for(const route of routes.slice(2))assert.equal(route.behavior,'reef-break');
 for(const route of routes){
  assert.deepEqual(route.incident,[0,-1],'Teahupoo swell enters from due south');
  for(const [x,y] of route.points)assert.ok(atlasAerialWaterMask('teahupoo',x,y)>.05,`visible reef route remains eligible at ${x},${y}`);
 }
 const [start,end]=[routes[0].points[0],routes[0].points.at(-1)!];
 assert.ok(start[1]>end[1],'the point peel travels up-image');
 assert.ok(start[0]>end[0],'the point peel travels left toward the channel');
});

test('Teahupoo keeps open lagoon water calm while permitting shallow reef margins',()=>{
 for(const [x,y] of [[.48,.43],[.42,.40],[.66,.46],[.71,.61]] as const)
  assert.ok(atlasAerialWaterMask('teahupoo',x,y)<.05,`calm exclusion ${x},${y}`);
 for(const [x,y] of [[.523,.504],[.462,.45],[.80,.80],[.58,.60]] as const)
  assert.ok(atlasAerialWaterMask('teahupoo',x,y)>.05,`shallow reef margin ${x},${y}`);
});

test('Teahupoo reef-break guides follow the reviewed rims',()=>{
 const routes=ATLAS_AERIAL_WAVE_ROUTES.teahupoo;
 assert.deepEqual(routes[3].points,[[0,.425],[.10,.47],[.20,.51],[.29,.55],[.34,.58],[.45,.615],[.54,.64],[.63,.66]]);
 assert.deepEqual(routes[4].points,[[.086,.26],[.112,.287],[.129,.26],[.126,.22],[.101,.18]]);
 assert.deepEqual(routes[5].points,[[.17,.345],[.21,.352],[.25,.347]]);
 assert.deepEqual(routes[10].points,[[.45,.467],[.49,.48],[.52,.52],[.55,.47]]);
 assert.ok(routes.slice(2).every(route=>route.behavior==='reef-break'),'only the bottom-right routes peel');
});

test('Teahupoo refracts one slow south-to-north field into the connected reefs',()=>{
 const t=4;
 assert.ok(teahupooIncomingSwellLevel(.18,.89,t)>.35,'the full deep-water field reaches the western approach');
 assert.ok(teahupooIncomingSwellLevel(.48,.645,t)>.5,'a crest reaches the connected central reef');
 assert.ok(teahupooIncomingSwellLevel(.85,.843,t)>.15,'a crest reaches the bottom-right rim');
 const centralA=teahupooIncomingSwellLevel(.28,.572,t),centralB=teahupooIncomingSwellLevel(.48,.645,t);
 assert.ok(centralA>.6&&centralB>.6,'near-rim fronts meet the connected reef');
 assert.ok(Math.abs(centralA-centralB)<.1,'near-rim phase follows the curved reef edge');
 const deepWest=teahupooIncomingSwellLevel(.18,.89,t);
 assert.ok(deepWest>.35,'the western deep-water field remains active');
 const deepTravelA=teahupooIncomingSwellTravel(.18,.89),deepTravelB=teahupooIncomingSwellTravel(.48,.89);
 assert.ok(Math.abs(deepTravelA-deepTravelB)<.035,'far offshore travel stays mostly horizontal');
 const nearTravelA=teahupooIncomingSwellTravel(.29,.57),nearTravelB=teahupooIncomingSwellTravel(.84,.84);
 assert.ok(Math.abs(nearTravelA-nearTravelB)<.04,'the reference offset turns contours along both reef sections');
 assert.ok(teahupooIncomingSwellTravel(.85,.85)>teahupooIncomingSwellTravel(.85,.84),'travel increases monotonically toward the south');
 assert.ok(teahupooIncomingSwellLevel(.48,.43,t)<.01,'open lagoon water stays clear');
 assert.ok(teahupooIncomingSwellLevel(.72,.61,t)<.01,'the eastern pass stays clear above the envelope');
 assert.ok(teahupooIncomingSwellLevel(.85,.81,t)<.01,'north of the sloping rim stays clear');
});

test('Teahupoo incoming fronts use half the previous travel-coordinate count',()=>{
 const previousFrequency=18.5;
 assert.equal(TEAHUPOO_INCOMING_SWELL_FREQUENCY,previousFrequency/2);
 assert.equal(TEAHUPOO_INCOMING_SWELL_FREQUENCY/previousFrequency,.5);
});

test('camera fit grows for portrait aspect ratios',()=>{
 const square=atlasAerialCameraDistance(1);
 for(const aspect of [.4,.7,1,1.4,2])assert.ok(atlasAerialCameraDistance(aspect)>=square,`aspect ${aspect}`);
});

test('a leftover Snapper candidate query does not suppress other static aerial plates',()=>{
 assert.equal(atlasAerialIsStatic('cloudbreak','aerial',false,false),true);
 assert.equal(atlasAerialIsStatic('teahupoo','aerial',false,false),true);
 assert.equal(atlasAerialIsStatic('snapper','aerial',false,true),false);
 assert.equal(atlasAerialIsStatic('cloudbreak','aerial',true,false),false);
 assert.equal(atlasAerialIsStatic('jbay','plan',false,false),false);
});


test('Cloudbreak breakers cover the exposed northern bend and inside rim',()=>{
 const points=ATLAS_AERIAL_WAVE_ROUTES.cloudbreak[0].points;
 assert.ok(Math.min(...points.map(p=>p[1]))<.45,'northern corner is included');
 assert.ok(Math.max(...points.map(p=>p[1]))>.78,'inside shoulder reaches the channel');
 for(const [x,y] of [[.55,.44],[.518,.48],[.66,.71],[.70,.79]])
  assert.ok(atlasAerialWaterMask('cloudbreak',x,y)>.5,`wet breaking rim remains visible at ${x},${y}`);
 assert.equal(atlasAerialWaterMask('cloudbreak',.65,.62),0,'reef interior stays calm');
});


test('Cloudbreak NW fronts arrive from southwest then slow and turn around the reef corner',()=>{
 const gradient=(x:number,y:number)=>{
  const h=.002;
  const gx=(cloudbreakNorthwestSetTravel(x+h,y)-cloudbreakNorthwestSetTravel(x-h,y))/(2*h);
  const gy=(cloudbreakNorthwestSetTravel(x,y+h)-cloudbreakNorthwestSetTravel(x,y-h))/(2*h);
  const magnitude=Math.hypot(gx,gy);
  return {x:gx/magnitude,y:gy/magnitude,magnitude};
 };
 const offshore=gradient(.40,.40);
 assert.ok(Math.abs(offshore.x-.8)<.02&&Math.abs(offshore.y+.6)<.02,'offshore wave train arrives from SW');
 const west=gradient(.514,.480),bend=gradient(.528,.451),north=gradient(.550,.435);
 assert.ok(west.magnitude>offshore.magnitude*3,'front slows as it reaches the shallow rim');
 assert.ok(west.x>.95&&Math.abs(west.y)<.2,'western lip turns the wave toward the reef');
 assert.ok(bend.x>.7&&bend.y>.2,'wave turns southeast around the NW bend');
 assert.ok(north.y>.5,'northern part wraps down onto the rim rather than translating northeast');
});
