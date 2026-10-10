import './play-corner-logo.css';

/** Puts the black STAB logo in the top left corner of the screen while surfing a location. */
export function mountPlayCornerLogo(){
 const logo=document.createElement('img');logo.className='play-corner-logo';logo.src='/assets/brand/stab-logo-black.svg';logo.alt='STAB World Tour';
 document.body.append(logo);
 return {dispose(){logo.remove();}};
}
