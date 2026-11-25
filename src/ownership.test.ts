import {test} from 'node:test';
import assert from 'node:assert/strict';
import {UNSEEN_KEY,takeUnseenUnlocks,unlockSummary,unseenUnlocks,ALL_ITEMS,OVERRIDE_KEY,OWNERSHIP_KEY,STARTER,STARTER_BREAKS,TAPE_GOALS_TO_OWN,UNLOCK_RULES,VENUES,applyOverrideQuery,boughtItems,grantEarned,grantPurchase,itemName,keptFromBefore,lockInfo,ownedBoards,ownedBreaks,ownedItems,ownedSurfers,owns,readOverride,readOwnership,readProgress,requestPurchase,revokePurchase,stageBreakAllowed,syncOwnership,unlockRule,type OwnItem,type Progress} from './ownership';
import {LADDER_KEY,LADDER_TIERS,TIERS,newLadder,tapeFor,type LadderTier,type LadderVenue} from './career-ladder';
import {HIGH_SCORES_KEY} from './high-scores';
import {SOCIAL_KEY} from './social-status';
import {STAT_POINTS_KEY} from './stat-points';
import {SECRET_SURFER_IDS,SELECTED_SURFER_KEY,SURFER_IDS,SURFERS,type SurferId} from './surf-roster';
import {UNLOCKS_KEY,unlockedSecretSurfers} from './secret-surfers';
import {TOTAL_PICKUPS} from './stat-points';
import {QUIVER_ORDER} from './surf-quiver';
import {WOTD_STORAGE} from './wave-of-the-day';
import {unlockBoard,unlockedBoards} from './board-unlocks';

// (User, 24 Nov 2026: "only shortboard is available initially for all users. Only Snapper/ Cloudbreak and Trestles are
// available locations to new users. Only the 4 surfers on the top line of the screen are available", everything else
// "unlocked as they play through the game or purchaseable seperately".)
const store=(init:Record<string,string>={})=>{const m=new Map(Object.entries(init));return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);},removeItem:(k:string)=>{m.delete(k);},m};};
/** A save made since the locks (its ownership record already there), so progress in it is earned, not kept. */
const since={[OWNERSHIP_KEY]:JSON.stringify({v:1,earned:[],bought:[],kept:[]})};
const nothing:Progress={tiersWon:[],tapeGoals:{},followers:0,statPoints:0,runVenues:[],wotdDays:0,goalsDone:0};
/** A surfer's ladder save with tiers won and goals done at a venue. */
const ladderSave=(id:SurferId,won:LadderTier[],done:[LadderVenue,LadderTier,number][]=[])=>{
 const l=newLadder(id);l.won=won;for(const [v,t,n] of done)for(const g of tapeFor(v,t).slice(0,n))l.goals[g.id]={value:g.target,done:true};
 return {[LADDER_KEY(id)]:JSON.stringify(l)};
};
const runs=(...ids:string[])=>({[HIGH_SCORES_KEY]:JSON.stringify({version:1,runs:Object.fromEntries(ids.map(id=>[id,[{breakId:id,score:1000,bestWave:600,waves:[600,400],combo:false,at:'2026-11-01T00:00:00.000Z',rule:'best-two'}]]))})});

