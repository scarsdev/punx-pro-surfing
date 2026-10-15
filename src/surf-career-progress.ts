import type {BoardId} from './surf-quiver';
export const SURF_CAREER_KEY='breakwater-culture-career-v1';
export const CAREER_ORDER=['local','regional','challenger','world-tour'] as const;
export type CareerStage=typeof CAREER_ORDER[number];
export interface SurfEvidence {id:string;kind?:'wave'|'heat'|'event';breakId:string;difficulty:string;eligible:boolean;waveScore:number;tubeTime:number;rotation:number;heatPlace?:number;priorityClean:boolean;flow:number;careerSession?:boolean;stage?:CareerStage;airCount?:number;comboCount?:number;deepTubeTime?:number;heavyRecovery?:boolean;scoredWaves?:number;eventPlace?:number;forecastId?:string}
export interface SessionObjective {id:string;label:string;breakId?:string;difficulty?:string;metric:'waveScore'|'tubeTime'|'rotation'|'heatPlace'|'flow'|'priorityClean';target:number}
export interface CareerGoal {id:string;label:string;target:number;unit:string;read:(e:SurfEvidence)=>number}
const wave=(e:SurfEvidence)=>!e.kind||e.kind==='wave';
export const TIER_GOALS:Record<CareerStage,readonly CareerGoal[]>={
 local:[{id:'local-air',label:'Land your first air',target:1,unit:'air',read:e=>wave(e)?e.airCount??0:0},{id:'local-combo',label:'Bank a 3-section combo',target:3,unit:'linked moves',read:e=>wave(e)?e.comboCount??0:0},{id:'local-tube',label:'Ride out of a short tube',target:1,unit:'seconds',read:e=>wave(e)?e.tubeTime:0}],
 regional:[{id:'regional-rival',label:'Beat Kai’s 6.00 at J-Bay',target:6.01,unit:'/ 10',read:e=>wave(e)&&e.breakId==='jbay'?e.waveScore:0},{id:'regional-air',label:'Land a full rotation',target:360,unit:'degrees',read:e=>wave(e)?e.rotation:0},{id:'regional-tube',label:'Hold a 3-second tube and exit',target:3,unit:'seconds',read:e=>wave(e)?e.tubeTime:0}],
 challenger:[{id:'qualifier-heat',label:'Win a heat with at least 2 scoring waves',target:1,unit:'win',read:e=>e.kind==='heat'&&e.heatPlace===1&&(e.scoredWaves??0)>=2?1:0},{id:'qualifier-first',label:'Land a 720° OR exit a deep 5-second tube',target:1,unit:'career first',read:e=>wave(e)&&(e.rotation>=720||(e.deepTubeTime??0)>=5)?1:0},{id:'qualifier-recovery',label:'Recover from a heavy wipeout after a valid priority takeoff',target:1,unit:'recovery',read:e=>wave(e)&&e.heavyRecovery&&e.priorityClean?1:0}],
 'world-tour':[{id:'tour-podium',label:'Finish on the podium in a seeded Tour event',target:1,unit:'podium',read:e=>e.kind==='event'&&(e.eventPlace??0)>0&&e.eventPlace!<=3?1:0},{id:'tour-prestige',label:'Ride an 8-second tube OR land a 1080° air',target:1,unit:'prestige record',read:e=>wave(e)&&(e.tubeTime>=8||e.rotation>=1080)?1:0},{id:'tour-swell',label:'Bank a 6.00+ wave in an active shared swell',target:1,unit:'shared result',read:e=>wave(e)&&e.forecastId&&e.waveScore>=6?1:0}],
};
export const CAREER_STAGES:Record<CareerStage,{name:string;next:string;teaches:string;board:BoardId;breaks:readonly string[];height:number;filmPoints:number;brief:string}>={
 local:{name:'Local / Grommet',next:'Complete three goals and deliver your first sponsor part.',teaches:'Pump for speed · transfer rails · read sections',board:'fish',breaks:['local-beach'],height:2.2,filmPoints:200,brief:'Saltwater Shapes: show us you can link a line. Kai has the regional slot; make us reconsider. Deliver 60 seconds with 3 scoring rides.'},
 regional:{name:'Regional Standout',next:'Beat the local, prove rotation and tube control, then deliver your regional part.',teaches:'Variable lines · tube stalls · risk and reward',board:'shortboard',breaks:['jbay','snapper','hts'],height:3,filmPoints:450,brief:'Saltwater Shapes regional team: Kai says your beach clips will not hold up at the point. Prove him wrong in your next part.'},
 challenger:{name:'World Tour Qualifier',next:'Win, commit and recover under priority pressure. Deliver the qualifier part.',teaches:'Wave selection · heavy water · priority under pressure',board:'gun',breaks:['jbay','hts','cloudbreak','teahupoo','desert-point'],height:5,filmPoints:750,brief:'Team manager: a qualifying result needs a film to back it up. The brand wants heavy-water commitment, while Kai is chasing your Tour invitation.'},
 'world-tour':{name:'World Tour',next:'Chase podiums, legendary records and the shared swell. Complete the mastery part.',teaches:'Mastery · personal records · championship results',board:'gun',breaks:['cloudbreak','jbay','snapper','hts','desert-point','teahupoo'],height:5,filmPoints:1000,brief:'Tour contract: deliver the signature part. The brand wants a headline moment before Kai takes the campaign. Your podium and prestige records do the talking.'},
};
export interface SponsorContract {stage:CareerStage;acceptedAtWave:number;dueWave:number;attempt:number;delivered?:{projectId:string;seconds:number;rides:number}}
export interface CultureCareer {version:2;stage:CareerStage;waves:number;bestWave:number;heatWins:number;regionalResults:number;recent:string[];heatResults:string[];completed:string[];catalog:SessionObjective[];sponsors:string[];wardrobe:string;progress:Record<string,number>;careerWaves:number;flowRides:string[];contracts:Partial<Record<CareerStage,SponsorContract>>;legacyStage?:CareerStage}
export const newCultureCareer=():CultureCareer=>({version:2,stage:'local',waves:0,bestWave:0,heatWins:0,regionalResults:0,recent:[],heatResults:[],completed:[],catalog:[],sponsors:[],wardrobe:'salt',progress:{},careerWaves:0,flowRides:[],contracts:{}});
export const CULTURE_KITS=[{id:'salt',name:'Salt / classic',color:0x182d36,board:0xf6efdc},{id:'kelp',name:'Kelp / olive',color:0x546b46,board:0xe6d19b},{id:'sunset',name:'Sunset / rust',color:0xa94f35,board:0xf0c296},{id:'deep',name:'Deepwater / navy',color:0x182852,board:0xa7d8dc}] as const;
export function careerBoards(c:CultureCareer):BoardId[]{return ['fish',...(c.stage!=='local'?['shortboard' as const]:[]),...(CAREER_ORDER.indexOf(c.stage)>=2?['stepup' as const,'gun' as const]:[]),...(c.stage==='world-tour'&&c.flowRides.length>=3?['longboard' as const]:[])];}
export function careerBreakAllowed(c:CultureCareer,id:string){return CAREER_ORDER.slice(0,CAREER_ORDER.indexOf(c.stage)+1).some(t=>CAREER_STAGES[t].breaks.includes(id));}
export const careerHeatUnlocked=(c:CultureCareer)=>CAREER_ORDER.indexOf(c.stage)>=2;
export const careerGoalsDone=(c:CultureCareer)=>TIER_GOALS[c.stage].every(g=>c.completed.includes(g.id));
function promote(c:CultureCareer,unlocked:string[]){if(!careerGoalsDone(c)||!c.contracts[c.stage]?.delivered)return;const i=CAREER_ORDER.indexOf(c.stage);if(i===3)return;c.stage=CAREER_ORDER[i+1];c.sponsors.push(`${CAREER_STAGES[c.stage].name} contract`);unlocked.push(CAREER_STAGES[c.stage].name,`${CAREER_STAGES[c.stage].board} unlocked`);}
export function acceptSponsorBrief(c:CultureCareer):CultureCareer {const old=c.contracts[c.stage];if(old?.delivered||old&&c.careerWaves<=old.dueWave)return c;return {...c,contracts:{...c.contracts,[c.stage]:{stage:c.stage,acceptedAtWave:c.careerWaves,dueWave:c.careerWaves+12,attempt:(old?.attempt??0)+1}}};}
export function deliverSponsorPart(c:CultureCareer,proof:{projectId:string;stage:CareerStage;seconds:number;rides:number;valid:boolean}){
 const contract=c.contracts[c.stage],unlocked:string[]=[];
 if(!proof.valid||proof.stage!==c.stage||!contract||contract.delivered||c.careerWaves>contract.dueWave||!proof.projectId||!Number.isFinite(proof.seconds)||proof.seconds<60||!Number.isInteger(proof.rides)||proof.rides<3)return {career:c,unlocked};
 const p={...c,sponsors:[...c.sponsors],contracts:{...c.contracts,[c.stage]:{...contract,delivered:{projectId:proof.projectId,seconds:proof.seconds,rides:proof.rides}}}};
 unlocked.push('Sponsor part accepted');promote(p,unlocked);return {career:p,unlocked};
}
export function parseObjectiveCatalog(raw:unknown):SessionObjective[]{
 if(!Array.isArray(raw)||raw.length>200)throw Error('Use an array of up to 200 objectives.');const ids=new Set<string>();return raw.map(o=>{
 if(!o||typeof o.id!=='string'||!/^[a-z0-9-]{1,80}$/.test(o.id)||ids.has(o.id)||Object.values(TIER_GOALS).flat().some(g=>g.id===o.id)||typeof o.label!=='string'||o.label.length>180||!o.label.trim()||!['waveScore','tubeTime','rotation','heatPlace','flow','priorityClean'].includes(o.metric)||!Number.isFinite(o.target)||o.target<=0||o.target>100000||o.breakId!==undefined&&typeof o.breakId!=='string'||o.difficulty!==undefined&&typeof o.difficulty!=='string')throw Error('Every objective needs a unique id, label, metric and positive target.');ids.add(o.id);return {id:o.id,label:o.label,metric:o.metric,target:o.target,...(o.breakId?{breakId:o.breakId}:{}),...(o.difficulty?{difficulty:o.difficulty}:{})};});
}
export function recordSurfEvidence(c:CultureCareer,e:SurfEvidence){
 if(!e.eligible||!e.id||c.recent.includes(e.id)||!wave(e)&&c.heatResults.includes(e.id)||![e.waveScore,e.tubeTime,e.rotation,e.flow].every(Number.isFinite))return {career:c,unlocked:[] as string[]};
 const p:CultureCareer={...c,recent:[...c.recent,e.id].slice(-512),heatResults:wave(e)?[...c.heatResults]:[...c.heatResults,e.id],completed:[...c.completed],sponsors:[...c.sponsors],progress:{...c.progress},flowRides:[...c.flowRides]};
 if(wave(e))p.waves++;p.bestWave=Math.max(p.bestWave,Math.min(10,e.waveScore));if(e.kind==='heat'&&e.heatPlace===1)p.heatWins++;const unlocked:string[]=[];
 for(const o of p.catalog){if(p.completed.includes(o.id)||o.breakId&&o.breakId!==e.breakId||o.difficulty&&o.difficulty!==e.difficulty)continue;const value=o.metric==='priorityClean'?Number(e.priorityClean):o.metric==='heatPlace'?(e.kind==='heat'?e.heatPlace??0:0):e[o.metric]??0;if(o.metric==='heatPlace'?value>0&&value<=o.target:value>=o.target){p.completed.push(o.id);unlocked.push(o.label);}}
 if(e.careerSession&&e.stage===c.stage&&careerBreakAllowed(c,e.breakId)){
  if(wave(e))p.careerWaves++;
  for(const g of TIER_GOALS[c.stage]){const value=g.read(e);if(!Number.isFinite(value))continue;p.progress[g.id]=Math.max(p.progress[g.id]??0,Math.min(g.target,Math.max(0,value)));if(p.progress[g.id]>=g.target&&!p.completed.includes(g.id)){p.completed.push(g.id);unlocked.push(g.label);}}
  if(wave(e)&&c.stage==='world-tour'&&e.waveScore>=6&&e.flow>=.7&&p.flowRides.length<3&&!p.flowRides.includes(e.id)){p.flowRides.push(e.id);if(p.flowRides.length===3)unlocked.push('Longboard unlocked');}
  promote(p,unlocked);
 }
 return {career:p,unlocked};
}
export function readCultureCareer(store?:Pick<Storage,'getItem'>):CultureCareer {try{
 const p=JSON.parse(store?.getItem(SURF_CAREER_KEY)??'null');if(!p||![1,2].includes(p.version)||!CAREER_ORDER.includes(p.stage)||![p.waves,p.bestWave,p.heatWins,p.regionalResults].every(n=>Number.isFinite(n)&&n>=0)||!['recent','completed','sponsors'].every(k=>Array.isArray(p[k])&&p[k].every((x:unknown)=>typeof x==='string')))return newCultureCareer();
 const base={...newCultureCareer(),...p,version:2,heatResults:p.heatResults??p.recent.filter((id:string)=>id.startsWith('heat:')),catalog:parseObjectiveCatalog(p.catalog),wardrobe:CULTURE_KITS.some(x=>x.id===p.wardrobe)?p.wardrobe:'salt'} as CultureCareer;
 if(!Array.isArray(base.heatResults)||base.heatResults.some(x=>typeof x!=='string'))return newCultureCareer();
 if(p.version===1){base.progress={};base.contracts={};base.careerWaves=0;base.flowRides=[];base.legacyStage=p.stage;return base;}
 if(!Number.isInteger(base.careerWaves)||base.careerWaves<0||!base.progress||Object.values(base.progress).some(n=>!Number.isFinite(n)||n<0)||!Array.isArray(base.flowRides)||base.flowRides.some(x=>typeof x!=='string')||new Set(base.flowRides).size!==base.flowRides.length||!Array.isArray(base.heatResults)||base.heatResults.some(x=>typeof x!=='string')||!base.contracts)return newCultureCareer();
 for(const [stage,contract] of Object.entries(base.contracts)){if(!CAREER_ORDER.includes(stage as CareerStage)||!contract||contract.stage!==stage||![contract.acceptedAtWave,contract.dueWave,contract.attempt].every(n=>Number.isInteger(n)&&n>=0)||contract.dueWave<contract.acceptedAtWave||contract.delivered&&(!contract.delivered.projectId||!Number.isFinite(contract.delivered.seconds)||contract.delivered.seconds<60||!Number.isInteger(contract.delivered.rides)||contract.delivered.rides<3))return newCultureCareer();}
 return base;
 }catch{return newCultureCareer();}}
export function saveCultureCareer(p:CultureCareer,store?:Pick<Storage,'setItem'>){try{store?.setItem(SURF_CAREER_KEY,JSON.stringify(p));return !!store;}catch{return false;}}
