/** Shared analytic cloud layer for the sky dome and water reflections.
 * Two moving layers use world scale, feathered edges and filtered detail. */
export const weatherSkyGLSL=`
uniform vec4 weatherSky; // enabled, coverage, darkness, advection speed
uniform vec2 weatherWind;
uniform float weatherTime,weatherSun;
float wxHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float wxNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wxHash(i),wxHash(i+vec2(1.,0.)),f.x),mix(wxHash(i+vec2(0.,1.)),wxHash(i+1.),f.x),f.y);}
float wxFbm(vec2 p){float sum=0.,weight=.53;mat2 turn=mat2(.8,-.6,.6,.8);for(int i=0;i<5;i++){sum+=weight*wxNoise(p);p=turn*p*2.03+13.7;weight*=.48;}return sum;}
vec3 weatherSkyRadiance(vec3 d,vec3 clearSky){
 if(weatherSky.x<.5)return clearSky;
 float cover=weatherSky.y,dark=weatherSky.z;
 // Daylight haze meets the sea; a sunset or night preset (own disc) hazes to its own horizon.
 vec3 horizon=mix(mix(vec3(.57,.69,.77),skyHorizon,skyDisc.x>0.?1.:0.),vec3(.14,.19,.23),dark);
 vec3 sky=mix(clearSky,mix(horizon,horizon*.62,pow(max(d.y,0.),.45)),dark*.66);
 if(cover<.001)return sky;
 // Intersect two high cloud decks; a compressed horizon prevents unstable
 // infinite UVs and keeps reflected cloud edges soft at grazing angles.
 vec2 p=d.xz/max(.14,d.y+.14)*1.45;
 vec2 drift=(weatherWind*.008+vec2(.014,.006))*weatherTime*weatherSky.w;
 float warp=wxFbm(p*.48-drift*.3);
 float low=wxFbm(p-drift+vec2(warp*.75)),high=wxFbm(p*1.8+9.+drift*.42);
 float field=low*.78+high*.22;
 float threshold=mix(.79,.22,cover),soft=.12+min(.12,length(fwidth(p))*.20);
 float cloud=smoothstep(threshold-soft,threshold+soft,field);
 cloud=mix(cloud,1.,smoothstep(.85,1.,cover)*.82);
 cloud*=smoothstep(-.035,.10,d.y);
 float density=smoothstep(threshold-.04,threshold+.23,field);
 vec3 shade=mix(vec3(.47,.56,.62),vec3(.055,.085,.12),dark);
 vec3 lit=mix(vec3(.96,.98,1.),vec3(.29,.34,.39),dark);
 // Sunset clouds glow gold with dark crimson bellies; moonlit clouds stay dim.
 if(skyDisc.x>0.){
  float moon=step(.5,skyDisc.z);
  shade=mix(shade,mix(vec3(.16,.035,.05),vec3(.012,.016,.03),moon),1.-dark*.5);
  lit=mix(lit,mix(skyCloud*.85,vec3(.09,.11,.16),moon),1.-dark*.5);
 }
 float sunEdge=pow(max(dot(d,skySun),0.),12.)*(1.-density);
 vec3 cloudLight=mix(lit,shade,density*.82)+skyCloud*sunEdge*.24*weatherSun;
 sky=mix(sky,cloudLight,cloud);
 return mix(horizon,sky,smoothstep(-.10,.06,d.y));
}
`;
