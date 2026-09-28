import type * as T from 'three';
import {createCoastalOcean,type CoastalOcean,type CoastalWaterStyle} from './vendor/coastal-ocean';

/** One deferred water instance per finish venue. Surfing allocates no FFT targets. */
export function createCoastalFinishWater(options:{parent:T.Group;seaLevel:number;sampleBed:(x:number,z:number)=>number;sampleBedColor?:(x:number,z:number)=>[number,number,number];style:CoastalWaterStyle;onReady?:(water:CoastalOcean)=>void}){
 let water:CoastalOcean|undefined,started=false,disposed=false,enabled=true,error='';
 const abort=new AbortController();
 return {
  prepare(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,time:number){
   if(disposed||!enabled)return;
   if(!started){
    started=true;
    void createCoastalOcean({...options,renderer,scene,camera,compact:renderer.domElement.clientWidth<800,signal:abort.signal})
     .then(result=>{if(disposed){result.dispose();return;}water=result;water.root.visible=enabled;options.onReady?.(result);})
     .catch(reason=>{if(disposed)return;error=String(reason);console.warn(`${options.style.name}: coastal water unavailable; retaining original water.`,reason);});
   }
   water?.prepare(time);
  },
  setEnabled(value:boolean){enabled=value;if(water)water.root.visible=value;},
  get diagnostics(){return {state:water?'ready':error?'fallback':started?'loading':'idle',enabled,location:options.style.name,error,...water?.diagnostics};},
  dispose(){if(disposed)return;disposed=true;abort.abort();water?.dispose();water=undefined;}
 };
}
