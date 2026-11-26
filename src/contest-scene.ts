import * as T from 'three';
import {GROM_SCALE} from './surf-roster';
import {createWater,type createLightingUniforms} from './water';
import {sampleTravellingWave,travellingFoam,peelPosition,waveLifecycle,type WaveSettings} from './wave';
import {createBreakProfile} from './break-profile';
import {contestPlan,contestRideAt,type ContestRide} from './contest-plan';
import {contestAction} from './contest-action';
import {startDynamicRide} from './surf-dynamics';
import {createSurferLab} from './surfer-lab';
import {faceContact} from './surf-contact';
import type {HeatState} from './surf-heat';
import type {SetWave} from './surf-lineup';
import {playerWaveFootprint,spaceContestWaves,contestGeometryNeedsRefresh,type WaveFootprint} from './contest-spacing';

const NX=128,NU=70,MAX_WAVES=3;
const origin=(s:WaveSettings)=>40/(s.waveSpeed/3.6)+29/s.speed;
export function createContestWaveSheet(lighting:ReturnType<typeof createLightingUniforms>){
 const water=createWater(lighting);water.material.transmission=0;water.material.transparent=true;
 const compile=water.material.onBeforeCompile.bind(water.material);
 water.material.onBeforeCompile=(shader,renderer)=>{compile(shader,renderer);shader.vertexShader='attribute float setFade; varying float vSetFade;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSetFade=setFade;');shader.fragmentShader='varying float vSetFade;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>','diffuseColor.a*=vSetFade; if(diffuseColor.a<.01)discard;\n#include <alphatest_fragment>');};
 water.material.customProgramCacheKey=()=> 'contest-set-edge-v1';water.surfaceStyle.value=3;
 const geometry=new T.BufferGeometry(),positions=new Float32Array((NX+1)*(NU+1)*3),flow=new Float32Array(positions.length),foam=new Float32Array(positions.length/3),indices:number[]=[];
 const fade=new Float32Array((NX+1)*(NU+1));for(let i=0;i<=NX;i++)for(let j=0;j<=NU;j++)fade[i*(NU+1)+j]=T.MathUtils.smoothstep(i/NX,0,.1)*(1-T.MathUtils.smoothstep(i/NX,.9,1))*T.MathUtils.smoothstep(j/NU,0,.09)*(1-T.MathUtils.smoothstep(j/NU,.86,1));
 geometry.setAttribute('setFade',new T.BufferAttribute(fade,1));
 geometry.setAttribute('position',new T.BufferAttribute(positions,3));geometry.setAttribute('surfaceFlow',new T.BufferAttribute(flow,3));geometry.setAttribute('foamWeight',new T.BufferAttribute(foam,1));
 for(let i=0;i<NX;i++)for(let j=0;j<NU;j++){const a=i*(NU+1)+j,b=a+NU+1;indices.push(a,b,a+1,b,b+1,a+1);}geometry.setIndex(indices);
 const mesh=new T.Mesh(geometry,water.material);mesh.frustumCulled=false;mesh.visible=false;
 const bounds:WaveFootprint={offshore:0,shoreward:0};
 return {mesh,bounds,update(w:SetWave,time:number,s:WaveSettings,focus:number,style:number){
  water.clock.value=time;water.surfaceStyle.value=style;const life=waveLifecycle(time,s);water.lipState.value.set(peelPosition(life.peelTime,s),life.breaking);
  bounds.offshore=Infinity;bounds.shoreward=-Infinity;
  for(let i=0;i<=NX;i++)for(let j=0;j<=NU;j++){const r=i/NX,x=focus+(r<.15?-240+192*r/.15:r<.85?-48+96*(r-.15)/.7:48+192*(r-.85)/.15),u=j/NU,k=i*(NU+1)+j,p=sampleTravellingWave(x,u,time,s);p[0]-=focus;p[2]-=life.z;bounds.offshore=Math.min(bounds.offshore,p[2]);bounds.shoreward=Math.max(bounds.shoreward,p[2]);positions.set(p,k*3);flow.set([x,u,1],k*3);foam[k]=travellingFoam(x,u,time,s);}
  for(const key of ['position','surfaceFlow','foamWeight'])geometry.attributes[key].needsUpdate=true;geometry.computeVertexNormals();mesh.visible=true;
 },dispose(){geometry.dispose();water.material.dispose();}};
}
/** An authored rival ride's pose (contest-action.ts) put onto the motion his surfer is drawn from. `dx`, `du`: carried
 * off his own line (lineup-rival.ts easing him onto it from where he got to his feet). */
