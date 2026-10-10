/**
 * The game's name is the STAB logo (public/assets/brand, traced from the user's artwork): one version per
 * screen, the white one on the game's dark screens (the black one is there for a light screen).
 */
export const STAB_LOGO_URL='/assets/brand/stab-logo-white.svg';
export const STAB_LOGO_ASPECT=684/164.67;
/** The logo inline in a masthead, at the cap height of the type around it. */
export const stabLogoMarkup=(className='stab-logo')=>`<img class="${className}" src="${STAB_LOGO_URL}" alt="STAB" style="height:.8em;width:auto;vertical-align:baseline">`;

/** The logo's outline (the SVGs' path, in a 684x164.67 box), for drawing it straight onto a canvas. */
export const STAB_LOGO_PATH='M0.17 0.83 L0.00 82.50 L47.00 123.17 L0.33 164.50 L94.67 164.50 L95.00 82.67 L48.00 41.83 L94.33 1.00 Z M684.00 163.83 L684.00 96.67 L660.67 82.67 L684.00 68.33 L683.50 0.67 L517.67 0.50 L516.67 163.00 L417.17 0.00 L317.50 162.50 L316.83 2.50 L317.67 2.00 L370.83 54.50 L370.83 0.83 L95.00 1.17 L95.33 54.67 L149.67 2.50 L149.67 163.67 L150.67 164.67 L394.83 164.50 L416.33 130.00 L438.50 164.50 Z M610.17 99.67 L621.33 107.33 L610.67 115.83 L599.17 107.67 Z M610.33 49.17 L621.50 57.33 L610.50 65.33 L599.00 57.50 Z';
/** Fills the logo on a canvas in the current fill style, `width` wide with its top left at (x, y). */
export function drawStabLogo(ctx:CanvasRenderingContext2D,x:number,y:number,width:number){
 const s=width/684;ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.fill(new Path2D(STAB_LOGO_PATH),'evenodd');ctx.restore();
}
/**
 * Writes a sign's line centred on (cx, cy) in the current font and fill, with the logo in place of a
 * leading word STAB ("STAB  WORLD TOUR" is the logo, then WORLD TOUR), the logo the height of capitals (alone, a little larger);
 * squeezed to `maxWidth` like fillText. Other lines are plain fillText.
 */
export function fillSignLine(ctx:CanvasRenderingContext2D,text:string,cx:number,cy:number,fontPx:number,maxWidth:number){
 const m=/^STAB\b\s*(.*)$/.exec(text);
 if(!m||typeof Path2D!=='function'){ctx.fillText(text,cx,cy,maxWidth);return;}
 const rest=m[1].trim(),logoH=fontPx*(rest?.8:1),logoW=logoH*STAB_LOGO_ASPECT,gap=rest?fontPx*.5:0;
 const restW=rest?ctx.measureText(rest).width:0,k=Math.min(1,maxWidth/(logoW+gap+restW)),left=cx-(logoW+gap+restW)*k/2;
 drawStabLogo(ctx,left,cy-logoH*k/2,logoW*k);
 if(rest){ctx.save();ctx.textAlign='left';ctx.translate(left+(logoW+gap)*k,cy);ctx.scale(k,k);ctx.fillText(rest,0,0);ctx.restore();}
}
