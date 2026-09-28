/** Foam shading for both finish renderers. The four noise channels come from
 * ShoreBreak's seeded, tileable Worley texture (see THIRD_PARTY_NOTICES). */
export const shoreBreakFoamGLSL = /* glsl */ `
uniform sampler2D uShoreFoam;
// Fresh water is dense and bubbly; old foam opens into thin, drifting webs.
float shoreBreakFoam(vec2 p, float age, float coverage) {
  vec4 a=texture2D(uShoreFoam,p);
  vec4 b=texture2D(uShoreFoam,p*1.87+vec2(.31,.17));
  float bubbles=smoothstep(.16,.70,a.r*.62+b.g*.38);
  float web=(1.-smoothstep(.05,.29,a.a))*smoothstep(.25,.75,a.b);
  float holes=smoothstep(mix(.20,.70,age),mix(.48,.94,age),a.b);
  float lace=mix(.36+.64*bubbles,web*.72+holes*.28,age);
  // Mipmaps and derivative fade stop distant whitewater sparkling.
  float footprint=max(length(dFdx(p)),length(dFdy(p)));
  lace=mix(lace,mix(.68,.23,age),smoothstep(.025,.16,footprint));
  return clamp(coverage*lace,0.,1.);
}
`;
