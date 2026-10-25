import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BufferGeometry,Group,Mesh,MeshBasicMaterial,Points,ShaderMaterial,Vector3} from 'three';
import {createAFrameMirror,stepShoulderChoice,shoulderChoiceOpen,paddleNoseSwitchesShoulder,mirroredPaddleHeading,SHOULDER_SWITCH_SECONDS,DROP_CHOICE_SECONDS,DROP_CHOICE_MAX_BANK} from './a-frame-mirror';
import {BREAK_IDS,createBreakProfile,isAFrameBreak} from './break-profile';
import {aFramePeak,ridingDefaults,waveLifecycle,peelPosition,type WaveSettings} from './wave';
import {A_FRAME_AXIS,bankAcross,reefLine} from './reef-topography';

const compile=(m:{onBeforeCompile:(s:any,r:any)=>void})=>{
 const shader={uniforms:{} as Record<string,unknown>,vertexShader:'uniform float t;\nvoid main() {\n gl_Position=vec4(position,1.);\n}',fragmentShader:'void main(){ gl_FragColor=vec4(1.); }'};
 m.onBeforeCompile(shader,undefined);return shader;
};

test('A-frame mirror clips every source to the ridden side of the peak and chains existing shader edits',()=>{
 const edited=new ShaderMaterial();edited.onBeforeCompile=s=>{s.fragmentShader='// earlier edit\n'+s.fragmentShader;};
 const basic=new MeshBasicMaterial(),before=basic.customProgramCacheKey();
 const wave=new Mesh(new BufferGeometry(),edited),foam=new Points(new BufferGeometry(),basic);
 const mirror=createAFrameMirror([wave,foam]);
 for(const m of [edited,basic]){
  const s=compile(m);
  assert.match(s.vertexShader,/vAFrameX=position\.x;/);
  assert.match(s.fragmentShader,/if\(aFrameClip\.x>\.5&&vAFrameX<aFrameClip\.y\)discard;/);
  assert.equal(s.uniforms.aFrameClip,mirror.clip);
 }
 assert.match(compile(edited).fragmentShader,/earlier edit/,'existing onBeforeCompile still runs');
 assert.notEqual(basic.customProgramCacheKey(),before,'patched programs are cached separately');
});

test('the copy is reflected about the peak, shares geometry and material, and follows the source',()=>{
 const wave=new Mesh(new BufferGeometry(),new MeshBasicMaterial()),world=new Group();world.add(wave);
 const mirror=createAFrameMirror([wave]);world.add(mirror.root);
 mirror.update(false,5);assert.equal(mirror.root.visible,false);assert.equal(mirror.clip.value.x,0);
 const next=new BufferGeometry();wave.geometry=next;wave.visible=false;
 mirror.update(true,5);world.updateMatrixWorld(true);
 const copy=mirror.root.children[0] as Mesh;
 assert.equal(copy.geometry,next);assert.equal(copy.material,wave.material);assert.equal(copy.visible,false);
 assert.deepEqual(mirror.clip.value.toArray(),[1,5]);
 // A wave-space point 2 m ahead of the peak appears 2 m on the other side.
 const p=new Vector3(7,1,3).applyMatrix4(copy.matrixWorld);
 assert(p.distanceTo(new Vector3(3,1,3))<1e-9,JSON.stringify(p));
});

test('soft-particle depth can find each mirrored copy and clip its own material',()=>{
 const wave=new Mesh(new BufferGeometry(),new MeshBasicMaterial()),foam=new Points(new BufferGeometry(),new MeshBasicMaterial());
 const mirror=createAFrameMirror([wave,foam]);
 assert.equal(mirror.copyOf(wave),mirror.root.children[0]);assert.equal(mirror.copyOf(foam),mirror.root.children[1]);
 assert.equal(mirror.copyOf(new Mesh()),undefined);
 const depth=new MeshBasicMaterial();mirror.clipMaterial(depth);
 assert.match(compile(depth).fragmentShader,/aFrameClip/);
 // Instanced billboards clip by their centre, not the corners of their quad.
 const billboard=new ShaderMaterial();billboard.userData.aFrameX='impactCentre.x';
 createAFrameMirror([new Mesh(new BufferGeometry(),billboard)]);
 assert.match(compile(billboard).vertexShader,/vAFrameX=impactCentre\.x;/);
});

