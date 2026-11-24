/** NATURAL CREST (wave.ts naturalCrest): the link's crest=natural turns it on and remembers it, crest=off (or plain)
 * turns it back off; with neither, the last one chosen. Off unless chosen. */
export const NATURAL_CREST_STORAGE='breakwater.naturalCrest';
export function naturalCrestChoice(query:URLSearchParams,storage?:Pick<Storage,'getItem'|'setItem'>){
 const asked=query.get('crest');
 if(asked!==null){
  const on=asked==='natural'||asked==='on'||asked==='1';
  try{storage?.setItem(NATURAL_CREST_STORAGE,on?'on':'off');}catch{}
  return on;
 }
 try{return storage?.getItem(NATURAL_CREST_STORAGE)==='on';}catch{return false;}
}
