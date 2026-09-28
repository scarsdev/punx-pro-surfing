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
