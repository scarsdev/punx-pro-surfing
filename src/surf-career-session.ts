import {CAREER_STAGES,careerBoards,careerBreakAllowed,careerHeatUnlocked,type CultureCareer} from './surf-career-progress';
import {normalizeSessionConditions} from './surf-session-conditions';
import {isBreakId,type BreakId} from './break-profile';
import {ridingDefaults,type WaveSettings} from './wave';
import type {BoardId} from './surf-quiver';
import type {SessionSetup} from './surf-session-desk';
export interface CareerSession {stage:CultureCareer['stage'];location:BreakId|'local-beach';heat:boolean;board:BoardId;height:number;setup:SessionSetup}
/** Career gates are resolved again at boot; URL edits cannot equip locked boards or venues. */
export function resolveCareerSession(c:CultureCareer,location?:string,board?:string,heat=false,seed=1):CareerSession {
 const tier=CAREER_STAGES[c.stage],selected=location&&careerBreakAllowed(c,location)?location:tier.breaks[0];
 const local=selected==='local-beach',rank=['local','regional','challenger','world-tour'].indexOf(c.stage);
 const equipment=careerBoards(c).includes(board as BoardId)?board as BoardId:tier.board;
 return {stage:c.stage,location:isBreakId(selected)?selected:'local-beach',heat:!local&&heat&&careerHeatUnlocked(c),board:equipment,height:local?2.2:tier.height,
 setup:{board:equipment,style:'balanced',breathing:rank>=2,weatherDrift:rank>=1,crowds:rank>=2,conditions:normalizeSessionConditions({seed,swellSize:local?.85:1,swellPeriod:local?10:rank===1?12:16,tide:local?.35:rank===1?.15:-.2,wind:'offshore',windStrength:local?.12:.3,variability:local?0:rank===1?.3:.55,currentStrength:local?0:rank===1?.1:.3})}};
}
export function careerSessionUrl(c:CultureCareer,location:string,board:BoardId,heat=false,base='http://localhost/'){
 const s=resolveCareerSession(c,location,board,heat),url=new URL(base);
 // Inspectors, hidden-wave demos and legacy draw IDs must not leak into a career session.
 for(const key of ['inspect','eventId','matchId','venue','start','rideLength','secret','screen','circuit','forecastId'])url.searchParams.delete(key);
 Object.entries({mode:'freesurf',career:'1',careerHeat:s.heat?'1':'0',careerLocation:s.location,board:s.board,graphics:'4',character:'legacy',height:String(s.height),seed:'1',start:'0'}).forEach(([k,v])=>url.searchParams.set(k,v));
 if(s.location==='local-beach')url.searchParams.delete('break');else url.searchParams.set('break',s.location);
 return url.pathname+url.search;
}
/** Separate seeded Goal Tape events from the player's pre-existing sandbox Tour. */
export function goalTapeTourStorage(store:Pick<Storage,'getItem'|'setItem'>|undefined){return store?{getItem:(key:string)=>store.getItem(`goal-tape:${key}`),setItem:(key:string,value:string)=>store.setItem(`goal-tape:${key}`,value)}:undefined;}

export const CAREER_BEACH_SHOULDER_OFFSET=12;
export function careerWaveRecipe(session:CareerSession):WaveSettings {return {...ridingDefaults,height:session.height,...(session.location==='local-beach'?{steepness:.64,incomingSteepness:.64,throw:2,thickness:.22,hollow:.62,speed:4,waveSpeed:18}:{}),equipment:session.board,conditions:session.setup.conditions};}
