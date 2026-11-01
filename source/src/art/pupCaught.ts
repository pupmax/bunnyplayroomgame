// LASSO FINALE: how Puppy looks while he is ROPED (the snag) and HAULED to Bunny (the tug, and the drag outro). Marc picked all three
// mockups (1 Nov), rotated by catch: catch 1 = A, 2 = B, 3 = C, then A, B ... (see Lasso.caughtKind).
//  A SNUG LASSO   - roped: one thick loop cinched round his tummy, arms pinned, yikes face + sweat
//                   haul : heels dug in, leaning back against the rope, gritted teeth, dust puffs
//  B GIFT WRAP    - roped: the rope whips round him 3 times like a parcel, paws poking out, wide-eyed
//                   haul : sack-race hops, the knot is a pink bow, sheepish grin, little hearts off the sides of his HEAD
//  C STUBBORN PUP - roped: the loop drops round his chest like a harness, paws fly up, '!?'
//                   haul : plops on his bum in a hmph pout and gets dragged along with skid lines
// Same puppy.ts painters as every other Puppy (natural proportions, every limb attached). Bunny is to his LEFT (the rope pulls left).
import Phaser from 'phaser';
import { svgDoc, heart } from './svg';
import { PUP_PARTS as P } from './puppy';
import { TEX_RES } from './registry';
import { RES } from '../systems/resolution';

export type CaughtKind = 'A' | 'B' | 'C';
/** padded viewBox: puppy.ts art unit (x, y) sits at (x + dx, y + dy); his feet are art (100, 238) */
export const CAUGHT_VB = { w: 320, h: 340, dx: 60, dy: 70 };
export const CAUGHT_FEET = { x: 100, y: 238 };
const K = 0.78 * TEX_RES * 1.35 * Math.max(0.6, Math.min(1, RES / 2)); // raster px per art unit (same budget as the hang art)
const OUT = P.OUT, SW = P.SW, ROPE = '#8a5a2a', BK = '#a85d24', FR = '#c27230';
const seg = (x1: number, y1: number, x2: number, y2: number, w: number, fill: string) => { const len = Math.hypot(x2 - x1, y2 - y1), a = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI - 90;
  return `<g transform="translate(${x1} ${y1}) rotate(${a.toFixed(1)})"><rect x="${-w / 2}" y="${-w / 2}" width="${w}" height="${(len + w).toFixed(1)}" rx="${w / 2}" fill="${fill}" stroke="${OUT}" stroke-width="${SW}"/></g>`; };
const paw = (x: number, y: number, a: number, fill: string) => `<g transform="translate(${x} ${y}) rotate(${a})"><ellipse cx="0" cy="4" rx="15" ry="11" fill="${fill}" stroke="${OUT}" stroke-width="${SW}"/><path d="M-4 9 v4 M4 9 v4" stroke="${OUT}" stroke-width="2" stroke-linecap="round"/></g>`;
const rp = (d: string) => `<path d="${d}" fill="none" stroke="${OUT}" stroke-width="13" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${ROPE}" stroke-width="8" stroke-linecap="round"/>` +
  `<path d="${d}" fill="none" stroke="#e2b77a" stroke-width="2.6" stroke-dasharray="6 6" stroke-linecap="round"/>`; // twisted-rope dashes
/** a rope band round him: back half (drawn before the body) / front half (after) */
const band = (cx: number, cy: number, rx: number, ry: number, half: 'back' | 'front') => half === 'back'
  ? rp(`M${cx - rx} ${cy} A${rx} ${ry} 0 0 1 ${cx + rx} ${cy}`) : rp(`M${cx - rx} ${cy} A${rx} ${ry} 0 0 0 ${cx + rx} ${cy}`);
