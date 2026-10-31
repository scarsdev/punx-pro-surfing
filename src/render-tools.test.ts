import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {FrameProfiler} from './frame-profiler';
import {linearDepth,contactFade,createSoftParticles} from './soft-particles';
test('profiler bounds its history and rejects invalid samples',()=>{
 const p=new FrameProfiler();for(let i=0;i<150;i++)p.record('frame',i);p.record('frame',NaN);
 assert.equal(p.summary('frame').count,120);assert.equal(p.summary('frame').mean,89.5);assert.equal(p.summary('frame').p95,143);
});
test('perspective depth and contact fade respect near, far and occlusion',()=>{
 assert.equal(linearDepth(0,.1,2000),.1);assert.ok(Math.abs(linearDepth(1,.1,2000)-2000)<1e-7);
 // Reversed (near 1, far 0) and matching three's reversed projection: a point 1 km out comes back to the centimetre.
 assert.equal(linearDepth(1,.1,2000,true),.1);assert.ok(Math.abs(linearDepth(0,.1,2000,true)-2000)<1e-7);
 const reversed=new T.Matrix4().makePerspective(-.1,.1,.1,-.1,.1,2000,T.WebGLCoordinateSystem,true);
 const d=Math.fround(new T.Vector3(0,0,-1000).applyMatrix4(reversed).z);
 assert.ok(Math.abs(linearDepth(d,.1,2000,true)-1000)<1e-2,`1 km in a float reversed depth reads ${linearDepth(d,.1,2000,true)} m`);
 assert.equal(contactFade(-1,.3),0);assert.equal(contactFade(0,.3),0);assert.equal(contactFade(.15,.3),.5);assert.equal(contactFade(1,.3),1);
});
test('nothing that reads the soft-particle depth is drawn into it',()=>{
 // (Sampling the target's own depth is a WebGL feedback loop. The surfer's spray opts out of the depth override.)
 const spray=new T.ShaderMaterial({fragmentShader:'void main(){\n#include <tonemapping_fragment>\n}'}),off=spray.clone();
 spray.allowOverride=false;off.visible=false;
 const drawn:boolean[]=[];let fail=false;
 const renderer={shadowMap:{autoUpdate:true},autoClear:true,getDrawingBufferSize:(v:T.Vector2)=>v.set(4,4),getRenderTarget:()=>null,setRenderTarget(){},clear(){},
  render(){drawn.push(spray.visible,off.visible);if(fail)throw Error('lost context');}} as unknown as T.WebGLRenderer;
 const soft=createSoftParticles(renderer,new T.Scene(),new T.PerspectiveCamera(),[]);soft.attach(spray);soft.attach(off);
 soft.renderDepth();
 assert.deepEqual(drawn,[false,false],'hidden while the depth is drawn');
 assert.equal(spray.visible,true,'shown again after');assert.equal(off.visible,false,'a hidden one stays hidden');
 fail=true;assert.throws(()=>soft.renderDepth());assert.equal(spray.visible,true,'restored after an error too');
});
