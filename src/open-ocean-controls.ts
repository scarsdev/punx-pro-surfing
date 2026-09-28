import {DEFAULT_OCEAN_TUNING,OCEAN_DIALS,sanitizeOceanTuning,type OceanTuning} from './open-ocean-settings';

export function createOceanControls(initial:OceanTuning,onChange:(value:OceanTuning)=>void){
 let tuning=sanitizeOceanTuning(initial);
 const root=document.createElement('details');root.id='open-ocean-tuning';root.className='dev-group';
 const summary=document.createElement('summary');summary.textContent='Ocean tuning';
 const body=document.createElement('div');body.className='dev-group-body';
 const help=document.createElement('p');help.className='dev-intro';help.textContent='Tune the spectral preview offshore. Wind fetch is the distance wind builds waves over. These dials do not change ride physics. Sun, clouds and visibility use the existing lighting and weather controls.';
 const followLabel=document.createElement('label'),follow=document.createElement('input');follow.type='checkbox';follow.id='ocean-follow-weather';followLabel.append(follow,' Follow game wind');
 const rows=OCEAN_DIALS.map(d=>{
  const label=document.createElement('label'),span=document.createElement('span'),output=document.createElement('output'),input=document.createElement('input');
  input.type='range';input.id='ocean-'+d.key;input.min=String(d.min);input.max=String(d.max);input.step=String(d.step);input.setAttribute('aria-label',d.label);
  output.htmlFor=input.id;span.append(d.label,output);label.append(span,input);
  input.addEventListener('input',()=>{tuning={...tuning,[d.key]:Number(input.value)};sync();onChange(tuning);});
  return {d,label,input,output};
 });
 const reset=document.createElement('button');reset.type='button';reset.textContent='Reset ocean tuning';
 function sync(){follow.checked=tuning.followWeather;for(const {d,input,output} of rows){input.value=String(tuning[d.key]);input.disabled=tuning.followWeather&&(d.key==='windSpeed'||d.key==='windDirection');output.textContent=`${Number(tuning[d.key].toFixed(2))} ${d.unit}`;}}
 follow.addEventListener('change',()=>{tuning={...tuning,followWeather:follow.checked};sync();onChange(tuning);});
 reset.addEventListener('click',()=>{tuning={...DEFAULT_OCEAN_TUNING};sync();onChange(tuning);});
 body.append(help,followLabel,...rows.map(r=>r.label),reset);root.append(summary,body);sync();return root;
}
