import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {createSurferClothing,SLEEVE} from './surfer-clothing';

/** A ring of sleeve round an arm along bind-space x, a torso hem beside it, skinned to one bone turned so world down
 * crosses the arm; the shorts are a token panel. */
function rig(){
 const root=new T.Group(),bone=new T.Bone();root.add(bone);root.updateWorldMatrix(true,true);
 const skeleton=new T.Skeleton([bone]);
 const positions:number[]=[],directions:number[]=[],sleeves:number[]=[],indices:number[]=[];
 const ring=16;
 for(let k=0;k<ring;k++){const a=k/ring*Math.PI*2;positions.push(.38,1.4+.07*Math.cos(a),.07*Math.sin(a));directions.push(0,Math.cos(a),Math.sin(a));sleeves.push(1);}
 // Toward the armpit the sleeve hands over to the torso's freedom; the torso's hem is free.
 positions.push(.24,1.33,0,0,1,.12);directions.push(0,-1,0,0,0,1);sleeves.push(.5,0);
 for(let k=1;k<ring-1;k++)indices.push(0,k,k+1);
 const count=positions.length/3,geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setIndex(indices);
 geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(new Array(count*4).fill(0),4));
 geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(Array.from({length:count*4},(_,i)=>i%4?0:1),4));
 geometry.setAttribute('clothSleeve',new T.Float32BufferAttribute(sleeves,1));
 geometry.setAttribute('clothFreedom',new T.Float32BufferAttribute(new Array(count).fill(1),1));
 geometry.setAttribute('clothDirection',new T.Float32BufferAttribute(directions,3));
 const shirt=new T.SkinnedMesh(geometry,new T.MeshBasicMaterial());root.add(shirt);shirt.bind(skeleton);
 const shortsGeometry=new T.BufferGeometry();shortsGeometry.setAttribute('position',new T.Float32BufferAttribute([.1,.6,0,-.1,.6,0,0,.9,0],3));shortsGeometry.setIndex([0,1,2]);
 const shorts=new T.SkinnedMesh(shortsGeometry,new T.MeshBasicMaterial());shorts.userData={hem:.5,waist:1};root.add(shorts);
 // The arm reaching forward and a little up, as thrown out in an air.
 bone.quaternion.setFromEuler(new T.Euler(.4,1.2,.3));
 return {shirt,shorts,rest:Float32Array.from(geometry.getAttribute('position').array),directions,sleeves,count};
}

test('in an air at full speed the sleeve flutters about the arm, never off it like a flap, never into it',()=>{
 const {shirt,shorts,rest,directions,sleeves,count}=rig(),clothing=createSurferClothing(shorts,shirt);
 const p=shirt.geometry.getAttribute('position');
 let sleeveMoved=0,hemMoved=0;
 for(let t=0;t<4;t+=1/60){
  clothing.update(t,30,1,0,-1);
  for(let i=0;i<count;i++){
   const o=[p.getX(i)-rest[i*3],p.getY(i)-rest[i*3+1],p.getZ(i)-rest[i*3+2]],length=Math.hypot(...o);
   if(sleeves[i]===0){hemMoved=Math.max(hemMoved,length);continue;}
   assert.ok(length<=SLEEVE.flutter/sleeves[i]+1e-6,`t=${t.toFixed(2)} vertex ${i}: ${(length*100).toFixed(1)} cm off its rest`);
   assert.ok(o[0]*directions[i*3]+o[1]*directions[i*3+1]+o[2]*directions[i*3+2]>=-1e-6,`t=${t.toFixed(2)} vertex ${i}: into the arm`);
   if(sleeves[i]===1)sleeveMoved=Math.max(sleeveMoved,length);
  }
 }
 assert.ok(sleeveMoved>SLEEVE.flutter*.8,`the sleeve still flutters (${(sleeveMoved*100).toFixed(1)} cm)`);
 assert.ok(hemMoved>.06,`the loose hem still flaps well clear (${(hemMoved*100).toFixed(1)} cm)`);
});
