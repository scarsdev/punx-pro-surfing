import {STAB_LOGO_ASPECT,drawStabLogo} from './stab-logo';
import './player-tag.css';

/**
 * The player's username (the user, Nov 25 2026: "Ask each user to create a username so that username is shown/seen on IG
 * when they post clips. Display username VERY bottom right corner of screen in a cool way"). One per browser, kept in
 * its storage. It rides in the very bottom-right corner of the game screen as a slanted yellow plate, and is drawn the
 * same way into every clip the cutting room records (drawPlayerTag: a recorded film is the game's canvas alone, so the
 * plate on the page would not be in it).
 */
export const PLAYER_TAG_KEY='punx-username',PLAYER_TAG_EVENT='punx-username-changed',PLAYER_TAG_MAX=20;
/** The clip caption's tag, copied for Instagram. */
export const CLIP_HASHTAG='#punxgame';
/** Letters, digits, dots and underscores, as social handles allow; no leading @. */
export const cleanPlayerTag=(value:string)=>value.trim().replace(/^@+/,'').replace(/[^A-Za-z0-9_.]/g,'').slice(0,PLAYER_TAG_MAX);
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const store=():Store|undefined=>{try{return localStorage;}catch{return undefined;}};
export function readPlayerTag(storage:Pick<Storage,'getItem'>|undefined=store()){try{return cleanPlayerTag(storage?.getItem(PLAYER_TAG_KEY)??'');}catch{return '';}}
export function savePlayerTag(value:string,storage:Store|undefined=store()){
 const tag=cleanPlayerTag(value);
 try{if(tag)storage?.setItem(PLAYER_TAG_KEY,tag);else storage?.removeItem(PLAYER_TAG_KEY);}catch{/* this visit only */}
 if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent(PLAYER_TAG_EVENT,{detail:tag}));
 return tag;
}

/** The plate drawn into a film frame `width` x `height`: PUNX in white, then @USERNAME navy on a slanted yellow plate,
 * flush in the bottom-right corner. */
export function drawPlayerTag(ctx:CanvasRenderingContext2D,width:number,height:number,tag:string){
 if(!tag)return;
 const h=Math.max(18,Math.round(height*.042)),pad=h*.42,slant=h*.28,text=`@${tag.toUpperCase()}`;
 ctx.save();
 ctx.font=`italic 900 ${Math.round(h*.62)}px "Barlow Semi Condensed","Avenir Next Condensed","Arial Narrow",Arial,sans-serif`;ctx.textBaseline='middle';
 const tw=ctx.measureText(text).width,plate=tw+pad*2+slant,x=width-plate,y=height-h;
 // The yellow plate, its left edge raked like the logo's italics.
 ctx.fillStyle='#ffe23d';ctx.beginPath();ctx.moveTo(x+slant,y);ctx.lineTo(width,y);ctx.lineTo(width,height);ctx.lineTo(x,height);ctx.closePath();ctx.fill();
 ctx.fillStyle='#081a3d';ctx.fillText(text,x+slant+pad*.7,y+h*.54);
 // PUNX beside it, white with a soft shadow so it reads over foam and sky alike.
 const lh=h*.62,lw=lh*STAB_LOGO_ASPECT;
 ctx.shadowColor='rgba(3,11,34,.7)';ctx.shadowBlur=h*.3;ctx.fillStyle='#fff';drawStabLogo(ctx,x-lw-pad*.5,y+(h-lh)/2,lw);
 ctx.restore();
}

/** The plate on the game screen, in the very bottom-right corner; hidden until a username is made. */
export function mountPlayerTag(parent:HTMLElement=document.body){
 const el=document.createElement('div');el.className='player-tag';el.setAttribute('aria-hidden','true');
 const paint=()=>{const tag=readPlayerTag();el.hidden=!tag;el.textContent=tag?`@${tag}`:'';};
 paint();window.addEventListener(PLAYER_TAG_EVENT,paint);parent.append(el);
 return {el,dispose(){window.removeEventListener(PLAYER_TAG_EVENT,paint);el.remove();}};
}
