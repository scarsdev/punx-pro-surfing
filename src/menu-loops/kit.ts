import * as T from 'three';
import type {PostSettings} from './post';
import {PlanarMirror} from './water';
import type {Caustics} from './caustics';

/** What every menu-loop scene hands the stage. `update(t)` must be a pure
 * function of t in [0, duration) so frame N equals frame 0. */
export type LoopScene={
 duration:number;fps:number;
 scene:T.Scene;camera:T.PerspectiveCamera;
 /** Water meshes share one level; they are hidden for the mirror/refraction passes. */
 water?:{meshes:T.Mesh[];level:number;materials:T.ShaderMaterial[]};
 caustics?:Caustics[];
 post:Partial<PostSettings>;
 update(t:number):void;
};
export type BuildContext={renderer:T.WebGLRenderer;time:{value:number};width:number;height:number};
export type SceneBuilder=(ctx:BuildContext)=>Promise<LoopScene>;

/** Phase helpers: everything that moves is periodic in the loop. */
export const loopSin=(t:number,loop:number,cycles=1,phase=0)=>Math.sin(2*Math.PI*cycles*t/loop+phase);
export const loopCos=(t:number,loop:number,cycles=1,phase=0)=>Math.cos(2*Math.PI*cycles*t/loop+phase);

const loader=new T.TextureLoader();
export async function texture(url:string,o:{srgb?:boolean;repeat?:[number,number];anisotropy?:number}={}){
 const t=await loader.loadAsync(url);
 t.colorSpace=o.srgb===false?T.NoColorSpace:T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=o.anisotropy??16;
 if(o.repeat)t.repeat.set(...o.repeat);
 return t;
}

/** Canvas texture helper for procedural tiles, flowers, etc. */
export function canvasTexture(w:number,h:number,draw:(g:CanvasRenderingContext2D)=>void,o:{srgb?:boolean;repeat?:boolean}={}){
 const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d')!);
 const t=new T.CanvasTexture(c);t.colorSpace=o.srgb===false?T.NoColorSpace:T.SRGBColorSpace;t.anisotropy=16;
 if(o.repeat!==false)t.wrapS=t.wrapT=T.RepeatWrapping;
 t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;
 return t;
}

/** Sun with soft, high-resolution shadows framed on `focus`. */
export function sunLight(dir:T.Vector3,color:T.Color,intensity:number,focus:T.Vector3,extent:number,mapSize=4096){
 const light=new T.DirectionalLight(color,intensity);
 light.position.copy(focus).addScaledVector(dir.clone().normalize(),extent*2);light.target.position.copy(focus);
 light.castShadow=true;light.shadow.mapSize.set(mapSize,mapSize);
 const c=light.shadow.camera;c.left=-extent;c.right=extent;c.top=extent;c.bottom=-extent;c.near=.1;c.far=extent*5;
 light.shadow.bias=-.0004;light.shadow.normalBias=.02;light.shadow.radius=3;
 return light;
}

/** Image-based ambient light from a sky mesh (rendered once into PMREM). */
export function skyEnvironment(renderer:T.WebGLRenderer,sky:T.Mesh){
 // The sun itself is direct light; leaving it in the ambient map floods every surface.
 const mat=sky.material as T.ShaderMaterial,show=mat.uniforms.uShowSun?.value;
 if(mat.uniforms.uShowSun)mat.uniforms.uShowSun.value=0;
 const pm=new T.PMREMGenerator(renderer),s=new T.Scene(),clone=new T.Mesh(sky.geometry,sky.material);s.add(clone);
 const env=pm.fromScene(s,0,.1,4000).texture;pm.dispose();
 if(mat.uniforms.uShowSun)mat.uniforms.uShowSun.value=show;
 return env;
}

/** The sky dome (without its sun disc) rendered once into a cube map, for exact
 * reflections on open water (waterMaterial look.env). */
export function skyCube(renderer:T.WebGLRenderer,sky:T.Mesh,size=512){
 const mat=sky.material as T.ShaderMaterial,show=mat.uniforms.uShowSun?.value;
 if(mat.uniforms.uShowSun)mat.uniforms.uShowSun.value=0;
 const target=new T.WebGLCubeRenderTarget(size,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
 const s=new T.Scene();s.add(new T.Mesh(sky.geometry,sky.material));
 const cam=new T.CubeCamera(.1,4000,target);cam.update(renderer,s);
 if(mat.uniforms.uShowSun)mat.uniforms.uShowSun.value=show;
 return target.texture;
}

export type StageTargets={mirror:PlanarMirror;refr:T.WebGLRenderTarget};
export function stageTargets(width:number,height:number,level:number):StageTargets{
 const refr=new T.WebGLRenderTarget(width,height,{type:T.HalfFloatType});
 refr.depthTexture=new T.DepthTexture(width,height);refr.depthTexture.type=T.UnsignedIntType;
 return {mirror:new PlanarMirror(Math.round(width/2),Math.round(height/2),level),refr};
}
