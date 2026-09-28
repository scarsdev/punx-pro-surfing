/** Recover from short tunnel/network failures without retrying forever. */
export async function loadSurferAsset<T>(load:()=>Promise<T>,cancelled:()=>boolean=()=>false,wait:(ms:number)=>Promise<void>=ms=>new Promise(resolve=>setTimeout(resolve,ms))):Promise<T>{
 for(let attempt=0;;attempt++){
  try{return await load();}
  catch(error){
   const status=(error as {response?:{status?:number}}|null)?.response?.status;
   if(cancelled()||attempt>=3||status!==undefined&&status!==408&&status!==429&&status<500)throw error;
   await wait([500,1500,3000][attempt]);
   if(cancelled())throw error;
  }
 }
}
