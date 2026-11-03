import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {FACE_GLYPHS,FACE_MARK,FACE_MARK_TONE,createHazardFaceMark,faceBeep,faceLayout,faceLean,faceMarkHeight,faceMetres,faceRow,faceTarget,faceTextUnits,faceUrgent,type FaceCue} from './hazard-face-mark';
import {AUDIO_EVENTS} from './audio-allocations';
import type {Encounter,Species,WildlifeMember} from './wildlife';

const at=(species:string,x:number,extra:Partial<Encounter>={}):Encounter=>({id:1,species:species as Species,x,u:.2,speed:0,age:0,warned:false,dwell:0,done:false,rewarded:false,hit:false,members:[{dx:0,du:0,phase:0}],breach:-1,...extra});
const HURDLES=['jetski','kayak','dinghy','loneski','kook'],HAZARDS=['shark','jellyfish'];

test('every hurdle, the shark and the bluebottles are marked on the face from 100 m out, in their tone',()=>{
 for(const species of [...HURDLES,...HAZARDS]){
  assert.equal(FACE_MARK_TONE[species],HURDLES.includes(species)?'rule':'hazard',species);
  assert.equal(faceTarget([at(species,201)],100),undefined,`${species}: not yet`);
  const t=faceTarget([at(species,199,{u:.17})],100)!;
  assert.equal(t.encounter.species,species);assert.ok(Math.abs(t.metres-99)<1e-9);assert.equal(t.u,.17,'at its own height on the face');
 }
 assert.equal(FACE_MARK.within,100);
 assert.equal(faceTarget([at('dolphins',120),at('turtle',110),at('whale',105)],100),undefined,'the friendly animals are not');
});

test('it marks the nearest one ahead, and goes once it is passed, beaten or hit',()=>{
 const kayak=at('kayak',130,{u:.245}),shark=at('shark',150,{u:.15});
 assert.equal(faceTarget([shark,kayak],100)!.encounter,kayak,'the nearer of the two');
 assert.equal(faceTarget([shark,kayak],100)!.u,.245);
 assert.equal(faceTarget([shark,kayak],125)!.metres,5);
 assert.equal(faceTarget([at('kayak',99)],100),undefined,'passed');
 for(const done of [{done:true,rewarded:true,how:'air' as const},{done:true,hit:true}])assert.equal(faceTarget([at('dinghy',120,done)],100),undefined,'aired, sprayed or hit');
 assert.equal(faceTarget([kayak,shark],131)!.encounter,shark,'past the kayakers, the shark beyond them');
});

test('a bloom of bluebottles: to its nearest float still ahead, at the middle height of those floats',()=>{
 const members:WildlifeMember[]=[{dx:-6,du:0,phase:0},{dx:-2,du:.04,phase:0},{dx:3,du:.02,phase:0},{dx:5,du:.03,phase:0,stung:true}];
 const bloom=at('jellyfish',150,{u:.115,members});
 let t=faceTarget([bloom],100)!;assert.equal(t.x,144);assert.equal(t.metres,44);assert.ok(Math.abs(t.u-(.115+.02))<1e-9);
 t=faceTarget([bloom],146)!;assert.equal(t.x,148,'the floats behind him are left out');assert.ok(Math.abs(t.u-(.115+.03))<1e-9);
 assert.equal(faceTarget([bloom],154),undefined,'the only float left ahead was the stung one');
});

test('the countdown on the face: whole metres rounded up, 0 on it, flashing within 12 m',()=>{
 assert.equal(faceMetres(99.2),100);assert.equal(faceMetres(41.001),42);assert.equal(faceMetres(7),7);assert.equal(faceMetres(0),0);assert.equal(faceMetres(-2),0);
 assert.equal(faceUrgent(12),true);assert.equal(faceUrgent(12.5),false);assert.equal(FACE_MARK.urgent,12);
 assert.ok(Math.abs(faceTextUnits(2)-(FACE_GLYPHS.triangle+FACE_GLYPHS.gap+2*FACE_GLYPHS.digit+FACE_GLYPHS.m))<1e-12);
 assert.ok(faceTextUnits(3)>faceTextUnits(1));
});

