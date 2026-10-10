import './super-wedge-hud.css';
/** Waimea's finale banners: the shorey (waimea-shorey.ts), and the Super Wedge's (super-wedge.ts, switched off):
 * a Mario Kart-style shout as the speed pad is ridden over, and as the flight lands past the Rock. */
const BANNERS={
 pad:{title:'SUPER WEDGE!',detail:'Hit the lip · launch past the Rock'},
 landed:{title:'PAST THE ROCK!',detail:'Super Wedge landed'},
 // Waimea's shorey (waimea-shorey.ts): out of the shorebreak's barrel before it closed out.
 shorey:{title:'WAIMEA SHOREY!',detail:'Out before it closed out · +25,000'},
} as const;
export function createSuperWedgeHud(parent:HTMLElement=document.body){
 const root=document.createElement('div');root.id='super-wedge-banner';root.hidden=true;root.setAttribute('aria-live','polite');
 root.innerHTML='<strong></strong><span></span>';parent.appendChild(root);
 let age=Infinity;
 return {root,
  show(kind:keyof typeof BANNERS){
   root.querySelector('strong')!.textContent=BANNERS[kind].title;root.querySelector('span')!.textContent=BANNERS[kind].detail;
   root.dataset.kind=kind;root.hidden=false;root.classList.remove('pop');void root.offsetWidth;root.classList.add('pop');age=0;
  },
  /** Seconds of game time; it shows for 2.2 s. */
  update(dt:number,hidden=false){age+=dt;root.hidden=hidden||age>2.2;},
  reset(){age=Infinity;root.hidden=true;},
 };
}
