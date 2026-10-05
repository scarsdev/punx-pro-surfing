/** Water model D's open ocean: the spectrum of NAGI ocean study
 * (c) 2026 NAGI contributors, MIT. See THIRD_PARTY_NOTICES/NAGI.md.
 * Three 256-square cascades (1024 m, 96 m and 9 m tiles) of a JONSWAP wind sea
 * with directional spreading and a little reflected (standing) energy. The
 * game's wind sets the sea; seeded initial conditions never touch the gameplay RNG. */
export const NAGI_SIZE=256;
export const NAGI_DOMAINS=[1024,96,9] as const;
/** Horizontal (choppy) displacement relative to height. */
export const NAGI_CHOP=1.5;
/** amplitude: height scale on the whole sea (NAGI scales its sea in the shader
 * the same way). shortWaves: extra scale on the two short cascades (under 12 m),
 * the chop that only a local wind keeps up. */
export interface NagiParameters {gravity:number;windSpeed:number;windDirection:number;peakWavelength:number;gamma:number;spread:number;standing:number;period:number;amplitude:number;shortWaves:number}
export const NAGI_PARAMETERS:Readonly<NagiParameters>=Object.freeze({gravity:9.81,windSpeed:15,windDirection:1,peakWavelength:47,gamma:3.3,spread:1.57,standing:.13,period:8192,amplitude:1,shortWaves:1});
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
function randomGenerator(seed:number){
 return ()=>{seed|=0;seed=(seed+0x6d2b79f5)|0;let t=Math.imul(seed^(seed>>>15),1|seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};
}
/** Deep-water angular frequency, quantised so the whole sea repeats exactly every `period` seconds. */
export function nagiDispersion(k:number,parameters:Readonly<NagiParameters>=NAGI_PARAMETERS){
 const unit=2*Math.PI/parameters.period;
 return Math.round(Math.sqrt(parameters.gravity*(k+1e-4))/unit)*unit;
}
/** Wave energy per spectral cell of a `domain`-metre tile, kept inside one cascade's band. */
export function nagiSpectralDensity(kx:number,kz:number,domain:number,lower:number,upper:number,parameters:Readonly<NagiParameters>=NAGI_PARAMETERS){
 const {gravity:g,windSpeed:U,windDirection:direction,peakWavelength:wave,gamma,spread,standing}=parameters;
 const k=Math.max(Math.hypot(kx,kz),1e-4),omega=Math.sqrt(g*k),peak=Math.sqrt(2*Math.PI*g/wave),ratio=omega/peak;
 const alpha=.076*Math.pow(Math.max(U,.1)*peak/(22*g),.66),sigma=omega<peak?.07:.09;
 const peakShape=Math.exp(-Math.pow(omega-peak,2)/(2*sigma*sigma*peak*peak+1e-4));
 const energy=alpha*g*g/Math.pow(omega,5)*Math.exp(-1.25/Math.pow(ratio,4))*Math.pow(gamma,peakShape)*(.5*Math.sqrt(g/k)/k);
 const q=clamp((kx*Math.cos(direction)+kz*Math.sin(direction))/k,-1,1),s=Math.max(.5,spread*9.77*Math.pow(ratio,omega<peak?5:-2.5));
 const halfCos=Math.sqrt(Math.max((q+1)*.5,1e-4));
 const directional=Math.pow(halfCos,2*s)*Math.sqrt(s+.25)/(2*Math.sqrt(Math.PI))*(.07+.93*standing+(1-(.07+.93*standing))*(q+1)*.5);
 const band=smooth(lower/1.5,lower*1.5,k)*(1-smooth(upper/1.5,upper*1.5,k));
 return energy*directional*Math.pow(2*Math.PI/domain,2)*band;
}
export interface NagiCascade {domain:number;lower:number;upper:number;/** RGBA: h0 (re, im), kx, kz */data:Float32Array;frequency:Float32Array;/** Mean square height (m²) over time. */variance:number}
/** Initial conditions for every cascade: deterministic for given parameters. */
export function nagiSpectra(parameters:Readonly<NagiParameters>=NAGI_PARAMETERS,size=NAGI_SIZE,domains:readonly number[]=NAGI_DOMAINS){
 if(size<4||(size&(size-1)))throw Error('Ocean size must be a power of two.');
 let lower=1e-9;
 const cascades:NagiCascade[]=[];
 for(let band=0;band<domains.length;band++){
  const domain=domains[band],dk=2*Math.PI/domain,upper=Math.PI*size/domain/1.5,data=new Float32Array(size*size*4),raw=new Float64Array(size*size*2),rng=randomGenerator(71831+band*13007);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const i=y*size+x,kx=(x-size/2)*dk,kz=(y-size/2)*dk;
   const P=nagiSpectralDensity(kx,kz,domain,lower,upper,parameters),radius=Math.sqrt(-2*Math.log(Math.max(rng(),1e-4))),phase=2*Math.PI*rng();
   raw[2*i]=radius*Math.cos(phase)*Math.sqrt(P*.5);raw[2*i+1]=radius*Math.sin(phase)*Math.sqrt(P*.5);
   data[4*i+2]=kx;data[4*i+3]=kz;
  }
  // Mix in each wave's mirror partner: the standing (reflected) share of the sea.
  const scale=parameters.amplitude*(band>0?parameters.shortWaves:1),a=(1-parameters.standing*.5)*scale,b=parameters.standing*.5*scale;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const i=y*size+x,j=((size-y)%size)*size+(size-x)%size;
   data[4*i]=a*raw[2*i]+b*raw[2*j];data[4*i+1]=a*raw[2*i+1]-b*raw[2*j+1];
  }
  const frequency=new Float32Array(size*size);let variance=0;
  for(let i=0;i<size*size;i++){frequency[i]=nagiDispersion(Math.hypot(data[i*4+2],data[i*4+3]),parameters);variance+=2*(data[4*i]**2+data[4*i+1]**2);}
  cascades.push({domain,lower,upper,data,frequency,variance});
  lower=upper;
 }
 return cascades;
}

