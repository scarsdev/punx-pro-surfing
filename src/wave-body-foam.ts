import type {Material} from 'three';
/** No foam pattern on a standing wave. The open sea's whitecaps (water model D, nagi-ocean-shader.ts) and foam (E,
 * web-ocean-shader.ts) reach a wave sheet only where the sheet has flattened into the sea: its seam weight (surfaceFlow
 * z, the share of the wave's height it keeps) under `seaUnder`. Anywhere a wave still stands they laid flat white
 * cut-outs over it: first over the swell's back and the top of its face (57844fb, taken off in e645057), then over the
 * last 60 m of each sheet, where it tapers down the line to its shoulder, and wherever it gives way to the sea (the
 * user, Nov 3 2026: "we have to remove this blotchy white foam froth"; Nov 5, at Teahupoʻo: "we still are plagued by
 * this white foam in the lip ... can we fix it once and for all"). The whites a wave keeps are its own: the solid
 * whitewater and the streaky barrel foam. */
export const WAVE_BODY_FOAM={seaUnder:.12};
/** GLSL: how much of the open sea's foam a sheet takes, from its seam weight `z`. */
export const seaFoamOnSheetGLSL=(z='vFlow.z')=>`(1.-smoothstep(0.,${WAVE_BODY_FOAM.seaUnder.toFixed(2)},${z}))`;

/** Foam audit (dev, __breakwaterDev.foamAudit): `paint`, the water draws, instead of its colour, the foam it lays on the
 * unbroken body of each wave (a sheet's column standing over `column` of its height, across u `body`, more than
 * `ahead` m ahead of the curl, or any of a wave with no curl) in flat colours a post pass can't confuse with the scene:
 * blue the body, magenta where foam over `white` lies on it with no whitewater under it (`cover`), so a pattern invented
 * on clear water, cyan where it lies over whitewater (torn foam ahead of the curl); black the rest of the water.
 * `frame`, the water as drawn but for the sun's own glint (Clearwater's specular: a glint off a ripple is the sun, not
 * a white mark on the wave). tools/foam-audit/sweep.mjs counts the magenta across water models, arts and breaks, and,
 * over the blue, white blobs in the `frame`: what paints them straight into the water's colour (the racing-section
 * glisten did) never reaches foam. */
export const FOAM_AUDIT={column:.25,body:[.12,.88] as const,ahead:6,cover:.05,white:.3};
export type FoamAudit=false|'paint'|'frame';
let audit:FoamAudit=false;const materials=new Set<Material>();
export const foamAuditOn=()=>audit;
export function setFoamAudit(mode:FoamAudit){if(mode===audit)return;audit=mode;for(const m of materials)m.needsUpdate=true;}
export function trackFoamAudit(material:Material){materials.add(material);material.addEventListener('dispose',()=>materials.delete(material));}
export function addFoamAudit(shader:{fragmentShader:string}){
 if(audit==='frame'){
  const glint='return mix(under,reflection,F*seabedLift.y)+spec;';
  shader.fragmentShader=shader.fragmentShader.replace(glint,'return mix(under,reflection,F*seabedLift.y);');
  return;
 }
 const at='   outgoingLight=mix(opticalWater,whitewater,foam);';
 if(!shader.fragmentShader.includes(at))throw Error('Foam audit: the water foam blend changed; update wave-body-foam.ts.');
 // (E draws its sea foam straight into the water's colour, not into foam: it hands the audit its share, eoAuditFoam.)
 const sea=shader.fragmentShader.includes('eoAuditFoam')?'max(foam,eoAuditFoam)':'foam';
 const {column,body:[u0,u1],ahead,cover,white}=FOAM_AUDIT,f=(n:number)=>n.toFixed(2);
 shader.fragmentShader='float faInvented=0.,faTorn=0.,faBody=0.;\n'+shader.fragmentShader.replace(at,`
   {float unbroken=mix(1.,1.-smoothstep(-${f(ahead+4)},-${f(ahead)},lipState.x-vFlow.x),step(.5,lipState.y));
    faBody=step(${f(column)},vFlow.z)*step(${f(u0)},vFlow.y)*step(vFlow.y,${f(u1)})*unbroken;
    float faFoam=step(${f(white)},${sea});
    faInvented=faBody*step(coverage,${f(cover)})*faFoam;faTorn=faBody*step(${f(cover)},coverage)*faFoam;}
${at}`).replace(/}\s*$/,'gl_FragColor=vec4(faInvented,faTorn,faBody,1.);\n}');
}
