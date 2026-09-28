import type {IUniform} from 'three';
import type {OpenOceanUniforms} from './open-ocean';
import {reefOpticsDeclarations} from './reef-optics';
import {OCEAN_BANDS} from './open-ocean-spectrum';
const declarations=`uniform sampler2D ooLong,ooMid,ooShort;uniform float ooEnabled,ooTime,ooBoundary;uniform vec2 ooWind,ooAppearance;`;
// Same spatial mask in both stages. The entire authored surf sheet and its
// seam are excluded, not just the camera's current foreground.
const mask=`
float ooMask(vec2 p){
 vec2 uv=reefUV(vec2(p.x*reefShape.z,p.y));
 float bed=mix(-40.,texture2D(reefMap,clamp(uv,0.,1.)).a*56.-40.,reefInside(uv)*reefShape.x);
 return ooEnabled*(1.-step(.5,reefBottom.y))*smoothstep(12.,28.,-bed)*smoothstep(25.,125.,ooBoundary-p.y);
}`;
const rotation=(angle:number)=>`mat2(${Math.cos(angle)},${-Math.sin(angle)},${Math.sin(angle)},${Math.cos(angle)})`;
const detail=`
vec4 ooSample(sampler2D tex,vec2 p,float length,mat2 R){
 vec4 s=texture2D(tex,R*p/length);s.yz=transpose(R)*s.yz;return s;
}
vec3 ooDetail(vec2 p,vec3 micro){
 vec4 a=ooSample(ooLong,p,607.,mat2(1.));
 vec4 b=ooSample(ooMid,p,97.,${rotation(OCEAN_BANDS[1].rotation)});
 vec4 c=ooSample(ooShort,p,17.,${rotation(OCEAN_BANDS[2].rotation)});
 // Independent rotated sampling breaks the short-band tile into larger,
 // irregular patches. The spectral long swell stays phase coherent.
 const mat2 Q=mat2(.877583,-.479426,.479426,.877583);
 vec4 d=ooSample(ooShort,Q*p*.763+vec2(31.,67.),17.,${rotation(OCEAN_BANDS[2].rotation)});
 d.yz=transpose(Q)*d.yz;
 vec2 advect=ooWind*ooTime*.45;
 float patchNoise=noise((p-advect)*.007),w=smoothstep(.25,.75,patchNoise);
 float energy=inversesqrt((1.-w)*(1.-w)+w*w);
 vec2 shortSlope=mix(c.yz,d.yz,w)*energy;
 float gust=max(.1,mix(1.,mix(.55,1.45,fbm((p-advect)*.014+19.)),ooAppearance.y));
 float variance=max(a.w-dot(a.yz,a.yz),0.)+max(b.w-dot(b.yz,b.yz),0.);
 variance+=mix(max(c.w-dot(c.yz,c.yz),0.),max(d.w-dot(d.yz,d.yz),0.),w)*gust*gust;
 // Retain a little of the accepted fine ripple, varied by the broad gusts.
 vec2 slope=a.yz+(b.yz+shortSlope*gust+micro.xy*.35*gust)*ooAppearance.x;
 variance*=ooAppearance.x*ooAppearance.x;
 float footprint=max(length(dFdx(p)),length(dFdy(p)));
 float resolved=1.-smoothstep(12.,85.,footprint);
 // Grazing pixels cover many wavelets: carry unresolved slope energy into
 // roughness instead of drawing rows of bright subpixel bands at the horizon.
 variance+=(1.-resolved*resolved)*dot(slope,slope);
 return vec3(slope*resolved,variance+micro.z*.1225*gust*gust*ooAppearance.x*ooAppearance.x);
}`;

/** Only the flat ocean receives this adapter. Wave, hidden set, foam and reef
 * materials keep their existing shader program and geometry. */
export function addOpenOcean(shader:{vertexShader:string;fragmentShader:string;uniforms:Record<string,IUniform>},u:OpenOceanUniforms){
 Object.assign(shader.uniforms,u);
 shader.vertexShader=declarations+reefOpticsDeclarations+mask+shader.vertexShader;
 const world='waterWorld=(modelMatrix*vec4(position,1.)).xyz;';
 if(!shader.vertexShader.includes(world))throw Error('Ocean position hook changed.');
 shader.vertexShader=shader.vertexShader.replace(world,world+`
  if(ooEnabled>.5){float mask=ooMask(waterWorld.xz);
   // 10 m mesh spacing only resolves the long band; smaller waves remain
   // filtered normals. Fade displacement before the sparse horizon rows.
   float geometryFade=1.-smoothstep(650.,950.,max(abs(position.x),abs(position.z)));
   float height=textureLod(ooLong,waterWorld.xz/607.,1.).x*geometryFade;
   transformed.y=mix(transformed.y,height,mask);waterWorld=(modelMatrix*vec4(transformed,1.)).xyz;
  }`);
 shader.fragmentShader=shader.fragmentShader.replace('void main() {',declarations+mask+detail+'\nvoid main() {');
 const normal='normal=normalize(mat3(viewMatrix)*cwNormal(N,waterWorld,cwCoord,cwMicro.xy));';
 if(!shader.fragmentShader.includes(normal))throw Error('Ocean requires the shared Clearwater normal adapter.');
 shader.fragmentShader=shader.fragmentShader.replace(normal,`
  if(ooEnabled>.5){float mask=ooMask(waterWorld.xz);
   cwMicro=mix(cwMicro,ooDetail(waterWorld.xz,cwMicro),mask);
   N=normalize(mix(N,vec3(0.,1.,0.),mask));
  }
  ${normal}`);
}
