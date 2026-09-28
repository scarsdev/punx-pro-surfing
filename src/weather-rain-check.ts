import * as T from 'three';
import {createWeatherRain} from './weather-rain';
import {createAirLens} from './air-lens';
import {createClearwaterGlare} from './clearwater-glare';
if(!import.meta.env.DEV)throw new Error('Development-only GPU check');
const width=512,height=320;
const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
renderer.setSize(width,height);renderer.setPixelRatio(1);renderer.toneMapping=T.ACESFilmicToneMapping;
document.body.append(renderer.domElement);
const scene=new T.Scene();scene.background=new T.Color(.3,.4,.5);
const camera=new T.PerspectiveCamera(60,width/height,.1,1200);
const rain=createWeatherRain();scene.add(rain.mesh);
const lens=createAirLens(renderer,scene,camera,[]),glare=createClearwaterGlare(renderer,camera);
const target=new T.WebGLRenderTarget(width,height,{type:T.HalfFloatType,samples:4});
const hdr=new Uint16Array(width*height*4),pixels=new Uint8Array(width*height*4),gl=renderer.getContext();
const checks:Array<{name:string;pass:boolean;detail:unknown}>=[];
for(const [name,y,pitch,time,amount,wind] of [
 ['Ground rain',3,0,11,.45,[0,6.17]],
 ['Rocket ascent rain',60,.35,60,.45,[0,6.17]],
 ['Apex rain',80,0,62,.45,[0,6.17]],
 ['Meteor descent rain',50,-.5,64,.45,[0,6.17]],
 ['Apex storm',80,0,62,.78,[-16.46,0]],
 ['Apex cyclonic',80,0,62,1,[0,28.29]],
] as const){
 camera.position.set(0,y,0);const focus=new T.Vector3(0,y+pitch*8,-8);camera.lookAt(focus);camera.updateMatrixWorld();
 rain.update(time,camera,amount,[...wind]);
 renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,width,height,hdr);
 let nonFinite=0;for(let i=0;i<hdr.length;i++)if((hdr[i]&0x7c00)===0x7c00)nonFinite++;
 checks.push({name:`${name}: finite MSAA HDR`,pass:nonFinite===0,detail:{nonFinite}});
 renderer.setRenderTarget(null);
 glare.render(()=>lens.render(.1,30,'flight',focus,true),true,()=>lens.depthTexture);
 gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
 let black=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i]+pixels[i+1]+pixels[i+2]<12)black++;
 checks.push({name:`${name}: no black blur patches`,pass:black===0,detail:{black,airLens:lens.strength}});
}
checks.push({name:'GPU completed without GL errors',pass:gl.getError()===gl.NO_ERROR,detail:glare.diagnostics});
document.querySelector('#result')!.textContent=JSON.stringify({passed:checks.every(c=>c.pass),checks},null,2);
window.addEventListener('pagehide',()=>{rain.dispose();lens.dispose();glare.dispose();target.dispose();renderer.dispose();});