test('only Lowers and Duranbah are A-frames, and the peak is where the lip first forms',()=>{
 assert.deepEqual(BREAK_IDS.filter(isAFrameBreak).sort(),['duranbah','lowers']);
 for(const id of ['lowers','duranbah'] as const){
  const s={...ridingDefaults,profile:createBreakProfile(id,1)} as WaveSettings,t=(48-13.5)/(s.waveSpeed/3.6);
  assert(Math.abs(waveLifecycle(t,s).breaking-.5)<1e-9);
  assert.equal(aFramePeak(s),peelPosition(waveLifecycle(t,s).peelTime,s));
 }
});

test('holding the steering toward the other shoulder for 0.4 s picks it; anything else never does',()=>{
 const hold=(rail:number,seconds:number)=>{let h=0,switched=0;for(let t=0;t<seconds;t+=1/120){const c=stepShoulderChoice(h,rail,1/120);h=c.hold;if(c.switch)switched++;}return switched;};
 assert.equal(hold(-1,SHOULDER_SWITCH_SECONDS-.05),0,'a brief touch does not switch');
 assert.equal(hold(-1,SHOULDER_SWITCH_SECONDS+.02),1,'a deliberate hold switches once');
 assert.equal(hold(1,3),0,'steering down the current shoulder never switches');
 assert.equal(hold(-.4,3),0,'light steering toward the peak does not switch');
 let h=0;for(let n=0;n<40;n++)h=stepShoulderChoice(h,-1,1/120).hold;assert.equal(stepShoulderChoice(h,0,1/120).hold,0,'letting go resets');
});

test('paddling, the nose turned toward the other shoulder picks it, pointing the same way once mirrored',()=>{
 // (Paddling is steered freely, surf-takeoff.ts: the board's own heading chooses the shoulder, not a timed hold.)
 for(const heading of [-.76,-Math.PI/2,-1.7,.3,Math.PI/2,2.6])assert.equal(paddleNoseSwitchesShoulder(heading),false,`heading ${heading}`);
 for(const heading of [-2,-2.6,-3])assert.equal(paddleNoseSwitchesShoulder(heading),true,`heading ${heading}`);
 for(let heading=-Math.PI+.01;heading<Math.PI;heading+=.05){
  const m=mirroredPaddleHeading(heading);
  assert.ok(Math.abs(Math.cos(m)+Math.cos(heading))<1e-9&&Math.abs(Math.sin(m)-Math.sin(heading))<1e-9,'same world direction with wave x flipped');
  if(paddleNoseSwitchesShoulder(heading))assert.equal(paddleNoseSwitchesShoulder(m),false,'never switches straight back');
 }
});

test('the shoulder choice stays open through the pop-up and drop, and closes at the first bottom turn',()=>{
 assert(shoulderChoiceOpen('paddling',0,0));assert(shoulderChoiceOpen('popup',0,0));
 assert(shoulderChoiceOpen('riding',.5,.1),'dropping in, rail not yet loaded');
 assert(!shoulderChoiceOpen('riding',DROP_CHOICE_SECONDS+.01,0),'too late once the drop is over');
 assert(!shoulderChoiceOpen('riding',.5,DROP_CHOICE_MAX_BANK+.1,.5),'a loaded bottom turn down this shoulder commits');
 assert(shoulderChoiceOpen('riding',.5,-(DROP_CHOICE_MAX_BANK+.2),-1),'the lean toward the other shoulder is the choice, not the commitment');
 assert(!shoulderChoiceOpen('missed',0,0));
});

test('A-frame bank is an upside-down V: its offshore edge mirrors about the peak; the beach stays straight',()=>{
 for(const id of ['lowers','duranbah'] as const){
  const s={...ridingDefaults,profile:createBreakProfile(id,1)} as WaveSettings;
  assert(Math.abs(aFramePeak(s)-A_FRAME_AXIS)<1,`fold axis ${A_FRAME_AXIS} drifted from the peak ${aFramePeak(s).toFixed(1)}`);
  const tipZ=reefLine(id,A_FRAME_AXIS);
  for(const d of [5,40,120]){
   // The same seaward line is equally far outside the bank on both shoulders...
   assert.equal(bankAcross(id,A_FRAME_AXIS-d,tipZ),bankAcross(id,A_FRAME_AXIS+d,tipZ));
   // ...and further outside than at the peak: the bank sweeps back toward shore both ways.
   assert(bankAcross(id,A_FRAME_AXIS-d,tipZ)<bankAcross(id,A_FRAME_AXIS,tipZ));
   // The coastline itself is not folded.
   assert.notEqual(reefLine(id,A_FRAME_AXIS-d),reefLine(id,A_FRAME_AXIS+d));
  }
 }
 // Point and reef breaks keep their one-way bank.
 assert.equal(bankAcross('macaronis',A_FRAME_AXIS-40,0),0-reefLine('macaronis',A_FRAME_AXIS-40));
});
