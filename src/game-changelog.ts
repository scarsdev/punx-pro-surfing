import type {BmRow,BmTab} from './brush-menu';
import {CHANGELOG_DATA} from './game-changelog-data';

/** The changelog behind the Credits tab (the user, 24 Nov 2026: every edit, addition, feature, fix and technical update
 * "since we began", "in simplified form no dates"): one tab per part of the game, and in each what is new, what
 * changed, what was fixed and what moved under the hood. The lines themselves are game-changelog-data.ts, condensed
 * from the whole commit history and the notes on work not yet committed: add a line there with each change. */
/** The game's version, shown on the Credits tab (the user, 24 Nov 2026): the same number as package.json's (the test
 * holds them together). Before release the middle number goes up with each build handed to players. */
export const GAME_VERSION='0.1.0';
export type ChangeKind='new'|'changed'|'fixed'|'tech';
export interface ChangelogArea {id:string;/** the tab's word */tab:string;/** the area in full */title:string;changes:Readonly<Record<ChangeKind,readonly string[]>>}
export const CHANGE_KINDS:readonly {kind:ChangeKind;label:string}[]=[
 {kind:'new',label:'New'},{kind:'changed',label:'Changed'},{kind:'fixed',label:'Fixed'},{kind:'tech',label:'Under The Hood'}];
export const GAME_CHANGELOG:readonly ChangelogArea[]=CHANGELOG_DATA;
export const changelogCount=(areas:readonly ChangelogArea[]=GAME_CHANGELOG)=>areas.reduce((n,a)=>n+CHANGE_KINDS.reduce((m,k)=>m+a.changes[k.kind].length,0),0);
/** An area as a tab's rows: a heading per kind of change, and each change a plate to highlight (so a pad scrolls). */
export function changelogRows(area:ChangelogArea):BmRow[]{
 return CHANGE_KINDS.flatMap(({kind,label})=>area.changes[kind].length?[
  {kind:'section',label:`${label} · ${area.changes[kind].length}`} satisfies BmRow,
  ...area.changes[kind].map((text,i)=>({kind:'action',id:`changelog-${area.id}-${kind}-${i}`,label:text,mark:'',run:()=>{}}) satisfies BmRow),
 ]:[]);
}
export function changelogTabs():BmTab[]{
 return GAME_CHANGELOG.map(area=>({id:area.id,label:area.tab,rows:()=>changelogRows(area),helpAt:'top' as const,
  intro:`${area.title}: ${changelogCount([area])} of the ${changelogCount()} changes since the first wave.`}));
}
