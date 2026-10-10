/** Fisher-Yates bags avoid repeats, including the boundary between bags. */
export function createTrackOrder(count:number,shuffle:boolean,random= Math.random){
 let bag:number[]=[],last=-1;
 return {next(){
  if(!shuffle){last=(last+1)%count;return last;}
  if(!bag.length){bag=Array.from({length:count},(_,i)=>i);for(let i=bag.length-1;i>0;i--){const j=Math.floor(Math.max(0,Math.min(.999999,random()||0))*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}if(count>1&&bag[0]===last)[bag[0],bag[1]]=[bag[1],bag[0]];}
  last=bag.shift()!;return last;
 }};
}
