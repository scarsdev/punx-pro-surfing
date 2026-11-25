import './play-corner-logo.css';

const SVG='http://www.w3.org/2000/svg';

/** A location's name for its corner tag: the break's own name, without the locals' short name in brackets
 * ('Duranbah (DBAH)' is DURANBAH). */
export const locationTagText=(name:string)=>name.replace(/\s*\([^)]*\)/g,'').trim().toUpperCase();

/** Puts the black STAB logo in the top left corner of the screen while surfing a location, and under it the
 * location's name (the user, Oct 28 2026, after Days Gone's objective tag): a black plate with the letters cut out of
 * it, the scene showing through them. */
export function mountPlayCornerLogo(location=''){
 const logo=document.createElement('img');logo.className='play-corner-logo';logo.src='/assets/brand/punx-logo-black.svg';logo.alt='PUNX Pro Surfing';
 document.body.append(logo);
 const text=locationTagText(location),tag=text?locationTag(text):undefined,detail=locationDetail('play-location-detail','--location-detail-height');
 // The surf's conditions: bottom centre as the first wave rolls in, a few seconds, then gone (the user, Nov 13 2026:
 // "the surf conditions should be shown only for the first 10 seconds of each heat/surf ... Make it centre bottom of
 // screen when first paddling in").
 const conditions=locationDetail('play-conditions');
 return {
  /** Lines under the tag, kept by name (the Wave of the Day's), in the order first set; `seconds` lets them go after a
   * while. No lines takes the group away. */
  setDetail:detail.set,
  /** The surf's conditions, bottom centre, for `seconds`. */
  setConditions(lines:readonly string[],seconds:number){conditions.set('conditions',lines,seconds);},
  dispose(){logo.remove();tag?.dispose();detail.dispose();conditions.dispose();}};
}

/** Small black plates, one a line, in the tag's type: under the tag the day's best (its height kept in `heightVar`, for
 * what sits under it), bottom centre the surf's conditions. */
function locationDetail(className:string,heightVar?:string){
 const root=document.createElement('div');root.className=className;root.setAttribute('aria-live','polite');
 document.body.append(root);
 const groups=new Map<string,{el:HTMLElement;timer:number}>();
 const measure=()=>{if(heightVar)document.documentElement.style.setProperty(heightVar,`${root.offsetHeight}px`);};
 function set(key:string,lines:readonly string[],seconds?:number){
  let g=groups.get(key);
  if(!lines.length){if(g){clearTimeout(g.timer);g.el.remove();groups.delete(key);}measure();return;}
  if(!g){g={el:document.createElement('div'),timer:0};g.el.className='play-location-group';g.el.dataset.group=key;root.append(g.el);groups.set(key,g);}
  clearTimeout(g.timer);g.el.classList.remove('leaving');
  g.el.replaceChildren(...lines.map(line=>{const span=document.createElement('span');span.textContent=line;return span;}));
  measure();
  if(seconds){const el=g.el;g.timer=window.setTimeout(()=>{el.classList.add('leaving');window.setTimeout(()=>{if(el.classList.contains('leaving'))set(key,[]);},600);},seconds*1000);}
 }
 return {set,dispose(){for(const g of groups.values())clearTimeout(g.timer);root.remove();if(heightVar)document.documentElement.style.removeProperty(heightVar);}};
}

/** The plate is an SVG rect masked by the name, so the lettering is a true hole; it's sized to the name once the
 * HUD's font is in. */
function locationTag(text:string){
 const svg=document.createElementNS(SVG,'svg');svg.classList.add('play-location-tag');svg.setAttribute('role','img');svg.setAttribute('aria-label',text);
 const id=`play-location-cut-${Math.random().toString(36).slice(2,8)}`;
 svg.innerHTML=`<defs><mask id="${id}" maskUnits="userSpaceOnUse"><rect fill="#fff"/><text fill="#000"></text></mask></defs><rect class="plate" mask="url(#${id})"/><text class="probe" aria-hidden="true"></text>`;
 const plate=svg.querySelector<SVGRectElement>('rect.plate')!,hole=svg.querySelector<SVGRectElement>('mask rect')!,cut=svg.querySelector<SVGTextElement>('mask text')!,probe=svg.querySelector<SVGTextElement>('text.probe')!;
 cut.textContent=probe.textContent=text;
 const fit=()=>{
  // The probe is the same text outside the mask (invisible), where the browser lays it out and can measure it.
  const css=getComputedStyle(svg),size=parseFloat(css.getPropertyValue('--tag-size'))||17,padX=size*.62,height=size*1.62;
  const width=Math.ceil(probe.getComputedTextLength()+padX*2);
  for(const t of [cut,probe]){t.setAttribute('x',String(padX));t.setAttribute('y',String(height/2));}
  for(const r of [plate,hole]){r.setAttribute('width',String(width));r.setAttribute('height',String(height));}
  svg.setAttribute('viewBox',`0 0 ${width} ${height}`);svg.setAttribute('width',String(width));svg.setAttribute('height',String(height));
  document.documentElement.style.setProperty('--location-tag-width',`${width}px`);
 };
 document.body.append(svg);fit();void document.fonts?.ready.then(fit);
 const media=matchMedia('(max-width:700px)');media.addEventListener('change',fit);
 return {dispose(){media.removeEventListener('change',fit);svg.remove();document.documentElement.style.removeProperty('--location-tag-width');}};
}
