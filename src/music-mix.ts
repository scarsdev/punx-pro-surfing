export interface MusicMix {boost:number;airLevel:number}
export const DEFAULT_MUSIC_MIX:Readonly<MusicMix>={boost:0,airLevel:.1};
export const MUSIC_BOOST_LEVELS=[0,10,20,30,50] as const;
export function validateMusicMix(value:unknown):MusicMix{
 const v=value as MusicMix|undefined;
 // Preserve settings saved with the original on/off control.
 const raw=(value as {boost?:unknown}|undefined)?.boost;
 const boost=raw===true?50:raw===false?0:raw;
 if(!v||typeof boost!=='number'||!MUSIC_BOOST_LEVELS.some(level=>level===boost)||typeof v.airLevel!=='number'||!Number.isFinite(v.airLevel)||v.airLevel<0||v.airLevel>1)throw Error('Invalid music mix. Air trick music level must be between 0 and 100%.');
 return {boost:boost as number,airLevel:v.airLevel};
}
export function musicMixOrDefault(value:unknown):MusicMix{
 try{return validateMusicMix(value);}catch{return {...DEFAULT_MUSIC_MIX};}
}
