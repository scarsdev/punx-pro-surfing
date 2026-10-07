import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sampleReef,seabedKind,seabedSandColor,reefLine,reefShoreOffset,REEF_BOUNDS} from './reef-topography';
import {BREAK_IDS} from './break-profile';
import {createBreakEnvironment} from './break-environment';
import {createReefUniforms} from './reef-optics';
import {INITIAL_BREAKS} from './initial-breaks';

test('Cloudbreak has an underwater coral platform, steep fore-reef and deep exit channel',()=>{
 const at=(x:number,v:number)=>sampleReef('cloudbreak',x,v+reefLine('cloudbreak',x),360);
 const platform=at(160,35),outside=at(160,-120),channel=at(360+64+35*.16+10*Math.sin(35*.018),35);
 assert.ok(platform.height< -1.35&&platform.height> -5);assert.ok(outside.height< -20);assert.ok(channel.height<platform.height-12);assert.ok(platform.hard>.4);
});
test('J-Bay rises from submerged rock to sand and coastal dunes',()=>{
 const x=160,at=(v:number)=>sampleReef('jbay',x,reefLine('jbay',x)+v);
 assert.ok(at(-140).height< -15);assert.ok(at(15).height< -2);assert.ok(at(reefShoreOffset(x)+20).height>1);assert.ok(at(reefShoreOffset(x)+80).height>4);
});
test('Both complete terrain fields have bounded, finite heights and linear colours',()=>{
 for(const id of ['cloudbreak','jbay'] as const)for(let x=REEF_BOUNDS.x0;x<=REEF_BOUNDS.x1;x+=17)for(let v=REEF_BOUNDS.v0;v<=REEF_BOUNDS.v1;v+=19){
  const s=sampleReef(id,x,reefLine(id,x)+v);for(const n of Object.values(s))assert.ok(Number.isFinite(n));assert.ok(s.height>=-40&&s.height<16);for(const c of [s.r,s.g,s.b,s.hard])assert.ok(c>=0&&c<=1);if(id==='cloudbreak')assert.ok(s.height<=-1.35);
 }
});
test('Reef geometry stays fixed during animation and same-profile configuration is allocation-free',()=>{
 const env=createBreakEnvironment();env.configure('cloudbreak',360,1);const terrain=env.root.children[0],map=env.uniforms.reefMap.value;const array=(terrain as any).geometry.attributes.position.array.slice();
 env.update(1);env.update(400);env.configure('cloudbreak',360,-1);
 assert.equal(env.root.children[0],terrain);assert.equal(env.uniforms.reefMap.value,map);assert.deepEqual((terrain as any).geometry.attributes.position.array,array);assert.equal(env.uniforms.reefShape.value.z,-1);env.dispose();
});
test('Profile switching replaces reef resources, retains shared water uniforms and restores laboratory water',()=>{
 const env=createBreakEnvironment(),a=createReefUniforms(),b=createReefUniforms();env.bind(a);env.bind(b);env.configure('cloudbreak',360,1);let disposed=0;
 env.uniforms.reefMap.value.addEventListener('dispose',()=>disposed++);env.configure('jbay',480,-1);
 assert.equal(disposed,1);assert.equal(a.reefMap,b.reefMap);assert.equal(a.reefShape.value.w,0);assert.equal(a.reefMap.value,env.uniforms.reefMap.value);assert.ok(env.root.children.length>0);
 env.configure(undefined);assert.equal(a.reefShape.value.x,0);assert.equal(env.root.children.length,0);assert.equal(env.root.visible,false);env.dispose();
});


test('each location routes its bottom material to both wave and ocean water',()=>{
 const env=createBreakEnvironment(),wave=createReefUniforms(),ocean=createReefUniforms();
 env.bind(wave);env.bind(ocean);
 // J-Bay is rock with sand patches now (was plain rock, 1).
 for(const [id,kind] of [['jbay',1.3],['snapper',0],['cloudbreak',2],['hts',2],['desert-point',2],['teahupoo',2]] as const){
  env.configure(id);
  assert.equal(seabedKind(id),kind);
  assert.equal(wave.reefBottom.value.x,kind);
  assert.equal(wave.reefBottom,ocean.reefBottom);
  assert.equal(wave.reefPoolInverse,ocean.reefPoolInverse);
  assert.equal(wave.reefBottom.value.y,0);
 }
 assert.equal(seabedKind('wave-pool'),0);
 env.dispose();
});

