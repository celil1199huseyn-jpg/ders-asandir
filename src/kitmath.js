// plain-JS helpers available to every generated scene (also used by the pipeline's scene tester)
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, Number.isFinite(x) ? x : a));
export const lerp = (a, b, p) => a + (b - a) * p;
export const ease = (x) => { const p = clamp(x); return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; };
export const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
export const prog = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a)); // 0..1 between second a and second b
export const pathAt = (pts, p) => { // point at fraction p (0..1) along a polyline [[x,y],...]
  const q = clamp(p) * (pts.length - 1); const i = Math.min(pts.length - 2, Math.floor(q)); const f = q - i;
  return [lerp(pts[i][0], pts[i + 1][0], f), lerp(pts[i][1], pts[i + 1][1], f)];
};
export const fmt = (n, prefix = '', suffix = '') => { const v = Math.round(n); return `${prefix}${String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${suffix}`.replace(prefix, v < 0 ? `-${prefix}` : prefix); };
export const wave = (t, speed = 1, amp = 1) => Math.sin(t * speed * 2 * Math.PI) * amp;
export const COLORS = { gold: '#ffc83d', white: '#f2f4f8', gray: '#8b93a3', red: '#ff4d4d', green: '#3ddc97', blue: '#4aa8ff', dark: '#20232b' };
