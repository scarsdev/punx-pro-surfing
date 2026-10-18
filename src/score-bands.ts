/** A trick score's sound by its points (user, Oct 2026: "Give me sfx for score 0-5000 5001-9999 10000-20000 20001-49999
 * 50000-99999 100000+", each with variations as they play so often): six bands, each its own audio event with four
 * built-in takes (tools/score-sfx/make_score_bands.py), bigger, longer and louder band by band. */
export const SCORE_BANDS=[
 {kind:'score',slug:'0-5000',min:0,label:'0–5,000'},
 {kind:'score5k',slug:'5001-9999',min:5001,label:'5,001–9,999'},
 {kind:'score10k',slug:'10000-20000',min:10000,label:'10,000–20,000'},
 {kind:'score20k',slug:'20001-49999',min:20001,label:'20,001–49,999'},
 {kind:'score50k',slug:'50000-99999',min:50000,label:'50,000–99,999'},
 {kind:'score100k',slug:'100000-plus',min:100000,label:'100,000+'},
] as const;
export type ScoreBand=typeof SCORE_BANDS[number];
export type ScoreBandKind=ScoreBand['kind'];
export const SCORE_BAND_TAKES=['a','b','c','d'] as const;
/** The band's audio event (its slot in audio settings). */
export const scoreBandEvent=(band:ScoreBand)=>`score:${band.slug}`;
/** The band's built-in takes, the first its default clip. */
export const scoreBandClips=(band:ScoreBand)=>SCORE_BAND_TAKES.map(take=>`/audio/actions/score-bands/${band.slug}-${take}.mp3`);
export const SCORE_BAND_CLIPS:readonly string[]=SCORE_BANDS.flatMap(scoreBandClips);
/** The band a score stamp's points fall in (whole points; anything under 5,001 is the first). */
export function scoreBandFor(points:number):ScoreBand{
 const p=Number.isFinite(points)?Math.round(points):0;
 let found:ScoreBand=SCORE_BANDS[0];
 for(const band of SCORE_BANDS)if(p>=band.min)found=band;
 return found;
}
