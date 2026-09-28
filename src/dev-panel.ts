/** Rehome existing controls, preserving their values, listeners and live readouts. */
export function organiseDevPanel(panel:HTMLElement,n:{ride:HTMLElement;surfer:HTMLElement;visual:HTMLElement;compare:HTMLElement;contact:HTMLElement;body:HTMLElement;pad:HTMLElement;entryHint:HTMLElement;rideHint:HTMLElement;aerialHint:HTMLElement;grab:HTMLElement;wall:HTMLElement;heat:HTMLElement;career:HTMLElement;diagnostics:HTMLElement}){
 const id=(name:string)=>document.getElementById(name)!;
 const label=(name:string)=>id(name).closest('label')!;
 const group=(title:string,nodes:Element[],open=false)=>{const d=document.createElement('details');d.className='dev-group';d.open=open;const s=document.createElement('summary');s.textContent=title;const body=document.createElement('div');body.className='dev-group-body';body.append(...nodes);d.append(s,body);return d;};
 const heading=panel.querySelector('h2')!,about=panel.querySelector('.muted')!,badge=panel.querySelector('.badge')!;
 const modelInfo=Array.from(panel.children).find(e=>e.tagName==='DETAILS'&&e.querySelector('summary')?.textContent==='What this model does')!;
 const transport=id('pause').parentElement!;
 const tabs=document.createElement('div');tabs.className='dev-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Developer tools');
 const content=document.createElement('div');content.className='dev-content';
 const panes=new Map<string,HTMLElement>(),buttons:HTMLButtonElement[]=[];
 for(const name of ['Ride','Wave','Look','Tests','Audio']){
  const key=name.toLowerCase(),button=document.createElement('button'),pane=document.createElement('section');button.type='button';button.id='dev-tab-'+key;button.textContent=name;button.setAttribute('role','tab');button.setAttribute('aria-controls','dev-pane-'+key);
  pane.id='dev-pane-'+key;pane.setAttribute('role','tabpanel');pane.setAttribute('aria-labelledby',button.id);pane.tabIndex=0;panes.set(name,pane);buttons.push(button);tabs.append(button);content.append(pane);
  button.onclick=()=>activate(name);
  button.onkeydown=e=>{let next=buttons.indexOf(button);if(e.key==='ArrowRight')next++;else if(e.key==='ArrowLeft')next--;else if(e.key==='Home')next=0;else if(e.key==='End')next=buttons.length-1;else return;e.preventDefault();e.stopPropagation();const b=buttons[(next+buttons.length)%buttons.length];b.click();b.focus();};
 }
 function activate(name:string){for(const [key,pane] of panes){const on=key===name;pane.hidden=!on;const button=buttons.find(b=>b.textContent===key)!;button.setAttribute('aria-selected',String(on));button.tabIndex=on?0:-1;}content.scrollTop=0;}
 const ride=panes.get('Ride')!,wave=panes.get('Wave')!,look=panes.get('Look')!,tests=panes.get('Tests')!,audio=panes.get('Audio')!;
 const intro=document.createElement('p');intro.className='dev-intro';intro.textContent='Start a ride, choose your stance, then get back to the wave.';
 const actions=document.createElement('div');actions.className='dev-actions';actions.append(id('surfer-ride'),id('surfer-v4-entry'));
 ride.append(intro,actions,label('surfer-stance'),label('surfer-follow'),label('square-slowmo'));
 ride.append(group('Camera & playback',[label('camera'),label('navigation'),label('rate')]),group('Ride readout',[id('ride-readout')]),n.heat,n.career);
 wave.append(id('break-controls'),label('handedness'),label('wave-type'),id('sliders'),label('wind'));
 const reef=panel.querySelector('#reef-visible')?.closest('details');if(reef)wave.append(reef);
 wave.append(group('Wave timeline & model notes',[label('timeline'),heading,about,modelInfo]));
 look.append(n.visual,label('water-art'),label('lighting'),label('surfer-look'),group('Water rendering',[label('water-model'),label('distant-ocean'),id('open-ocean-tuning'),label('lip-transmission'),label('surface'),label('barrel-marker')]));
 tests.append(group('Animation replays & poses',[n.compare,id('boost-preview'),n.body,...Array.from(n.ride.querySelectorAll('a')).filter(a=>a.href.includes('/motion.html')||a.href.includes('/power-clip.html'))]),group('Aerial & barrel practice',[id('surfer-air-practice'),n.aerialHint,id('surfer-barrel-practice'),id('tube-inspection'),n.wall]),id('super-air-controls'),id('special-air-controls'),id('hidden-path-controls'),n.contact,n.diagnostics);
 audio.append(id('sfx-mixer-open'),id('barrel-audio'),id('surfer-praise-audio'),id('ride-audio'),id('wipeout-audio'),id('surf-action-audio-controls'),id('beach-ambience-controls'),id('soundtrack-controls'));
 // The barrel sound status is the readout immediately created alongside its button.
 const audioStatus=id('barrel-audio-status');if(audioStatus)audio.append(audioStatus);
 const manual=group('Manual controls & input',[label('surfer-controller'),label('surfer-rail'),id('surfer-release'),id('surfer-stop')]);
 ride.append(manual,group('Keyboard & controller guide',[n.pad,n.entryHint,n.rideHint,n.grab]));
 // Keep any remaining developer notes/controls reachable; no controls discarded.
 if(n.ride.childNodes.length)manual.querySelector('.dev-group-body')!.append(n.ride);
 n.surfer.remove();badge.remove();
 const leftovers=Array.from(panel.children).filter(e=>e!==transport);if(leftovers.length)tests.append(group('Additional tools',leftovers));
 const title=document.createElement('div');title.className='dev-title';title.innerHTML='<strong>Dev tools</strong><span>BREAKWATER</span>';
 transport.classList.add('dev-transport');panel.append(title,tabs,content,transport);panel.classList.add('dev-panel');panel.setAttribute('aria-label','Developer tools');activate('Ride');
}
