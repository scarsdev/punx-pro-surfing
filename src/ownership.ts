import {paidPreview} from './paid-preview';
import {BREAK_IDS,BREAK_NAMES,isBreakId} from './break-profile';
import {LADDER_KEY,LADDER_TIERS,TIERS,readLadder,tapeFor,type LadderTier,type LadderVenue} from './career-ladder';
import {readHighScores} from './high-scores';
import {IG_BOOSTS,readSocial} from './social-status';
import {readStatPoints} from './stat-points';
import {SECRET_SURFER_IDS,SELECTED_SURFER_KEY,SURFER_IDS,isSurferId,riderProfile,type RiderId,type SecretSurferId,type SurferId} from './surf-roster';
import {QUIVER,QUIVER_ORDER,isBoardId,type BoardId} from './surf-quiver';
import {CAREER_CIRCUITS,careerKey,readCareer} from './tour-career';
import {readWotd} from './wave-of-the-day';

/**
 * WHAT A PLAYER OWNS: the one place it is decided (user, 24 Nov 2026: "only shortboard is available initially for all
 * users. Only Snapper/ Cloudbreak and Trestles are available locations to new users. Only the 4 surfers on the top line
 * of the screen are available", and "all other locations and boards and surfers can be unlocked as they play through
 * the game or purchaseable seperately if too lazy").
 *
 * - STARTER: what a brand-new save has.
 * - UNLOCK_RULES: how each other board, location and surfer is earned, from progress the game already keeps (the PRO
 *   TOUR's tiers and Goal Tapes, followers, stat points, 2-minute runs, the Wave of the Day).
 * - The save (OWNERSHIP_KEY): what has been earned, what was bought, and what a save from before the locks keeps.
 * - grantPurchase: the one call a store makes. There is NO store yet: requestPurchase is a placeholder.
 * - A dev build's override (?unlocks=all | new | earned | save), kept for the browser until changed.
 *
 * The select screen's places 9 on (the secret surfers) start locked too and are earned last, by the hardest tasks
 * (user, 24 Nov 2026: "surfers 9 to 16 also need to be locked initially and they will be unlocked later on after surfers
 * 5,6,7,8 for doing harder tasks"); their cheat codes still open them (secret-surfers.ts).
 */
export type Venue=LadderVenue;
export type OwnItem=`board:${BoardId}`|`break:${Venue}`|`surfer:${RiderId}`;
export const VENUES:readonly Venue[]=[...BREAK_IDS,'wave-pool'];
export const boardItem=(id:BoardId):OwnItem=>`board:${id}`,breakItem=(id:Venue):OwnItem=>`break:${id}`,surferItem=(id:RiderId):OwnItem=>`surfer:${id}`;
/** Everything that can be owned: the quiver, every location, the roster's eight and the secret surfers after them. */
export const ALL_ITEMS:readonly OwnItem[]=[...QUIVER_ORDER.map(boardItem),...VENUES.map(breakItem),...SURFER_IDS.map(surferItem),...SECRET_SURFER_IDS.map(surferItem)];
export const isOwnItem=(v:unknown):v is OwnItem=>typeof v==='string'&&(ALL_ITEMS as readonly string[]).includes(v);

/** A new save: the shortboard; Snapper, Cloudbreak and Lower Trestles; the select screen's top row of four. */
export const STARTER_BOARDS:readonly BoardId[]=['shortboard'];
export const STARTER_BREAKS:readonly Venue[]=['snapper','cloudbreak','lowers'];
export const STARTER_SURFERS:readonly SurferId[]=SURFER_IDS.slice(0,4);
export const STARTER:readonly OwnItem[]=[...STARTER_BOARDS.map(boardItem),...STARTER_BREAKS.map(breakItem),...STARTER_SURFERS.map(surferItem)];

type Read=Pick<Storage,'getItem'>;
type Store=Read&Partial<Pick<Storage,'setItem'|'removeItem'>>;

