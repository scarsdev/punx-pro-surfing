import type {IUniform} from 'three';
import type {ClearwaterUniforms} from './clearwater-detail';
import {clearwaterOpticsGLSL,clearwaterWaterGLSL} from './clearwater-optics';
import {clearwaterSkyGLSL} from './clearwater-sky';
/** A retains the original fragment expressions. B is an independent visual
 * switch, not another surfaceStyle value (those also select gameplay effects). */
export function addClearwaterOptics(shader:{vertexShader:string;fragmentShader:string;uniforms:Record<string,IUniform>},uniforms:ClearwaterUniforms){
 Object.assign(shader.uniforms,uniforms);
 // (surfaceAlong: where the crest bends round, how far the surface pattern runs along it past the drawn x,
 // wave-surface-distance.ts; 0 on meshes without it.)
 shader.vertexShader='attribute float surfaceDistance;attribute float surfaceAlong;varying float vSurfaceDistance;varying float vSurfaceAlong;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSurfaceDistance=surfaceDistance;vSurfaceAlong=surfaceAlong;');
 shader.fragmentShader='varying float vSurfaceDistance;varying float vSurfaceAlong;\n'+shader.fragmentShader;
 shader.fragmentShader=clearwaterOpticsGLSL+shader.fragmentShader.replace('void main() {',clearwaterSkyGLSL+clearwaterWaterGLSL+'\nvoid main() {');
 const start='   vec2 q=mix(waterWorld.xz*.8+vec2(waveTime*.08,-waveTime*.11),flow*.65,foam);';
 const end='normal=normalize(normal+mat3(viewMatrix)*vec3(grad.x,0.,grad.y)*mix(1.1,2.2,foam)*mix(1.,.7,art*(1.-foam)));\n   }';
 if(!shader.fragmentShader.includes(start)||!shader.fragmentShader.includes(end))throw new Error('Water normal hook changed; update the B adapter.');
 shader.fragmentShader=shader.fragmentShader.replace(start,`
   vec3 cwMicro=vec3(0.);
   if(cwEnabled>.5){
    // Unwrap the folded sheet in actual metres. Projecting onto z+y reverses
    // at the 45-degree face, flipping the ripple normal across a visible seam.
    vec2 cwCoord=mix(waterWorld.xz,vec2(waterWorld.x,vSurfaceDistance)+vec2(vSurfaceAlong,0.),vFlow.z);
    cwMicro=cwDetail(cwCoord,length(cameraPosition-waterWorld));
    float gain=mix(1.,.82,vFlow.z)*mix(1.,.22,clamp(foam,0.,1.));
    // A glassy face (wave.ts FACE_GLASS): up the steep face, over the roof and the lip the fine ripples, laid up the wall,
    // stood in rigid ribs (the user, Oct 2026, in Teahupoʻo's barrel); the back and the sea keep them.
    gain*=1.-cwFaceCalm*vFlow.z*smoothstep(.1,.16,vFlow.y)*(1.-smoothstep(.5,.62,vFlow.y));
    // Keep the J-Bay face's accepted, restrained surface texture.
    if(reefShape.x>.5&&reefBottom.x>.5&&reefBottom.x<1.5)gain*=mix(1.,.55,vFlow.z);
    cwMicro*=vec3(gain,gain,gain*gain);
    if(cwChop>0.){
     // Trade-wind chop (Beran Island, user Oct 2026: "strong trade winds which seem ever-present there"): the ocean
     // patch's own wavelets again at 2.6x and 1.7x their size (1-1.6 m long), turned to run downwind, over the face
     // and the sea. (Read through cwSurface's existing sampler; filtered by footprint, so far off they become the
     // roughness they average to. On the sheet its unwrapped coordinate runs up the face, against the shoreward z.)
     vec2 cwW=surfaceWind*vec2(1.,1.-2.*vFlow.z);cwW=length(cwW)>.01?normalize(cwW):vec2(1.,0.);
     float turn=.6435-atan(cwW.y,cwW.x);
     mat2 R=mat2(cos(turn),sin(turn),-sin(turn),cos(turn)),R2=mat2(cos(turn+.35),sin(turn+.35),-sin(turn+.35),cos(turn+.35));
     // (A slow warp keeps the repeating patches from lining up into a lattice across the sea.)
     vec2 warp=vec2(noise(cwCoord*.043),noise(cwCoord*.043+7.1))-.5;
     vec4 a=cwFiltered(R*cwCoord/(CW_PATCH*2.6)+.19+warp*.8),b=cwFiltered(R2*cwCoord/(CW_PATCH*1.7)+.53-warp*.6);
     vec2 chop=transpose(R)*a.yz+.55*transpose(R2)*b.yz;
     float chopVar=max(a.w-dot(a.yz,a.yz),0.)+.3*max(b.w-dot(b.yz,b.yz),0.);
     // Beyond ~12-35 m the chop is the roughness it averages to, not a pattern repeating to the horizon.
     float settle=1.-.75*clamp(foam,0.,1.),near=1.-smoothstep(12.,35.,length(cameraPosition-waterWorld));
     cwMicro.xy+=cwChop*settle*near*chop*.8;
     cwMicro.z+=cwChop*(near*chopVar*2.5+.006+(1.-near)*.012);
     // A wind sea's rough reflection (as D's trade sea): the facets that would mirror the pale sky at a low angle
     // hide behind the chop, so face and sea read deep blue rather than silver-streaked.
     cwSeaRough=max(cwSeaRough,clamp(cwChop,0.,1.)*.85);
    }
    if(cwFaceLines>0.){
     // A big wall's face carries lines down it (user, Oct 2026: Waimea's): low ridges a metre or two apart,
     // running from the lip toward the trough and bending gently. They catch the light sideways; far off,
     // where a pixel spans several of them, they become part of the slopes it averages over instead.
     float face=cwFaceLines*vFlow.z*smoothstep(.1,.17,vFlow.y)*(1.-smoothstep(.37,.43,vFlow.y));
     vec2 fc=cwCoord;
     if(cwReefFace.w>0.){
      // V6 · Reef (reef-look.ts) at every break: closer lines on a smaller wave; near the curl they leave its ceiling,
      // the curl and the lip, only the low face under it keeping them (Teahupoʻo's glassy barrel none).
      fc/=cwReefFace.x;
      if(cwReefFace.y>0.)face*=1.-lipState.y*smoothstep(-cwReefFace.y-8.,-cwReefFace.y,lipState.x-vFlow.x+vLead)*(1.-cwReefFace.z*(1.-smoothstep(.2,.26,vFlow.y)));
     }
     if(face>0.){
      float bend=1.6*sin(fc.y*.11+fc.x*.013)+.8*sin(fc.y*.23-fc.x*.031);
      vec2 L=vec2(fc.x*.75+bend,fc.y*.06),E=vec2(.07,0.);
      float slope=(noise(L+E)-noise(L-E)+.5*(noise(L*vec2(2.3,1.7)+E*2.3+3.1)-noise(L*vec2(2.3,1.7)-E*2.3+3.1)))/(2.*E.x)*.75;
      float resolved=1.-smoothstep(.3,.8,fwidth(fc.x)*.75);
      cwMicro.x+=face*resolved*slope*.18;
      cwMicro.z+=face*(1.-resolved)*.004;
      // (Its sun glints spread into a sheen: on a wall this tall and steep, sharp ones and the ridges stood in a
      // band of bright flecks the length of the bay.)
      cwMicro.z+=face*.08;
     }
    }
    if(reefLipStreaks>0.&&surfaceStyle>2.5){
     // V5's heavy-reef curtain (water-v5.ts V5_CURTAIN): its sun glints spread into a sheen. Mirror-sharp on the thrown
     // lip they stood across it as white brush strokes beside the user's photos; its glitter is its drops (water.ts).
     cwMicro.z+=.06*clamp(barrelZones.x+smoothstep(.55,.72,vFlow.y)*vFlow.z*lipState.y,0.,1.);
    }
    if(cwRain>0.){
     // Rain on the water (rain-surface.ts, after Open Water): rings and craters where a pixel resolves them, the
     // stipple of impacts further off, roughness beyond. Little shows on whitewater.
     float foot=max(length(cross(dFdx(waterWorld),dFdy(waterWorld))),1e-9),onWater=1.-.8*clamp(foam,0.,1.);
     vec3 rain=cwRainSurface(cwCoord,waveTime,cwRain,sqrt(foot));
     cwMicro.xy+=rain.xy*onWater;cwRainRough=rain.z*onWater;cwMicro.z+=cwRainRough;
     cwRainSpeck=cwRainSpeckle(waveTime,cwRain,foot,gl_FragCoord.xy)*onWater;
    }
    vec3 N=transformNormalByInverseViewMatrix(normal,viewMatrix);
    normal=normalize(mat3(viewMatrix)*cwNormal(N,waterWorld,cwCoord,cwMicro.xy));
    if(cwImpactCount>.5){
     // Ripple rings where something hit the water (impact-rings.ts, after Ultra-Water): no finer than the pixel
     // resolves, and little on whitewater.
     float cwImpactPix=sqrt(max(length(cross(dFdx(waterWorld),dFdy(waterWorld))),1e-9));
     vec3 Nw=transformNormalByInverseViewMatrix(normal,viewMatrix);
     Nw=normalize(Nw-cwImpactSlope(waterWorld,Nw,1.57/cwImpactPix)*(1.-.8*clamp(foam,0.,1.)));
     normal=normalize(mat3(viewMatrix)*Nw);
    }
   }else{
${start}`).replace(end,end+'\n   }');
 // B has its own transmitted-light solution. The authored palette is retained
 // verbatim in the else branch, with the shared foam and thin lip pass afterward.
 const bodyStart='   vec3 reflected=skyRadiance(reflect(-toEye,worldNormal));';
 const bodyEnd='   opticalWater=mix(opticalWater,blueCoast,coastalBlue*.82);';
 const first=shader.fragmentShader.indexOf(bodyStart),last=shader.fragmentShader.indexOf(bodyEnd,first);
 if(first<0||last<0)throw new Error('Water body hook changed; update the B adapter.');
 const old=shader.fragmentShader.slice(first,last+bodyEnd.length).replace('vec3 opticalWater=','opticalWater=');
 shader.fragmentShader=shader.fragmentShader.slice(0,first)+`
   vec3 opticalWater;
   if(cwEnabled>.5){opticalWater=cwWater(waterWorld,worldNormal,toEye,cwMicro.z);}
   else{
${old}
   }
`+shader.fragmentShader.slice(last+bodyEnd.length);
}
