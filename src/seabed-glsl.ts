/** Seabed patterns shared by both water models (reef-optics, clearwater-optics).
 * reefBottom.x codes the kind: sand 0, boulders .7, rock 1, rock with sand patches 1.3,
 * coral 2. The two new kinds sit inside the rock band (.5-1.5), so every
 * shader that only asks "rocky coast?" treats them as it treats rock. */
export const SEABED_BOULDER=.7,SEABED_ROCK=1,SEABED_MIXED=1.3;
/** J-Bay: golden sand with rock-reef patches, about 45% rock. */
export const SEABED_MIXED_ROCK=.45;
// Normal quantile of the rock share (logistic approximation, close enough here).
const SEABED_MIXED_Z=Math.log(SEABED_MIXED_ROCK/(1-SEABED_MIXED_ROCK))/1.702;
export const seabedGLSL=`
#ifndef SEABED_GLSL
#define SEABED_GLSL
// Normal quantile of the rock share: sand fills where the noise is below it.
const float SEABED_MIXED_Z=${SEABED_MIXED_Z.toFixed(4)};
vec2 seabedHash2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
// x: distance to the nearest cell centre, y: gap to the next (0 on a border), z: cell random.
vec3 seabedCells(vec2 p){
 vec2 i=floor(p),f=fract(p);float d1=8.,d2=8.,id=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  vec2 g=vec2(float(x),float(y)),r=g+.12+.76*seabedHash2(i+g)-f;float d=dot(r,r);
  if(d<d1){d2=d1;d1=d;id=seabedHash2(i+g+17.).x;}else if(d<d2)d2=d;
 }
 return vec3(sqrt(d1),sqrt(d2)-sqrt(d1),id);
}
// Rounded boulders of mixed size and tone, each a shaded dome, with cobbles,
// gravel and a little sand packed between them. p in metres.
vec3 seabedBoulders(vec2 p,vec3 sand,out float relief){
 vec3 big=seabedCells(p*.4),small=seabedCells(p*1.5+11.);
 float r=.3+.2*big.z,rs=.26+.16*small.z; // radii in cell units: stones never tile
 float stone=1.-smoothstep(r-.07,r,big.x),dome=sqrt(max(0.,1.-big.x*big.x/(r*r)));
 float cobble=(1.-smoothstep(rs-.06,rs,small.x))*(1.-stone),cdome=sqrt(max(0.,1.-small.x*small.x/(rs*rs)));
 float tone=seabedHash2(vec2(big.z*91.,3.)).x;
 vec3 rock=mix(vec3(.08,.09,.08),vec3(.25,.23,.20),tone)*(.42+.78*dome);
 vec3 pebble=mix(vec3(.11,.11,.10),vec3(.30,.28,.24),small.z)*(.5+.6*cdome);
 vec3 gravel=mix(sand*.72,sand*.42,step(.5,seabedHash2(floor(p*9.)).x));
 relief=stone*dome*.9+cobble*cdome*.35;
 return mix(mix(gravel,pebble,cobble),rock,stone);
}
// Rock with sand patches (J-Bay): SEABED_MIXED_ROCK of the bed is the given
// rock, the rest pale sand pockets with a few loose stones. field: a broad
// 0-1 noise (mean .5, spread about .1).
vec3 seabedRockAndSand(vec2 p,vec3 rock,vec3 sand,float field,out float relief){
 vec3 c=seabedCells(p*.7+3.);
 float pocket=1.-smoothstep(.5-.1*SEABED_MIXED_Z-.035,.5-.1*SEABED_MIXED_Z+.035,field);
 float loose=smoothstep(.04,.14,c.y)*step(.8,c.z)*clamp(1.-c.x*1.5,0.,1.)*pocket;
 relief=(1.-pocket)*.7+loose*.5;
 vec3 stones=mix(vec3(.12,.14,.12),vec3(.23,.22,.19),c.z);
 return mix(mix(rock,sand,pocket),stones,loose);
}
#endif
`;
