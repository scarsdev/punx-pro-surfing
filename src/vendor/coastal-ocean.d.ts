import type * as T from 'three';
export interface CoastalWaterStyle {
 name:string;swellAngle:number;swellGain:number;surfaceWind:number;
 absorption:[number,number,number];scatter:[number,number,number];sand:[number,number,number];rock:[number,number,number];
}
export interface CoastalOcean {
 root:T.Group;
 prepare(time:number):void;
 createBreakerMaterial(base:number):T.ShaderMaterial;
 readonly diagnostics:{ready:boolean;frame:number;captures:number;fft:string;foam:string;resources:number;reflection:number[];refraction:number[]};
 dispose():void;
}
export function createCoastalOcean(options:{renderer:T.WebGLRenderer;scene:T.Scene;camera:T.PerspectiveCamera;parent:T.Group;seaLevel:number;sampleBed:(x:number,z:number)=>number;sampleBedColor?:(x:number,z:number)=>[number,number,number];style:CoastalWaterStyle;compact?:boolean;signal?:AbortSignal}):Promise<CoastalOcean>;
