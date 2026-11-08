const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v));
export interface SurfDrive {
 compression:number; peak:number; charge:number; loadTime:number;
 releasing:boolean; extension:number; push:number; work:number;
}
export const createSurfDrive=():SurfDrive=>({compression:.25,peak:.25,charge:0,loadTime:0,releasing:false,extension:0,push:0,work:0});

/** Gameplay approximation of rider work, in joules per kilogram. Compression
 * stores a bounded stroke; extension spends it through forward planing contact.
 * Holding a button supplies no continuing thrust. No energy is added to passive
 * hull/fin forces, and bad contact spends the stroke without a speed reward. */
/** `ceiling` (m/s): the speed the stroke's work tapers off by (purist mode: the wave's trim speed plus the pumping
 * headroom over it, purist-mode.ts). */
export function stepSurfDrive(d:SurfDrive,compression:number,forward:number,side:number,bank:number,u:number,grounded:boolean,dt:number,ceiling=15){
 if(dt<=0)return 0;
 const delta=compression-d.compression;d.compression=compression;d.push=0;
 if(!grounded){d.charge=0;d.loadTime=0;d.releasing=false;d.extension=0;d.peak=compression;return 0;}
 const contact=clamp((forward-3)/4)*clamp((u-.115)/.035)*clamp((.29-u)/.025);
 const alignment=forward*forward/Math.max(1,forward*forward+side*side*6);
 const purchase=contact*alignment*(.3+.7*clamp(Math.abs(bank)/.35));
 if(delta>0.08*dt){
  if(d.releasing){d.peak=compression;d.loadTime=0;d.releasing=false;d.extension=0;}
  d.charge=Math.min(12,d.charge+delta*26*purchase);
  d.peak=Math.max(d.peak,compression);
 }
 if(compression>.42&&!d.releasing&&purchase>.15)d.loadTime+=dt;
 if(delta<-.12*dt&&d.charge>.15&&d.loadTime>=.18)d.releasing=true;
 if(d.releasing){
  d.extension=clamp((d.peak-compression)/Math.max(.15,d.peak-.25));
  const spent=Math.min(d.charge,Math.max(0,-delta)*30);
  d.charge-=spent;
  const work=spent*contact*alignment*clamp((ceiling-forward)/4);
  d.push=Math.min(5,work/(Math.max(3,forward)*dt));d.work+=d.push*Math.max(3,forward)*dt;
 }
 // A very short tap cannot leave energy stored for a later unrelated stroke.
 if(compression<.32){d.charge=0;d.loadTime=0;d.peak=compression;if(d.extension>.95)d.releasing=false;}
 return d.push;
}
