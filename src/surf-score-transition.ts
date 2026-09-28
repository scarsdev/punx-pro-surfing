/** Only an incoming banked trick can replace a still-visible banked score.
 * A live estimate settling, an expired card, and a repeated frame are not smashes. */
export function shouldSmashScoreStamp(previousKey:string,nextKey:string,wasVisible:boolean){
 return wasVisible&&previousKey!==nextKey&&/^\d+-banked$/.test(previousKey)&&/^\d+-banked$/.test(nextKey);
}
