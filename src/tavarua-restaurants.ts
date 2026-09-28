import * as T from 'three';
import {createShoreBreakReef} from './shorebreak-reef';
import {createSky,createLightingUniforms,setSkyLighting} from './water';
import {tavaruaBeachHeight} from './tavarua-island';

/** Long, nearly shore-parallel Restaurants left; the broken trail follows the lip. */
export function restaurantsProfile(x:number,t:number,set:number){
 const cycle=((t*.047+set*.49)%1+1)%1,lip=-175+cycle*215;
 const breaking=T.MathUtils.smoothstep(lip-x,0,9);
 const taper=T.MathUtils.smoothstep(x,-235,-202)*(1-T.MathUtils.smoothstep(x,53,88));
 return {height:(2.35+Math.sin(x*.019)*.20)*taper,breaking,z:-180-set*102+x*.12,lip};
}
const waterNoise=`
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.52+noise(p*2.07)*.27+noise(p*4.13)*.14+noise(p*8.31)*.07;}
float ripple(vec2 p,float t){return sin(p.x*.77+p.y*.39+t*.7)*.10+sin(p.x*1.7-p.y*.83-t*.9)*.041+sin(p.x*3.8+p.y*2.6+t*1.4)*.017+fbm(p*6.+t*.1)*.025;}
`;
export function createTavaruaRestaurants(){
 const root=new T.Group();root.name='Restaurants long peeling left and reef lagoon';
 const resources:T.BufferGeometry[]=[],materials:T.Material[]=[];
 const base=tavaruaBeachHeight(0,0),clock={value:0};
 const daylight=createLightingUniforms();setSkyLighting(daylight,'midday');daylight.skyTop.value.set(.016,.19,.56);daylight.skyHorizon.value.set(.32,.61,.85);
 const sky=createSky(daylight);sky.userData.coastalSky=true;sky.material.fragmentShader=sky.material.fragmentShader.replace('vec2 p=d.xz/max(.12,d.y+.18)*2.;','vec2 p=d.xz/max(.12,d.y+.18)*vec2(1.8,6.);').replace('smoothstep(.48,.69,field)','smoothstep(.67,.89,field)*.64').replace('vec3(.23,.30,.38)','vec3(.75,.85,.94)');root.add(sky);resources.push(sky.geometry);materials.push(sky.material);
 const lagoon=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{resortTime:clock},
 vertexShader:`attribute float foamAmount; varying float foam; varying vec3 p,n,worldPoint; uniform float resortTime;
 void main(){p=position;foam=foamAmount;n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);worldPoint=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`uniform float resortTime;varying float foam;varying vec3 p,n,worldPoint;${waterNoise}
 void main(){
  vec2 q=p.xz;float t=resortTime;
  float shore=72.-96.*sqrt(max(0.,.75-q.x*q.x/10000.));float depth=max(0.,shore-q.y);
  float reef=fbm(q*.22+vec2(fbm(q*.08)*3.));
  vec3 shallow=mix(vec3(.025,.32,.30),vec3(.02,.43,.43),reef);
  vec3 sea=mix(shallow,vec3(.003,.048,.12),smoothstep(7.,185.,depth));
  float r=ripple(q,t),rx=ripple(q+vec2(.08,0),t),rz=ripple(q+vec2(0,.08),t);
  float detail=1.-smoothstep(.10,.75,length(fwidth(q)));vec3 normal=normalize(n+vec3((r-rx)/.08,0.,(r-rz)/.08)*detail*.60);
  vec3 viewDir=normalize(cameraPosition-worldPoint);float fresnel=.025+.62*pow(1.-max(0.,dot(normal,viewDir)),5.);
  vec3 reflected=reflect(-viewDir,normal);vec3 skyColor=mix(vec3(.30,.57,.78),vec3(.023,.18,.43),pow(max(0.,reflected.y),.5));
  sea=mix(sea,skyColor,fresnel);
  float sun=pow(max(0.,dot(reflected,normalize(vec3(-.45,.85,.24)))),160.);sea+=vec3(1.,.90,.68)*sun*.65;
  float caustic=pow(1.-abs(sin(q.x*2.3+noise(q*.4)*5.+t*.25)*sin(q.y*2.8-noise(q*.37)*4.-t*.3)),14.);
  sea+=vec3(.008,.024,.014)*caustic*(1.-smoothstep(3.,28.,depth))*detail;
  float shoreFoam=pow(.5+.5*sin(depth*2.7-t*1.3+noise(q*.5)*2.),9.)*(1.-smoothstep(.5,3.3,depth));
  float lace=.65+.35*fbm(q*2.4+vec2(t*.4,-t*.8));
  sea=mix(sea,vec3(.81,.94,.90),max(shoreFoam*.8,foam*lace));
  gl_FragColor=vec4(sea,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});materials.push(lagoon);
 const waterGeo=new T.PlaneGeometry(5000,5000,1,1);waterGeo.rotateX(-Math.PI/2);waterGeo.setAttribute('foamAmount',new T.Float32BufferAttribute([0,0,0,0],1));resources.push(waterGeo);const water=new T.Mesh(waterGeo,lagoon);water.position.y=-base+.02;root.add(water);
 const reef=createShoreBreakReef({xMin:-235,xMax:88,height:2.35,seaLevel:-base,material:lagoon,
  place:(x,q,set,out)=>{out.set(x,0,-180-set*102+x*.12+q);}});root.add(reef.root);
 function update(t:number){clock.value=t;reef.update(t);}
 update(0);
 return {root,update,setCoastalWater(active:boolean,material?:T.ShaderMaterial){water.visible=!active;reef.setMaterial(material??lagoon);},dispose(){reef.dispose();resources.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());root.removeFromParent();}};
}