test('down the line: the numbers ride `lead` m ahead of him while the hazard is further, then sit on it, never under his board',()=>{
 const text=8,chev=4,lead=FACE_MARK.lead,{near,clear}=FACE_MARK;
 let lay=faceLayout(180,100,text,chev);
 assert.equal(lay.centre,100+lead,'ahead of him while it is far');assert.equal(lay.start,100+lead-text/2,'the numbers nearest him');
 assert.equal(lay.chevrons,chev,'the chevrons on toward it');assert.equal(lay.end,100+lead+text/2+chev);
 lay=faceLayout(180,100,text,chev,9);assert.equal(lay.centre,109,'nearer him when the camera shows only that far');
 lay=faceLayout(124,100,text,chev);
 assert.equal(lay.centre,118);assert.equal(lay.chevrons,124-clear-122,'the chevrons stop short of it');
 lay=faceLayout(112,100,text,chev);
 assert.equal(lay.centre,112,'on the hazard once it is nearer');assert.equal(lay.chevrons,0);assert.equal(lay.end,116);
 lay=faceLayout(104,100,text,chev);
 assert.equal(lay.centre,100+near+text/2,'in the last metres it runs on ahead of him, all of it still in view');assert.equal(lay.start,100+near);
 for(let target=100;target<200;target+=3.7)for(const ahead of [5,9,18]){const l=faceLayout(target,100,text,chev,ahead);assert.ok(l.start>=100+near-1e-9&&l.chevrons>=0&&l.chevrons<=chev&&l.end>=l.start+text-1e-9);}
});

test('up the face: at the hazard height, kept between the trough and the lip',()=>{
 const {low,high}=FACE_MARK.face,half=.02;
 assert.equal(faceRow(.18,half),.18,'the jet ski mid-face');
 assert.equal(faceRow(.245,half),high-half,'the kayakers up by the lip: hung from the lip');
 assert.equal(faceRow(.115,half),low+half,'the bluebottles in the trough: stood on it');
 assert.equal(faceRow(.2,(high-low)),high-(high-low),'too small a face: from the lip down');
 assert.equal(faceMarkHeight(4),Math.min(FACE_MARK.size.max,4*FACE_MARK.size.share));assert.equal(faceMarkHeight(.5),FACE_MARK.size.min);assert.equal(faceMarkHeight(20),FACE_MARK.size.max);
});

// A plain face to lay it on: down the line x, the face rising toward the lip seaward (-z), the beach +z.
const RISE=30,BACK=20;
const face=(x:number,u:number)=>[x,(u-.1)*RISE,-(u-.1)*BACK] as const;
const uOf=(p:T.Vector3)=>p.y/RISE+.1;
function scene(handed=1,cue?:FaceCue){
 const world=new T.Group();world.scale.x=handed;world.updateMatrixWorld(true);
 const camera=new T.PerspectiveCamera(50,16/9,.1,2000);camera.position.set(handed*130,6,90);camera.lookAt(handed*120,4,0);camera.updateMatrixWorld();
 const mark=createHazardFaceMark(world,{numerals:new T.DataTexture(new Uint8Array(4),1,1),cue});return {world,camera,mark};
}

