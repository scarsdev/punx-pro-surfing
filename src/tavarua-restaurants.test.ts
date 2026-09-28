import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createTavaruaRestaurants} from './tavarua-restaurants';
test('Restaurants hands both authored sets to coastal water and restores its loading fallback',()=>{
 const venue=createTavaruaRestaurants();
 const meshes:T.Mesh[]=[];venue.root.traverse(o=>{if(o instanceof T.Mesh&&!o.userData.coastalSky)meshes.push(o);});
 assert.equal(meshes.length,3);
 const fallback=meshes[0].material,coastal=new T.ShaderMaterial();
 venue.setCoastalWater(true,coastal);assert.equal(meshes[0].visible,false);
 for(const wave of meshes.slice(1))assert.equal(wave.material,coastal);
 for(const time of [0,.5,5,20,80]){
  venue.update(time);
  for(const mesh of meshes)for(const attr of ['position','normal','foamAmount'])assert.ok(Array.from(mesh.geometry.getAttribute(attr).array).every(Number.isFinite));
 }
 venue.setCoastalWater(false);assert.equal(meshes[0].visible,true);
 for(const mesh of meshes)assert.equal(mesh.material,fallback);
 let released=0;coastal.addEventListener('dispose',()=>released++);
 venue.dispose();assert.equal(released,0,'borrowed coastal material is owned by the ocean');coastal.dispose();
});
