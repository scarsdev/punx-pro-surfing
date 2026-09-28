/** Viewport placement for the diegetic Square arc meter.
 *
 * The caller supplies a CSS-pixel projection of a rider/board world point.
 * World-to-screen projection stays in the renderer owner; this helper only
 * decides whether the target is on screen and where the compact overlay can
 * sit without covering the projected body.
 */
export interface SurfArcHudAnchor {x:number;y:number;visible:boolean;viewportWidth:number;viewportHeight:number;boardAngle?:number}
export interface SurfArcHudPlacement {visible:boolean;left:number;top:number}

export const SURF_ARC_HUD_WIDTH=198;
// The dial includes its heading, radial track, readout, and safe breathing
// room. Keep this in the pure layout helper so the projected anchor does not
// need to know about the HUD's internal SVG geometry.
export const SURF_ARC_HUD_HEIGHT=156;
const SAFE_MARGIN=12,ANCHOR_GAP=18,ABOVE_GAP=24;

const finite=(value:number)=>Number.isFinite(value);

export function placeSurfArcHud(anchor:SurfArcHudAnchor,width=SURF_ARC_HUD_WIDTH,height=SURF_ARC_HUD_HEIGHT):SurfArcHudPlacement {
 if(!anchor.visible||!finite(anchor.x)||!finite(anchor.y)||!finite(anchor.viewportWidth)||!finite(anchor.viewportHeight)||anchor.viewportWidth<=0||anchor.viewportHeight<=0)return {visible:false,left:0,top:0};
 // An off-screen projected point is hidden rather than turned into an edge
 // arrow. This keeps the meter from competing with the route/score HUD.
 if(anchor.x<0||anchor.x>anchor.viewportWidth||anchor.y<0||anchor.y>anchor.viewportHeight)return {visible:false,left:0,top:0};
 const rightSide=anchor.x<anchor.viewportWidth*.40;
 const preferredLeft=rightSide?anchor.x+ANCHOR_GAP:anchor.x-width-ANCHOR_GAP;
 const preferredTop=anchor.y-height-ABOVE_GAP;
 const maxLeft=Math.max(SAFE_MARGIN,anchor.viewportWidth-width-SAFE_MARGIN),maxTop=Math.max(SAFE_MARGIN,anchor.viewportHeight-height-SAFE_MARGIN);
 return {visible:true,left:Math.max(SAFE_MARGIN,Math.min(maxLeft,preferredLeft)),top:Math.max(SAFE_MARGIN,Math.min(maxTop,preferredTop))};
}

/** Concave gauge is tethered below the projected board, in its screen frame. */
export function placeBalanceHud(anchor:SurfArcHudAnchor){
 const angle=anchor.boardAngle??0,width=280,height=112;
 const x=anchor.x-Math.sin(angle)*48,y=anchor.y+Math.cos(angle)*48;
 return {left:Math.max(12,Math.min(anchor.viewportWidth-width-12,x-width/2)),top:Math.max(12,Math.min(anchor.viewportHeight-height-12,y)),angle};
}