test('laid on the face: lifted off the water at the hazard height, ahead of him, with its live number',()=>{
 const {camera,mark}=scene();
 mark.update(undefined,100,face,camera,1/60);assert.equal(mark.state.lean,0,'seen square on from the beach: flat on the face');assert.equal(mark.mesh.visible,false,'nothing to warn of');
 const kayak=at('kayak',160,{u:.245});
 for(let k=0;k<30;k++)mark.update(faceTarget([kayak],100),100,face,camera,1/60);
 const st=mark.state;
 assert.equal(st.visible,true);assert.equal(st.digits,'60');assert.equal(st.tone,'rule');assert.equal(mark.mesh.visible,true);
 const wave=(.245-.12)*RISE;assert.ok(st.height>=faceMarkHeight(wave)&&st.height<=wave*FACE_MARK.size.most+1e-9,'sized by the wave, grown to be read from the beach');
 assert.ok(st.start>=100+FACE_MARK.near&&st.end<=160,`down the line between him and it (${st.start.toFixed(1)}-${st.end.toFixed(1)})`);
 const p=mark.mesh.geometry.attributes.position,v=new T.Vector3(),n=new T.Vector3(0,BACK,RISE).normalize(),us:number[]=[];
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i);
  // Back onto the face along its normal (out toward the beach and up): it sits FACE_MARK.lift off it.
  const onFace=v.clone().addScaledVector(n,-FACE_MARK.lift),u=uOf(onFace);us.push(u);
  assert.ok(Math.abs(onFace.z+(u-.1)*BACK)<1e-4,'on the face, lifted along its normal');
  assert.ok(v.x>=st.start-1e-4&&v.x<=st.end+1e-4);
 }
 assert.ok(Math.max(...us)<=FACE_MARK.face.high+1e-6,'never above the lip');
 assert.ok(Math.abs(Math.max(...us)-FACE_MARK.face.high)<1e-4,'the kayakers: up against the lip');
 assert.ok(Math.abs((Math.max(...us)+Math.min(...us))/2-st.u)<1e-6);
 // The number counts down as he closes in.
 mark.update(faceTarget([kayak],131.4),131.4,face,camera,1/60);assert.equal(mark.state.digits,'29');
 mark.update(faceTarget([kayak],150),150,face,camera,1/60);assert.equal(mark.state.digits,'10');
 assert.equal(mark.mesh.material.uniforms.urgent.value,1,'flashing within 12 m');
 assert.deepEqual(mark.mesh.material.uniforms.digits.value.toArray(),[1,0,0,2]);
 // Passed: it goes within its fade.
 kayak.done=true;
 for(let k=0;k<20;k++)mark.update(faceTarget([kayak],161),161,face,camera,1/60);
 assert.equal(mark.mesh.visible,false);assert.equal(mark.state.visible,false);
});

test('a low hazard sits low, a mid-face one mid-face',()=>{
 for(const [species,u] of [['shark',.15],['jetski',.18]] as const){
  const {camera,mark}=scene();
  for(let k=0;k<30;k++)mark.update(faceTarget([at(species,170,{u})],100),100,face,camera,1/60);
  assert.ok(Math.abs(mark.state.u-u)<.005,species);assert.equal(mark.state.tone,species==='shark'?'hazard':'rule');
 }
});

test('it reads left to right on screen on rights and lefts alike, and is laid longer seen along the line',()=>{
 const flips=[1,-1].map(handed=>{const {camera,mark}=scene(handed);for(let k=0;k<5;k++)mark.update(faceTarget([at('dinghy',170)],100),100,face,camera,1/60);return mark.state.flip;});
 assert.notEqual(flips[0],flips[1],'the mirrored wave world reads the other way along its line');
 const {world,mark}=scene(),camera=new T.PerspectiveCamera(50,16/9,.1,2000);
 // From behind him, looking down the line.
 camera.position.set(90,6,3);camera.lookAt(140,3,-1);camera.updateMatrixWorld();world.updateMatrixWorld(true);
 for(let k=0;k<120;k++)mark.update(faceTarget([at('dinghy',190)],100),100,face,camera,1/60);
 assert.ok(mark.state.stretch>1.8&&mark.state.stretch<=FACE_MARK.stretch+1e-9,`stretched ${mark.state.stretch.toFixed(2)}`);
});

