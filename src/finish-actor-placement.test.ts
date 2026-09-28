import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Box3,BoxGeometry,Group,Mesh,MeshBasicMaterial} from 'three';
import {createGroundedFinishActor} from './finish-actor-placement';

test('imported feet stay on the beach under translated venue and crowd parents',()=>{
 for(const elevation of [-5,0,3.8,40])for(const sourceOffset of [-2,0,3]){
  const venue=new Group(),crowd=new Group();venue.position.set(570,elevation,-80);crowd.position.set(0,.6,0);venue.add(crowd);
  const model=new Group(),geometry=new BoxGeometry(.6,2,.4),material=new MeshBasicMaterial();
  const body=new Mesh(geometry,material);body.position.y=sourceOffset;model.add(body);
  const {actor}=createGroundedFinishActor(model,1.8);actor.position.set(4,.25,-3);actor.rotation.y=.8;crowd.add(actor);venue.updateMatrixWorld(true);
  const worldBounds=new Box3().setFromObject(model);
  assert(Math.abs(worldBounds.min.y-(elevation+.6+.25))<1e-6,'feet must use local ground once');
  assert(Math.abs(worldBounds.max.y-worldBounds.min.y-1.8)<1e-6,'adult height is independent of source origin');
  geometry.dispose();material.dispose();
 }
});
