/**
 * The game's name is the PUNX logo (PUNX Pro Surfing, the running title since 24 Nov 2026; public/assets/brand/punx-logo-*,
 * heavy italic capitals on Kanit Black Italic, a mohawk of spray off the P and the X breaking as a wave: the names here still say STAB): one version per
 * screen, the white one on the game's dark screens (the black one is there for a light screen).
 */
export const STAB_LOGO_URL='/assets/brand/punx-logo-white.svg';
export const STAB_LOGO_ASPECT=548/148;
/** The logo inline in a masthead, at the cap height of the type around it. */
export const stabLogoMarkup=(className='stab-logo')=>`<img class="${className}" src="${STAB_LOGO_URL}" alt="PUNX" style="height:.8em;width:auto;vertical-align:baseline">`;

/** The logo's outline (the SVGs' path, in a 548x148 box, one outline filled non-zero), for drawing it straight onto a canvas. */
export const STAB_LOGO_PATH='M31.6 138.2 52.8 38.2H109Q119.4 38.2 126.1 42Q132.9 45.8 136.3 52.4Q139.7 59 139.7 67.4Q139.7 69.7 139.5 72.1Q139.2 74.5 138.6 77.2Q136.3 88 130.5 96.8Q124.7 105.6 115.1 110.7Q105.6 115.8 91.9 115.8H73.9L69.2 138.2H31.6ZM80.1 86.5H89.2Q93.8 86.5 96.6 84Q99.5 81.5 100.4 77.2Q100.9 75.3 100.9 73.9Q100.9 67.5 93.9 67.5H84.1L80.1 86.5ZM176.2 139.8Q156.9 139.8 145.5 131Q134.1 122.2 134.1 107.1Q134.1 102.8 135 98.1L147.7 38.2H185.3L173.5 93.9Q172.6 97.8 172.6 100.6Q172.6 105 175.1 106.4Q177.7 107.9 183 107.9Q190.3 107.9 193.5 104.5Q196.8 101.1 198.4 93.9L210.2 38.2H247.7L234.9 98.8Q230.7 118.8 216 129.3Q201.3 139.8 176.2 139.8ZM233.7 138.2 254.8 38.2H286.4L306.1 77.3L314.3 38.2H351.9L330.8 138.2H299.1L279.5 99.1L271.3 138.2H233.7ZM413.1 56.7C426 48.2 446 38.2 470 38.2C498 38.2 517 53.2 516 76.2C515 91.2 505 101.2 491 105.2C499 92.2 494 79.2 477 75.2C456 71.2 441 85.2 442 104.2C444 121.2 468 134.2 540 138.2H410.9L400.2 117.9L381 138.2H335.5L384.1 87.1L358.5 38.2H403.3L413.1 56.7ZM46.6 92.8 48.5 111.6 21.7 104.9ZM52.9 71.8 50.7 92.6 8 77.6ZM59.1 52.7 53 71.7 23.7 51.7ZM65.8 35.4 53.6 55 13.9 16.6ZM84.3 35 66 47.4 52.8 8ZM104.4 38.9 85.9 43.5 88.9 16ZM469.7 36.9 459 45.9 451.5 26.1ZM487 38.6 472.4 45.1 467.5 14.4ZM499.4 44.3 485.5 45.8 490.2 23.2Z';
/** Fills the logo on a canvas in the current fill style, `width` wide with its top left at (x, y). */
export function drawStabLogo(ctx:CanvasRenderingContext2D,x:number,y:number,width:number){
 const s=width/548;ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.fill(new Path2D(STAB_LOGO_PATH),'nonzero');ctx.restore();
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
