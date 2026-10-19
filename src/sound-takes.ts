/** Built-in alternate takes of sounds that play often (user, Oct 2026: "add variations for the new high score sound and
 * for all tutorial pass sfx"), from tools/score-sfx/make_variations.py. Each plays shuffled with its original, never
 * the same take twice running, until the player assigns their own variations to the slot. */
const TAKES=['b','c','d'] as const;
/** The supplied praise lines (pass 09 was never supplied). */
export const TUTORIAL_PASS_URLS:readonly string[]=[1,2,3,4,5,6,7,8,10,11,12,13,14,15,16,17].map(n=>`/audio/tutorial-pass-${String(n).padStart(2,'0')}.mp3`);
/** A praise line's takes: the line itself, then a stadium PA, a beach PA horn and a touch higher. Other clips: just themselves. */
export function praiseTakes(url:string):string[]{
 if(!TUTORIAL_PASS_URLS.includes(url))return [url];
 return [url,...TAKES.map(t=>url.replace('/audio/tutorial-pass-','/audio/tutorial-pass-variants/tutorial-pass-').replace(/\.mp3$/,`-${t}.mp3`))];
}
export const HIGH_SCORE_URL='/audio/actions/high-score.mp3';
/** The High Score jingle's takes: itself, up a tone, down a tone, a half step up in a big hall. */
export const NEW_HIGH_SCORE_TAKES:readonly string[]=[HIGH_SCORE_URL,...TAKES.map(t=>`/audio/actions/new-high-score/high-score-${t}.mp3`)];
/** Every alternate take: heard through their originals' slots, never as built-in sounds of their own. */
export const EXTRA_TAKE_CLIPS:readonly string[]=[...TUTORIAL_PASS_URLS.flatMap(url=>praiseTakes(url).slice(1)),...NEW_HIGH_SCORE_TAKES.slice(1)];
