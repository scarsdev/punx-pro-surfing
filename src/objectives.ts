import type {GoalState,TapeGoal} from './career-ladder';

/** The words of the objectives HUD (career-tape-hud.ts): which of a Goal Tape's goals is the next objective, and how a
 * goal reads on the top bar, the checklist and the complete banner. Pure, so the node tests can read it. */

type Goals=Readonly<Record<string,GoalState|undefined>>;

/** The objective on the top bar: the first goal not made, in the tape's order (the order it teaches in). Outside a heat,
 * goals a wave can make come before those only a heat or an event can (a QS venue's "win a heat by five"); the hidden
 * goal comes last of all. Nothing once the tape is done. */
export function nextObjective(tape:readonly TapeGoal[],goals:Goals,inHeat=false):TapeGoal|undefined{
 const open=tape.filter(g=>!goals[g.id]?.done);
 return open.find(g=>!g.hidden&&(inHeat||!!g.read))??open.find(g=>!g.hidden)??open[0];
}

/** A goal's label as a title and a task: 'Pump for speed: six pumps in one wave' is PUMP FOR SPEED, to do six pumps in
 * one wave. A label with no short title before a colon is all task. */
export function objectiveText(g:TapeGoal,clue?:string):{title:string;task:string}{
 // (A hidden goal reads as its riddle once that is earned, career-ladder.ts hiddenClue; never its own label.)
 if(g.hidden)return {title:'Hidden objective',task:clue??'Find the hidden objective'};
 const i=g.label.indexOf(': ');
 if(i<1||i>34)return {title:'',task:g.label};
 const task=g.label.slice(i+2);
 return {title:g.label.slice(0,i),task:task[0].toUpperCase()+task.slice(1)};
}

const fmt=(v:number)=>Number.isInteger(v)?String(v):v.toFixed(1);
/** How far a goal has come, the way Shredders counts it ('(2/6)'): measures keep their unit ('(120/250 m)', '(6.5 / 10)'),
 * counts of things the label already names drop it. Nothing for a one-off goal or a hidden one. */
export function objectiveCount(g:TapeGoal,s:GoalState|undefined):string{
 if(g.hidden)return '';
 const v=s?.value??0,unit=g.unit??'';
 if(unit.startsWith('/'))return v>0?`(${fmt(v)} ${unit})`:'';
 if(g.target<=1&&!unit)return '';
 const measure=/^(m|s)(\s|$)|^%/.test(unit);
 // (Which of a collect goal's values is still to get, once one is in: the user, Nov 27 2026, "let user know which
 // direction wave they still havent done".)
 const need=g.wants&&v>0?Object.entries(g.wants).filter(([token])=>!s?.tokens?.includes(token)).map(([,name])=>name):[];
 if(need.length)return `(${fmt(Math.min(v,g.target))}/${fmt(g.target)} · need ${need.join(' and ')})`;
 return `(${fmt(Math.min(v,g.target))}/${fmt(g.target)}${measure?` ${unit}`:''})`;
}
/** The share of the target made, for the bar's progress line. */
export const objectiveShare=(g:TapeGoal,s:GoalState|undefined)=>g.hidden||!s?0:Math.max(0,Math.min(1,s.value/g.target));

export type HintPart={text:string}|{glyph:string;kind:'face'|'shoulder'|'key';face?:'cross'|'circle'|'square'|'triangle'};
const FACES={'✕':'cross','○':'circle','□':'square','△':'triangle'} as const;
/** A goal's button, said the way the player presses it ('L1 / R1 spin, held through the landing'), cut into words and
 * the buttons to draw as chips: the pad's face symbols, its shoulder and stick buttons, and a keyboard key in brackets
 * ('R3 (N) in the tube'). */
export function hintParts(button:string):HintPart[]{
 const out:HintPart[]=[];let last=0;
 for(const m of button.matchAll(/[✕○□△]|\b[LR][123]\b|\(([A-Z]{1,5})\)/g)){
  if(m.index>last)out.push({text:button.slice(last,m.index)});
  const face=FACES[m[0] as keyof typeof FACES];
  out.push(m[1]?{glyph:m[1],kind:'key'}:face?{glyph:m[0],kind:'face',face}:{glyph:m[0],kind:'shoulder'});
  last=m.index+m[0].length;
 }
 if(last<button.length)out.push({text:button.slice(last)});
 return out;
}
