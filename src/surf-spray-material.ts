import {effectLight} from './effect-light';
import * as T from 'three';
/** One pooled draw for coarse droplets and entrained mist, sized in metres. */
/** `sizeScale` shrinks the points (the carve's fine mist uses about half size). */
export function createSurfSprayMaterial(waterBody=0,sizeScale=1){
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{pixelHeight:{value:900},waterBody:{value:waterBody},sizeScale:{value:sizeScale},effectLight},
 vertexShader:`attribute float strength;attribute float radius;attribute float mist;attribute vec3 velocity;
 uniform float pixelHeight,waterBody,sizeScale;varying float vAlpha,vMist;varying vec2 vDirection;varying vec3 vPoint;
 void main(){vec4 p=modelViewMatrix*vec4(position,1.);vec3 v=mat3(modelViewMatrix)*velocity;
 vDirection=normalize(v.xy+vec2(.0001,0.));vAlpha=strength;vMist=mist;vPoint=mix(p.xyz,(modelMatrix*vec4(position,1.)).xyz,waterBody);
 gl_Position=projectionMatrix*p;gl_PointSize=clamp(radius*sizeScale*pixelHeight*projectionMatrix[1][1]/max(.25,-p.z),1.,36.*sizeScale);vAlpha*=mix(1.,.7,step(sizeScale,.99));}`,
 fragmentShader:`uniform vec3 effectLight;uniform float waterBody;varying float vAlpha,vMist;varying vec2 vDirection;varying vec3 vPoint;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 void main(){vec2 p=(gl_PointCoord-.5)*2.;vec2 q=vec2(dot(p,vDirection),dot(p,vec2(-vDirection.y,vDirection.x)));
 // Turbulent, broken silhouettes keep the spray from reading as a row of
 // perfect white beads. The projected velocity stretches droplets downwind.
 float broad=noise(q*2.8+vPoint.xy*1.4),grain=noise(q*12.+vPoint.xz*4.8),lace=noise(q*27.+vPoint.yz*8.3);
 // Mist streaks along its flight too, so a loaded carve reads as a sheer
 // streaky curtain rather than round dots.
 float aspect=mix(2.25,1.9,vMist);vec2 shape=mix(vec2(.42,aspect),vec2(.78,1.38),vMist);
 // Keep the stretched ellipse inside the square point sprite: a long axis past
 // its edge was clipped flat and every droplet rendered as a white rectangle.
 shape/=min(shape.x,shape.y);
 float d=length(q*shape),edgeNoise=(broad-.5)*.18+(grain-.5)*.13+(lace-.5)*.07;
 float contour=d+edgeNoise;float rim=1.-smoothstep(mix(.72,.46,vMist),mix(1.04,1.34,vMist),contour);if(rim<=.001||vAlpha<.001)discard;
 float core=exp(-max(contour,0.)*max(contour,0.)*mix(8.,1.65,vMist));
 float breakup=smoothstep(.16,.76,grain*.62+lace*.38);
 float profile=mix(rim*(.30+.70*core),core*(.62+.12*breakup)+rim*.14,vMist);
 float highlight=exp(-pow((q.x+.22)*5.,2.)-pow((q.y+.16)*9.,2.))*rim*(1.-vMist);
 vec3 color=mix(vec3(.76,.89,.94),vec3(.97,.99,1.),vMist);
 color=mix(color,vec3(1.),highlight*.48);
 // Board wash carries coloured water fragments as well as white aeration.
 // Separate grains inside each patch instead of accumulating soft white discs.
 float beads=smoothstep(.38,.70,grain*.56+lace*.44);
 float waterProfile=rim*(.10*core+.90*beads)*(.64+.36*core);
 vec3 water=mix(vec3(.06,.29,.38),vec3(.38,.68,.73),broad);
 vec3 aerated=mix(water,vec3(.98,1.,1.),clamp(beads*.88+highlight*.65,0.,1.));
 color=mix(color,aerated,waterBody);
 gl_FragColor=vec4(color*effectLight,vAlpha*mix(profile,waterProfile,waterBody));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 // Transparent effects must never become opaque proxy geometry in the depth prepass.
 material.allowOverride=false;return material;
}
export function sizeSurfSpray(points:T.Points){const size=new T.Vector2();points.onBeforeRender=renderer=>{renderer.getDrawingBufferSize(size);(points.material as T.ShaderMaterial).uniforms.pixelHeight.value=size.y;};}