const knot = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="9" fill="${ROPE}" stroke="${OUT}" stroke-width="3"/><path d="M${x - 4} ${y - 3} q4 3 8 0" stroke="#c99a5e" stroke-width="2" fill="none"/>`;
const bow = (x: number, y: number) => `<g transform="translate(${x} ${y})"><path d="M0 0 C-18 -16 -26 -2 -20 6 C-14 12 -4 6 0 0 Z M0 0 C18 -16 26 -2 20 6 C14 12 4 6 0 0 Z" fill="#ff5c8a" stroke="${OUT}" stroke-width="3"/><circle r="6" fill="#ff5c8a" stroke="${OUT}" stroke-width="3"/>` +
  `<path d="M-3 4 l-8 18 M3 4 l8 18" stroke="#ff5c8a" stroke-width="5" stroke-linecap="round"/></g>`;
const headPart = (face: string, earRot: number, extra = '') => P.topTuft(0) + P.head(0) + `<ellipse cx="100" cy="118" rx="30" ry="20" fill="url(#glow)"/>` +
  `<ellipse cx="58" cy="122" rx="14" ry="9" fill="url(#blush)"/><ellipse cx="142" cy="122" rx="14" ry="9" fill="url(#blush)"/>` + P.brows(face as any) + P.eyes(face as any) +
  `<path d="M91 112 Q100 106 109 112 Q108 120 100 121 Q92 120 91 112 Z" fill="#24130b"/><ellipse cx="97" cy="112" rx="2.6" ry="1.5" fill="#fff" opacity="0.7"/>` + extra + P.ear('L', earRot, 0) + P.ear('R', earRot, 0);
const mouthOf = (face: string) => P.mouth(face as any);
const sweat = (x: number, y: number) => `<path d="M${x} ${y} q-7 12 0 16 q7 -4 0 -16 Z" fill="#7fd4ff" stroke="${OUT}" stroke-width="2.6"/>`;
const lines = (pts: [number, number, number, number][]) => pts.map(([a, b, c, d]) => `<path d="M${a} ${b} L${c} ${d}" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.9"/>`).join('');
const dust = (x: number, y: number) => [[0, 0, 14], [-18, -6, 10], [16, -4, 11]].map(([a, b, r]) => `<circle cx="${x + a}" cy="${y + b}" r="${r}" fill="#f1dcc0" stroke="#c9a77d" stroke-width="2" opacity="0.9"/>`).join('');
const headHearts = () => heart(16, 52, 26, '#ff5c8a', OUT, 3) + heart(186, 44, 22, '#ff5c8a', OUT, 3); // off the sides of his HEAD, above the ears
const pout = `<path d="M92 132 q8 -7 16 0" fill="none" stroke="${OUT}" stroke-width="3.2" stroke-linecap="round"/><ellipse cx="50" cy="116" rx="12" ry="9" fill="#f08a8a" opacity="0.55"/><ellipse cx="150" cy="116" rx="12" ry="9" fill="#f08a8a" opacity="0.55"/>`;
const grit = `<rect x="88" y="126" width="24" height="12" rx="4" fill="#fff" stroke="${OUT}" stroke-width="3"/><path d="M96 126 v12 M104 126 v12" stroke="${OUT}" stroke-width="2"/>`;
const fierceBrows = `<path d="M64 80 L84 88" stroke="${OUT}" stroke-width="4" stroke-linecap="round"/><path d="M136 80 L116 88" stroke="${OUT}" stroke-width="4" stroke-linecap="round"/>`;
const torso = () => P.body(0, false);