// ---------------------------------------------------------------------------------------------------------------------
// Progress the rules read. Careers, followers and stat points are each surfer's own: a rule counts the best of them
// ("with any surfer"), so a location earned with one surfer is the player's whoever they ride.
export interface Progress {
 /** Tiers won by any surfer. */tiersWon:readonly LadderTier[];
 /** Goals done on each venue's Goal Tapes (every tier's tape there), the best surfer's count. */tapeGoals:Partial<Record<Venue,number>>;
 /** The biggest following. */followers:number;
 /** Stat points found, the most by one surfer. */statPoints:number;
 /** Venues with a 2-minute run on the table. */runVenues:readonly string[];
 /** Days a Wave of the Day was ridden. */wotdDays:number;
 /** Goal Tape goals done across the whole PRO TOUR, the best surfer's count. */goalsDone:number;
}
/** A venue's tapes, every tier it is surfed in. */
const venueTapes=(v:Venue)=>LADDER_TIERS.filter(t=>TIERS[t].venues.includes(v)).flatMap(t=>tapeFor(v,t));
export function readProgress(storage:Read|undefined):Progress{
 const ladders=SURFER_IDS.map(id=>readLadder(storage,id)),tapeGoals:Partial<Record<Venue,number>>={};
 for(const v of VENUES){const goals=venueTapes(v);if(goals.length)tapeGoals[v]=Math.max(...ladders.map(l=>goals.filter(g=>l.goals[g.id]?.done).length));}
 const wotd=readWotd(storage).days;
 return {
  tiersWon:LADDER_TIERS.filter(t=>ladders.some(l=>l.won.includes(t))),tapeGoals,
  followers:Math.max(0,...[...SURFER_IDS,...SECRET_SURFER_IDS].map(id=>readSocial(storage,id).followers)),
  statPoints:Math.max(0,...SURFER_IDS.map(id=>readStatPoints(storage,id).found.length)),
  runVenues:Object.entries(readHighScores(storage).runs).filter(([,runs])=>runs.length).map(([id])=>id),
  wotdDays:Object.values(wotd).filter(d=>d.attempts>0).length,
  goalsDone:Math.max(0,...ladders.map(l=>Object.values(l.goals).filter(g=>g.done).length)),
 };
}

// ---------------------------------------------------------------------------------------------------------------------
// The unlock table.
export interface UnlockRule {item:OwnItem;/** How it is earned, as the lock's panel says it. */how:string;/** The count to reach, and how far along the save is. */need:number;have:(p:Progress)=>number}
const tierRule=(item:OwnItem,tier:LadderTier):UnlockRule=>({item,how:`Win the ${TIERS[tier].gate.label} in the PRO TOUR`,need:1,have:p=>p.tiersWon.includes(tier)?1:0});
/** Goals to finish on a PRO TOUR venue's Goal Tape before it opens everywhere else: fewer on the later, harder tapes. */
export const TAPE_GOALS_TO_OWN:Record<LadderTier,number>={grom:3,qs:2,ct:2};
const firstTier=(v:Venue)=>LADDER_TIERS.find(t=>TIERS[t].venues.includes(v));
const tapeRule=(v:Venue):UnlockRule=>{const tier=firstTier(v)!,need=TAPE_GOALS_TO_OWN[tier];
 return {item:breakItem(v),how:`Finish ${need} goals on its Goal Tape in the PRO TOUR (${TIERS[tier].name})`,need,have:p=>p.tapeGoals[v]??0};};
