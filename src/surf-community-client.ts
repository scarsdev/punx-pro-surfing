import type {BreakId} from './break-profile';
import type {CommunityForecast,CommunityHealth,CommunityHeat,CommunityLeaderboard,CommunityProfile,CommunityTube,HeatWaveSubmission,TubeSubmission} from './surf-community-types';
export type * from './surf-community-types';

const SESSION_KEY='breakwater.community.session.v1';
type TokenStorage=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
export class CommunityError extends Error {
  constructor(public readonly code:string,message:string,public readonly status=0){super(message);this.name='CommunityError';}
}
function browserStorage():TokenStorage|undefined{try{return globalThis.localStorage;}catch{return undefined;}}
export function communitySubmissionId(){return crypto.randomUUID();}

/** Opaque local session capability, sent only in an Authorization header. */
export class SurfCommunityClient {
  private token='';
  private readonly baseUrl:string;
  private readonly storage:TokenStorage|undefined;
  private readonly fetchImpl:typeof fetch;
  private readonly timeoutMs:number;
  constructor(options:{baseUrl?:string;storage?:TokenStorage|null;fetchImpl?:typeof fetch;timeoutMs?:number}={}){
    this.baseUrl=(options.baseUrl??'/community').replace(/\/$/,'');
    if(this.baseUrl!=='/community'){
      const u=new URL(this.baseUrl);
      if(!['http:','https:'].includes(u.protocol)||!['localhost','127.0.0.1','[::1]'].includes(u.hostname)||u.pathname!=='/community'||u.search||u.hash||u.username||u.password)throw new Error('The community service must use /community or a local loopback URL.');
    }
    this.storage=options.storage===null?undefined:options.storage??browserStorage();
    this.fetchImpl=options.fetchImpl??globalThis.fetch.bind(globalThis);this.timeoutMs=options.timeoutMs??8000;
    try{const saved=this.storage?.getItem(SESSION_KEY);if(saved&&/^[a-f0-9]{64}$/.test(saved))this.token=saved;}catch{/* A private/blocked storage context can still use the in-memory session. */}
  }
  get hasSession(){return Boolean(this.token);}
  private async request<T>(path:string,method='GET',body?:unknown,authenticated=false):Promise<T>{
    if(authenticated&&!this.token)throw new CommunityError('SESSION_REQUIRED','Create a local player session first.',401);
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),this.timeoutMs);
    try{
      const headers:Record<string,string>={};if(body!==undefined)headers['Content-Type']='application/json';if(authenticated)headers.Authorization=`Bearer ${this.token}`;
      const response=await this.fetchImpl(`${this.baseUrl}${path}`,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:controller.signal,credentials:'omit',cache:'no-store'});
      const payload=await response.json();
      if(!response.ok)throw new CommunityError(typeof payload?.error?.code==='string'?payload.error.code:'SERVICE_ERROR',typeof payload?.error?.message==='string'?payload.error.message:'The local community request failed.',response.status);
      return payload as T;
    }catch(error){if(error instanceof CommunityError)throw error;throw new CommunityError('SERVICE_UNAVAILABLE','Local community service unavailable. Start the local server and try again.');}
    finally{clearTimeout(timer);}
  }
  health(){return this.request<CommunityHealth>('/health');}
  async register(name:string){
    const result=await this.request<{token:string;profile:CommunityProfile}>('/sessions','POST',{name});
    if(!/^[a-f0-9]{64}$/.test(result.token))throw new CommunityError('INVALID_SESSION','The local service returned an invalid player session.');
    this.token=result.token;try{this.storage?.setItem(SESSION_KEY,result.token);}catch{/* Session works in this tab until it closes. */}
    return result.profile;
  }
  profile(){return this.request<CommunityProfile>('/profile','GET',undefined,true);}
  updateProfile(name:string){return this.request<CommunityProfile>('/profile','PATCH',{name},true);}
  /** For explicit player switching only; never called as a side effect of a network failure. */
  forgetSession(){this.token='';try{this.storage?.removeItem(SESSION_KEY);}catch{/* In-memory session already cleared. */}}
  getForecast(){return this.request<CommunityForecast>('/forecast');}
  postTube(result:TubeSubmission){return this.request<{entry:CommunityTube;duplicate:boolean}>('/tubes','POST',result,true);}
  getTubeLeaderboard(filter:{breakId?:BreakId;forecastId?:string}={}){
    const query=new URLSearchParams();if(filter.breakId)query.set('breakId',filter.breakId);if(filter.forecastId)query.set('forecastId',filter.forecastId);
    return this.request<CommunityLeaderboard>(`/tubes${query.size?`?${query}`:''}`);
  }
  createHeat(input:{forecastId:string;label?:string}){return this.request<CommunityHeat>('/heats','POST',input,true);}
  joinHeat(id:string){return this.request<CommunityHeat>(`/heats/${encodeURIComponent(id)}/join`,'POST',{},true);}
  submitHeat(id:string,result:HeatWaveSubmission){return this.request<CommunityHeat>(`/heats/${encodeURIComponent(id)}/waves`,'POST',result,true);}
  getHeat(id:string){return this.request<CommunityHeat>(`/heats/${encodeURIComponent(id)}`);}
}
