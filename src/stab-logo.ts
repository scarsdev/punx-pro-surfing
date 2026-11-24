/**
 * The game's name is the PUNX logo (PUNX Pro Tour, the running title since 24 Nov 2026; public/assets/brand/punx-logo-*,
 * drawn for it in the old STAB logo's block style: the names here still say STAB): one version per
 * screen, the white one on the game's dark screens (the black one is there for a light screen).
 */
export const STAB_LOGO_URL='/assets/brand/punx-logo-white.svg';
export const STAB_LOGO_ASPECT=555/165;
/** The logo inline in a masthead, at the cap height of the type around it. */
export const stabLogoMarkup=(className='stab-logo')=>`<img class="${className}" src="${STAB_LOGO_URL}" alt="PUNX" style="height:.8em;width:auto;vertical-align:baseline">`;

/** The logo's outline (the SVGs' path, in a 555x165 box), for drawing it straight onto a canvas. */
export const STAB_LOGO_PATH='M0 0 L160 0 L175 108 L191 108 L206 0 L281 0 L347 118 L347 0 L468 0 L480 30 L492 0 L555 0 L555 30 L490 82.5 L555 135 L555 165 L515 165 L480 118 L445 165 L317 165 L281 100 L281 165 L105 165 L105 90 L50 165 L0 165 Z M52 30 L68 46 L52 62 L36 46 Z M405 30 L470 82.5 L405 135 Z';
/** Fills the logo on a canvas in the current fill style, `width` wide with its top left at (x, y). */
export function drawStabLogo(ctx:CanvasRenderingContext2D,x:number,y:number,width:number){
 const s=width/555;ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.fill(new Path2D(STAB_LOGO_PATH),'evenodd');ctx.restore();
}
/**
 * Writes a sign's line centred on (cx, cy) in the current font and fill, with the logo in place of a
 * leading PUNX ("PUNX  PRO TOUR" is the logo, then PRO TOUR), the logo the height of capitals (alone, a little larger);
 * squeezed to `maxWidth` like fillText. Other lines are plain fillText.
 */
export function fillSignLine(ctx:CanvasRenderingContext2D,text:string,cx:number,cy:number,fontPx:number,maxWidth:number){
 const m=/^PUNX\b\s*(.*)$/.exec(text);
 if(!m||typeof Path2D!=='function'){ctx.fillText(text,cx,cy,maxWidth);return;}
 const rest=m[1].trim(),logoH=fontPx*(rest?.8:1),logoW=logoH*STAB_LOGO_ASPECT,gap=rest?fontPx*.5:0;
 const restW=rest?ctx.measureText(rest).width:0,k=Math.min(1,maxWidth/(logoW+gap+restW)),left=cx-(logoW+gap+restW)*k/2;
 drawStabLogo(ctx,left,cy-logoH*k/2,logoW*k);
 if(rest){ctx.save();ctx.textAlign='left';ctx.translate(left+(logoW+gap)*k,cy);ctx.scale(k,k);ctx.fillText(rest,0,0);ctx.restore();}
}
