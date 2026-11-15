/**
 * Edge smoothing for the finished frame (the user, Oct 2026, of the moonlit rider: "im not liking the jagged pixellated
 * edges can we fix that or apply edge smoothing it makes it look poorly done"). The scene is drawn into the glare pass's
 * own target (clearwater-glare.ts), which has no multisampling, so the canvas's antialias never applies while that pass
 * runs: every silhouette came out stair-stepped. FXAA (after Timothy Lottes' FXAA 2) finds the edges by luma and
 * blends along them: five taps where there is no edge, nine on one. On the HDR scene, its luma tone-mapped first so the
 * glints and the moon don't read as edges everywhere. A lone bright pixel (a star) has no direction and is kept.
 */
export const FXAA_GLSL=`
float fxaaLuma(vec3 c){c=c/(1.+c);return dot(c,vec3(.299,.587,.114));}
vec3 fxaa(sampler2D t,vec2 uv,vec2 px){
 vec3 m=texture2D(t,uv).rgb;
 float lNW=fxaaLuma(texture2D(t,uv+vec2(-1.,-1.)*px).rgb),lNE=fxaaLuma(texture2D(t,uv+vec2(1.,-1.)*px).rgb);
 float lSW=fxaaLuma(texture2D(t,uv+vec2(-1.,1.)*px).rgb),lSE=fxaaLuma(texture2D(t,uv+vec2(1.,1.)*px).rgb),lM=fxaaLuma(m);
 float lMin=min(lM,min(min(lNW,lNE),min(lSW,lSE))),lMax=max(lM,max(max(lNW,lNE),max(lSW,lSE)));
 if(lMax-lMin<max(.0312,lMax*.125))return m;
 vec2 dir=vec2(-((lNW+lNE)-(lSW+lSE)),(lNW+lSW)-(lNE+lSE));
 float reduce=max((lNW+lNE+lSW+lSE)*.03125,.0078125);
 dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+reduce),-8.,8.)*px;
 vec3 a=.5*(texture2D(t,uv-dir*.1667).rgb+texture2D(t,uv+dir*.1667).rgb);
 vec3 b=a*.5+.25*(texture2D(t,uv-dir*.5).rgb+texture2D(t,uv+dir*.5).rgb);
 float lB=fxaaLuma(b);
 return lB<lMin||lB>lMax?a:b;
}
`;
