import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {obliqueNearPlane} from './surfer-mirror';

test('the mirror clips at the water plane with the usual and the reversed depth',()=>{
 // View space: the water 2 m below the camera (kept side up), seen 10 m out.
 for(const reversed of [false,true]){
  const m=new T.Matrix4().makePerspective(-.1,.1,.1,-.1,.1,2000,T.WebGLCoordinateSystem,reversed);
  obliqueNearPlane(m.elements,new T.Vector4(0,1,0,2),reversed);
  const z=(y:number)=>new T.Vector3(0,y,-10).applyMatrix4(m).z,near=reversed?1:-1;
  assert.ok(Math.abs(z(-2)-near)<1e-6,`${reversed?'reversed':'usual'}: the water's surface is the near plane (${z(-2)})`);
  const above=z(0);assert.ok(reversed?above>=0&&above<1:above>-1&&above<=1,`above the water is drawn (${above})`);
  const below=z(-3);assert.ok(reversed?below>1:below<-1,`below the water is clipped (${below})`);
 }
});