type Pose = { inner: string; lean: number; pivot: [number, number]; knot: [number, number]; head: [number, number] };
function poses(): Record<string, Pose> {
  const R: Record<string, Pose> = {}, F: [number, number] = [100, 238];
  { // A: SNUG LASSO
    const armsPinned = seg(66, 150, 58, 196, 22, 'url(#furDark)') + paw(58, 200, 10, '#b8692b') + seg(134, 150, 142, 196, 22, 'url(#fur)') + paw(142, 200, -10, '#c7772f');
    const legs = P.leg(84, 14, 0, BK) + P.leg(113, -14, 0, FR);
    R.A1 = { inner: band(100, 180, 60, 14, 'back') + legs + torso() + armsPinned + band(100, 180, 60, 14, 'front') + knot(40, 180) +
      headPart('panic', 30, mouthOf('panic') + sweat(34, 60) + sweat(166, 52)) + lines([[188, 150, 214, 140], [190, 175, 220, 175], [188, 200, 214, 210]]), lean: 0, pivot: F, knot: [40, 180], head: [100, 94] };
    const legs2 = P.leg(84, 48, 0, BK) + P.leg(113, 40, 0, FR);
    R.A2 = { inner: band(100, 180, 60, 14, 'back') + torso() + legs2 + armsPinned + band(100, 180, 60, 14, 'front') + knot(40, 180) +
      headPart('worry', 8, grit + fierceBrows) + dust(40, 246) + dust(70, 252), lean: 18, pivot: F, knot: [40, 180], head: [100, 94] };
  }
  { // B: GIFT WRAP
    const arms = seg(66, 150, 60, 190, 22, 'url(#furDark)') + paw(56, 196, 30, '#b8692b') + seg(134, 150, 140, 190, 22, 'url(#fur)') + paw(144, 196, -30, '#c7772f');
    const coils = (half: 'back' | 'front') => band(100, 160, 56, 11, half) + band(100, 180, 60, 12, half) + band(100, 200, 56, 11, half);
    const legsT = P.leg(90, 4, 0, BK) + P.leg(108, -4, 0, FR);
    R.B1 = { inner: coils('back') + legsT + torso() + arms + coils('front') + knot(42, 180) + headPart('panic', 22, mouthOf('panic') + sweat(166, 52)) +
      `<path d="M24 150 q-14 30 4 60" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.9"/><path d="M176 150 q14 30 -4 60" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.9"/>` +
      `<path d="M12 166 q-8 18 2 34" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.6"/><path d="M188 166 q8 18 -2 34" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.6"/>`,
      lean: 0, pivot: F, knot: [42, 180], head: [100, 94] };
    const legsH = P.leg(92, 10, 10, BK) + P.leg(108, 6, 10, FR);
    R.B2 = { inner: coils('back') + legsH + torso() + arms + coils('front') + bow(42, 178) + headPart('happy', 18, '') + headHearts() +
      `<path d="M70 262 q30 -16 60 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.9"/><path d="M78 274 q22 -10 44 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.7"/>`,
      lean: -8, pivot: F, knot: [42, 178], head: [100, 94] };
  }
  { // C: STUBBORN PUP
    const armsUp = seg(66, 150, 26, 124, 22, 'url(#furDark)') + paw(22, 120, 140, '#b8692b') + seg(134, 150, 174, 124, 22, 'url(#fur)') + paw(178, 120, -140, '#c7772f');
    const legs = P.leg(84, 8, 0, BK) + P.leg(113, -8, 0, FR);
    R.C1 = { inner: band(100, 162, 54, 12, 'back') + legs + torso() + band(100, 162, 54, 12, 'front') + knot(46, 164) + headPart('panic', 26, mouthOf('panic') + sweat(34, 60)) + armsUp +
      `<text x="150" y="20" font-size="40" font-weight="900" fill="#ffdf6b" stroke="${OUT}" stroke-width="4" font-family="Arial">!?</text>`, lean: 0, pivot: F, knot: [46, 164], head: [100, 94] };
    const sit = 26, legsOut = `<g transform="translate(0 ${sit})">` + seg(86, 206, 40, 222, 26, BK) + paw(34, 222, 80, BK) + seg(112, 210, 64, 228, 26, FR) + paw(58, 228, 80, FR) + `</g>`;
    const armsBrace = seg(134, 150 + sit, 170, 196 + sit, 22, 'url(#fur)') + paw(172, 202 + sit, -20, '#c7772f');
    const armBack = seg(66, 150 + sit, 88, 200 + sit, 22, 'url(#furDark)');
    R.C2 = { inner: `<g transform="translate(0 ${sit})">` + band(100, 162, 54, 12, 'back') + `</g>` + armBack + legsOut + `<g transform="translate(0 ${sit})">` + torso() + band(100, 162, 54, 12, 'front') + knot(46, 164) + `</g>` + armsBrace +
      `<g transform="translate(0 ${sit - 6})">` + headPart('blink', 6, pout) + `</g>` + lines([[150, 268, 230, 268], [170, 256, 240, 256]]) + dust(150, 262),
      lean: 8, pivot: [100, 264], knot: [46, 190], head: [100, 94 + sit - 6] };
  }
  return R;
}
const POSES = poses();
export const CAUGHT_KEYS = Object.keys(POSES).map(k => 'pc_' + k);
/** raw SVG of one pose (tests / sheets) */
export function caughtSVG(key: string, k = K): string { const p = POSES[key];
  return svgDoc(CAUGHT_VB.w, CAUGHT_VB.h, CAUGHT_VB.w * k, CAUGHT_VB.h * k, `<g transform="translate(${CAUGHT_VB.dx} ${CAUGHT_VB.dy}) rotate(${p.lean} ${p.pivot[0]} ${p.pivot[1]})">${p.inner}</g>`, P.DEFS); }
/** image origin so the image sits with his feet (art 100, 238) on the given point */
export const CAUGHT_ORIGIN: [number, number] = [(CAUGHT_FEET.x + CAUGHT_VB.dx) / CAUGHT_VB.w, (CAUGHT_FEET.y + CAUGHT_VB.dy) / CAUGHT_VB.h];
export const CAUGHT_TEX_K = K;
const rot = (p: Pose, x: number, y: number) => { const a = p.lean * Math.PI / 180, dx = x - p.pivot[0], dy = y - p.pivot[1];
  return { x: p.pivot[0] + dx * Math.cos(a) - dy * Math.sin(a) - CAUGHT_FEET.x, y: p.pivot[1] + dx * Math.sin(a) + dy * Math.cos(a) - CAUGHT_FEET.y }; };
/** offset (art units, from his feet) of the rope knot, after the pose lean */
export function caughtKnot(key: string) { const p = POSES[key]; return rot(p, p.knot[0], p.knot[1]); }
/** offset (art units, from his feet) of his head centre, after the pose lean */
export function caughtHead(key: string) { const p = POSES[key]; return rot(p, p.head[0], p.head[1]); }

/** rasterise the six pose textures once (when Lasso opens) */
export async function ensureCaughtArt(scene: Phaser.Scene): Promise<void> {
  for (const k of Object.keys(POSES)) { const key = 'pc_' + k; if (scene.textures.exists(key)) continue;
    await new Promise<void>(res => { const img = new Image(); const done = () => { img.onload = img.onerror = null; res(); };
      img.onload = () => { try { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d')!.drawImage(img, 0, 0);
        if (!scene.textures.exists(key)) scene.textures.addCanvas(key, c); } catch (e) { console.warn('caught art failed', key, e); } done(); };
      img.onerror = () => { console.warn('caught art failed', key); done(); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(caughtSVG(k)); }); }
}
