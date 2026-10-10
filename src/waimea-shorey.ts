import {BREAK_PACING} from './break-pacing';
import {breakPosition, closeoutStartX, type BreakId, type BreakProfile} from './break-profile';

/**
 * Waimea's shorey (user, Oct 10 2026: "the last 40% of the wave be a draining barrel with sand turbulence in the
 * water. But it needs to closeout before the sand and if the surfer makes it out in time they get a huge waimea
 * shorey bonus"). Its shorebreak (break-pacing.ts) drains into a barrel over the sand and closes out before the
 * sand (break-profile.ts closeoutSections). It is judged the moment the closeout shuts the wave down: a surfer
 * who rode the shorebreak's barrel and is out of it by then made it, and banks the bonus, the wave over clean;
 * one still inside is swallowed. Riders who never pulled in finish as at any closeout.
 */
export const SHOREY = {
  breaks: ['waimea'] as readonly BreakId[],
  /** The bonus (points): huge, a wave's worth on its own. */
  bonus: 25000,
} as const;

/** Wave-local x where the shorebreak barrel begins (its pacing stretch), or Infinity at other breaks. */
export function shoreyStartX(p: BreakProfile | undefined) {
  if (!p || !SHOREY.breaks.includes(p.id)) return Infinity;
  const stretch = BREAK_PACING[p.id]?.stretches.find(s => s.shorebreak);
  return stretch ? breakPosition(p, stretch.from) : Infinity;
}

export type ShoreyVerdict = 'riding' | 'made-it' | 'swallowed' | 'closed-out';
/** As the closeout reaches the peel: whether this rider made it out of the shorebreak's barrel in time. */
export function shoreyVerdict(p: BreakProfile | undefined, peelX: number, tubed: boolean, inTube: boolean): ShoreyVerdict {
  if (!p || !SHOREY.breaks.includes(p.id)) return 'riding';
  if (!(peelX >= closeoutStartX(p))) return 'riding';
  if (inTube) return 'swallowed';
  return tubed ? 'made-it' : 'closed-out';
}

/** A ride's shorey: whether it has been barrelled in the shorebreak, and whether it has been judged. */
export interface ShoreyState {tubed: boolean; judged: boolean}
export const newShorey = (): ShoreyState => ({tubed: false, judged: false});
/** One step: inside the barrel past the shorebreak's start counts as having pulled in. */
export function stepShorey(state: ShoreyState, p: BreakProfile | undefined, riderX: number, inTube: boolean) {
  if (inTube && riderX >= shoreyStartX(p) - 6) state.tubed = true;
}