export function poseContestRider(m:ReturnType<typeof startDynamicRide>,ride:ContestRide,pose:ReturnType<typeof contestAction>,t:number,ws:WaveSettings,dx=0,du=0){
 m.age=pose.age;m.x=pose.x+dx;m.u=pose.u+du;m.heading=m.course=pose.heading;m.speed=ws.speed;m.bank=pose.bank;m.lean=pose.bank;m.power=pose.bank?1:0;m.compression=pose.air?.9:pose.landing?.8:.45;
 m.aerial.phase=pose.air?'flight':pose.landing>0?'landing':'grounded';m.aerial.flightTime=pose.airProgress*(ride.moves.find(m=>m.kind==='air')?.duration??0);m.aerial.time=pose.landing*.6;m.aerial.progress=pose.airProgress;m.aerial.height=pose.height;m.aerial.spin=pose.spin;
 m.aerial.landings=ride.moves.filter(move=>move.kind==='air'&&move.landed&&pose.age>=move.start+move.duration).length;
 m.aerial.grab.id=pose.grab>0?'indy':null;m.aerial.grab.weight=pose.grab;
 const c=faceContact(m.x,m.u,t,ws),basis=new T.Matrix4().makeBasis(c.along,c.normal,new T.Vector3().crossVectors(c.along,c.normal));
 const rotation=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),pose.spin).multiply(pose.air?new T.Quaternion():new T.Quaternion().setFromRotationMatrix(basis));
 m.aerial.orientation=rotation.toArray();m.aerial.position=[c.position.x,c.position.y+pose.height,c.position.z];m.aerial.impact=5;
 if(pose.failed)m.reason='Opponent missed the landing';
}
/** Three lower-detail set waves and only the real heat entrants. The primary
 * player's contact solver and camera remain independent of this background. */
