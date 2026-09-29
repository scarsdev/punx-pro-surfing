// Sky review: the game sky dome with each lighting preset's sun or moon, over a
// mirror-flat sea. ?preset=afternoon&hand=-1&view=toward|ride
import * as THREE from 'three';
import {createLightingUniforms,createSky,setSkyLighting,lightingPresets,type LightingPreset} from '../../src/water';

const q=new URLSearchParams(location.search);
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
document.body.append(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.1,5000);
const lighting=createLightingUniforms(),sky=createSky(lighting);scene.add(sky);
// A still sea that mirrors the sky, so the sun path and horizon line read.
const sea=new THREE.Mesh(new THREE.PlaneGeometry(4000,4000).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.12,metalness:1}));scene.add(sea);
const presetSelect=document.getElementById('preset') as HTMLSelectElement,hand=document.getElementById('hand') as HTMLSelectElement,weather=document.getElementById('weather') as HTMLSelectElement;
for(const name of Object.keys(lightingPresets))presetSelect.add(new Option(name,name));
presetSelect.value=q.get('preset')??'afternoon';hand.value=q.get('hand')??'1';weather.value=q.get('clouds')??'0';
let view=q.get('view')??'ride';
function apply(){
 const name=presetSelect.value as LightingPreset,p=lightingPresets[name];
 setSkyLighting(lighting,name,Number(hand.value));
 lighting.weatherSky.value.set(1,Number(weather.value),0,.5);lighting.weatherSun.value=1;
 renderer.toneMappingExposure=p.exposure;
 const bake=new THREE.PMREMGenerator(renderer),env=bake.fromScene((()=>{const s=new THREE.Scene();s.add(sky.clone());return s;})(),.02);scene.environment=env.texture;bake.dispose();
 camera.position.set(0,3,0);
 const s=lighting.skySun.value,h=Number(hand.value);
 // 'ride' matches the measured follow-close camera: ~51° off seaward toward the wave's travel, pitched 17° down.
 const look=view==='toward'?new THREE.Vector3(s.x,Math.max(s.y,.02),s.z):new THREE.Vector3(.78*h,-.3,-.63);
 camera.lookAt(camera.position.clone().add(look));
}
presetSelect.onchange=hand.onchange=weather.onchange=apply;
document.getElementById('toward')!.onclick=()=>{view='toward';apply();};
document.getElementById('wide')!.onclick=()=>{view='ride';apply();};
apply();
renderer.setAnimationLoop(t=>{lighting.weatherTime.value=t/1000;sky.position.copy(camera.position);renderer.render(scene,camera);});
addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();});