test('as far ahead as the camera shows, and bigger seen from far off',()=>{
 const {world,mark}=scene(),camera=new T.PerspectiveCamera(20,16/9,.1,2000);
 // A tight long lens on him from the beach: a few metres down the line either side of him in the frame.
 camera.position.set(100,4,60);camera.lookAt(100,3,-2);camera.updateMatrixWorld();world.updateMatrixWorld(true);
 for(let k=0;k<60;k++)mark.update(faceTarget([at('kayak',180,{u:.245})],100),100,face,camera,1/60);
 const tight=mark.state,shown=mark.mesh.material.uniforms.text.value;
 assert.ok(tight.start+shown/2<100+FACE_MARK.lead-3,`pulled in to stay in the frame (${tight.start.toFixed(1)}-${tight.end.toFixed(1)})`);
 const p=mark.mesh.geometry.attributes.position,laid=mark.mesh.geometry.attributes.mark,v=new T.Vector3(),text=mark.mesh.material.uniforms.text.value;
 for(let i=0;i<p.count;i++){if(laid.getX(i)>text)continue;v.fromBufferAttribute(p,i).applyMatrix4(mark.mesh.matrixWorld).project(camera);assert.ok(Math.abs(v.x)<=1&&Math.abs(v.y)<=1,'all the numbers on screen');}
 // Wide from far up the beach: the numbers grow to be read, never past the wave's own size.
 const far=scene();far.camera.position.set(110,30,400);far.camera.fov=40;far.camera.updateProjectionMatrix();far.camera.lookAt(110,3,0);far.camera.updateMatrixWorld();
 for(let k=0;k<30;k++)far.mark.update(faceTarget([at('kayak',180,{u:.245})],100),100,face,far.camera,1/60);
 assert.ok(far.mark.state.height>faceMarkHeight((.245-.12)*RISE));assert.ok(far.mark.state.height<=(.245-.12)*RISE*FACE_MARK.size.most+1e-9);
});

test('seen side on, low on the face, it leans up off the water toward the camera',()=>{
 const {world,mark}=scene(),camera=new T.PerspectiveCamera(40,16/9,.1,2000);
 // The flat water at the foot of the face (seaward 60 m a unit of u, rising 3), seen low from the beach side.
 const flat=(x:number,u:number)=>[x,(u-.1)*3,-(u-.1)*60] as const;
 camera.position.set(118,2.2,40);camera.lookAt(118,0,-3);camera.updateMatrixWorld();world.updateMatrixWorld(true);
 for(let k=0;k<90;k++)mark.update(faceTarget([at('shark',170,{u:.15})],100),100,flat,camera,1/60);
 assert.ok(mark.state.seen.rise<.5,`foreshortened (${mark.state.seen.rise.toFixed(2)})`);assert.ok(mark.state.lean>.3,`leans ${mark.state.lean.toFixed(2)}`);
 const p=mark.mesh.geometry.attributes.position,n=new T.Vector3(0,60,3).normalize(),v=new T.Vector3();
 let foot=Infinity,head=0;
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const off=v.dot(n)-new T.Vector3(...flat(v.x,.1)).dot(n);if(i%4===0)foot=Math.min(foot,off);else if(i%4===3)head=Math.max(head,off);}
 assert.ok(Math.abs(foot-FACE_MARK.lift)<1e-4,'its foot stays on the face (never sinks)');assert.ok(head>FACE_MARK.lift+.3,'its head stood up off it');
 assert.equal(faceLean(1),0);assert.equal(faceLean(.1),FACE_MARK.lean.most);assert.ok(faceLean(.5)>0&&faceLean(.5)<FACE_MARK.lean.most);
});

