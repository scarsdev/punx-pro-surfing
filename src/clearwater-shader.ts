import type {IUniform} from 'three';
import type {ClearwaterUniforms} from './clearwater-detail';
import {clearwaterOpticsGLSL,clearwaterWaterGLSL} from './clearwater-optics';
import {clearwaterSkyGLSL} from './clearwater-sky';
/** A retains the original fragment expressions. B is an independent visual
 * switch, not another surfaceStyle value (those also select gameplay effects). */
export function addClearwaterOptics(shader:{vertexShader:string;fragmentShader:string;uniforms:Record<string,IUniform>},uniforms:ClearwaterUniforms){
 Object.assign(shader.uniforms,uniforms);
 shader.vertexShader='attribute float surfaceDistance;varying float vSurfaceDistance;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSurfaceDistance=surfaceDistance;');
 shader.fragmentShader='varying float vSurfaceDistance;\n'+shader.fragmentShader;
 shader.fragmentShader=clearwaterOpticsGLSL+shader.fragmentShader.replace('void main() {',clearwaterSkyGLSL+clearwaterWaterGLSL+'\nvoid main() {');
 const start='   vec2 q=mix(waterWorld.xz*.8+vec2(waveTime*.08,-waveTime*.11),flow*.65,foam);';
 const end='normal=normalize(normal+mat3(viewMatrix)*vec3(grad.x,0.,grad.y)*mix(1.1,2.2,foam)*mix(1.,.7,art*(1.-foam)));\n   }';
 if(!shader.fragmentShader.includes(start)||!shader.fragmentShader.includes(end))throw new Error('Water normal hook changed; update the B adapter.');
 shader.fragmentShader=shader.fragmentShader.replace(start,`
   vec3 cwMicro=vec3(0.);
   if(cwEnabled>.5){
    // Unwrap the folded sheet in actual metres. Projecting onto z+y reverses
    // at the 45-degree face, flipping the ripple normal across a visible seam.
    vec2 cwCoord=mix(waterWorld.xz,vec2(waterWorld.x,vSurfaceDistance),vFlow.z);
    cwMicro=cwDetail(cwCoord,length(cameraPosition-waterWorld));
    float gain=mix(1.,.82,vFlow.z)*mix(1.,.22,clamp(foam,0.,1.));
    // Keep the J-Bay face's accepted, restrained surface texture.
    if(reefShape.x>.5&&reefBottom.x>.5&&reefBottom.x<1.5)gain*=mix(1.,.55,vFlow.z);
    cwMicro*=vec3(gain,gain,gain*gain);
    if(cwFaceLines>0.){
     // A big wall's face carries lines down it (user, Oct 2026: Waimea's): low ridges a metre or two apart,
     // running from the lip toward the trough and bending gently. They catch the light sideways; far off,
     // where a pixel spans several of them, they become part of the slopes it averages over instead.
     float face=cwFaceLines*vFlow.z*smoothstep(.1,.17,vFlow.y)*(1.-smoothstep(.37,.43,vFlow.y));
     if(face>0.){
      float bend=1.6*sin(cwCoord.y*.11+cwCoord.x*.013)+.8*sin(cwCoord.y*.23-cwCoord.x*.031);
      vec2 L=vec2(cwCoord.x*.75+bend,cwCoord.y*.06),E=vec2(.07,0.);
      float slope=(noise(L+E)-noise(L-E)+.5*(noise(L*vec2(2.3,1.7)+E*2.3+3.1)-noise(L*vec2(2.3,1.7)-E*2.3+3.1)))/(2.*E.x)*.75;
      float resolved=1.-smoothstep(.3,.8,fwidth(cwCoord.x)*.75);
      cwMicro.x+=face*resolved*slope*.18;
      cwMicro.z+=face*(1.-resolved)*.004;
      // (Its sun glints spread into a sheen: on a wall this tall and steep, sharp ones and the ridges stood in a
      // band of bright flecks the length of the bay.)
      cwMicro.z+=face*.08;
     }
    }
    vec3 N=transformNormalByInverseViewMatrix(normal,viewMatrix);
    normal=normalize(mat3(viewMatrix)*cwNormal(N,waterWorld,cwCoord,cwMicro.xy));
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