/** The sea that always runs offshore of a surf spot, even on a glassy morning:
 * wind sea from elsewhere, travelling shoreward (+z), shaped as if raised by
 * this wind but held to under half a metre (a 7 m/s sea at full height was a
 * choppy, silvery field behind a clean groundswell). */
export const NAGI_BACKGROUND_WIND=7,NAGI_BACKGROUND_AMPLITUDE=.45;
/** Parameters for the game's wind (world-space m/s, x and z). Light winds keep
 * the shoreward background sea; a strong local wind takes over its strength and
 * heading and builds it to full height. The wind sea's peak wavelength grows
 * with the wind (fetch-limited), from 20 m. Short chop needs the local wind: on
 * a glassy morning it dies away and the sea goes smooth between longer waves
 * (at full strength the near water read milky over the reef). */
export function nagiParametersForWind(windX:number,windZ:number):NagiParameters{
 const local=Number.isFinite(windX)&&Number.isFinite(windZ)?Math.hypot(windX,windZ):0;
 const own=smooth(NAGI_BACKGROUND_WIND*.6,NAGI_BACKGROUND_WIND*1.4,local);
 const dx=local>1e-3?windX/local:0,dz=local>1e-3?windZ/local:1;
 const windSpeed=clamp(Math.max(local,NAGI_BACKGROUND_WIND),1,28);
 const peakWavelength=clamp(47*(windSpeed/15)**2,20,120);
 const amplitude=NAGI_BACKGROUND_AMPLITUDE+(1-NAGI_BACKGROUND_AMPLITUDE)*smooth(NAGI_BACKGROUND_WIND,NAGI_BACKGROUND_WIND*2,local);
 const shortWaves=.45+.55*smooth(2,9,local);
 return {...NAGI_PARAMETERS,windSpeed,windDirection:Math.atan2(dz*own+(1-own),dx*own),peakWavelength,amplitude,shortWaves};
}
/** Whitecap strength for the local wind (m/s): none on a glassy day, first
 * caps near 6 m/s, about one sea in a hundred white at 11 m/s and a heavily
 * capped sea in a gale, following the steep rise of measured whitecap cover
 * with wind speed (Monahan: about U^3.4). Scales NAGI's whitecap source. */
export function nagiWhitecapGain(windX:number,windZ:number){
 const local=Number.isFinite(windX)&&Number.isFinite(windZ)?Math.hypot(windX,windZ):0;
 return clamp((local-6)/5,0,1)*(1+clamp((local-11)/12,0,1.2));
}
/** Significant wave height (m) of the sea these cascades describe: 4·sqrt(variance). */
export const nagiSignificantHeight=(cascades:readonly NagiCascade[])=>4*Math.sqrt(cascades.reduce((sum,c)=>sum+c.variance,0));
