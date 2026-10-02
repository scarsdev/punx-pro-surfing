/** Weather clouds for the sky dome and water reflections.
 *
 * The clouds themselves are ray-marched once into a sky panorama
 * (weather-clouds.ts, amortised over many frames). Everything that draws sky
 * (the dome, both water models, the PMREM bake) only samples that panorama, so
 * a water pixel costs two texture reads and never marches. */

/** Panorama mapping shared by the march and every lookup: u is azimuth, v is
 * sqrt(elevation) so rows crowd the horizon, where clouds are smallest. */
export const weatherPanoramaGLSL=`
vec2 wxPanoUV(vec3 d){float el=asin(clamp(d.y,0.,1.));return vec2(atan(d.z,d.x)*.15915494+.5,sqrt(el*.63661977));}
vec3 wxPanoDir(vec2 uv){float el=uv.y*uv.y*1.5707963,az=(uv.x-.5)*6.2831853;return vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));}
`;

export const weatherSkyGLSL=`
uniform vec4 weatherSky; // enabled, coverage, darkness, advection speed
uniform vec2 weatherWind;
uniform float weatherTime,weatherSun;
// Cloud panorama (rgb in-scattered light, a transmittance); lookups blend the
// previous and current full refresh while the next one is being marched.
uniform sampler2D weatherCloudA,weatherCloudB;
uniform float weatherCloudMix;
${weatherPanoramaGLSL}
vec4 weatherClouds(vec3 d){vec2 uv=wxPanoUV(d);return mix(texture(weatherCloudA,uv),texture(weatherCloudB,uv),weatherCloudMix);}
vec3 weatherSkyRadiance(vec3 d,vec3 clearSky){
 if(weatherSky.x<.5)return clearSky;
 float dark=weatherSky.z;
 // Daylight haze meets the sea; a sunset or night preset (own disc) hazes to its own horizon.
 vec3 horizon=mix(mix(vec3(.57,.69,.77),skyHorizon,skyDisc.x>0.?1.:0.),vec3(.14,.19,.23),dark);
 vec3 sky=mix(clearSky,mix(horizon,horizon*.62,pow(max(d.y,0.),.45)),dark*.66);
 vec4 cloud=mix(vec4(0.,0.,0.,1.),weatherClouds(d),smoothstep(-.03,.005,d.y));
 sky=sky*cloud.a+cloud.rgb; // clouds occlude the sky and the sun/moon disc
 return mix(horizon,sky,smoothstep(-.10,.06,d.y));
}
`;
