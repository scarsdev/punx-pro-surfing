/** Water model E's picture: web-ocean's post-processing (c) 2026 Maksymilian
 * Dendura, MIT (THIRD_PARTY_NOTICES/web-ocean.md), in the game's glare pass
 * (clearwater-glare.ts) while E runs: its 8-level bloom, exposure, a slight
 * vignette, its cool white balance, film-like desaturation of very bright
 * glints, AgX tone mapping with a little extra saturation and contrast, and a
 * triangular dither against banding. */
export const WEB_OCEAN_PICTURE=Object.freeze({exposure:1.35,bloom:.1,bloomLevels:8,vignette:.1,saturation:1.05,contrast:1.06,
 /** White balance: red scaled by 1 + warmth, blue by 1 - warmth (web-ocean -0.19: a cooler picture). */
 warmth:-.19});
/** E's sunset (user, Oct 18 2026, with a photo of a coast at sunset in golden haze: "can we change late sunset in E to
 * be more like this? its a tad too dark"): the low sun's light graded gold rather than web-ocean's cool balance
 * (`balance`, linear rgb; a little blue kept, so a wave's face stays teal as in their second photo), brighter
 * (`exposure`, times E's), and a touch of golden haze over everything (`veil`, linear rgb added before the tone map:
 * the darks lifted to it; more washed the water out). */
export const WEB_OCEAN_SUNSET=Object.freeze({exposure:1.38,balance:[1.28,1.02,.8] as readonly number[],veil:[.06,.034,.008] as readonly number[],
 /** Bloom, times E's: the low sun and its glints glare ("ultra glarey from the angle the sun's setting"). */bloom:2.6});
const P=WEB_OCEAN_PICTURE,f=(v:number)=>v.toFixed(4);
/** E's white balance (linear rgb multipliers) under a time of day's grade (water.ts lightingGradeOf): web-ocean's
 * cool balance on a neutral grade; a warm one (golden hour) kept in its place, as C keeps it (user, Oct 18 2026:
 * "keep the golden hour warm grade in E"). (Both at once would cancel most of the gold.) */
export function webOceanBalance(grade:readonly number[]):[number,number,number]{
 return grade.every(v=>v===1)?[1+P.warmth,1,1-P.warmth]:[grade[0],grade[1],grade[2]];
}
/** For the glare composite: eoPicture(hdr, uv, texel, frame) -> display-referred colour. */
export const webOceanPictureGLSL=`
uniform float eoLook,eoExposure,eoBloom;uniform vec3 eoBalance,eoVeil;uniform sampler2D tBloom;
vec3 eoAgxContrast(vec3 x){vec3 x2=x*x,x4=x2*x2;return 15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;}
vec3 eoAgx(vec3 v){
 const mat3 m=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
 const float lo=-12.47393,hi=4.026069;
 vec3 x=clamp(log2(m*max(v,vec3(1e-10))),vec3(lo),vec3(hi));
 return eoAgxContrast((x-lo)/(hi-lo));
}
vec3 eoAgxEotf(vec3 v){
 const mat3 mi=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
 return mi*v;
}
vec3 eoAgxLook(vec3 v,float sat,float power){float l=dot(v,vec3(.2126,.7152,.0722));vec3 p=pow(max(v,vec3(0.)),vec3(power));return l+sat*(p-l);}
float eoIgn(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 eoPicture(vec3 c,vec2 uv,vec2 texel,float frame){
 vec2 d=(uv-.5)*vec2(texel.y/texel.x,1.);
 c*=1.-${f(P.vignette)}*dot(d,d);
 c*=eoBalance; // white balance (webOceanBalance)
 c+=eoVeil; // the time of day's haze (WEB_OCEAN_SUNSET: sunset's gold)
 // film/sensor-like highlight desaturation: very bright glints and the sun go toward white
 float lum=dot(c,vec3(.2126,.7152,.0722));c=mix(c,vec3(lum),smoothstep(.7,6.,lum)*.55);
 vec3 o=eoAgxEotf(eoAgxLook(eoAgx(c),${f(P.saturation)},${f(P.contrast)}));
 float k=mod(frame,64.);
 o+=(eoIgn(gl_FragCoord.xy+k*5.588238)+eoIgn(gl_FragCoord.xy*1.37+17.+k*3.1)-1.)/255.;
 return clamp(o,0.,1.);
}`;
/** One downsample of the bloom chain; bloomTexel: 1/source size, first pass (Karis average against fireflies). */
export const webOceanBloomDown=`
varying vec2 vUv;uniform sampler2D src;uniform vec4 bloomTexel;
float eoLuma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 tap(vec2 o){return texture2D(src,vUv+bloomTexel.xy*o).rgb;}
float karis(vec3 c){return 1./(1.+eoLuma(c)*.25);}
void main(){
 vec3 a=tap(vec2(-2.,-2.)),b=tap(vec2(0.,-2.)),c=tap(vec2(2.,-2.)),d=tap(vec2(-2.,0.)),e=tap(vec2(0.)),f=tap(vec2(2.,0.));
 vec3 g=tap(vec2(-2.,2.)),h=tap(vec2(0.,2.)),i=tap(vec2(2.,2.)),j=tap(vec2(-1.,-1.)),k=tap(vec2(1.,-1.)),l=tap(vec2(-1.,1.)),m=tap(vec2(1.,1.));
 vec3 o;
 if(bloomTexel.z>.5){
  vec3 g0=(a+b+d+e)*.25,g1=(b+c+e+f)*.25,g2=(d+e+g+h)*.25,g3=(e+f+h+i)*.25,g4=(j+k+l+m)*.25;
  float w0=karis(g0)*.125,w1=karis(g1)*.125,w2=karis(g2)*.125,w3=karis(g3)*.125,w4=karis(g4)*.5;
  o=(g0*w0+g1*w1+g2*w2+g3*w3+g4*w4)/(w0+w1+w2+w3+w4);
 }else o=e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125;
 gl_FragColor=vec4(min(o,vec3(6e4)),1.);
}`;
/** One upsample, added into the level above; bloomTexel: 1/source size, radius, weight. */
export const webOceanBloomUp=`
varying vec2 vUv;uniform sampler2D src;uniform vec4 bloomTexel;
vec3 tap(vec2 o){return texture2D(src,vUv+bloomTexel.xy*bloomTexel.z*o).rgb;}
void main(){
 vec3 o=tap(vec2(0.))*4.+(tap(vec2(-1.,0.))+tap(vec2(1.,0.))+tap(vec2(0.,-1.))+tap(vec2(0.,1.)))*2.+tap(vec2(-1.,-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.,1.));
 gl_FragColor=vec4(o*(bloomTexel.w/16.),1.);
}`;
