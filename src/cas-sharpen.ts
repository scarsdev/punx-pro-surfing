// Contrast-adaptive sharpening (AMD FidelityFX CAS, as in ABYSSAL's PostFX.js: github.com/Token-Gremlin/natural-disasters,
// MIT). AUTO, MEDIUM and LOW render below the screen's density (so does HIGH's 1.5x on a 2x screen) and the browser's
// upscale softens the frame. This gives the crispness back, least where the contrast is already high, so edges don't ring.
// It runs in the clearwater composite on the HDR scene, in a compressed space (x/(1+x)) so highlights keep their shape.

/** `full`: the upscale (screen pixels per rendered pixel) that gets the full amount; none at the screen's own density. */
export const CAS_SHARPEN={enabled:true,full:2,max:.8};
/** The sharpening amount (0..1) for a frame the browser upscales by `upscale`. */
export function casAmount(upscale:number,o=CAS_SHARPEN){return o.enabled?Math.min(o.max,Math.max(0,(upscale-1)/(o.full-1))):0;}

/** `casSharpen(tex,uv,texel,c)`: `c` (the centre, already read) sharpened against its four neighbours in `tex`. */
export const CAS_GLSL=`
uniform float casAmount;
vec3 casCompress(vec3 x){x=clamp(x,0.,65504.);return x/(1.+x);}
vec3 casSharpen(sampler2D tex,vec2 uv,vec2 texel,vec3 c){
 if(casAmount<=0.)return c;
 vec3 a=casCompress(texture2D(tex,uv-vec2(0.,texel.y)).rgb),b=casCompress(texture2D(tex,uv-vec2(texel.x,0.)).rgb),
  d=casCompress(texture2D(tex,uv+vec2(texel.x,0.)).rgb),e=casCompress(texture2D(tex,uv+vec2(0.,texel.y)).rgb),m=casCompress(c);
 vec3 mn=min(min(min(a,b),min(d,e)),m),mx=max(max(max(a,b),max(d,e)),m);
 // The headroom to black or white over the brightest tap: flat, low-contrast detail sharpens most.
 vec3 w=-sqrt(clamp(min(mn,1.-mx)/max(mx,vec3(1e-4)),0.,1.))*.2*casAmount;
 vec3 r=clamp((m+(a+b+d+e)*w)/(1.+4.*w),0.,.9999);
 return r/(1.-r);
}`;
