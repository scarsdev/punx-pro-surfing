import {test} from 'node:test';
import assert from 'node:assert/strict';
import {barrelOptics,barrelOpticsBounds} from './barrel-optics';
import {barrelDimensions,defaults} from './wave';
import {createWhitewater,impactAnchor} from './whitewater';
import {curtainAerosolScale} from './arcade-crest';
import {createWater,createLightingUniforms} from './water';
import {ShaderLib} from 'three';
import {performanceWave} from './initial-breaks';
import {lvCurtainFromQuery,waterArtFromQuery} from './water-v5';

test('V5 thins curtain aerosol without reducing the steep leading shoulder or impact zone',()=>{
 for(const d of [-100,-30,-10,-4])assert.equal(curtainAerosolScale(d,defaults),1);
 for(const d of [0,1,2,4])assert.ok(curtainAerosolScale(d,defaults)<.2);
 for(const d of [8,15,40])assert.equal(curtainAerosolScale(d,defaults),1);
 assert.equal(curtainAerosolScale(15,defaults,-3),.18,'old mist cannot brighten again after crossing the curtain');
});
test('water refraction covers the upper face in every style while preserving solid foam and depth',()=>{
 const water=createWater(createLightingUniforms());
 const shader={uniforms:{},vertexShader:ShaderLib.physical.vertexShader,fragmentShader:ShaderLib.physical.fragmentShader};
 water.material.onBeforeCompile(shader as never,undefined as never);
 assert.ok(!/[^\n\r\t ]#(?:define|include|ifdef)/.test(shader.fragmentShader));
 assert.ok(shader.fragmentShader.includes('through=waveWindow*mix(waveClarity,1.,lipCurtain)*(1.-fresnel*mix(1.,.6,lipCurtain))*transmission'));
 assert.ok(shader.fragmentShader.includes('waveWindow*=smoothstep(.2,1.4,waterWorld.y)*(1.-foam)'));
 assert.ok(shader.fragmentShader.includes('vFlow.z;'));
 assert.ok(shader.fragmentShader.includes('beachView=smoothstep(-.18,.18,normalize(cameraPosition-waterWorld).z)'));
 assert.ok(shader.fragmentShader.includes('waveWindow*=mix(1.,.15,beachView*(1.-lipCurtain))'),'beach-facing clarity is 15% of the unchanged offshore view, except through a barrel\'s falling curtain');
 // The rider shows through the barrel's clear falling sheet (warped by its curve) before the tube view.
 assert.ok(shader.fragmentShader.includes('lipCurtain=clamp(barrelZones.x,0.,1.)*(1.-foam)'));
 assert.ok(shader.fragmentShader.includes('material.thickness = thickness*(1.+lipCurtain*3.5)'));
 assert.ok(shader.fragmentShader.includes('refractionCoords = 1.0 - abs( 1.0 - abs( refractionCoords ) )'),'refraction off the frame mirrors back instead of smearing');
 assert.equal(water.material.transparent,false,'refraction retains opaque depth instead of alpha sorting');
 assert.equal(water.material.depthWrite,true);
 assert.ok(shader.fragmentShader.includes('material.diffuseContribution=mix'));
 assert.ok(shader.fragmentShader.includes('coverage=max(coverage,barrelZones.y)'));
 water.material.dispose();
});

test('clear throwing sheet hands over to opaque aeration after contact, at every size',()=>{
 for(const height of [2,4.2,8,12])for(const hollow of [0,.5,1]){
  const s={...defaults,height,hollow},b=barrelDimensions(s),bounds=barrelOpticsBounds(s);
  assert.equal(bounds[0],b.contact);
  for(const u of [.32,3/7,.55,.68]){
   assert.equal(barrelOptics(-2,u,s).clear,1);
   assert.equal(barrelOptics(-2,u,s).aerated,0);
   assert.equal(barrelOptics(b.closure+b.closureLength,u,s).clear,0);
   assert.equal(barrelOptics(b.closure+b.closureLength,u,s).aerated,1);
   let last=0;
   for(let d=b.contact;d<45;d+=.1){const mask=barrelOptics(d,u,s);assert.ok(mask.aerated>=last);last=mask.aerated;}
  }
  for(const u of [0,.15,.9,1])assert.equal(barrelOptics(0,u,s).clear,0);
 }
});

test('V5 replaces mist fence with dense forward fans, keeps the open sheet free of foam emitters',()=>{
 const fx=createWhitewater(),g=fx.mesh.geometry,s=defaults,t=26;
 const count=()=>{
  let dense=0,forward=0,angled=0;
  const mouth=impactAnchor(0,t,s)[0];
  for(let i=0;i<g.attributes.foamAlpha.count;i++){
   if(g.attributes.foamAlpha.getX(i)<.25||g.attributes.foamKind.getX(i)!==0)continue;
   const d=mouth-g.attributes.position.getX(i);
   assert.ok(d>=-.25,'dense foam cannot spawn on the airborne curtain');
   if(d>=2&&d<28){
    dense++;
    const anchor=impactAnchor(d,t,s);
    if(g.attributes.position.getZ(i)-anchor[2]>3)forward++;
    if(g.attributes.foamDirection.getZ(i)>3)angled++;
   }
  }
  return {dense,forward,angled};
 };
 fx.update(t,s,900,undefined,1);const old=count();
 fx.update(t,s,900,undefined,1,true);const next=count();
 assert.ok(next.dense>old.dense*1.7,JSON.stringify({old,next}));
 assert.ok(next.forward>500,JSON.stringify(next));assert.ok(next.angled>1500,JSON.stringify(next));
 g.dispose();fx.mesh.material.dispose();
});

test('V5 foam reuses its pool, scrubs deterministically, responds to size and restores V3 exactly',()=>{
 const fx=createWhitewater(),g=fx.mesh.geometry,attrs=Object.values(g.attributes);
 const snapshot=()=>Object.values(g.attributes).map(a=>Array.from(a.array));
 fx.update(26,defaults,900,[0,-5],1);const legacy=snapshot();
 fx.update(26,defaults,900,[0,-5],1,true);const enhanced=snapshot();
 fx.update(26,defaults,900,[0,-5],1,true);assert.deepEqual(snapshot(),enhanced);
 fx.update(26.2,defaults,900,[0,-5],1,true);assert.notDeepEqual(snapshot(),enhanced);
 for(const height of [2,8,12]){
  fx.update(26,{...defaults,height},900,[0,5],1,true);
  assert.ok(snapshot().flat().every(Number.isFinite));
 }
 fx.update(0,defaults,900,undefined,1,true);assert.equal(fx.mesh.visible,false);
 assert.ok(Array.from(g.attributes.foamAlpha.array).every(a=>a===0));
 fx.update(26,defaults,900,[0,-5],1);assert.deepEqual(snapshot(),legacy);
 Object.values(g.attributes).forEach((a,i)=>assert.equal(a,attrs[i]));
 g.dispose();fx.mesh.material.dispose();
});

test("V4 · LV curtain: a barrel's lip carries its water in falling streaks with a foam line along its lip line, and only in V4",()=>{
 // (The user, Oct 2026, of Louis Vuitton's SS27 wave: "the barrel lip now looks too clear and perfect"; then "make
 // sure this gets added to a v4 LV water art direction so it doesnt ruin any other water art direction versions".)
 const water=createWater(createLightingUniforms());
 const shader={uniforms:{},vertexShader:ShaderLib.physical.vertexShader,fragmentShader:ShaderLib.physical.fragmentShader};
 water.material.onBeforeCompile(shader as never,undefined as never);
 const f=shader.fragmentShader;
 assert.ok(f.includes('float rsLip=reefLipStreaks*vFlow.z*lipState.y'),'the lip, from just ahead of the curl back, only with reefLipStreaks');
 assert.ok(f.includes('rsFoam=mix(rsFoam,clamp(lv,0.,1.),rsLip)'),'its whitewater drawn as threads, not torn patches');
 assert.ok(f.includes('lvFalling(vec2(lane,y*.3),6.*.3,t)')&&f.includes('lvFalling(sp,9.*4.,t)'),'threads and droplets falling down it');
 assert.ok(f.includes('float lvHash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031)'),'(hashed without sine: it stays exact at the arguments falling reaches)');
 assert.ok(f.includes('float thrown=smoothstep(-6.,barrelBounds.x,behind)')&&f.includes('width=mix(.3,1.4,thrown)*uPerMetre')&&f.includes('float lipLine=(1.-landed)*'),'whitewater along its falling lip line, thickening as it falls');
 assert.ok(f.indexOf('vec2 barrelZones=')<f.indexOf('lv=density*'),'(the curtain is known before its threads are drawn)');
 // (V5's own curtain at the heavy reefs, water-v5.ts V5_CURTAIN: drops and froth, not V4's threads and lip line.)
 assert.ok(f.includes('if(surfaceStyle>2.5){')&&f.indexOf('float drop=step(1.-dens,')<f.indexOf('float fallen=1.-smoothstep(.57,.71,vFlow.y);'),'V5 draws its own curtain');
 assert.equal(water.reef.reefLipStreaks.value,0,'off unless V4 turns it on (main.ts), so no other water art direction changes');
});

test("V4 · LV curtain: the face's ripples fall with gravity, crowd toward its foot, leave its top quarter clear and thin out under the lip",()=>{
 // (The user, Oct 2026: "add the inner wall scales"; "they fall down the face with gravity like effect and occurance
 // rate increases toward the bottom of the wave face leaving the top 25% nearly ripple free"; "less prevalent ripples
 // inside the barrel lip curved section".)
 const water=createWater(createLightingUniforms());
 const shader={uniforms:{},vertexShader:ShaderLib.physical.vertexShader,fragmentShader:ShaderLib.physical.fragmentShader};
 water.material.onBeforeCompile(shader as never,undefined as never);
 const f=shader.fragmentShader;
 assert.ok(f.includes('float rsWall=reefLipStreaks*(1.-step(2.5,surfaceStyle))*vFlow.z*lipState.y*smoothstep(.145,.16,vFlow.y)'),'the face only, only in V4 (not V5 at the heavy reefs)');
 assert.ok(f.includes('fallTime=fallen<1.8?sqrt(2.*fallen/9.81):.6058+(fallen-1.8)/5.943'),'falling from rest at its top, gathering speed');
 assert.ok(f.includes('pow(smoothstep(.3,.95,down),1.1)'),'none in the top 30%, crowding toward the foot');
 assert.ok(f.includes('float sheltered=smoothstep(-5.,2.,wallBehind)')&&f.includes('mix(1.,.18,sheltered)'),'sparse under the lip');
 assert.ok(f.includes('float lvScales(vec2 p,float fill)'));
 water.material.dispose();water.reef.reefMap.value.dispose();
 assert.equal(lvCurtainFromQuery(new URLSearchParams('water=4')),true);
 assert.equal(waterArtFromQuery(new URLSearchParams('water=4')),0,'V4 draws on V1');
 assert.equal(lvCurtainFromQuery(new URLSearchParams('graphics=4')),false,'graphics=4 alone keeps V3 water');
 assert.equal(waterArtFromQuery(new URLSearchParams('graphics=4')),2);
 for(const w of ['1','2','3','5'])assert.equal(lvCurtainFromQuery(new URLSearchParams(`water=${w}`)),false);
 assert.ok(performanceWave('lowers'),'(Lowers throws no curtain: main.ts keeps reefLipStreaks 0 there even in V4)');
 water.material.dispose();water.reef.reefMap.value.dispose();
});