const followerRule=(id:RiderId,need:number):UnlockRule=>({item:surferItem(id),how:`Reach ${need.toLocaleString('en-US')} followers with any surfer`,need,have:p=>p.followers});
/** The secret surfers, in the select screen's order (places 9-15): each harder than the second row's last. */
const secretRule=(id:SecretSurferId,how:string,need:number,have:(p:Progress)=>number):UnlockRule=>({item:surferItem(id),how,need,have});
const SECRET_RULES:readonly UnlockRule[]=[
 secretRule('fantasy-queen','Win the WORLD TITLE in the PRO TOUR',1,p=>p.tiersWon.includes('ct')?1:0),
 secretRule('jackal-princess','Reach 1,000,000 followers with any surfer',1_000_000,p=>p.followers),
 secretRule('crimson-knight','Find 18 stat points with one surfer',18,p=>p.statPoints),
 secretRule('cyber-monk','Ride the WAVE OF THE DAY on 14 different days',14,p=>p.wotdDays),
 secretRule('lizard-king','Post a 2-MINUTE RUN at 16 different locations',16,p=>p.runVenues.length),
 secretRule('varkor-bloomdaw','Finish 40 Goal Tape goals in the PRO TOUR with one surfer',40,p=>p.goalsDone),
 secretRule('akane-shiro','Find all 36 stat points with one surfer',36,p=>p.statPoints),
];
const FREE_SURF_EARNED:readonly Venue[]=['angourie','desert-point','temae','skeleton-bay'];
export const UNLOCK_RULES:readonly UnlockRule[]=[
 // Boards: each tier's own (career-ladder.ts TIERS[tier].reward).
 ...LADDER_TIERS.flatMap(t=>[tierRule(boardItem(TIERS[t].reward),t),...(TIERS[t].extra?[tierRule(boardItem(TIERS[t].extra!),t)]:[])]),
 // Locations on the PRO TOUR: surfed there first (a tour venue is always open in the tour), kept once its tape is begun.
 ...VENUES.filter(v=>!STARTER_BREAKS.includes(v)&&firstTier(v)&&!FREE_SURF_EARNED.includes(v)).map(tapeRule),
 // Locations earned in Free Surf (they are CT stops too since Nov 24 2026, but keep their own feats: their CT tape is all heats).
 {item:'break:angourie',how:'Post a 2-MINUTE RUN at Snapper, Cloudbreak and Lower Trestles',need:3,have:p=>STARTER_BREAKS.filter(v=>p.runVenues.includes(v)).length},
 {item:'break:desert-point',how:'Find 4 stat points with any surfer',need:4,have:p=>p.statPoints},
 {item:'break:temae',how:'Ride the WAVE OF THE DAY on 3 different days',need:3,have:p=>p.wotdDays},
 {item:'break:skeleton-bay',how:'Post a 2-MINUTE RUN at 8 different locations',need:8,have:p=>p.runVenues.length},
 // Surfers: the select screen's second row joins as the following grows (social-status.ts' titles).
 followerRule('dazza-muldoon',1_000),followerRule('gaz-feral',10_000),followerRule('earl-tibbs',100_000),followerRule('bluey-finnegan',500_000),
 // Places 9 on, after them: the hardest tasks in the game (each also has its cheat code, secret-surfers.ts).
 ...SECRET_RULES,
];
export const unlockRule=(item:OwnItem)=>UNLOCK_RULES.find(r=>r.item===item);

// ---------------------------------------------------------------------------------------------------------------------
// The save.
export const OWNERSHIP_KEY='punx-ownership-v1';
export interface OwnershipSave {v:1;
 /** Earned by play (the rules above, or a tier's board handed over as its gate is won). */earned:OwnItem[];
 /** Owned by purchase (grantPurchase). */bought:OwnItem[];
 /** What a save from before the locks had used or earned: kept. */kept:OwnItem[]}
const DEV:boolean=(import.meta as unknown as {env?:{DEV?:boolean}}).env?.DEV===true;
/** The boards earned before this file kept them (board-unlocks.ts' old key). */
const LEGACY_BOARDS_KEY='breakwater-board-unlocks-v1';
const json=(storage:Read|undefined,key:string):unknown=>{try{return JSON.parse(storage?.getItem(key)??'null');}catch{return null;}};
/**
 * What a save from before the locks keeps (run once, when the save has no ownership record yet): every board it had
 * earned, every surfer it had played, and every location it shows a trace of (a 2-minute run, a stat point or IG boost
 * found there, a goal moved on its tape, a tour event). A save with no progress at all keeps nothing: it is new.
 * `dev`: a dev build had everything open, so a dev save with any progress keeps everything.
 */
