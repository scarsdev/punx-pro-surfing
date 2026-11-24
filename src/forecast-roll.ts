/** The forecast's dice (daily-forecast.ts, wave-of-the-day.ts): one roll in [0,1) for a day, a name and what it decides,
 * the same everywhere (the game, the friends site's board). No imports, so the site's function can use it as is. */
export function mix(a:number){a=Math.imul(a^(a>>>16),0x85ebca6b);a=Math.imul(a^(a>>>13),0xc2b2ae35);return (a^(a>>>16))>>>0;}
/** A name's own number, so a new break never reshuffles the others' days. */
export function idHash(id:string){let h=0x811c9dc5;for(let i=0;i<id.length;i++)h=Math.imul(h^id.charCodeAt(i),0x01000193);return h>>>0;}
export function forecastRoll(day:number,id:string,salt:number){return mix(mix(Math.imul(day|0,0x9e3779b1)+salt)^idHash(id))/4294967296;}