test('every location has its own underwater sand: white-yellow Snapper, golden Duranbah, chocolate Skeleton Bay',()=>{
 const lum=(id:Parameters<typeof seabedSandColor>[0])=>{const [r,g,b]=seabedSandColor(id);return .3*r+.55*g+.15*b;};
 for(const id of BREAK_IDS){const c=seabedSandColor(id);assert.equal(c.length,3);assert.ok(c.every(v=>v>0&&v<.7),`${id}: a wet sand albedo`);assert.ok(c[0]>=c[1]&&c[1]>=c[2],`${id}: warm sand, not grey or blue`);}
 assert.ok(lum('snapper')>lum('duranbah')&&lum('duranbah')>lum('skeleton-bay'));
 assert.ok(lum('skeleton-bay')<.25,'Skeleton Bay stays dark brown');
 assert.deepEqual(seabedSandColor('wave-pool'),seabedSandColor(undefined));
 const env=createBreakEnvironment(),wave=createReefUniforms();env.bind(wave);
 for(const id of ['snapper','skeleton-bay','jbay','teahupoo'] as const){env.configure(id);assert.deepEqual(wave.reefSandColor.value.toArray(),[...seabedSandColor(id)]);}
 env.dispose();
});

test('Temae\'s reef ends just up the line of the takeoff: deep water beyond, the shelf the length of the ride',()=>{
 const end=INITIAL_BREAKS.temae.reefEnd!,length=INITIAL_BREAKS.temae.length,depth=(x:number,inside:number)=>sampleReef('temae',x,reefLine('temae',x)+inside,length).height;
 // Over the reef 30 m inside its edge at the takeoff (x 20) and all down the line.
 for(const x of [20,120,300,length])assert.ok(depth(x,30)>-6,`reef at ${x}: ${depth(x,30)}`);
 // Up the line of its end, open ocean right in toward the beach.
 for(const x of [end-120,end-250,-420])for(const inside of [0,30,90])assert.ok(depth(x,inside)<-20,`deep at ${x}, ${inside} in: ${depth(x,inside)}`);
});

test('Temae shoals down the ride: 1.6-1.9 m from halfway, 0.95-1.25 m on the inside, its coral running out under the wave',()=>{
 const length=INITIAL_BREAKS.temae.length,at=(x:number,v=30)=>sampleReef('temae',x,reefLine('temae',x)+v,length);
 const early=at(20+length*.2),mid=at(20+length*.62),late=at(20+length*.9);
 assert.ok(early.height<-2.7,`deep flat early: ${early.height}`);
 assert.ok(mid.height<=-1.6&&mid.height>=-1.9,`shallow flat from halfway: ${mid.height}`);
 const flat=late.floor??late.height;
 assert.ok(flat<=-.95&&flat>=-1.25,`very shallow inside: ${flat}`);
 // Coral heads stand up off the inside's flat to ~0.35-0.5 m under the surface, the flat beneath kept as its floor.
 let heads=0,shallowest=-9;
 for(let x=20+length*.82;x<20+length;x+=3)for(let v=-40;v<60;v+=3){const r=at(x,v);if(r.floor!==undefined&&r.height>r.floor+.3)heads++;shallowest=Math.max(shallowest,r.height);}
 assert.ok(heads>20,`coral heads on the inside: ${heads}`);assert.ok(shallowest<-.3&&shallowest>-.6,`never above ~0.35 m under: ${shallowest}`);
 // 60 m seaward of the reef line: open ocean early on, still coral under the wave on the inside.
 assert.ok(at(20+length*.3,-60).height<-10&&at(20+length*.95,-60).height>-2,'the inside reef reaches out under the wave');
 const lum=(s:{r:number;g:number;b:number})=>.3*s.r+.55*s.g+.15*s.b;
 assert.ok(lum(late)>lum(early)+.1,`paler late: ${lum(late).toFixed(2)} vs ${lum(early).toFixed(2)}`);
});
