import * as T from 'three';
import type {WindVector} from './wind';
/** Fixed pool: one draw, no per-frame particle allocations; scene depth hides
 * rain behind the rider/wave. Advection pauses on the same clock as the wave. */
export function createWeatherRain(){
 const capacity=3600,geometry=new T.InstancedBufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,0,0,.5,1,0,-.5,1,0],3));
 const seeds=new Float32Array(capacity*3);let random=733;
 for(let i=0;i<seeds.length;i++){random=Math.imul(random,1664525)+1013904223|0;seeds[i]=(random>>>0)/4294967296;}
 geometry.setAttribute('dropSeed',new T.InstancedBufferAttribute(seeds,3));
 const uniforms={rainTime:{value:0},rainWind:{value:new T.Vector2()},rainAmount:{value:0},rainAnchor:{value:new T.Vector3()}};
 const material=new T.ShaderMaterial({uniforms,transparent:true,depthTest:true,depthWrite:false,side:T.DoubleSide,
 vertexShader:`attribute vec3 dropSeed;uniform float rainTime,rainAmount;uniform vec2 rainWind;uniform vec3 rainAnchor;varying vec2 dropUv;varying float fade;
 void main(){vec3 volume=vec3(68.,46.,68.),velocity=vec3(rainWind.x*.62,-24.-dropSeed.y*9.,rainWind.y*.62);
 vec3 p=mod(dropSeed*volume+velocity*rainTime-rainAnchor+volume*.5,volume)-volume*.5+rainAnchor;
 vec3 up=normalize(-velocity),toEye=normalize(cameraPosition-p),right=normalize(cross(toEye,up));
 float distanceToEye=length(cameraPosition-p);fade=(1.-smoothstep(24.,34.,distanceToEye))*smoothstep(1.,3.,distanceToEye)*step(0.,p.y);
 p+=right*position.x*.025+up*position.y*(.48+rainAmount*.72);
 dropUv=position.xy+vec2(.5,0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`varying vec2 dropUv;varying float fade;uniform float rainAmount;
 void main(){
 // MSAA can shade a covered sample with interpolants outside the thin quad.
 // A negative edge raised to 1.4 produces NaN in HDR; lens/glare then spread
 // that single invalid pixel into a large black patch. Bound before pow.
 vec2 uv=clamp(dropUv,vec2(0.),vec2(1.));
 float edge=max(0.,1.-abs(uv.x*2.-1.));
 float tip=max(0.,sin(uv.y*3.14159265));
 float alpha=pow(edge,1.4)*tip*clamp(fade,0.,1.)*(.18+rainAmount*.24);if(alpha<.008)discard;
 gl_FragColor=vec4(.65,.76,.83,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const mesh=new T.Mesh(geometry,material);mesh.name='Weather rain';mesh.frustumCulled=false;mesh.visible=false;
 return {mesh,update(time:number,camera:T.Camera,amount:number,wind:WindVector,underwater=false){
  uniforms.rainTime.value=time;uniforms.rainAmount.value=amount;uniforms.rainWind.value.set(...wind);uniforms.rainAnchor.value.copy(camera.position);uniforms.rainAnchor.value.y+=8;
  geometry.instanceCount=Math.round(capacity*amount);mesh.visible=amount>0&&!underwater;
 },dispose(){geometry.dispose();material.dispose();mesh.removeFromParent();}};
}