export function keptFromBefore(storage:Read|undefined,dev=DEV):OwnItem[]{
 const kept=new Set<OwnItem>();
 const boards=json(storage,LEGACY_BOARDS_KEY);if(Array.isArray(boards))for(const b of boards)if(isBoardId(b))kept.add(boardItem(b));
 const picked=(()=>{try{return storage?.getItem(SELECTED_SURFER_KEY);}catch{return null;}})();if(isSurferId(picked))kept.add(surferItem(picked));
 const venue=(v:unknown)=>{if(v==='wave-pool'||isBreakId(v))kept.add(breakItem(v as Venue));};
 for(const id of SURFER_IDS){
  const ladder=readLadder(storage,id),stats=readStatPoints(storage,id),social=readSocial(storage,id);
  const careers=CAREER_CIRCUITS.map(c=>{try{return storage?.getItem(careerKey(id,c))?readCareer(storage as Pick<Storage,'getItem'|'setItem'>,id,c).career:undefined;}catch{return undefined;}});
  let played=!!(()=>{try{return storage?.getItem(LADDER_KEY(id));}catch{return null;}})()||stats.found.length>0||social.followers>0||careers.some(Boolean);
  for(const v of VENUES)if(venueTapes(v).some(g=>(ladder.goals[g.id]?.value??0)>0))venue(v);
  for(const found of stats.found)venue(found.split(':')[0]);
  for(const b of social.boosts)venue(IG_BOOSTS.find(x=>x.id===b)?.venue);
  for(const c of careers)for(const e of c?.events??[]){venue(e.breakId);played=true;}
  if(played)kept.add(surferItem(id));
 }
 for(const [id,runs] of Object.entries(readHighScores(storage).runs))if(runs.length)venue(id);
 const progress=kept.size>0||Object.keys(readWotd(storage).days).length>0;
 return dev&&progress?[...ALL_ITEMS]:[...kept];
}
const clean=(list:unknown):OwnItem[]=>[...new Set(Array.isArray(list)?list.filter(isOwnItem):[])];
/** The ownership record; a save without one is given it here (keptFromBefore), once. */
export function readOwnership(storage:Store|undefined,dev=DEV):OwnershipSave{
 const raw=json(storage,OWNERSHIP_KEY) as Partial<OwnershipSave>|null;
 if(raw&&typeof raw==='object'&&raw.v===1)return {v:1,earned:clean(raw.earned),bought:clean(raw.bought),kept:clean(raw.kept)};
 const save:OwnershipSave={v:1,earned:[],bought:[],kept:storage?keptFromBefore(storage,dev):[]};
 writeOwnership(storage,save);
 return save;
}
function writeOwnership(storage:Store|undefined,save:OwnershipSave){try{storage?.setItem?.(OWNERSHIP_KEY,JSON.stringify(save));return !!storage?.setItem;}catch{return false;}}

// ---------------------------------------------------------------------------------------------------------------------
// The dev override (?unlocks=): never in a production build.
/** all: everything open. new: as a brand-new player (the starter set alone; nothing is written). earned: as the rules
 * alone give this save (what it kept from before the locks is left out). */
export type UnlockOverride='all'|'new'|'earned';
export const OVERRIDE_KEY='punx-unlocks-override';
const isOverride=(v:unknown):v is UnlockOverride=>v==='all'||v==='new'||v==='earned';
/** ?unlocks=all|new|earned sets it for this browser until changed; any other value (?unlocks=save) clears it. */
export function applyOverrideQuery(storage:Store|undefined,query:URLSearchParams,dev=DEV){
 const v=query.get('unlocks');if(!dev||v===null)return;
 try{if(isOverride(v))storage?.setItem?.(OVERRIDE_KEY,v);else storage?.removeItem?.(OVERRIDE_KEY);}catch{/* this visit only */}
}
export function readOverride(storage:Read|undefined,dev=DEV):UnlockOverride|undefined{
 if(!dev)return undefined;
 // (Playing as a paid user on the dev server, paid-preview.ts: a buyer's first day, unless ?unlocks= was asked for
 // since: the user, Nov 25 2026, "unlocks all still shows locations as locked" with paid preview on.)
 try{const v=storage?.getItem(OVERRIDE_KEY);if(isOverride(v))return v;}catch{/* the view below */}
 return paidPreview()?'new':undefined;
}
try{if(typeof localStorage!=='undefined'&&typeof location!=='undefined')applyOverrideQuery(localStorage,new URLSearchParams(location.search));}catch{/* no storage: the save's own view */}

