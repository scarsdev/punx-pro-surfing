import * as T from 'three';
import {createClearwaterGlare} from './clearwater-glare';
import {createAirLens} from './air-lens';
if(!import.meta.env.DEV)throw new Error('Development-only GPU check');
const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
renderer.setSize(512,512);renderer.setPixelRatio(1);renderer.toneMapping=T.ACESFilmicToneMapping;
document.body.append(renderer.domElement);
const camera=new T.PerspectiveCamera(60,1,.1,100),scene=new T.Scene();
scene.background=new T.Color(.02,.05,.08);
function plane(width:number,height:number,x:number,z:number,color:T.Color){
 const mesh=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({color}));mesh.position.set(x,0,z);scene.add(mesh);return mesh;
}
plane(20,20,0,-10,new T.Color(.02,.05,.08));
plane(.2,3,-1.1,-9.99,new T.Color(24,22,20));
const hero=plane(1,2,0,-5,new T.Color(.10,.12,.14));
const glare=createClearwaterGlare(renderer,camera),lens=createAirLens(renderer,scene,camera,[hero]);
const gl=renderer.getContext(),pixel=new Uint8Array(4);
function at(x:number,y:number){gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);return Array.from(pixel.slice(0,3));}
const maxDelta=(a:number[],b:number[])=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
const checks:Array<{name:string;pass:boolean;detail:unknown}>=[];
renderer.render(scene,camera);const base=at(216,256),waterBase=at(196,256);
glare.render(()=>renderer.render(scene,camera),true);
const foreground=at(216,256),waterGlow=at(196,256);
checks.push({name:'Foreground silhouette rejects background glare',pass:maxDelta(base,foreground)<=1,detail:{base,foreground}});
checks.push({name:'Water still receives glow beside the highlight',pass:waterGlow[0]>waterBase[0]+5,detail:{waterBase,waterGlow}});
glare.render(()=>lens.render(.5,30,'flight',hero.position,true),true,()=>lens.depthTexture);
const airForeground=at(216,256);
checks.push({name:'Nested airborne lens preserves foreground depth',pass:maxDelta(base,airForeground)<=1&&!!lens.depthTexture,detail:{base,airForeground,airLens:lens.strength}});
checks.push({name:'GPU completed without GL errors',pass:gl.getError()===gl.NO_ERROR,detail:glare.diagnostics});
glare.render(()=>renderer.render(scene,camera),true);
document.querySelector('#result')!.textContent=JSON.stringify({passed:checks.every(c=>c.pass),checks},null,2);
window.addEventListener('pagehide',()=>{glare.dispose();lens.dispose();renderer.dispose();});
