"""The ○ + △ air family in STAB's own key poses: the flips and the board-off airs (the user, Oct 18 2026: "adding in all
the new airs and grabs"). One 1.0 s cycle each, out of the flight crouch and back to it for the catch.
- Front Flip: the game turns the whole rider end over end, nose first; he tucks hard and leads with his head toward
  the nose, the front hand on the nose and the back arm thrown over toward it.
- Right Flip: a forward somersault over his toes; chin to his knees, both hands on the toe rail.
- Left Flip: a backward somersault over his heels; head back, knees to his chest, the back hand reaching behind his
  back leg to the heel rail (a stalefish), the front arm thrown up and back.
- Air Walk: the front hand holds the nose and pushes the board out ahead while both feet come off and his legs walk
  through the air, one stride and back, the back arm swinging against the legs.
- Sun Child: he lifts the board over his head upside down in both hands and lets his body hang under it, arched,
  legs together and toes pointed, then pulls it back under his feet.
- Helicopter: the back hand lifts the board overhead by its middle and spins it flat round once like a rotor, the
  front arm out for balance, legs dangling, then brings it back under his feet.
- Cross Air: he hangs from the board held overhead, deck up, by its middle, his arms crossed (front hand on the heel
  rail, back hand on the toe rail) and his legs crossed at the ankles.
- JC Air: the front hand takes the nose and swings the board out to his side, standing it on end, while he spreads
  his arms in a cross, legs straight and together, head bowed."""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from airs_cross_circle import N, trick  # noqa: E402

SMOOTH = {'smooth': True}


def keys(*ks, final=None):
    """From the flight crouch through the keys and back to it at 1.0 s (`final`: what the end keeps, such as a board
    turned a full 360, so it doesn't unwind)."""
    return [dict(t=0, **N), *ks, dict(t=1.0, **N, **(final or {}))]


