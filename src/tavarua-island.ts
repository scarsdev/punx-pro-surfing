/** Compressed Tavarua-inspired finish island. Beach landing is local (0, 0).
 * It is intentionally placed at the end of the playable Cloudbreak reef. */
export function tavaruaBeachHeight(x:number,z:number){
 const r=(x/100)**2+((z-72)/96)**2;
 return -5+10*Math.sqrt(Math.max(0,1-r));
}
