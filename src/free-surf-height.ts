export const DEFAULT_FREE_SURF_HEIGHT=4;
/** The wave heights (m) the Free Surf picker offers. */
export const FREE_SURF_HEIGHTS=[2,3,4,5,6] as const;
/** What the player sees for each height: the swell as a surfer calls it, not metres (user, Oct 2026). */
export const FREE_SURF_HEIGHT_NAMES:Readonly<Record<number,string>>={2:'Kinda flat',3:'Few little ones',4:"It's picking up",5:'Swells here',6:'Grab your big board'};
export const freeSurfHeightName=(height:number)=>FREE_SURF_HEIGHT_NAMES[height]??FREE_SURF_HEIGHT_NAMES[DEFAULT_FREE_SURF_HEIGHT];
export function freeSurfHeight(value:string|null):number {
 const height=Number(value);
 return value!==null&&Number.isInteger(height)&&height>=2&&height<=6?height:DEFAULT_FREE_SURF_HEIGHT;
}
export function stepFreeSurfHeight(height:number,direction:number):number {
 return Math.max(2,Math.min(6,height+Math.sign(direction)));
}
