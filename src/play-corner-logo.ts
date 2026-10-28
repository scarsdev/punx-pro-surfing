import './play-corner-logo.css';

const SVG='http://www.w3.org/2000/svg';

/** A location's name for its corner tag: the break's own name, without the locals' short name in brackets
 * ('Duranbah (DBAH)' is DURANBAH). */
export const locationTagText=(name:string)=>name.replace(/\s*\([^)]*\)/g,'').trim().toUpperCase();

/** Puts the black STAB logo in the top left corner of the screen while surfing a location, and under it the
 * location's name (the user, Oct 28 2026, after Days Gone's objective tag): a black plate with the letters cut out of
 * it, the scene showing through them. */
export function mountPlayCornerLogo(location=''){
 const logo=document.createElement('img');logo.className='play-corner-logo';logo.src='/assets/brand/stab-logo-black.svg';logo.alt='STAB World Tour';
 document.body.append(logo);
 const text=locationTagText(location),tag=text?locationTag(text):undefined;
 return {dispose(){logo.remove();tag?.dispose();}};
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
