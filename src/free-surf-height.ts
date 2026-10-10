export const DEFAULT_FREE_SURF_HEIGHT=4;
/** The wave heights (m) the Free Surf picker offers. */
export const FREE_SURF_HEIGHTS=[2,3,4,5,6] as const;
export function freeSurfHeight(value:string|null):number {
 const height=Number(value);
 return value!==null&&Number.isInteger(height)&&height>=2&&height<=6?height:DEFAULT_FREE_SURF_HEIGHT;
}
export function stepFreeSurfHeight(height:number,direction:number):number {
 return Math.max(2,Math.min(6,height+Math.sign(direction)));
}