test('a new save starts with the shortboard, Snapper, Cloudbreak and Lower Trestles, and the top row of four surfers',()=>{
 const s=store();
 assert.deepEqual([...ownedBoards(s)],['shortboard']);
 assert.deepEqual([...ownedBreaks(s)].sort(),['cloudbreak','lowers','snapper']);
 assert.deepEqual([...ownedSurfers(s)],['cletus-rawlins','spike-dooley','tico-navalha','makoa-grimes']);
 assert.deepEqual(SURFERS.slice(0,4).map(x=>x.name),['Cletus Rawlins','Spike Dooley','Tico Navalha','Makoa Grimes'],'the select grid is four across: its first row');
 assert.equal(ownedItems(s).size,STARTER.length);
 assert.equal(ALL_ITEMS.length,QUIVER_ORDER.length+VENUES.length+SURFER_IDS.length+SECRET_SURFER_IDS.length);
 assert.deepEqual(readOwnership(s),{v:1,earned:[],bought:[],kept:[]},'and the save says so from then on');
 assert.ok(s.m.has(OWNERSHIP_KEY));
});
test('everything outside the starter set has exactly one way to be earned, and nothing in it needs one',()=>{
 const locked=ALL_ITEMS.filter(i=>!STARTER.includes(i));
 assert.deepEqual(UNLOCK_RULES.map(r=>r.item).sort(),[...locked].sort());
 for(const r of UNLOCK_RULES){assert.ok(r.how.length>8&&r.need>=1,r.item);assert.equal(r.have(nothing),0,`${r.item} starts at nothing`);}
});
test('boards are the tiers\' own: fish for the GROM SERIES, the gun and the step-up for the QS, then the longboard for the world title',()=>{
 assert.deepEqual(LADDER_TIERS.map(t=>TIERS[t].reward),['fish','gun','longboard']);assert.equal(TIERS.qs.extra,'stepup');
 assert.deepEqual(UNLOCK_RULES.filter(r=>r.item.startsWith('board:')).map(r=>r.item),LADDER_TIERS.flatMap(t=>[TIERS[t].reward,...(TIERS[t].extra?[TIERS[t].extra!]:[])]).map(b=>`board:${b}`),'one rule a board, from each tier\'s reward and extra');
 const s=store(ladderSave('tico-navalha',['grom']));
 assert.deepEqual(syncOwnership(s).filter(i=>i.startsWith('board:')),['board:fish']);
 assert.deepEqual([...ownedBoards(s)].sort(),['fish','shortboard']);
 const qs=store(ladderSave('tico-navalha',['grom','qs']));
 assert.deepEqual(syncOwnership(qs).filter(i=>i.startsWith('board:')).sort(),['board:fish','board:gun','board:stepup']);
 assert.deepEqual([...ownedBoards(qs)].sort(),['fish','gun','shortboard','stepup']);
 const ct=store(ladderSave('tico-navalha',['grom','qs','ct']));syncOwnership(ct);
 assert.deepEqual([...ownedBoards(ct)].sort(),[...QUIVER_ORDER].sort(),'the whole quiver once the world title is won');
 assert.match(unlockRule('board:fish')!.how,/GROM SERIES/);assert.match(unlockRule('board:gun')!.how,/QS SERIES/);assert.match(unlockRule('board:stepup')!.how,/QS SERIES/);assert.match(unlockRule('board:longboard')!.how,/WORLD TITLE/);
});
test('a PRO TOUR location is earned by finishing goals on its Goal Tape, with any surfer',()=>{
 const need=TAPE_GOALS_TO_OWN.grom,FREE_SURF:readonly string[]=['angourie','desert-point','temae','skeleton-bay'];
 const short=store({...since,...ladderSave('spike-dooley',[],[['duranbah','grom',need-1]])});
 assert.deepEqual(syncOwnership(short),[]);assert.equal(owns(short,'break:duranbah'),false);
 assert.deepEqual(lockInfo(short,'break:duranbah'),{item:'break:duranbah',owned:false,how:unlockRule('break:duranbah')!.how,have:need-1,need,progress:`${need-1} / ${need}`});
 const done=store({...since,...ladderSave('spike-dooley',[],[['duranbah','grom',need],['wave-pool','grom',need]])});
 assert.deepEqual(syncOwnership(done).sort(),['break:duranbah','break:wave-pool']);
 assert.ok(owns(done,'break:duranbah')&&owns(done,'break:wave-pool'));
 // Every tour venue outside the starter set has a tape long enough to earn it on.
 for(const v of VENUES.filter(v=>!STARTER_BREAKS.includes(v))){
  const rule=unlockRule(`break:${v}`)!,tier=LADDER_TIERS.find(t=>TIERS[t].venues.includes(v));
  assert.ok(tier,`${v} is on the PRO TOUR`);
  // (Angourie, Desert Point, Temae and Skeleton Bay are CT stops that keep their Free Surf feats.)
  if(FREE_SURF.includes(v)){assert.doesNotMatch(rule.how,/Goal Tape/,v);continue;}
  assert.match(rule.how,/Goal Tape/,v);assert.equal(rule.need,TAPE_GOALS_TO_OWN[tier!],v);
  assert.ok(tapeFor(v,tier).length>=rule.need,`${v}'s tape has ${rule.need} goals`);
 }
 // The old RIPPER stops are the QS's.
 for(const v of ['jbay','macaronis'] as const)assert.match(unlockRule(`break:${v}`)!.how,/\(QS\)/,v);
 // A CT stop: its CT tape.
 const ct=store({...since,...ladderSave('cletus-rawlins',['grom','qs'],[['pipeline','ct',TAPE_GOALS_TO_OWN.ct]])});
 assert.ok(syncOwnership(ct).includes('break:pipeline'));
});
test('Angourie, Desert Point, Temae and Skeleton Bay keep their Free Surf feats: runs, stat points and the Wave of the Day',()=>{
 for(const v of ['angourie','desert-point','temae','skeleton-bay'])assert.equal(UNLOCK_RULES.filter(r=>r.item===`break:${v}`).length,1,`${v}: one rule`);
 const p=(more:Partial<Progress>)=>({...nothing,...more});
 const met=(item:OwnItem,progress:Progress)=>{const r=unlockRule(item)!;return r.have(progress)>=r.need;};
 assert.equal(met('break:angourie',p({runVenues:['snapper','cloudbreak']})),false);
 assert.equal(met('break:angourie',p({runVenues:['snapper','cloudbreak','lowers']})),true);
 assert.equal(met('break:desert-point',p({statPoints:3})),false);assert.equal(met('break:desert-point',p({statPoints:4})),true);
 assert.equal(met('break:temae',p({wotdDays:2})),false);assert.equal(met('break:temae',p({wotdDays:3})),true);
 assert.equal(met('break:skeleton-bay',p({runVenues:['a','b','c','d','e','f','g']})),false);assert.equal(met('break:skeleton-bay',p({runVenues:['a','b','c','d','e','f','g','h']})),true);
 // Read from the saves themselves.
 const s=store({...runs('snapper','cloudbreak','lowers'),
  [STAT_POINTS_KEY]:JSON.stringify({'makoa-grimes':{found:['snapper:1','snapper:2','lowers:1','cloudbreak:2'],spent:{}}}),
  [WOTD_STORAGE]:JSON.stringify({v:1,days:{20770:{breakId:'pipeline',attempts:2},20771:{breakId:'nias',attempts:1},20772:{breakId:'jbay',attempts:4}}})});
 const progress=readProgress(s);
 assert.deepEqual([...progress.runVenues].sort(),['cloudbreak','lowers','snapper']);assert.equal(progress.statPoints,4);assert.equal(progress.wotdDays,3);
 // (The run, stat points and days above were all made at starter breaks or on the day's wave: no location is kept.)
 s.setItem(OWNERSHIP_KEY,JSON.stringify({v:1,earned:[],bought:[],kept:[]}));
 assert.deepEqual(syncOwnership(s).sort(),['break:angourie','break:desert-point','break:temae']);
});
test('the second row of surfers joins as the following grows',()=>{
 const followers=(n:number)=>store({[OWNERSHIP_KEY]:JSON.stringify({v:1,earned:[],bought:[],kept:[]}),[SOCIAL_KEY]:JSON.stringify({'cletus-rawlins':{followers:n,boosts:[]}})});
 assert.deepEqual(syncOwnership(followers(999)),[]);
 assert.deepEqual(syncOwnership(followers(1_000)),['surfer:dazza-muldoon']);
 assert.deepEqual(syncOwnership(followers(10_000)),['surfer:dazza-muldoon','surfer:gaz-feral']);
 assert.deepEqual(syncOwnership(followers(100_000)),['surfer:dazza-muldoon','surfer:gaz-feral','surfer:earl-tibbs']);
 assert.equal(syncOwnership(followers(500_000)).length,4);
 assert.deepEqual(syncOwnership(followers(1_000_000)).at(-1),'surfer:jackal-princess');
 const s=followers(4_200);syncOwnership(s);
 assert.equal(lockInfo(s,'surfer:gaz-feral').progress,'4,200 / 10,000');assert.equal(lockInfo(s,'surfer:dazza-muldoon').owned,true);
});
test('what is earned stays earned after a reload, even if the progress behind it is lost',()=>{
 const s=store(ladderSave('tico-navalha',['grom']));
 assert.deepEqual(syncOwnership(s),['board:fish']);
 assert.deepEqual(syncOwnership(s),[],'no news the second time');
 const reloaded=store({[OWNERSHIP_KEY]:s.m.get(OWNERSHIP_KEY)!});
 assert.ok(owns(reloaded,'board:fish'));assert.deepEqual(readOwnership(reloaded).earned,['board:fish']);
 // The tier's board as it is handed over at the gate (board-unlocks.ts) goes to the same place.
 unlockBoard(reloaded,'gun');assert.deepEqual([...unlockedBoards(reloaded)].sort(),['fish','gun','shortboard']);
 assert.equal(grantEarned(reloaded,'board:gun'),false);
 assert.deepEqual(readOwnership(store({[OWNERSHIP_KEY]:'{"v":1,"earned":["board:fish","board:surfmat",7],"bought":"x"}'})),{v:1,earned:['board:fish'],bought:[],kept:[]},'junk ignored');
});
test('a purchase is its own flag: granted by the store hook, kept, and taken back on a refund',()=>{
 const s=store();
 assert.deepEqual(requestPurchase('break:pipeline'),{status:'no-store',item:'break:pipeline',message:'STORE NOT OPEN YET · PLACEHOLDER'},'no store: the buy button charges and grants nothing');
 assert.equal(owns(s,'break:pipeline'),false);
 assert.equal(grantPurchase(s,'break:pipeline'),true);assert.equal(grantPurchase(s,'break:pipeline'),false);
 assert.equal(grantPurchase(s,'break:atlantis' as OwnItem),false);
 assert.ok(owns(s,'break:pipeline'));assert.deepEqual(boughtItems(s),['break:pipeline']);assert.deepEqual(readOwnership(s).earned,[]);
 assert.ok(owns(store({[OWNERSHIP_KEY]:s.m.get(OWNERSHIP_KEY)!}),'break:pipeline'),'after a reload');
 assert.equal(lockInfo(s,'break:pipeline').owned,true);
 // Bought, then earned as well: earning it is no news, and a refund leaves it earned.
 const both=store({...ladderSave('tico-navalha',['grom']),[OWNERSHIP_KEY]:JSON.stringify({v:1,earned:[],bought:['board:fish'],kept:[]})});
 assert.deepEqual(syncOwnership(both),[]);assert.equal(revokePurchase(both,'board:fish'),true);assert.ok(owns(both,'board:fish'));
 assert.equal(revokePurchase(s,'break:pipeline'),true);assert.equal(owns(s,'break:pipeline'),false);
});
test('a save from before the locks keeps what it had used or earned; one with no progress is new',()=>{
 assert.deepEqual(keptFromBefore(store()),[]);
 const old=store({
  'breakwater-board-unlocks-v1':JSON.stringify(['fish','surfmat']),[SELECTED_SURFER_KEY]:'gaz-feral',
  ...ladderSave('earl-tibbs',['grom'],[['jbay','qs',1]]),...runs('pipeline','wave-pool'),
  [STAT_POINTS_KEY]:JSON.stringify({'earl-tibbs':{found:['nias:1'],spent:{}}}),
  [SOCIAL_KEY]:JSON.stringify({'bluey-finnegan':{followers:12,boosts:[]}}),
 });
 assert.deepEqual(keptFromBefore(old).sort(),['board:fish','break:jbay','break:nias','break:pipeline','break:wave-pool','surfer:bluey-finnegan','surfer:earl-tibbs','surfer:gaz-feral']);
 assert.ok(owns(old,'break:pipeline')&&owns(old,'surfer:gaz-feral')&&owns(old,'board:fish'));
 assert.equal(owns(old,'break:teahupoo'),false,'never surfed: locked like anyone\'s');
 assert.equal(owns(old,'surfer:dazza-muldoon'),false);
 // Once: what is kept is decided when the record is first made, not again.
 old.m.delete(HIGH_SCORES_KEY);assert.ok(owns(old,'break:pipeline'));
 // A dev build had everything open: its saves keep everything; a dev browser with no progress is still new.
 assert.equal(keptFromBefore(store(runs('snapper')),true).length,ALL_ITEMS.length);
 assert.deepEqual(keptFromBefore(store(),true),[]);
});
test('the dev override opens everything, or shows a new player\'s locks, without touching the save; never in a player\'s build',()=>{
 const s=store({[OWNERSHIP_KEY]:JSON.stringify({v:1,earned:['board:fish'],bought:['break:nias'],kept:['break:pipeline']})}),before=s.m.get(OWNERSHIP_KEY);
 applyOverrideQuery(s,new URLSearchParams('unlocks=all'),true);
 assert.equal(readOverride(s,true),'all');assert.equal(readOverride(s,false),undefined,'a player\'s build ignores it');
 assert.equal(ownedItems(s,readOverride(s,true)).size,ALL_ITEMS.length);
 applyOverrideQuery(s,new URLSearchParams('break=pipeline'),true);assert.equal(readOverride(s,true),'all','kept until changed');
 applyOverrideQuery(s,new URLSearchParams('unlocks=new'),true);
 assert.deepEqual([...ownedItems(s,readOverride(s,true))].sort(),[...STARTER].sort());
 applyOverrideQuery(s,new URLSearchParams('unlocks=earned'),true);
 assert.deepEqual([...ownedItems(s,readOverride(s,true))].sort(),[...STARTER,'board:fish','break:nias'].sort(),'what it kept from before is left out');
 applyOverrideQuery(s,new URLSearchParams('unlocks=save'),true);assert.equal(s.m.has(OVERRIDE_KEY),false);
 assert.ok(owns(s,'break:pipeline'));assert.equal(s.m.get(OWNERSHIP_KEY),before);
 applyOverrideQuery(s,new URLSearchParams('unlocks=all'),false);assert.equal(s.m.has(OVERRIDE_KEY),false);
});
test('the tour plays wherever it is held; Free Surf and the Wave of the Day need the location owned',()=>{
 const o={dev:false,freeSurf:true,tourSession:false,owned:false};
 assert.equal(stageBreakAllowed(o),false);
 assert.equal(stageBreakAllowed({...o,owned:true}),true);
 assert.equal(stageBreakAllowed({...o,tourSession:true}),true,'a Goal Tape session or showdown at a locked venue');
 assert.equal(stageBreakAllowed({...o,freeSurf:false}),true,'a tour heat');
 // (The Wave of the Day is a Free Surf session at the day's break: locked there, it waits until the break is earned.)
 assert.equal(stageBreakAllowed({...o,dev:true}),true,'every dev address keeps working');
 // The shortboard is always there to ride, whatever a mode's swell asks for.
 assert.ok(ownedBoards(store()).has('shortboard'));
});
test('a lock\'s panel names the item and how it is earned',()=>{
 assert.equal(itemName('break:lowers'),'Lower Trestles');assert.equal(itemName('break:wave-pool'),'Wave Pool');assert.equal(itemName('surfer:gaz-feral'),'Gaz Feral');assert.ok(itemName('board:gun').length>2);
 const s=store();
 assert.deepEqual(lockInfo(s,'board:fish'),{item:'board:fish',owned:false,how:'Win the GROM SERIES in the PRO TOUR',have:0,need:1,progress:''});
 assert.equal(lockInfo(s,'break:snapper').owned,true);
 assert.equal(lockInfo(s,'break:temae').progress,'0 / 3');
});
test('places 9 on (the secret surfers) start locked and are earned after the second row, by harder tasks; their cheats still work',()=>{
 const s=store({...since});
 assert.deepEqual(unlockedSecretSurfers(s,false),[]);
 for(const id of SECRET_SURFER_IDS){assert.equal(owns(s,`surfer:${id}`),false,id);assert.ok(unlockRule(`surfer:${id}`),id);}
 // Harder than the second row's last (500,000 followers): a world title, a million followers, most of the game's pickups.
 const hard:Progress={tiersWon:['grom','qs'],tapeGoals:{},followers:500_000,statPoints:17,runVenues:Array.from({length:15},(_,i)=>`b${i}`),wotdDays:13,goalsDone:39};
 for(const id of SECRET_SURFER_IDS){const r=unlockRule(`surfer:${id}`)!;assert.ok(r.have(hard)<r.need,`${id} is not earned yet`);}
 assert.ok(unlockRule('surfer:akane-shiro')!.need<=TOTAL_PICKUPS&&unlockRule('surfer:lizard-king')!.need<=VENUES.length);
 const all=new Set(LADDER_TIERS.flatMap(t=>TIERS[t].venues.flatMap(v=>tapeFor(v,t).map(g=>g.id))));
 assert.ok(unlockRule('surfer:varkor-bloomdaw')!.need<=all.size,'there are that many goals');
 // Earned: she rides. Bought: the same. By cheat: as before.
 const won=store({...since,...ladderSave('tico-navalha',['grom','qs','ct'])});
 assert.ok(syncOwnership(won).includes('surfer:fantasy-queen'));assert.deepEqual(unlockedSecretSurfers(won,false),['fantasy-queen']);
 grantPurchase(s,'surfer:cyber-monk');assert.deepEqual(unlockedSecretSurfers(s,false),['cyber-monk']);
 const cheat=store({...since,[UNLOCKS_KEY]:JSON.stringify({secretSurfers:['fantasy-queen']})});
 assert.deepEqual(unlockedSecretSurfers(cheat,false),['fantasy-queen']);
 assert.equal(itemName('surfer:lizard-king'),'Lizard King');
});
test('every unlock waits to be celebrated until it has been shown, once',()=>{
 const s=store({...since,...ladderSave('tico-navalha',['grom'],[['duranbah','grom',TAPE_GOALS_TO_OWN.grom]])});
 assert.deepEqual(syncOwnership(s).sort(),['board:fish','break:duranbah']);
 grantPurchase(s,'surfer:gaz-feral');unlockBoard(s,'gun');
 assert.deepEqual(unseenUnlocks(s).sort(),['board:fish','board:gun','break:duranbah','surfer:gaz-feral']);
 // Still waiting after a reload; handed over once.
 const reloaded=store({[OWNERSHIP_KEY]:s.m.get(OWNERSHIP_KEY)!,[UNSEEN_KEY]:s.m.get(UNSEEN_KEY)!});
 assert.equal(takeUnseenUnlocks(reloaded).length,4);assert.deepEqual(takeUnseenUnlocks(reloaded),[]);assert.deepEqual(syncOwnership(reloaded),[]);
 // Nothing a save already had is celebrated: what it kept from before the locks, or bought and then earned.
 const old=store(ladderSave('tico-navalha',['grom'],[['duranbah','grom',TAPE_GOALS_TO_OWN.grom]]));
 assert.deepEqual(syncOwnership(old),['board:fish'],'the venue was kept; the board is news');
 const bought=store({...since,[OWNERSHIP_KEY]:JSON.stringify({v:1,earned:[],bought:['board:fish'],kept:[]}),...ladderSave('tico-navalha',['grom'])});
 syncOwnership(bought);grantPurchase(bought,'board:fish');assert.deepEqual(unseenUnlocks(bought),[]);
 for(const item of ALL_ITEMS){const u=unlockSummary(item);assert.ok(u.name&&u.label&&u.now.length>20,item);}
 assert.equal(unlockSummary('break:pipeline').label,'NEW LOCATION');assert.equal(unlockSummary('surfer:lizard-king').label,'SECRET SURFER');assert.equal(unlockSummary('board:gun').label,'NEW BOARD');
});