TRICKS = {
    'AirTrick_front-flip': (trick(
        dict(pel=[.12, .46, .02], up=[.55, .8, .22], face=[.5, -.3, 1], bend=.12, twist=.45, pitch=-35, yaw=45,
             hf=('board', .8, 1, .03, .03), ef=[.3, -.2, .9], hb=[.55, 1.05, -.25], eb=[-.1, .7, -.6],
             kf=[.45, .85, .4], kb=[.1, .9, .5]),
        dict(pel=[.13, .44, .02], up=[.58, .78, .22], face=[.5, -.32, 1], bend=.13, twist=.48, pitch=-38, yaw=48,
             hf=('board', .82, 1, .03, .03), ef=[.3, -.2, .9], hb=[.6, 1.0, -.3], eb=[-.1, .7, -.6],
             kf=[.45, .85, .4], kb=[.1, .9, .5]), into=.18, out=.8), SMOOTH),
    'AirTrick_right-flip': (trick(
        dict(pel=[0, .4, .1], up=[.02, .7, .72], face=[.1, -.7, .7], bend=.14, twist=.2, pitch=-60, yaw=0,
             hf=('board', .3, 1), ef=[.4, .2, .9], hb=('board', -.25, 1), eb=[-.4, .2, .9],
             kf=[.3, .7, .7], kb=[-.2, .7, .7]),
        dict(pel=[0, .38, .11], up=[.02, .66, .75], face=[.1, -.72, .68], bend=.15, twist=.2, pitch=-62, yaw=0,
             hf=('board', .32, 1), ef=[.4, .2, .9], hb=('board', -.27, 1), eb=[-.4, .2, .9],
             kf=[.3, .7, .7], kb=[-.2, .7, .7]), into=.18, out=.8), SMOOTH),
    'AirTrick_left-flip': (trick(
        dict(pel=[0, .5, -.12], up=[-.02, .9, -.42], face=[.1, .35, 1], bend=-.04, twist=.3, pitch=25, yaw=10,
             hb=('board', -.55, -1), eb=[-.5, .1, -.8], hf=[.4, 1.55, -.45], ef=[.4, .3, -.8],
             kf=[.35, .85, .45], kb=[-.2, .85, .5]),
        dict(pel=[0, .48, -.13], up=[-.02, .88, -.47], face=[.1, .4, 1], bend=-.05, twist=.3, pitch=30, yaw=10,
             hb=('board', -.58, -1), eb=[-.5, .1, -.8], hf=[.35, 1.6, -.5], ef=[.4, .3, -.8],
             kf=[.35, .85, .45], kb=[-.2, .85, .5]), into=.18, out=.8), SMOOTH),
    'AirTrick_air-walk': (keys(
        dict(t=.16, pel=[.08, .56, 0], up=[.2, .95, .2], twist=.3, pitch=-40, yaw=35,
             hf=('board', .74, 1), ef=[.3, -.3, .8], hb=[-.5, 1.0, .2], kf=[.4, .7, .6], kb=[-.1, .6, .8]),
        dict(t=.34, pel=[.04, .74, 0], up=[.12, 1, .1], face=[.15, 0, 1], twist=.25, pitch=-30, yaw=25,
             hf=('board', .8, 1), ef=[.3, -.4, .8], hb=[-.38, 1.42, -.3], eb=[-.3, -.2, -.8],
             af=[.3, .36, .2], kf=[.1, .6, .8], ab=[-.32, .42, -.42], kb=[0, -1, .3],
             bt=[-15, 38, 10], bo=[-.15, .22, .58]),
        dict(t=.55, pel=[.04, .76, 0], up=[.1, 1, .08], face=[.15, 0, 1], twist=.2, pitch=-28, yaw=20,
             hf=('board', .8, 1), ef=[.3, -.4, .8], hb=[.05, 1.38, .4], eb=[.1, -.3, .9],
             af=[.34, .42, -.4], kf=[0, -1, .3], ab=[-.3, .34, .2], kb=[-.1, .6, .8],
             bt=[-16, 40, 12], bo=[-.15, .24, .6]),
        dict(t=.75, pel=[.04, .74, 0], up=[.12, 1, .1], face=[.15, 0, 1], twist=.25, pitch=-30, yaw=25,
             hf=('board', .8, 1), ef=[.3, -.4, .8], hb=[-.38, 1.4, -.3], eb=[-.3, -.2, -.8],
             af=[.3, .36, .18], kf=[.1, .6, .8], ab=[-.32, .42, -.4], kb=[0, -1, .3],
             bt=[-15, 38, 10], bo=[-.15, .22, .58]),
        dict(t=.9, pel=[.03, .62, -.03], up=[.1, 1, .14], pitch=-35, yaw=30,
             hf=('board', .72, 1), ef=[.3, -.3, .8], af=[.38, .18, 0], ab=[-.38, .18, 0], bt=[0, 3, 0], bo=[0, 0, .02])), SMOOTH),
    'AirTrick_sun-child': (keys(
        dict(t=.14, pel=[0, .52, -.02], up=[.03, .95, .25], bend=.08, pitch=-50, yaw=10,
             hf=('board', .22, 1), ef=[.3, -.5, .6], hb=('board', -.22, 1), eb=[-.3, -.5, .6]),
        dict(t=.27, pel=[0, .46, -.05], up=[0, 1, -.05], face=[.05, .1, 1], bend=0, twist=.35, pitch=-25, yaw=0,
             hf=('board', .22, 1), ef=[.6, -.4, .3], hb=('board', -.22, 1), eb=[-.6, -.4, .3],
             af=[.2, .1, .1], kf=[.1, .3, 1], ab=[-.2, .1, .1], kb=[-.1, .3, 1], spin=95, lift=.62, bo=[0, 0, .42]),
        dict(t=.42, pel=[0, .16, -.03], up=[0, 1, -.16], face=[0, .18, 1], bend=-.06, twist=.5, pitch=12, yaw=0,
             hf=('deck', .3, 0, .02), ef=[.6, -.2, .1], hb=('deck', -.3, 0, .02), eb=[-.6, -.2, .1],
             af=[.07, -.4, -.1], kf=[0, .1, 1], ab=[-.07, -.4, -.12], kb=[0, .1, 1], spin=180, lift=1.18, bo=[0, 0, .03]),
        dict(t=.64, pel=[0, .14, -.05], up=[0, 1, -.24], face=[0, .25, 1], bend=-.09, twist=.5, pitch=18, yaw=0,
             hf=('deck', .3, 0, .02), ef=[.6, -.2, .1], hb=('deck', -.3, 0, .02), eb=[-.6, -.2, .1],
             af=[.07, -.45, -.15], kf=[0, .1, 1], ab=[-.07, -.45, -.17], kb=[0, .1, 1], spin=180, lift=1.18, bo=[0, 0, .03]),
        dict(t=.78, pel=[0, .44, -.04], up=[0, 1, .02], face=[.05, .1, 1], bend=0, twist=.35, pitch=-25, yaw=0,
             hf=('board', .22, 1), ef=[.6, -.4, .3], hb=('board', -.22, 1), eb=[-.6, -.4, .3],
             af=[.2, .12, .08], kf=[.1, .3, 1], ab=[-.2, .12, .08], kb=[-.1, .3, 1], spin=275, lift=.6, bo=[0, 0, .42]),
        dict(t=.9, pel=[0, .56, -.03], up=[.02, 1, .1], bend=.04, pitch=-35, yaw=10,
             hf=('board', .22, 1), ef=[.3, -.5, .6], hb=('board', -.22, 1), eb=[-.3, -.5, .6], spin=360, lift=0), final=dict(spin=360)), SMOOTH),
    'AirTrick_helicopter': (keys(
        dict(t=.14, pel=[0, .54, -.02], up=[.02, .95, .22], bend=.06, pitch=-45, yaw=10,
             hb=('deck', 0, 0, -.1), eb=[-.3, -.6, .5], hf=[.6, .9, .3]),
        dict(t=.3, pel=[0, .26, 0], up=[0, 1, 0], face=[.1, 0, 1], twist=.3, pitch=-10, yaw=0,
             hb=('deck', 0, 0, -.09), eb=[-.6, .1, -.3], hf=[.85, 1.05, .2], ef=[.3, -.6, .2],
             af=[.12, -.15, .05], kf=[.2, .3, 1], ab=[-.12, -.1, .03], kb=[-.1, .3, 1], lift=1.18, piv=[0, 0, 0], bt=[0, 0, 30]),
        dict(t=.5, pel=[0, .24, 0], up=[0, 1, .02], face=[.1, 0, 1], twist=.3, pitch=-15, yaw=-20,
             hb=('deck', 0, 0, -.09), eb=[-.6, .1, -.3], hf=[.9, 1.1, .1], ef=[.3, -.6, .2],
             af=[.1, -.2, .12], kf=[.2, .3, 1], ab=[-.1, -.16, .08], kb=[-.1, .3, 1], lift=1.2, bt=[0, 0, 190]),
        dict(t=.68, pel=[0, .26, 0], up=[0, 1, 0], face=[.1, 0, 1], twist=.3, pitch=-10, yaw=10,
             hb=('deck', 0, 0, -.09), eb=[-.6, .1, -.3], hf=[.85, 1.05, .2], ef=[.3, -.6, .2],
             af=[.12, -.15, .05], kf=[.2, .3, 1], ab=[-.12, -.1, .03], kb=[-.1, .3, 1], lift=1.18, bt=[0, 0, 340]),
        dict(t=.84, pel=[0, .5, -.02], up=[.02, 1, .15], bend=.04, pitch=-35, yaw=10,
             hb=('deck', 0, 0, -.1), eb=[-.3, -.6, .5], hf=[.6, .95, .3], af=[.36, .22, 0], ab=[-.36, .22, 0],
             lift=.18, bt=[0, 0, 360]),
        dict(t=.93, pel=[0, .6, -.03], hb=[-.55, .9, .2], lift=0, bt=[0, 0, 360]), final=dict(bt=[0, 0, 360])), SMOOTH),
    'AirTrick_cross-air': (keys(
        dict(t=.14, pel=[0, .52, -.02], up=[.03, .95, .25], bend=.08, pitch=-50, yaw=10,
             hf=('board', -.05, -1), ef=[.3, -.5, -.6], hb=('board', .05, 1), eb=[-.3, -.5, .6]),
        dict(t=.32, pel=[0, .3, 0], up=[0, 1, 0], face=[.05, 0, 1], twist=.35, pitch=-25, yaw=0,
             hf=('board', -.05, -1), ef=[.7, .1, .3], hb=('board', .05, 1), eb=[-.7, .1, .3],
             af=[-.04, -.12, .06], kf=[.1, .2, 1], ab=[.05, -.1, -.02], kb=[-.1, .2, 1], lift=1.28),
        dict(t=.48, pel=[0, .2, 0], up=[0, 1, .02], face=[.05, 0, 1], twist=.35, pitch=-30, yaw=-10,
             hf=('board', -.05, -1), ef=[.7, .1, .3], hb=('board', .05, 1), eb=[-.7, .1, .3],
             af=[-.05, -.42, .07], kf=[.15, .1, 1], ab=[.06, -.42, -.03], kb=[-.15, .1, 1], lift=1.3),
        dict(t=.68, pel=[0, .2, 0], up=[0, 1, .03], face=[.05, 0, 1], twist=.35, pitch=-32, yaw=10,
             hf=('board', -.05, -1), ef=[.7, .1, .3], hb=('board', .05, 1), eb=[-.7, .1, .3],
             af=[-.06, -.44, .08], kf=[.15, .1, 1], ab=[.07, -.44, -.04], kb=[-.15, .1, 1], lift=1.3),
        dict(t=.84, pel=[0, .48, -.02], up=[.02, 1, .15], bend=.04, pitch=-35, yaw=10,
             hf=('board', .2, 1), ef=[.3, -.5, .6], hb=('board', -.2, 1), eb=[-.3, -.5, .6],
             af=[.36, .22, 0], ab=[-.36, .22, 0], lift=.16),
        dict(t=.93, pel=[0, .6, -.03], hf=[.55, .9, .3], hb=[-.55, .9, .25], lift=0)), SMOOTH),
    'AirTrick_jc-air': (keys(
        dict(t=.16, pel=[.06, .58, -.02], up=[.15, .97, .18], bend=.05, pitch=-40, yaw=30,
             hf=('board', .86, 1, .02, .02), ef=[.3, -.4, .7], hb=[-.6, .95, .2]),
        dict(t=.36, pel=[0, .82, -.02], up=[0, 1, .02], face=[.05, 0, 1], twist=.25, pitch=-20, yaw=-15,
             hf=('board', .9, 1, .02, .02), ef=[0, -.3, 1], hb=[-.95, 1.42, .05], eb=[0, -.5, .8],
             af=[.07, .12, .02], kf=[0, .2, 1], ab=[-.07, .12, .02], kb=[0, .2, 1],
             bt=[0, 80, 0], piv=[.9, 0, 0], bo=[-.25, 1.15, .12]),
        dict(t=.56, pel=[0, .84, -.02], up=[0, 1, 0], face=[.05, 0, 1], twist=.25, pitch=-30, yaw=-25,
             hf=('board', .9, 1, .02, .02), ef=[0, -.3, 1], hb=[-.98, 1.44, .02], eb=[0, -.5, .8],
             af=[.06, .06, .02], kf=[0, .15, 1], ab=[-.06, .06, .02], kb=[0, .15, 1],
             bt=[0, 84, 0], piv=[.9, 0, 0], bo=[-.25, 1.17, .12]),
        dict(t=.72, pel=[0, .82, -.02], up=[0, 1, .02], face=[.05, 0, 1], twist=.25, pitch=-30, yaw=-20,
             hf=('board', .9, 1, .02, .02), ef=[0, -.3, 1], hb=[-.96, 1.4, .04], eb=[0, -.5, .8],
             af=[.06, .07, .02], kf=[0, .15, 1], ab=[-.06, .07, .02], kb=[0, .15, 1],
             bt=[0, 80, 0], piv=[.9, 0, 0], bo=[-.25, 1.15, .12]),
        dict(t=.88, pel=[.03, .6, -.03], up=[.08, 1, .14], pitch=-35, yaw=25,
             hf=('board', .8, 1), ef=[.3, -.4, .7], af=[.36, .22, 0], ab=[-.36, .22, 0], bt=[0, 8, 0], piv=[.9, 0, 0])), SMOOTH),
}
