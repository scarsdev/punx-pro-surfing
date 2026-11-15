import {seabedGLSL} from './seabed-glsl';
import * as THREE from 'three';
import {wavePoolDepthGLSL} from './wave-pool-floor';
/** RGB: linear seabed reflectance. A: height encoded over [-40,16] metres. */
export function createReefUniforms(){
 const empty=new THREE.DataTexture(new Uint8Array([0,0,0,0]),1,1);empty.needsUpdate=true;
 return {reefSediment:{value:0},reefSand:{value:new THREE.Vector4()},reefSilt:{value:0},reefTurquoise:{value:0},reefOcean:{value:0},reefCoastal:{value:0},reefCrumble:{value:0},reefLipStreaks:{value:0},reefCurtainFroth:{value:1},reefFaceTop:{value:4},reefBottom:{value:new THREE.Vector2(2,0)},reefSandColor:{value:new THREE.Vector3(.5,.45,.34)},reefCoral:{value:new THREE.Vector4(0,1,0,0)},reefParallax:{value:new THREE.Vector2()},reefPoolInverse:{value:new THREE.Matrix4()},reefMap:{value:empty as THREE.Texture},reefBounds:{value:new THREE.Vector4()},reefShape:{value:new THREE.Vector4(0,0,1,0)},reefDrift:{value:new THREE.Vector3(0,0,1)}};
}
export const reefOpticsDeclarations=seabedGLSL+`
uniform sampler2D reefMap;
uniform float reefSediment; // suspended sand; zero retains the location's existing optics
uniform vec4 reefSand; // sandy, disturbed water by the rocks at a takeoff: its x along the line and z, how far in it reaches (m), amount
uniform float reefTurquoise; // white coral sand held in shallow reef water (0: none): it scatters green-blue light back, turquoise shallows and wave faces over the reef, the deep ocean still navy
uniform float reefOcean; // clear, deep blue ocean water (0: the usual): it scatters more blue light back, vivid royal-blue faces and sea, cyan where the light comes through the lip (Beran)
uniform float reefCoastal; // green coastal water (0: the usual): plankton and silt, green-teal faces, a grey-blue sea, the bed hidden past a few metres (Lowers)
uniform float reefCrumble; // the break's lip crumbles white into lace as it pitches (wave.ts RAGGED_LIP: Beran's), 0: a clean lip
uniform float reefFaceTop; // V4: the ridden face's top by the curl (m), where its water starts to fall (water.ts)
uniform float reefLipStreaks; // V4 · LV curtain (water-v5.ts): the barrels' thrown curtains streaked with falling water (water.ts); 0 in every other water art direction, and on a wave that throws none (a performance wave)
uniform float reefCurtainFroth; // How much of V5's curtain froth and drops are drawn (water.ts): none while the lens is in the tube (main.ts exteriorFade)
uniform float reefSilt; // fine sand and plankton held in the water (0: clear ocean water): it reads blue-green and hides the bed past a few metres
uniform vec2 reefBottom; // sand=0, boulders=.7, rock=1, sand-and-rock=1.3, coral=2 (seabed-glsl.ts); pool enabled
uniform vec3 reefSandColor; // linear albedo of this location's sand, wet (seabedSandColor)
uniform vec4 reefCoral; // coral breaks: pattern offset, sand pockets, lava rock, bleached coral (seabed-coral.ts)
uniform mat4 reefPoolInverse;
uniform vec4 reefBounds; // minimum x,v; inverse width,height
uniform vec4 reefShape; // enabled, coast slope, handedness, Cloudbreak=1
uniform vec3 reefDrift; // static ride-fit shear, offset and cross-reef extension
uniform vec2 reefParallax; // false travel (coast-parallax.ts): the coast and its seabed shifted with the ride, wave-local x and z
vec2 reefUV(vec2 p){p-=reefParallax;return (vec2(p.x,(p.y-reefDrift.y-(p.x-20.)*reefDrift.x)/reefDrift.z-6.-(p.x-20.)*reefShape.y)-reefBounds.xy)*reefBounds.zw;}
float reefInside(vec2 uv){return step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);}
`+wavePoolDepthGLSL;
export const reefOpticsFragment=`
   if(reefShape.x>.5){
    vec2 localXZ=vec2(waterWorld.x*reefShape.z,waterWorld.z);
    vec2 poolXZ=(reefPoolInverse*vec4(waterWorld,1.)).xz;
    vec2 bedUV=reefUV(localXZ);
    vec4 bed=texture2D(reefMap,clamp(bedUV,0.,1.));
    float bottom=reefBottom.y>.5?-wavePoolDepth(poolXZ):bed.a*56.-40.;
    float waterDepth=max(.1,waterWorld.y-bottom);
    // Refracted look-down ray supplies depth-dependent parallax. Far/grazing
    // views retain reflections; a vertical face doesn't turn into a reef decal.
    vec3 downRay=refract(-toEye,worldNormal,1./1.333);
    vec2 bedXZ=localXZ+vec2(downRay.x*reefShape.z,downRay.z)*min(waterDepth,24.)/max(.32,-downRay.y);
    vec2 rayUV=reefUV(bedXZ);
    bed=texture2D(reefMap,clamp(rayUV,0.,1.));
    bottom=reefBottom.y>.5?-wavePoolDepth(poolXZ):bed.a*56.-40.;waterDepth=max(.12,waterWorld.y-bottom);
    float bedMask=reefInside(rayUV);
    if(reefBottom.y>.5){
     vec3 poolRay=(reefPoolInverse*vec4(downRay,0.)).xyz;
     bedXZ=poolXZ+poolRay.xz*waterDepth/max(.32,-downRay.y);
     bed.rgb=vec3(.77,.75,.65);
     bedMask=1.-smoothstep(-1.,0.,wavePoolOutside(bedXZ));
    }
    float clearWater=reefShape.w;
    bool coralBottom=reefBottom.x>1.5;
    bool coastalBottom=reefBottom.x<1.5&&reefBottom.y<.5;
    // Shallow blue belongs to the flat sea surface only. As water rises or
    // steepens into the face and curl, retain the rich blue wave treatment.
    float flatWater=(1.-smoothstep(.25,1.1,max(0.,waterWorld.y)))
     *smoothstep(.65,.94,worldNormal.y);
    float reefShallows=coralBottom?(1.-smoothstep(1.,10.,max(0.,-bottom)))*flatWater:0.;
    // Reef venues keep their deep blue body. The sandy/rocky coast breaks
    // gain a rich blue face while retaining pale depth-lit flat shallows.
    if(coralBottom)opticalWater*=vec3(.52,.62,1.02);
    if(coastalBottom)opticalWater*=mix(vec3(1.),vec3(.66,.76,.98),1.-flatWater);
    vec3 absorption=mix(vec3(.19,.10,.075),vec3(.16,.055,.035),clearWater);
    if(coralBottom)absorption=mix(vec3(.34,.22,.075),vec3(.30,.125,.055),reefShallows);
    vec3 attenuation=exp(-absorption*waterDepth);
    vec3 scattered=mix(vec3(.012,.065,.079),vec3(.005,.105,.15),clearWater);
    if(coralBottom)scattered=mix(vec3(.003,.027,.115),vec3(.008,.115,.255),reefShallows);
    // Static, domain-warped bottom material. Only refracted light moves;
    // colonies and sediment never swim with the surface animation.
    vec2 warpBed=bedXZ+vec2(fbm(bedXZ*.17),fbm(bedXZ*.17+38.))*3.4;
    float shelf=fbm(warpBed*.15);
    float rubble=fbm(warpBed*.83+17.);
    float grain=fbm(warpBed*4.7);
    float microDetail=1.-smoothstep(.25,1.5,length(fwidth(warpBed*4.7)));
    vec3 substrate=bed.rgb;
    float relief=.5;
    if(reefBottom.x>1.5){
     // Continuous coral: lower encrusting reef between taller colonies,
     // with dark fissures and rubble instead of pale sand-filled gaps.
     float colony=smoothstep(.36,.62,shelf*.66+rubble*.34);
     float crevice=smoothstep(.31,.44,rubble);
     relief=colony*(.40+.60*rubble);
     vec3 coral=mix(vec3(.065,.105,.08),vec3(.15,.14,.10),fbm(warpBed*.37+9.));
     coral*=mix(.55,1.12,crevice)*(.86+.22*grain*microDetail);
     vec3 encrusting=vec3(.045,.072,.068)*(.74+.26*rubble);
     substrate=mix(encrusting,coral,colony);
     substrate=mix(substrate,bed.rgb,.18);
    }else if(reefBottom.x>.5&&reefBottom.x<.85){
     substrate=seabedBoulders(warpBed,bed.rgb,relief);
    }else if(reefBottom.x>.5){
     vec2 strataUV=vec2(warpBed.x*.36+warpBed.y*.78,warpBed.y*.11);
     float slab=fbm(strataUV);
     float rock=smoothstep(.38,.61,slab);
     relief=rock*(.45+.55*rubble);
     substrate=mix(bed.rgb,vec3(.17,.20,.18)*(.65+.55*rubble),rock*.7);
     if(reefBottom.x>1.15){
      // J-Bay: golden sand with patches of this rock.
      float dune=fbm(warpBed*vec2(.38,1.7)),patchRelief;
      substrate=seabedRockAndSand(warpBed,substrate,reefSandColor*1.15*(.90+.13*dune),shelf,patchRelief);
      relief=mix(relief,patchRelief,.5);
     }
    }else{
     // Short, interrupted sand ripples of varying direction and spacing.
     float dune=fbm(warpBed*vec2(.38,1.7));
     relief=dune*.18;
     substrate*=.90+.13*dune+.04*grain*microDetail;
    }
    float reliefShade=clamp(1.-dot(vec2(dFdx(relief),dFdy(relief)),vec2(-1.4,2.1)),.64,1.18);
    vec2 lightUV=bedXZ*.64+vec2(waveTime*.09,-waveTime*.07);
    lightUV+=vec2(fbm(lightUV*.71+waveTime*.05),fbm(lightUV*.63+19.-waveTime*.04))*2.6;
    float lightField=fbm(lightUV);
    float caustic=(1.-smoothstep(.012,.055,abs(lightField-.52)))*smoothstep(.36,.62,fbm(lightUV*.49+41.));
    float detail=1.-smoothstep(.2,1.,length(fwidth(lightUV)));
    vec3 bottomLight=substrate*reliefShade*(.90+.10*max(skySun.y,0.)+caustic*.16*detail*exp(-waterDepth*.11));
    if(coralBottom)bottomLight*=vec3(.38,.56,1.08);
    vec3 reefWater=bottomLight*attenuation+scattered*(1.-attenuation);
    // Shallow coral returns more blue daylight across the flat water; relief
    // and the actual seabed depth keep the shelf and deeper channels legible.
    if(coralBottom)reefWater+=vec3(.007,.10,.20)*reefShallows*(.82+.18*relief);
    // Seabed light is authored for daylight; moonlight (skyDisc.z) keeps only a faint blue return.
    reefWater*=skyDisc.x>0.&&skyDisc.z>.5?.14:1.;
    // Broaden reflected cloud detail over visible shallows. Sharp procedural
    // cloud contours otherwise read as oily rings painted onto the bottom.
    vec3 shallowReflection=mix(reflected,skyAmbient(.48),.58);
    if(coralBottom)shallowReflection*=vec3(.48,.65,.92);
    reefWater=mix(reefWater,shallowReflection,fresnel*.88);
    float clarity=bedMask*(1.-smoothstep(23.,36.,waterDepth));
    clarity*=smoothstep(.05,.5,worldNormal.y)*(1.-smoothstep(-.3,.2,bottom));
    // A raised wave has a thicker water body: do not project the pale sand
    // or rock strata across its face. Let the bottom read in the flat water.
    if(coastalBottom)clarity*=mix(.15,1.,flatWater);
    opticalWater=mix(opticalWater,reefWater,clarity);
    // Shallows: broken lace at the rocks, not a solid white bathtub rim.
    float wash=(1.-smoothstep(.1,1.15,waterDepth))*bedMask;
    float washPulse=.5+.5*sin(waveTime*.85+waterWorld.x*.025);
    foam=max(foam,wash*smoothstep(.40,.70,cells+washPulse*.13)*.40);
   }
`;