export function createContestScene(lighting:ReturnType<typeof createLightingUniforms>){
 const root=new T.Group();root.name='Contest sets';root.visible=false;
 const sheets=Array.from({length:MAX_WAVES},()=>createContestWaveSheet(lighting));sheets.forEach(s=>root.add(s.mesh));
 const actors:Array<{lab:ReturnType<typeof createSurferLab>;carrier:T.Group;motion:ReturnType<typeof startDynamicRide>;id:string;age:number;label:T.Sprite}>=[];
 const focusPoint=new T.Vector3();
 const settingsCache=new Map<string,WaveSettings>();let lastGeometry=-Infinity,signature='',lastTime=0,lastWorldTime=0,lastSelection='';
 let primaryBounds:WaveFootprint={offshore:0,shoreward:0},clearance=Infinity;
 function actor(index:number,s:WaveSettings){
  while(actors.length<=index){const lab=createSurferLab();lab.visual='authored';lab.enhancedLighting=true;lab.enabled=true;
   const carrier=new T.Group();carrier.add(lab.root);root.add(carrier);
   const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;
   const label=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),depthTest:true,transparent:true}));label.scale.set(4.8,.9,1);carrier.add(label);
   actors.push({lab,carrier,motion:startDynamicRide(0,s),id:'',age:0,label});
  }return actors[index];
 }
 // The live note (the rival's wave, the next set): a tab docked on the heat bug just above the heat totals, in the
 // bug's broadcast type (heat-bug.css .bug-live; user, Oct 2026: "i dont like this set passing panel redesign it -
 // move it maybe to be just above the heat totals"); without the bug, a tab of its own at the bottom right.
 const hud=document.createElement('section');hud.id='contest-pressure';hud.setAttribute('aria-label','Opponent live wave');hud.setAttribute('aria-live','polite');hud.hidden=true;document.body.append(hud);
 const dock=()=>{const slot=document.querySelector('#heat-bug:not([hidden]) .bug-live');if(slot&&hud.parentElement!==slot)slot.append(hud);else if(!slot&&hud.parentElement!==document.body)document.body.append(hud);};
 function labelActor(a:ReturnType<typeof actor>,name:string){
  const map=a.label.material.map!,canvas=map.image as HTMLCanvasElement,ctx=canvas.getContext('2d')!;
  ctx.clearRect(0,0,512,96);ctx.fillStyle='#082e40dd';ctx.fillRect(0,0,512,96);ctx.fillStyle='#65c7ff';ctx.fillRect(0,0,10,96);ctx.font='bold 34px system-ui';ctx.fillStyle='white';ctx.textAlign='center';ctx.fillText(name.toUpperCase(),256,59,470);map.needsUpdate=true;
 }
 return {root,focusPoint,get clearance(){return clearance;},
  /** Where the rivals riding now are (world). */
  riders(out:T.Vector3[]){for(const a of actors)if(a.carrier.visible&&a.lab.root.visible&&root.visible)out.push(a.lab.root.getWorldPosition(new T.Vector3()));return out;},get diagnostics(){return actors.map(a=>({ready:a.lab.animationReady,palmError:a.lab.airGrabContactError}));},update(heat:HeatState,active:boolean,worldTime:number,s:WaveSettings,player:{x:number;age:number}|undefined,hand=1,style=3){
  root.visible=active&&!!s.profile&&!s.secret;hud.hidden=!root.visible;if(!root.visible)return;dock();
  root.scale.x=hand;
  const key=`${heat.seed}:${heat.breakId}:${s.profile?.length}:${s.profile?.start}:${style}:${s.height}:${s.speed}:${s.steepness}:${s.throw}:${s.hollow}:${s.waveSpeed}:${s.thickness}:${s.incomingSteepness}`;
  if(key!==signature){signature=key;settingsCache.clear();lastGeometry=-Infinity;actors.forEach(a=>a.id='');}
  const plan=contestPlan(heat.breakId,heat.seed,heat.opponents),elapsed=heat.elapsed;
  const rides=Array.from({length:heat.opponents},(_,i)=>contestRideAt(plan,i,elapsed));
  // Visible active rides get priority; fill remaining slots with the next set lines.
  const selected=plan.waves.filter(w=>rides.some(r=>r?.wave.id===w.id));
  for(const w of plan.waves)if(selected.length<MAX_WAVES&&!selected.includes(w)&&elapsed>=w.arrival-22&&elapsed<w.arrival+20)selected.push(w);
  selected.sort((a,b)=>a.arrival-b.arrival);
  const settingsFor=(w:SetWave)=>{let value=settingsCache.get(w.id);if(!value){value={...s,height:s.height*w.height/4.2,profile:createBreakProfile(heat.breakId,w.profile.seed,s.profile!.length,s.profile!.start)};settingsCache.set(w.id,value);}return value;};
  const focus=player?.x??peelPosition(waveLifecycle(worldTime,s).peelTime,s);
  const z=waveLifecycle(worldTime,s).z;
  const crestShift=(ws:WaveSettings,t:number)=>focus-peelPosition(waveLifecycle(t,ws).peelTime,ws)+16;
  const selection=selected.map(w=>w.id).join('|');
  const refresh=contestGeometryNeedsRefresh(elapsed,lastTime,lastGeometry,selection,lastSelection)||Math.abs((worldTime-lastWorldTime)-(elapsed-lastTime))>.1;
  if(refresh){
   sheets.forEach(sheet=>sheet.mesh.visible=false);
   selected.forEach((w,i)=>{const ws=settingsFor(w),t=origin(ws)+elapsed-w.arrival;sheets[i].update(w,t,ws,peelPosition(waveLifecycle(t,ws).peelTime,ws),style);});
   const bounds=playerWaveFootprint(worldTime,s,focus);
   primaryBounds={offshore:bounds.offshore-z,shoreward:bounds.shoreward-z};
   lastGeometry=elapsed;lastSelection=selection;
  }
  const primary={offshore:z+primaryBounds.offshore,shoreward:z+primaryBounds.shoreward};
  const positions=spaceContestWaves(primary,z,elapsed,s.waveSpeed/3.6,selected.map((w,i)=>({...sheets[i].bounds,id:w.id,arrival:w.arrival})));
  const transform=(w:SetWave,ws:WaveSettings,t:number)=>positions.get(w.id)!-waveLifecycle(t,ws).z;
  let boundary=primary.offshore;clearance=Infinity;
  selected.forEach((w,i)=>{const sheet=sheets[i],at=positions.get(w.id)!;sheet.mesh.position.set(focus+16,0,at);clearance=Math.min(clearance,boundary-at-sheet.bounds.shoreward);boundary=at+sheet.bounds.offshore;});
  for(let i=0;i<heat.opponents;i++)actor(i,s);
  actors.forEach(a=>a.carrier.visible=false);
  const messages:string[]=[];
  rides.forEach((ride,index)=>{
   // (A ride he took early, on the player's own wave, is drawn there: lineup-rival.ts.)
   if(!ride||heat.early&&Object.hasOwn(heat.early,ride.id)||heat.priority&&heat.priority.claims[ride.id]!==heat.entrants[index+1].id)return;const ws=settingsFor(ride.wave),t=origin(ws)+elapsed-ride.start,a=actor(index,ws),entry=heat.entrants[index+1];
   if(a.id!==ride.id||elapsed<a.age){a.id=ride.id;a.motion=startDynamicRide(t,ws);a.lab.resetAnimation();labelActor(a,entry.name);
    // (A GROM COMP rival is a grom: drawn at grom size.)
    a.lab.bodyScale=heat.field==='groms'?GROM_SCALE:1;}
   a.age=elapsed;a.carrier.visible=true;a.carrier.position.set(crestShift(ws,t),0,transform(ride.wave,ws,t));a.lab.handedness=hand;
   const pose=contestAction(ride,elapsed,t,ws),m=a.motion;poseContestRider(m,ride,pose,t,ws);
   a.lab.update(t,ws,0,m.u,m.heading,false,m);a.label.position.copy(a.lab.position).add(new T.Vector3(0,3,0));
   if(index===0)focusPoint.copy(a.lab.position).add(a.carrier.position).multiply(new T.Vector3(hand,1,1));
   messages.push(`${entry.name}\u0000${pose.label}`);
  });
  // A label (LIVE while a rival rides, else the next set or the set passing) and the detail: who and what.
  let label='LIVE',items=messages.map(m=>{const [who,what]=m.split('\u0000');return {who,what};});
  if(!messages.length){const next=plan.rides.find(r=>r.start>elapsed),last=heat.entrants[1]?.waves.at(-1);label=next?`Next set ${Math.ceil(next.start-elapsed)}s`:'Set passing';
   items=last?[{who:heat.entrants[1].name,what:`${last.score.toFixed(2)}\u0000Wave ${last.number}`}]:[];}
  const noteKey=label+'|'+items.map(i=>i.who+i.what).join('|');
  if(hud.dataset.key!==noteKey){hud.dataset.key=noteKey;hud.replaceChildren();
   const tag=document.createElement('b');tag.className='cp-label';tag.textContent=label;hud.append(tag);
   for(const item of items){const line=document.createElement('span');line.className='cp-item';const who=document.createElement('strong');who.textContent=item.who;line.append(who);
    const [score,wave]=item.what.split('\u0000');if(wave){const value=document.createElement('em');value.textContent=score;const tail=document.createElement('small');tail.textContent=wave;line.append(value,tail);}else{const what=document.createElement('small');what.textContent=score;line.append(what);}
    hud.append(line);}}
  hud.dataset.waves=String(selected.length);lastTime=elapsed;lastWorldTime=worldTime;
 },dispose(){sheets.forEach(s=>s.dispose());actors.forEach(a=>{a.lab.dispose();a.label.material.map?.dispose();a.label.material.dispose();});root.removeFromParent();hud.remove();}};
}
