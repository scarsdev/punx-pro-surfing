import * as THREE from 'three';
import {growEzTree,loadEzTree,type EzSpecies} from '../../src/ez-forest';
await loadEzTree();
import {realPalm} from '../../src/foliage';
import {growPlant,grownPlantMaterial} from '../../src/kelingking-plants';
// Dev lab: every coast species side by side, lit like the game at midday.
const r=new THREE.WebGLRenderer({antialias:true});r.setSize(innerWidth,innerHeight);r.toneMapping=THREE.ACESFilmicToneMapping;r.outputColorSpace=THREE.SRGBColorSpace;r.shadowMap.enabled=true;document.body.appendChild(r.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color(0x9fc4e0);
const cam=new THREE.PerspectiveCamera(40,innerWidth/innerHeight,.1,500);
const q=new URLSearchParams(location.search);const view=q.get('view')??'side';
if(view==='side')cam.position.set(0,7,46);else cam.position.set(0,2.2,16);cam.lookAt(0,view==='side'?6:4,0);
scene.add(new THREE.HemisphereLight(0xc1eaff,0x6a7a50,1.1));const sun=new THREE.DirectionalLight(0xfff1d4,2.6);sun.position.set(-30,50,30);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-40,right:40,top:40,bottom:-10});scene.add(sun);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:0xcdbb92}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
const list:(EzSpecies|'palm'|'k-palm'|'k-tree'|'k-naupaka'|'k-pandanus')[]=['monkeypod','ironwood','k-tree','k-naupaka','naupaka','k-pandanus','palm','k-palm'];
const heights:Record<string,number>={monkeypod:11,ironwood:15,sycamore:12,scrub:2,naupaka:1.6,palm:14,'k-palm':14,'k-tree':11,'k-naupaka':1.8,'k-pandanus':6};
const tris:string[]=[];
list.forEach((s,i)=>{const x=(i-(list.length-1)/2)*8,h=heights[s];
 if(s.startsWith('k-')){const sp={'k-palm':'palm','k-tree':'tree','k-naupaka':'scaevola','k-pandanus':'pandanus'}[s] as 'palm';const g=growPlant(sp,3,0);const o=new THREE.Mesh(g.geometry,grownPlantMaterial());o.scale.setScalar(h);o.position.x=x;o.castShadow=true;scene.add(o);tris.push(`${s} ${(g.geometry.index!.count/3)|0}`);return;}
 if(s==='palm'){const p=realPalm(11);for(const [g,m] of [[p.trunk,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9})],[p.fronds,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.7})]] as const){const o=new THREE.Mesh(g,m);o.scale.setScalar(h);o.position.x=x;o.castShadow=true;scene.add(o);}tris.push(`palm ${p.fronds.attributes.position.count/3|0}`);return;}
 const t=growEzTree(s,1000);for(const [g,mat] of [[t.branches,t.bark],[t.leaves,t.leaf]] as const){const m=new THREE.Mesh(g,mat);m.scale.setScalar(h);m.position.x=x;m.castShadow=true;scene.add(m);}
 tris.push(`${s} ${t.triangles|0}`);});
(window as unknown as {treeLab:string[]}).treeLab=tris;
r.setAnimationLoop(()=>r.render(scene,cam));
