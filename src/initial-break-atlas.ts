import {INITIAL_BREAKS,initialBreakRecord,type InitialBreakId} from './initial-breaks';

/** Original illustrated overviews for initial builds, not aerial photography.
 * Shared normalized shoreline is also the water mask for the animated preview. */
export const initialAtlasShore=(y:number)=>.70+.035*Math.sin(y*Math.PI*2);
const hex=(n:number)=>'#'+n.toString(16).padStart(6,'0');
export function initialAtlasPlate(id:InitialBreakId){
 const d=INITIAL_BREAKS[id],c=d.coast;
 const points=Array.from({length:65},(_,i)=>{const y=i/64;return `${(initialAtlasShore(y)*1024).toFixed(1)},${(y*1024).toFixed(1)}`;});
 const path=`M ${points.join(' L ')} L 1024 1024 L 1024 0 Z`;
 let land='';
 for(let i=0;i<170;i++){
  const y=((i*137)%1010)+7,x=755+((i*73)%255),r=5+(i%6)*3;
  land+=c.vegetation>0?`<circle cx="${x}" cy="${y}" r="${r}" fill="${hex(c.green)}" opacity="${.3+(i%4)*.1}"/>`:`<path d="M ${x-50} ${y} q 65 -20 115 15" fill="none" stroke="#e0cc9f" stroke-width="3" opacity=".3"/>`;
 }
 for(let i=0;i<c.houses;i++)land+=`<rect x="${753+i%3*18}" y="${110+i*730/Math.max(1,c.houses)}" width="13" height="9" fill="#bfb6a0"/>`;
 if(id==='lowers')land+='<path d="M 814 0 L 814 1024 M 820 0 L 820 1024" stroke="#524d3c" stroke-width="3"/>';
 if(id==='duranbah')land+='<path d="M 565 889 L 748 885" stroke="#777966" stroke-width="18"/>';
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><defs><linearGradient id="sea"><stop stop-color="#082c44"/><stop offset=".6" stop-color="#176178"/><stop offset="1" stop-color="${d.substrate==='coral'?'#53a5a0':'#539091'}"/></linearGradient><clipPath id="shore"><path d="${path}"/></clipPath></defs><rect width="1024" height="1024" fill="url(#sea)"/><path d="${path}" fill="${hex(c.sand)}"/><path d="M ${points.join(' L ')}" stroke="#d9dbc1" stroke-width="11" fill="none"/><g clip-path="url(#shore)">${land}</g><g fill="none" stroke="#b6e5df" opacity=".15">${[0,1,2,3,4,5].map(i=>`<path d="M ${100+i*80} 0 Q ${165+i*80} 512 ${100+i*80} 1024" stroke-width="2"/>`).join('')}</g><text x="40" y="952" fill="#f5eacb" font-family="Arial,sans-serif" font-size="25" letter-spacing="4">INITIAL COAST STUDY</text><text x="40" y="987" fill="#b1d1cd" font-family="Arial,sans-serif" font-size="17">Illustrated layout · game proportions</text></svg>`;
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg).replace(/'/g,'%27');
}
export const INITIAL_ATLAS_PLATES=initialBreakRecord(id=>initialAtlasPlate(id));
export const INITIAL_ATLAS_ROUTES=initialBreakRecord((_,d)=>{
 const points=Array.from({length:13},(_,i)=>{const y=.10+i/12*.80;return [initialAtlasShore(y)-.16,y] as const;});
 if(d.hand===-1)points.reverse();
 return [{points,width:.015,speed:d.archetype==='point'?.09:.12,phase:.1,power:1,shoreward:d.hand===1?-1:1,behavior:'point-peel' as const}];
});
