/** Clearwater atmospheric reflection model, shared by the visible B sky and
 * reflected rays. Keep the game lighting presets; no invented horizon scenery.
 * Copyright (c) 2026 Lumaris, MIT. See THIRD_PARTY_NOTICES/Clearwater.md. */
export const clearwaterSkyGLSL=`
vec3 cwSkyRadianceClouds(vec3 d,float clouds){
 float elevation=clamp(d.y,0.,1.),mu=max(dot(d,skySun),0.);
 // Daylight blue lift; a sunset or night preset with its own disc keeps its colours.
 float day=(1.-skyWarmth)*(skyDisc.x>0.?0.:1.)*(skyGlow.w<=0.?1.-skyGlow.x:1.); // (less the preset's own lift: water.ts)
 vec3 zenith=mix(skyTop,vec3(.11,.27,.62),.55*day);
 vec3 horizon=mix(skyHorizon,vec3(.66,.78,.90),.5*day);
 vec3 c=skyGradient(d,horizon,zenith,.42);
 // Continuous atmospheric halo: the previous cloud noise became chunky
 // white patches when reflected on the steep wave face.
 // (By moonlight, skyDisc.z, almost none: the moon's halo washed the night sky toward it a hazy pale blue.)
 c+=skyCloud*weatherSun*(.22*pow(mu,6.)*(1.-.9*skyDisc.z)+(skyDisc.x>0.?0.:.30*pow(mu,64.)+1.6*pow(mu,2400.)));
 c+=celestialRadiance(d); // Game sun/moon disc (water.ts); zero for presets without one.
 return weatherSkyRadianceClouds(d,c,clouds);
}
vec3 cwSkyRadiance(vec3 d){return cwSkyRadianceClouds(d,1.);}
`;
