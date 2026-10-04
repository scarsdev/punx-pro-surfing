// Excerpt of src/water/breaker.js from "kelingking" (MIT, see LICENSE): the breaker
// cross-section, verbatim.

export const PROFILE = /* glsl */ `
// Cross-section at stage tau for a wave of height H (crest over trough), back length Lb and
// unbroken front width Lf (m). Returns x, y, the water thickness behind the point (m; the lip
// is thin, the body of the wave is not), and how much the point follows the heightfield's own
// shape (1) rather than the breaker's (0).
vec4 breakerProfile(float v, float tau, float H, float Lb, float Lf, float xMax) {
  // The crest pitches forward and gravity takes the lip all the way to its trough.
  // The short inner return is the underside of that sheet, joined to the steep face.
  // Its impact is at stage 0.76, shared with surfAt and the spray.
  float formed = smoothstep(0.04, 0.40, tau);
  float fall = smoothstep(0.16, 0.76, tau);
  float xc = H * 0.08 * formed;
  // Keep the forming lip seated in the swell. A full forward throw while the tip was
  // still high made a horizontal cap that read as an inflated air pocket. Let its
  // reach grow with the fall; the final landing position and stage stay the same.
  float throwX = H * (0.035 + 0.60 * formed * fall * fall);
  float rootT = max(H * 0.055 * formed, 0.006);
  float tipX = xc + throwX, tipY = H * (1.0 - 0.97 * fall);
  float xF = min(max(Lf, tipX + 0.7 * H), xMax);
  float faceEnd = min(xF, max(tipX + 0.55 * H, min(Lf, H * 1.6)));
  float followSea = 1.0 - formed;
  if (v < 0.25) {
    float x = -Lb * (1.0 - v / 0.25);
    return vec4(x + xc * v / 0.25, H * exp(-3.5 * (x / Lb) * (x / Lb)), 50.0, 1.0);
  }
  if (v < 0.45) {
    float u = (v - 0.25) / 0.2, a = 1.0 - u;
    vec2 p0 = vec2(xc, H), p1 = vec2(xc + throwX * 0.65, H + 0.035 * H * formed);
    // Ordered horizontal controls give a descending sheet, without turning back
    // around its own tip and making a rounded bulb along the peeling crest.
    vec2 p2 = vec2(tipX - throwX * 0.08, tipY + H * 0.26 * fall);
    vec2 q = a*a*a*p0 + 3.0*a*a*u*p1 + 3.0*a*u*u*p2 + u*u*u*vec2(tipX,tipY);
    return vec4(q, mix(rootT, 0.012 * H, u), followSea);
  }
  if (v < 0.47) {
    float u = (v - 0.45) / 0.02;
    return vec4(tipX - rootT * u * 0.65, tipY - rootT * u * 0.5, 0.012 * H, followSea);
  }
  if (v < 0.60) {
    float u = (v - 0.47) / 0.13, a = 1.0 - u;
    vec2 p0 = vec2(tipX - rootT * 0.65, tipY - rootT * 0.5);
    vec2 p1 = vec2(tipX - rootT - H * 0.16 * formed, tipY + H * 0.15 * fall - rootT);
    float bodyY = H * (1.0 - 0.68 * fall) - rootT;
    vec2 p2 = vec2(xc - H * 0.10 * fall, bodyY - H * 0.2 * fall);
    vec2 q = a*a*a*p0 + 3.0*a*a*u*p1 + 3.0*a*u*u*p2 + u*u*u*vec2(xc,bodyY);
    return vec4(q, mix(0.012 * H, rootT, u), followSea);
  }
  if (v < 0.82) {
    float u = (v - 0.60) / 0.22;
    float bodyY = H * (1.0 - 0.68 * fall) - rootT;
    return vec4(mix(xc, faceEnd, u * u), bodyY * (1.0-u) * (1.0-u),
                mix(rootT, H, smoothstep(0.0,0.55,u)), followSea);
  }
  float u = (v - 0.82) / 0.18;
  return vec4(mix(faceEnd, xF, u), 0.0, 50.0, followSea);
}
`;
