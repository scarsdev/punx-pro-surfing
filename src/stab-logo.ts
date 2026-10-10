/**
 * The game's name is the STAB logo (public/assets/brand, traced from the user's artwork): one version per
 * screen, the white one on the game's dark screens (the black one is there for a light screen).
 */
export const STAB_LOGO_URL='/assets/brand/stab-logo-white.svg';
export const STAB_LOGO_ASPECT=684/164.67;
/** The logo inline in a masthead, at the cap height of the type around it. */
export const stabLogoMarkup=(className='stab-logo')=>`<img class="${className}" src="${STAB_LOGO_URL}" alt="STAB" style="height:.8em;width:auto;vertical-align:baseline">`;
