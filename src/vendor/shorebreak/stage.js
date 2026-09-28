/** ShoreBreak (MIT), copyright 2026 Christopher Canavan.
 * Source commit 11c8c057db671628ef2dbc308ab9fe0f233f48dc.
 * See THIRD_PARTY_NOTICES/ShoreBreak-LICENSE.txt and ShoreBreak.md. */
export const BK_TABLE = {
  T:  [-6.0, -4.0, -3.0, -2.0, -1.4, -1.0, -0.8, -0.55, -0.40, -0.33, -0.22, -0.12, -0.04, 0.0, 0.12, 0.30, 0.60, 0.85],
  ZA: [-23.0, -15.5, -11.3, -7.0, -4.3, -2.55, -1.85, -1.08, -0.625, -0.511, -0.461, -0.472, -0.477, -0.481, -0.475, -0.46, -0.44, -0.43],
  YA: [0.20, 0.24, 0.28, 0.33, 0.41, 0.46, 0.50, 0.548, 0.56, 0.553, 0.484, 0.392, 0.346, 0.300, 0.200, 0.080, 0.010, 0.0],
  YT: [-0.10, -0.10, -0.10, -0.10, -0.09, -0.08, -0.068, -0.068, -0.068, -0.068, -0.068, -0.068, -0.068, -0.068, -0.06, -0.04, -0.02, 0.0],
  LF: [8.0, 7.0, 6.0, 4.0, 2.2, 1.4, 1.04, 0.60, 0.46, 0.42, 0.42, 0.40, 0.38, 0.36, 0.40, 0.60, 1.0, 1.2],
  UW: [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.26, 0.12, 0.04, 0.02, 0.02, 0.02, 0.02, 0.05, 0.2, 0.3, 0.3],
  HW: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.62, 0.66, 0.54, 0.56, 0.53, 0.47, 0.41, 0.40, 0.5, 0.5, 0.5],
  M:  [1.6, 1.6, 1.6, 1.6, 1.6, 1.8, 2.0, 2.6, 3.2, 3.6, 4.5, 5.0, 5.5, 6.0, 4.0, 2.0, 2.0, 2.0],
  P:  [2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 3.0, 3.0, 3.0, 3.0, 3.0, 3.0, 2.0, 2.0, 2.0, 2.0],
  ST: [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.55, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 0.8, 0.3, 0.0, 0.0],
  LB: [4.0, 3.8, 3.6, 3.2, 2.9, 2.7, 2.6, 2.5, 2.4, 2.4, 2.4, 2.4, 2.4, 2.4, 2.4, 2.6, 3.0, 3.0],
};

// Catmull-Rom (non-uniform knots) cubic of segment i of a column, as polynomial
// coefficients in f = (tn - T[i]) / (T[i+1] - T[i]).
function hermCoef(A, T, i) {
  const n = T.length, i0 = Math.max(i - 1, 0), i3 = Math.min(i + 2, n - 1);
  const h = T[i + 1] - T[i];
  const m1 = ((A[i + 1] - A[i0]) / Math.max(T[i + 1] - T[i0], 1e-4)) * h;
  const m2 = ((A[i3] - A[i]) / Math.max(T[i3] - T[i], 1e-4)) * h;
  const a = A[i], b = A[i + 1];
  // h00 a + h10 m1 + h01 b + h11 m2
  return [a, m1, -3 * a - 2 * m1 + 3 * b - m2, 2 * a + m1 - 2 * b + m2];
}
/** JS evaluation of the stage table (mirrors the generated GLSL exactly). */
export function brkStageJS(tn) {
  const K = BK_TABLE, T = K.T, n = T.length;
  let i = 0;
  for (let k = 1; k < n - 1; k++) if (tn >= T[k]) i = k;
  const f = Math.min(Math.max((tn - T[i]) / (T[i + 1] - T[i]), 0), 1);
  const poly = (c) => c[0] + f * (c[1] + f * (c[2] + f * c[3]));
  const lin = (A) => A[i] + (A[i + 1] - A[i]) * f;
  return { za: poly(hermCoef(K.ZA, T, i)), ya: poly(hermCoef(K.YA, T, i)), yt: lin(K.YT), lf: lin(K.LF), uw: lin(K.UW),
    hw: lin(K.HW), m: lin(K.M), p: lin(K.P), st: lin(K.ST), lb: lin(K.LB) };
}
