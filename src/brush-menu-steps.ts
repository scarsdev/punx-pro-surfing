/** The settings screens' values (brush-menu.ts): a choice's options, and how ‹ › step a choice or a slider. */
export type BmValue=string|number|boolean;
export interface BmOption {value:BmValue;label:string}
/** Where the row's value sits among its options (the nearest for numbers). */
export function choiceIndex(options:readonly BmOption[],value:BmValue){
 const exact=options.findIndex(o=>o.value===value);if(exact>=0||typeof value!=='number')return exact;
 let best=-1,gap=Infinity;options.forEach((o,i)=>{const d=Math.abs(Number(o.value)-value);if(typeof o.value==='number'&&d<gap){gap=d;best=i;}});return best;
}
/** ‹ › on a choice: one step, held at the ends (a choice pressed with ✕ wraps instead). */
export function stepChoice(options:readonly BmOption[],value:BmValue,dx:number,wrap=false){
 const n=options.length;if(!n)return value;const i=choiceIndex(options,value),next=wrap?((i<0?0:i)+dx+n)%n:Math.max(0,Math.min(n-1,(i<0?0:i)+dx));return options[next].value;
}
/** ‹ › on a slider: a step, snapped to the step grid, inside its range. */
export function stepRange(row:{min:number;max:number;step:number},value:number,dx:number){
 const v=Math.round((value+dx*row.step-row.min)/row.step)*row.step+row.min;return Math.max(row.min,Math.min(row.max,+v.toFixed(6)));
}

