/** Four columns and `rows` rows (the roster's two, and the select screen's row of places still locked);
 * moving off an edge wraps within the grid. */
/** The grid's places after the roster (four to a row): one for every secret surfer, then ? places to fill the row; at
 * least a row of four. */
export const lockedPlaces=(roster:number,secrets:number)=>Math.max(4,Math.ceil((roster+secrets)/4)*4-roster);
export function moveSurferSelection(index:number,dx:number,dy:number,rows=2){
 const column=((index%4+dx)%4+4)%4,row=((Math.floor(index/4)+dy)%rows+rows)%rows;return row*4+column;
}
import {haptics} from './pad-haptics';
interface MenuPad {axes:readonly number[];buttons:readonly {pressed:boolean}[]}
export function createSelectPadInput({repeatDirections=true}:{repeatDirections?:boolean}={}){
 let armed=false,previousConfirm=false,previousBack=false,previousDirection='',repeatAt=0;
 return {reset(){armed=false;previousConfirm=previousBack=false;previousDirection='';repeatAt=0;},read(pad:MenuPad|undefined,now:number){
  if(!pad){armed=false;previousDirection='';return {dx:0,dy:0,confirm:false,back:false};}
  const pressed=(i:number)=>!!pad.buttons[i]?.pressed;
  const confirm=pressed(0)||pressed(9),back=pressed(1);
  if(!armed){if(!confirm&&!back)armed=true;previousConfirm=confirm;previousBack=back;return {dx:0,dy:0,confirm:false,back:false};}
  const x=Number(pressed(15))-Number(pressed(14))||(Math.abs(pad.axes[0]??0)>.55?Math.sign(pad.axes[0]):0);
  const y=Number(pressed(13))-Number(pressed(12))||(Math.abs(pad.axes[1]??0)>.55?Math.sign(pad.axes[1]):0);
  const direction=x?`x${x}`:y?`y${y}`:'';let dx=0,dy=0;
  if(direction&&(direction!==previousDirection||repeatDirections&&now>=repeatAt)){dx=x;dy=x?0:y;repeatAt=now+(direction===previousDirection?180:360);}
  const result={dx,dy,confirm:confirm&&!previousConfirm,back:back&&!previousBack};
  // (A light tick on the pad for a move, a firmer one to confirm: pad-haptics.ts.)
  haptics.menu(result);
  previousDirection=direction;previousConfirm=confirm;previousBack=back;return result;
 }};
}
