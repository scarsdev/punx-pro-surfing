import * as T from 'three';
import {clearwaterOpticsGLSL} from './clearwater-optics';
import {createLightingUniforms,createWater,setSkyLighting} from './water';
import {createClearwaterDetail,createClearwaterUniforms} from './clearwater-detail';
import {sampleWave,defaults} from './wave';
import {updateWaveSurfaceDistance} from './wave-surface-distance';
if(!import.meta.env.DEV)throw new Error('Development-only GPU check');
// A smooth face passing through 45 degrees, with a constant physical ripple
// slope. Any sudden normal jump is a mapping error, not a wave or texture edge.
const size=512,renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
renderer.setSize(size,size);renderer.setPixelRatio(1);document.body.append(renderer.domElement);
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
const material=new T.ShaderMaterial({uniforms:{legacy:{value:0}},vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`
 varying vec2 q;uniform float legacy;${clearwaterOpticsGLSL}
 void main(){float angle=mix(.2617994,1.3089969,q.y);
  vec3 P=vec3(q.x*2.,1.-cos(angle),1.-sin(angle));
  vec3 N=vec3(0.,cos(angle),sin(angle));
  vec2 uv=vec2(P.x,legacy>.5?P.y+P.z:-angle);
  gl_FragColor=vec4(cwNormal(N,P,uv,vec2(.03,.08))*.5+.5,1.);
 }`,depthTest:false,depthWrite:false,toneMapped:false});
scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material));
const gl=renderer.getContext(),pixels=new Uint8Array(size*size*4);
function maxNormalJump(legacy:number){
 material.uniforms.legacy.value=legacy;renderer.render(scene,camera);
 gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
 let max=0;for(let y=20;y<size-21;y++)for(let c=0;c<3;c++){
  const k=(y*size+256)*4+c;max=Math.max(max,Math.abs(pixels[k]-pixels[k+size*4]));
 }return max;
}
const before=maxNormalJump(1),after=maxNormalJump(0);
const checks=[
 {name:'Reproduces the old reflection seam',pass:before>4,detail:{maxAdjacentPixelJump:before}},
 {name:'Unwrapped face keeps the ripple normal continuous',pass:after<=2,detail:{maxAdjacentPixelJump:after}},
 {name:'GPU has no errors',pass:gl.getError()===gl.NO_ERROR},
];
document.querySelector('#result')!.textContent=JSON.stringify({passed:checks.every(c=>c.pass),checks},null,2);

// Frozen close-up of the real face (u=1/7..2/7), excluding the hanging lip
// in front of it. The face/material is isolated from controller
// input. Toggle only the mapping so both pictures use identical geometry/light.
const label=document.createElement('p'),button=document.createElement('button');
label.textContent='Frozen wave face · corrected mapping';button.textContent='Compare old mapping';
document.body.append(label,button);
renderer.setSize(1100,500);renderer.toneMapping=T.ACESFilmicToneMapping;
const lighting=createLightingUniforms();setSkyLighting(lighting,'midday');
lighting.weatherSky.value.set(1,1,.85,3.8);lighting.weatherSun.value=.201;
const u=createClearwaterUniforms(),water=createWater(lighting,u);water.surfaceStyle.value=3;
const nx=80,nu=280,p=new Float32Array((nx+1)*(nu+1)*3),flow=new Float32Array(p.length),distance=new Float32Array(p.length/3),indices:number[]=[];
for(let i=0;i<=nx;i++)for(let j=0;j<=nu;j++){
 const k=i*(nu+1)+j,x=-20+i/nx*40;
 p.set(sampleWave(x,j/nu,0,defaults),k*3);flow.set([x,j/nu,1],k*3);
 if(i<nx&&j>=nu/7&&j<nu*2/7){const b=k+nu+1;indices.push(k,b,k+1,b,b+1,k+1);}
}
updateWaveSurfaceDistance(p,distance,nx,nu);
const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(p,3));
geometry.setAttribute('surfaceFlow',new T.BufferAttribute(flow,3));geometry.setAttribute('surfaceDistance',new T.BufferAttribute(distance,1));
geometry.setAttribute('foamWeight',new T.BufferAttribute(new Float32Array(distance.length),1));geometry.setIndex(indices);geometry.computeVertexNormals();
const closeup=new T.Scene();closeup.background=new T.Color(.08,.16,.19);const waveMesh=new T.Mesh<T.BufferGeometry,T.Material>(geometry,water.material);closeup.add(waveMesh);
const eye=new T.PerspectiveCamera(32,1100/500,.01,100);eye.position.set(3,2.4,14);eye.lookAt(3,2.1,-1);eye.updateMatrixWorld();
const detail=createClearwaterDetail(renderer,u,water.reef,lighting.skySun,water.surfaceWind);detail.setModel('b');detail.prepare(0,eye);
let old=false;const compile=water.material.onBeforeCompile;
water.material.onBeforeCompile=(shader,r)=>{compile(shader,r);if(old)shader.fragmentShader=shader.fragmentShader.replace('mix(waterWorld.xz,vec2(waterWorld.x,vSurfaceDistance)+vec2(vSurfaceAlong,0.),vFlow.z)','vec2(waterWorld.x,waterWorld.z+waterWorld.y)');};
water.material.customProgramCacheKey=()=>`seam-compare-${old}`;
function draw(){renderer.render(closeup,eye);}
button.onclick=()=>{old=!old;water.material.needsUpdate=true;button.textContent=old?'Show corrected mapping':'Compare old mapping';label.textContent=`Frozen wave face · ${old?'old projected':'corrected'} mapping`;draw();};
draw();
const geometryButton=document.createElement('button');geometryButton.textContent='Inspect geometry normals';document.body.append(geometryButton);
const normalMaterial=new T.MeshNormalMaterial({side:T.DoubleSide});
geometryButton.onclick=()=>{waveMesh.material=waveMesh.material===water.material?normalMaterial:water.material;draw();};
window.addEventListener('pagehide',()=>{detail.dispose();geometry.dispose();water.material.dispose();renderer.dispose();});
