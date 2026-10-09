import './super-wedge-hud.css';
/** The Super Wedge's banners (super-wedge.ts): a Mario Kart-style shout as the speed pad is ridden over, and as
 * the flight lands past the Rock. */
const BANNERS={
 pad:{title:'SUPER WEDGE!',detail:'Hit the lip · launch past the Rock'},
 landed:{title:'PAST THE ROCK!',detail:'Super Wedge landed'},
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
