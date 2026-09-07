// Shared linear-light foam palette: aerated white, with neutral shaded pockets.
// Surface wall and airborne billows use the same response under every preset.
export const foamRadianceGLSL=`
vec3 foamRadiance(float shade,float detail,vec3 tint){
 float value=mix(.48,1.18,clamp(shade,0.,1.))*(.88+.12*detail);
 return vec3(value)*mix(vec3(1.),tint,.18);
}
`;
