import * as THREE from 'three';

/**
 * The hidden HUEY pickup (hueys.ts): Poseidon's head, as the HUD icon is (the user, Nov 24 2026; it was a Gilgamesh idol
 * the same day, hence the file's name). Our own stand-in built from simple shapes, not a scan or a downloaded model:
 * a gold head and three-pointed crown, the hair and a beard that falls to a point in sea green. Faces +z, one unit tall,
 * as the other collectibles are (collectibles.ts).
 */
export function buildGilgameshStatue(envMap?:THREE.Texture){
 const root=new THREE.Group();root.name='gilgamesh';
 const mat=(color:number,metalness:number,roughness:number)=>new THREE.MeshStandardMaterial({color,metalness,roughness,fog:false,envMap:envMap??null,envMapIntensity:1.35});
 const gold=mat(0xf2c14a,.85,.3),sea=mat(0x4fd3e6,.55,.35),dark=mat(0x12305a,.3,.5);
 const add=(geometry:THREE.BufferGeometry,material:THREE.Material,x:number,y:number,z:number)=>{const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.frustumCulled=false;root.add(m);return m;};
 // The head, the brow and nose.
 add(new THREE.SphereGeometry(.2,20,14),gold,0,.58,0).scale.set(1,1.1,.95);
 add(new THREE.BoxGeometry(.3,.035,.06),gold,0,.64,.17);add(new THREE.ConeGeometry(.035,.12,6),gold,0,.57,.2);
 for(const side of [-1,1])add(new THREE.SphereGeometry(.026,8,6),dark,side*.075,.6,.18);
 // The crown's band and its three points.
 add(new THREE.CylinderGeometry(.2,.21,.07,20),gold,0,.76,0);
 for(const [x,h] of [[-.13,.16],[0,.24],[.13,.16]] as const)add(new THREE.ConeGeometry(.05,h,5),gold,x,.79+h/2,.04);
 // The hair down either side and the beard, falling in tiers to a point.
 for(const side of [-1,1])add(new THREE.SphereGeometry(.09,10,8),sea,side*.2,.5,-.02).scale.set(.8,1.7,1);
 add(new THREE.SphereGeometry(.19,16,10),sea,0,.41,.07).scale.set(1.05,.75,.8);
 add(new THREE.SphereGeometry(.14,14,10),sea,0,.27,.08).scale.set(1,.85,.8);
 add(new THREE.ConeGeometry(.1,.22,10),sea,0,.11,.08).rotation.x=Math.PI;
 for(const side of [-1,1])add(new THREE.SphereGeometry(.05,8,6),sea,side*.07,.47,.2).scale.set(1.6,.6,.7);
 return root;
}