test('a camera down the line looking back at him: the numbers sit further on, where it sees them',()=>{
 const {world,mark}=scene(),camera=new T.PerspectiveCamera(50,16/9,.1,2000);
 // Off the shoulder near the face, 30 m down the line, looking back at him: the face just ahead of him is by its lens.
 camera.position.set(130,4,6);camera.lookAt(100,2,-2);camera.updateMatrixWorld();world.updateMatrixWorld(true);
 for(let k=0;k<90;k++)mark.update(faceTarget([at('kook',190,{u:.232})],100),100,face,camera,1/60);
 const p=mark.mesh.geometry.attributes.position,laid=mark.mesh.geometry.attributes.mark,v=new T.Vector3(),text=mark.mesh.material.uniforms.text.value;
 for(let i=0;i<p.count;i++){if(laid.getX(i)>text)continue;v.fromBufferAttribute(p,i).applyMatrix4(mark.mesh.matrixWorld).project(camera);assert.ok(Math.abs(v.x)<=1&&Math.abs(v.y)<=1,`all the numbers on screen (${v.x.toFixed(2)}, ${v.y.toFixed(2)})`);}
 assert.equal(mark.state.digits,'90');
});

test('its sounds: the alert as it pops up, then a beep on each beat, quicker as he closes in, never paused or once past',()=>{
 const heard:{kind:'alert'|'beat';near:number;urgent:boolean;t:number}[]=[];let t=0;
 const {camera,mark}=scene(1,(kind,near,urgent)=>heard.push({kind,near,urgent,t}));
 const kayak=at('kayak',200,{u:.245}),step=1/60;
 // Riding in at 10 m/s from 100 m out, to it and on past it.
 for(let rider=100;rider<=203;rider+=10*step){t+=step;mark.update(faceTarget([kayak],rider),rider,face,camera,step);}
 const alerts=heard.filter(h=>h.kind==='alert'),beats=heard.filter(h=>h.kind==='beat');
 assert.equal(alerts.length,1,'one alert');assert.equal(heard[0].kind,'alert','first, as it pops up');assert.ok(heard[0].t<=step+1e-9);
 const within=(from:number,to:number)=>beats.filter(b=>b.t>=from&&b.t<to).length,ride=10.03;
 assert.ok(within(0,2)<=3,`about one a second far out (${within(0,2)} in the first 2 s)`);assert.ok(within(ride-2,ride)>=5,`three a second on it (${within(ride-2,ride)} in the last 2 s)`);
 for(let i=1;i<beats.length;i++)assert.ok(beats[i].near>=beats[i-1].near,'nearer each beat');
 assert.ok(beats.filter(b=>b.urgent).every(b=>b.near>=1-FACE_MARK.urgent/FACE_MARK.within-1e-9)&&beats.some(b=>b.urgent),'urgent only in the last 12 m');
 assert.ok(beats.every(b=>b.t<=ride+step),'none once he is past it');
 // Paused (no time going by): silent. A new hazard: its own alert.
 const n=heard.length,shark=at('shark',260,{u:.15});
 mark.update(faceTarget([shark],203),203,face,camera,step);assert.equal(heard.length,n+1);assert.equal(heard[n].kind,'alert');
 for(let k=0;k<120;k++)mark.update(faceTarget([shark],203),203,face,camera,0);assert.equal(heard.length,n+1,'paused: no beeps');
});

test('the beep gets louder and higher as it nears, a step more within 12 m; its two sound slots are listed',()=>{
 const far=faceBeep(0,false),mid=faceBeep(.5,false),on=faceBeep(1,false),urgent=faceBeep(1,true);
 assert.ok(far.gain<mid.gain&&mid.gain<on.gain&&on.gain<=1&&far.gain>0);
 assert.ok(far.rate===1&&mid.rate>1&&on.rate>mid.rate&&urgent.rate>on.rate&&urgent.rate<1.25);
 assert.deepEqual(faceBeep(-1,false),far);assert.deepEqual(faceBeep(2,false),on);
 for(const id of ['sfx:hazard-alert','sfx:hazard-beep']){const e=AUDIO_EVENTS.find(a=>a.id===id);assert.ok(e,id);assert.equal(e!.category,'Ride & effects');assert.equal(e!.defaultClip,undefined,'silent until assigned');}
});