// ---------------------------------------------------------------------------------------------------------------------
// What is owned.
/** Everything the player can use: the starter set, what was earned, bought, and kept from before the locks. */
export function ownedItems(storage:Store|undefined,override:UnlockOverride|undefined=readOverride(storage)):ReadonlySet<OwnItem>{
 if(override==='all')return new Set(ALL_ITEMS);
 if(override==='new')return new Set(STARTER);
 const save=readOwnership(storage);
 return new Set([...STARTER,...save.earned,...save.bought,...(override==='earned'?[]:save.kept)]);
}
export const owns=(storage:Store|undefined,item:OwnItem,override?:UnlockOverride)=>ownedItems(storage,override??readOverride(storage)).has(item);
const of=<T extends string>(storage:Store|undefined,kind:string,override?:UnlockOverride)=>new Set([...ownedItems(storage,override??readOverride(storage))].filter(i=>i.startsWith(kind+':')).map(i=>i.slice(kind.length+1) as T));
export const ownedBoards=(storage:Store|undefined,override?:UnlockOverride):ReadonlySet<BoardId>=>of<BoardId>(storage,'board',override);
export const ownedBreaks=(storage:Store|undefined,override?:UnlockOverride):ReadonlySet<Venue>=>of<Venue>(storage,'break',override);
export const ownedSurfers=(storage:Store|undefined,override?:UnlockOverride):ReadonlySet<RiderId>=>of<RiderId>(storage,'surfer',override);

// Unlocks the player has not been shown yet (unlock-celebration.ts): everything newly earned or bought waits here until
// its celebration has been seen, so one earned in the surf is still celebrated on the next menu, and after a reload.
export const UNSEEN_KEY='punx-unlocks-unseen-v1';
export const unseenUnlocks=(storage:Read|undefined):OwnItem[]=>clean(json(storage,UNSEEN_KEY));
function noteUnseen(storage:Store|undefined,items:readonly OwnItem[]){
 if(!items.length)return;try{storage?.setItem?.(UNSEEN_KEY,JSON.stringify([...new Set([...unseenUnlocks(storage),...items])]));}catch{/* shown this visit only */}
}
/** The unlocks waiting to be celebrated, handed over once. */
export function takeUnseenUnlocks(storage:Store|undefined):OwnItem[]{
 const waiting=unseenUnlocks(storage);if(waiting.length)try{storage?.removeItem?.(UNSEEN_KEY);}catch{/* shown again next time */}
 return waiting;
}
/** Earned by play: kept from now on. True the first time. */
export function grantEarned(storage:Store|undefined,item:OwnItem){
 const save=readOwnership(storage);if(save.earned.includes(item))return false;
 save.earned.push(item);writeOwnership(storage,save);
 if(!STARTER.includes(item)&&!save.bought.includes(item)&&!save.kept.includes(item))noteUnseen(storage,[item]);
 return true;
}
/** Every rule the save's progress now meets is earned and kept (call when a menu opens and when a session ends).
 * Returns what was newly earned, for a notice. */
export function syncOwnership(storage:Store|undefined,progress:Progress=readProgress(storage)):OwnItem[]{
 const save=readOwnership(storage),had=new Set<OwnItem>([...STARTER,...save.earned]);
 const fresh=UNLOCK_RULES.filter(r=>!had.has(r.item)&&r.have(progress)>=r.need).map(r=>r.item);
 if(fresh.length){save.earned.push(...fresh);writeOwnership(storage,save);}
 // (Something already bought or kept is recorded as earned, but is no news to the player.)
 const news=fresh.filter(i=>!save.bought.includes(i)&&!save.kept.includes(i));
 noteUnseen(storage,news);return news;
}

// ---------------------------------------------------------------------------------------------------------------------
// Buying. THE ENTITLEMENT SIDE ONLY: there is no store, no price and no account in the game yet.
/**
 * STORE HOOK. The one function a store integration calls, after it has verified a purchase (or restored one): the item
 * is owned from now on. Nothing else in the game needs to know how it was paid for.
 */
export function grantPurchase(storage:Store|undefined,item:OwnItem){
 if(!isOwnItem(item))return false;
 const save=readOwnership(storage);if(save.bought.includes(item))return false;
 const news=!STARTER.includes(item)&&!save.earned.includes(item)&&!save.kept.includes(item);
 save.bought.push(item);const kept=writeOwnership(storage,save);if(kept&&news)noteUnseen(storage,[item]);return kept;
}
/** STORE HOOK. A purchase refunded or revoked: no longer owned by purchase (still owned if it was also earned). */
export function revokePurchase(storage:Store|undefined,item:OwnItem){
 const save=readOwnership(storage);if(!save.bought.includes(item))return false;
 save.bought=save.bought.filter(i=>i!==item);return writeOwnership(storage,save);
}
export const boughtItems=(storage:Store|undefined):readonly OwnItem[]=>readOwnership(storage).bought;
/** PLACEHOLDER: no store is connected. */
export const STORE_CONNECTED=false;
export const BUY_LABEL='OR BUY IT';
export const BUY_PLACEHOLDER='STORE NOT OPEN YET · PLACEHOLDER';
/**
 * PLACEHOLDER BUY ACTION. A real store goes here: show the item's price, take the payment with the platform's own
 * purchase flow, verify the receipt, then call grantPurchase. Until then nothing is charged and nothing is granted.
 */
export function requestPurchase(item:OwnItem):{status:'no-store';item:OwnItem;message:string}{
 return {status:'no-store',item,message:BUY_PLACEHOLDER};
}

// ---------------------------------------------------------------------------------------------------------------------
// What a lock's panel says.
export function itemName(item:OwnItem):string{
 const [kind,id]=[item.slice(0,item.indexOf(':')),item.slice(item.indexOf(':')+1)];
 return kind==='board'?QUIVER[id as BoardId].name:kind==='surfer'?riderProfile(id).name:id==='wave-pool'?'Wave Pool':BREAK_NAMES[id as keyof typeof BREAK_NAMES].split(' · ')[0];
}
export const NO_PROGRESS:Progress={tiersWon:[],tapeGoals:{},followers:0,statPoints:0,runVenues:[],wotdDays:0,goalsDone:0};
/** What an unlock is, for its celebration: its kind, and what the player can now do with it. */
export function unlockSummary(item:OwnItem):{kind:'board'|'break'|'surfer';label:string;name:string;now:string;about:string}{
 const kind=item.slice(0,item.indexOf(':')) as 'board'|'break'|'surfer',id=item.slice(item.indexOf(':')+1),name=itemName(item);
 if(kind==='board')return {kind,label:'NEW BOARD',name,now:'In your quiver: choose it on the board select, in Free Surf and the PRO TOUR.',about:QUIVER[id as BoardId].description};
 if(kind==='surfer'){const s=riderProfile(id);return {kind,label:s.secret?'SECRET SURFER':'NEW SURFER',name,now:s.secret?'On the select screen from now on: ride in Free Surf, the 2-MINUTE RUN and THE NOMINATOR.':'On the select screen from now on, in every mode, with a career, stat points and following of their own.',about:s.subtitle};}
 return {kind,label:'NEW LOCATION',name,now:id==='wave-pool'?'Open in FREE SURF, the 2-MINUTE RUN and THE NOMINATOR.':'Open in FREE SURF, the 2-MINUTE RUN and THE NOMINATOR, and surfable when it is the WAVE OF THE DAY.',about:id==='wave-pool'?'California':BREAK_NAMES[id as keyof typeof BREAK_NAMES].split(' · ')[1]??''};
}
export interface LockInfo {item:OwnItem;owned:boolean;/** How it is earned (none: nothing earns it). */how:string;have:number;need:number;/** "2 / 3", for a rule that counts. */progress:string}
export function lockInfo(storage:Store|undefined,item:OwnItem,progress?:Progress,override?:UnlockOverride):LockInfo{
 const view=override??readOverride(storage),rule=unlockRule(item),owned=owns(storage,item,view);
 if(!rule||owned)return {item,owned,how:rule?.how??'',have:rule?.need??0,need:rule?.need??0,progress:''};
 // (A new player's view starts every count at nothing.)
 const have=Math.min(rule.need,rule.have(progress??(view==='new'?NO_PROGRESS:readProgress(storage))));
 return {item,owned,how:rule.how,have,need:rule.need,progress:rule.need>1?`${have.toLocaleString('en-US')} / ${rule.need.toLocaleString('en-US')}`:''};
}

// ---------------------------------------------------------------------------------------------------------------------
/**
 * Whether the stage may load a location. A dev build always may (every ?break= address keeps working). In a player's
 * build, Free Surf (and its 2-minute run and Nominator) needs the location owned, and so does the Wave of the Day
 * (user, 24 Nov 2026: "wave if the day can only use currently unlocked locations, if it using another location the user
 * cannot particpate until they reach that level"); the PRO TOUR's sessions and heats play wherever they are held:
 * surfing a tour venue is how it is earned.
 */
export function stageBreakAllowed(o:{dev:boolean;freeSurf:boolean;tourSession:boolean;owned:boolean}){
 return o.dev||!o.freeSurf||o.tourSession||o.owned;
}
