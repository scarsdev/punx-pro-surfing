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
HEEL_RAIL_MID = [.37, .008, -.24]  # a board track's pivot: the heel rail at the middle of the board (37 cm nose-ward
# of the stance)
TOE_RAIL_MID = [.37, .008, .24]  # (the toe rail there)
MIDDLE = [.37, 0, 0]  # (the middle of the board)
NOSE = [.8, 0, 0]  # (the nose)


def keys(*ks, final=None):
    """From the flight crouch through the keys and back to it at 1.0 s (`final`: what the end keeps, such as a board
    turned a full 360, so it doesn't unwind)."""
    return [dict(t=0, **N), *ks, dict(t=1.0, **N, **(final or {}))]


TRICKS = {
    'AirTrick_front-flip': (trick(
        # (The nose pitched up to the hand about his front foot and the pelvis up off it, so he tucks over the front
        # knee instead of folding it into his chest; the back arm given longer to come over. QA, Oct 2026.)
        dict(pel=[-.12, .5, .02], up=[.45, .85, .22], face=[.5, -.3, 1], bend=.2, twist=.45, pitch=-35, yaw=45,
             hf=('board', .8, 1, .05, .03), ef=[.3, -.2, .9], hb=[.62, .95, -.2], eb=[-.1, .7, -.6],
             kf=[.7, .6, .3], kb=[.1, .9, .5], ab=[-.25, -.2, .02], board=[0, 25, 0], bt=[0, 15, 0], piv=[.38, 0, 0]),
        dict(pel=[-.12, .5, .02], up=[.45, .85, .22], face=[.5, -.3, 1], bend=.2, twist=.45, pitch=-35, yaw=45,
             hf=('board', .8, 1, .05, .03), ef=[.3, -.2, .9], hb=[.62, .95, -.2], eb=[-.1, .7, -.6],
             kf=[.7, .6, .3], kb=[.1, .9, .5], ab=[-.25, -.2, .02], board=[0, 25, 0], bt=[0, 15, 0], piv=[.38, 0, 0]),
        dict(pel=[-.11, .49, .02], up=[.48, .83, .22], face=[.5, -.32, 1], bend=.2, twist=.48, pitch=-38, yaw=48,
             hf=('board', .82, 1, .05, .03), ef=[.3, -.2, .9], hb=[.68, .92, -.25], eb=[-.1, .7, -.6],
             kf=[.7, .6, .3], kb=[.1, .9, .5], ab=[-.25, -.2, .02], board=[0, 27, 0], bt=[0, 17, 0], piv=[.38, 0, 0]), into=.25, out=.8), SMOOTH),
    'AirTrick_right-flip': (trick(
        # (The board lifted into the tuck toward his toes and its toe rail rolled up a little to his hands, the knees
        # driven forward over his toes: squatted to reach it on a flat board they splayed out past his feet, a frog;
        # rolled up hard it ran into his chest. QA, Oct 2026.)
        dict(pel=[0, .46, -.04], up=[.02, .7, .81], face=[.1, -.7, .7], bend=.14, twist=.2, pitch=-60, yaw=0,
             hf=('board', .19, 1, .045), ef=[.4, .2, .9], hb=('board', -.2, 1, .045), eb=[-.4, .2, .9],
             kf=[-.08, .3, .8], kb=[.08, .3, .8], bt=[-19, 0, 0], lift=.13, bo=[0, 0, .1]),
        dict(pel=[0, .46, -.04], up=[.02, .7, .81], face=[.1, -.7, .7], bend=.14, twist=.2, pitch=-60, yaw=0,
             hf=('board', .19, 1, .045), ef=[.4, .2, .9], hb=('board', -.2, 1, .045), eb=[-.4, .2, .9],
             kf=[-.08, .3, .8], kb=[.08, .3, .8], bt=[-19, 0, 0], lift=.13, bo=[0, 0, .1]),
        dict(pel=[0, .46, -.04], up=[.02, .69, .82], face=[.1, -.72, .68], bend=.14, twist=.2, pitch=-62, yaw=0,
             hf=('board', .2, 1, .045), ef=[.4, .2, .9], hb=('board', -.21, 1, .045), eb=[-.4, .2, .9],
             kf=[-.08, .3, .8], kb=[.08, .3, .8], bt=[-20, 0, 0], lift=.13, bo=[0, 0, .1]), into=.18, out=.8), SMOOTH),
    'AirTrick_left-flip': (trick(
        # (The board lifted into him tail up, so the back hand finds the heel rail behind his back leg, both knees drawn
        # up in front of him, each over its own foot, his head up: squatted to reach it on a flat board he sat in a frog
        # with his head sunk; knees pulled together, the back one crossed the front, sitting cross-legged; on a board not
        # lifted to him the front leg stood straight. QA, Oct 2026.)
        dict(pel=[0, .47, -.14], up=[-.02, .9, -.15], face=[.1, .35, 1], bend=-.04, twist=.3, pitch=0, yaw=-25,
             hb=('board', -.46, -1), eb=[-.5, .1, -.8], hf=[.4, 1.55, -.45], ef=[.4, .3, -.8],
             kf=[.09, .5, .68], kb=[-.36, .5, .68], board=[15, 0, 0], bt=[3, -24, 0], piv=[.38, 0, 0], lift=.23, bo=[0, 0, .08]),
        dict(pel=[0, .47, -.14], up=[-.02, .9, -.15], face=[.1, .35, 1], bend=-.04, twist=.3, pitch=0, yaw=-25,
             hb=('board', -.46, -1), eb=[-.5, .1, -.8], hf=[.4, 1.55, -.45], ef=[.4, .3, -.8],
             kf=[.09, .5, .68], kb=[-.36, .5, .68], board=[15, 0, 0], bt=[3, -24, 0], piv=[.38, 0, 0], lift=.23, bo=[0, 0, .08]),
        dict(pel=[0, .47, -.14], up=[-.02, .89, -.17], face=[.1, .4, 1], bend=-.05, twist=.3, pitch=3, yaw=-28,
             hb=('board', -.47, -1), eb=[-.5, .1, -.8], hf=[.35, 1.6, -.5], ef=[.4, .3, -.8],
             kf=[.09, .5, .68], kb=[-.36, .5, .68], board=[17, 0, 0], bt=[4, -25, 0], piv=[.38, 0, 0], lift=.23, bo=[0, 0, .08]), into=.18, out=.8), SMOOTH),
    # (The nose held out ahead and up beside his front leg, the board hanging steeply off it about the nose, so his
    # legs walk clear of it without the body sliding out to the nose (it was dragged 11-32 cm), the back arm swinging
    # under the shoulder against the legs, elbow back, instead of across his face; the board held out and rolled away
    # far enough that the walking legs pass it untouched. QA, Oct 2026.)
    'AirTrick_air-walk': (keys(
        dict(t=.16, pel=[.33, .62, -.02], up=[.45, .95, .2], twist=.3, pitch=-40, yaw=35, hf=('board', .74, 1, .04),
             ef=[.3, -.3, .8], hb=[-.5, 1, .2], kf=[.4, .7, .6], kb=[-.2, .6, .8], ab=[-.42, .12, -.01],
             bt=[0, 27, 0], bo=[-.2, 0, 0], lift=.07),
        dict(t=.25, pel=[.16, .65, 0], up=[.16, .97, .15], face=[.15, 0, 1], twist=.28, pitch=-35, yaw=30,
             hf=('board', .77, 1, .04), ef=[.3, -.35, .8], hb=[-.42, .95, -.15], eb=[-.2, -.6, -.6],
             af=[-.08, .28, -.24], kf=[.25, .65, .7], ab=[-.35, .41, -.08], kb=[0, -.3, .9], bt=[-34, 35, -7],
             bo=[-.23, .21, .35], piv=[0, 0, 0]),
        dict(t=.34, pel=[.2, .74, 0], up=[.12, 1, .1], face=[.15, 0, 1], twist=.25, pitch=-30, yaw=25,
             hf=('board', .8, 1, .04), ef=[.3, -.4, .8], hb=[-.32, .92, -.35], eb=[-.2, -.6, -.6],
             af=[-.08, .36, .16], kf=[.1, .6, .8], ab=[-.32, .42, -.33], kb=[0, -1, .3], bt=[-55, 48, -16],
             bo=[-.46, .89, .52], piv=NOSE),
        dict(t=.55, pel=[.2, .76, 0], up=[.1, 1, .08], face=[.15, 0, 1], twist=.2, pitch=-28, yaw=20,
             hf=('board', .8, 1, .04), ef=[.3, -.4, .8], hb=[-.15, 1.02, .4], eb=[-.2, -.6, -.6],
             af=[-.08, .42, -.31], kf=[0, -1, .3], ab=[-.3, .34, .16], kb=[-.1, .6, .8], bt=[-55, 49, -16],
             bo=[-.46, .91, .52], piv=NOSE),
        dict(t=.75, pel=[.2, .74, 0], up=[.12, 1, .1], face=[.15, 0, 1], twist=.25, pitch=-30, yaw=25,
             hf=('board', .8, 1, .04), ef=[.3, -.4, .8], hb=[-.32, .92, -.33], eb=[-.2, -.6, -.6],
             af=[-.08, .36, .14], kf=[.1, .6, .8], ab=[-.32, .42, -.31], kb=[0, -1, .3], bt=[-55, 48, -16],
             bo=[-.46, .89, .52], piv=NOSE),
        dict(t=.83, pel=[.14, .68, -.01], up=[.11, 1, .12], face=[.15, 0, 1], twist=.25, pitch=-32, yaw=28,
             hf=('board', .76, 1, .04), ef=[.3, -.35, .8], hb=[-.42, .95, -.22], eb=[-.2, -.6, -.6],
             af=[-.08, .28, -.24], kf=[.2, .6, .75], ab=[-.45, .51, -.18], kb=[-.1, .3, .8], bt=[-34, 35, -7],
             bo=[-.23, .21, .35], piv=[0, 0, 0]),
        dict(t=.9, pel=[.3, .6, -.03], up=[.42, .97, .14], pitch=-35, yaw=30, hf=('board', .72, 1, .04),
             ef=[.3, -.3, .8], ab=[-.46, .08, -.01], kb=[-.2, .6, .8], bt=[0, 25, 0], bo=[-.2, 0, 0], lift=.06)), SMOOTH),
    # (Hung from the toe rail in his hands, deck to him, then swung on forward and up over his head deck down, turning
    # away from him the whole way, its middle carried over him and held either side of it: turned the other way, heel
    # rail first, its heel half swept up through his body; held at the stance, it hung out past his front hand.
    # QA, Oct 2026.)
    'AirTrick_sun-child': (keys(
        dict(t=.14, pel=[0, .47, -.06], up=[.03, .9, .35], bend=.1, pitch=-50, yaw=10, hf=('board', .22, 1, .045),
             ef=[.3, -.5, .6], hb=('board', -.22, 1, .045), eb=[-.3, -.5, .6], spin=-27, piv=TOE_RAIL_MID, bo=[0, 0, .08],
             lift=.43),
        dict(t=.205, pel=[0, .43, -.12], up=[0, 1, .25], face=[.05, .05, 1], bend=.04, twist=.3, pitch=-35, yaw=5,
             hf=('board', .57, 1, .045), ef=[.5, -.45, .4], hb=('board', .07, 1, .045), eb=[-.5, -.45, .4], af=[.2, .31, -.04],
             kf=[.15, .3, 1], ab=[-.2, .31, -.06], kb=[-.15, .3, 1], spin=-66, piv=TOE_RAIL_MID, bo=[-.26, 0, .24],
             lift=.61),
        dict(t=.27, pel=[0, .46, -.13], up=[0, 1, -.01], face=[.05, .1, 1], bend=0, twist=.35, pitch=-25, yaw=0,
             hf=('board', .57, 1, .045), ef=[.6, -.4, .3], hb=('board', .07, 1, .045), eb=[-.6, -.4, .3], af=[.2, .01, -.02],
             kf=[.1, .3, 1], ab=[-.2, .01, -.04], kb=[-.1, .3, 1], spin=-90, piv=TOE_RAIL_MID, bo=[-.34, 0, .2],
             lift=1),
        dict(t=.345, pel=[0, .3, -.04], up=[0, 1, -.1], face=[.03, .14, 1], bend=-.03, twist=.42, pitch=-5, yaw=0,
             hf=('board', .57, 1, .045), ef=[.6, -.3, .2], hb=('board', .07, 1, .045), eb=[-.6, -.3, .2], af=[.1, -.4, -.08],
             kf=[0, .15, 1], ab=[-.1, -.4, -.1], kb=[0, .15, 1], spin=-153, piv=TOE_RAIL_MID, bo=[-.37, 0, -.07],
             lift=1.2),
        dict(t=.42, pel=[0, .16, -.03], up=[0, 1, -.16], face=[0, .18, 1], bend=-.06, twist=.5, pitch=12, yaw=0,
             hf=('board', .57, 1, .03), ef=[.6, -.2, .1], hb=('board', .07, 1, .03), eb=[-.6, -.2, .1],
             af=[.07, -.62, -.15], kf=[0, .1, 1], ab=[-.07, -.62, -.17], kb=[0, .1, 1], spin=-180, piv=TOE_RAIL_MID,
             bo=[-.37, 0, -.4], lift=1.21),
        dict(t=.62, pel=[0, .14, -.05], up=[0, 1, -.24], face=[0, .25, 1], bend=-.09, twist=.5, pitch=18, yaw=0,
             hf=('board', .57, 1, .03), ef=[.6, -.2, .1], hb=('board', .07, 1, .03), eb=[-.6, -.2, .1],
             af=[.07, -.65, -.18], kf=[0, .1, 1], ab=[-.07, -.65, -.2], kb=[0, .1, 1], spin=-180, piv=TOE_RAIL_MID,
             bo=[-.37, 0, -.4], lift=1.21),
        dict(t=.71, pel=[0, .28, -.05], up=[0, 1, -.12], face=[.03, .14, 1], bend=-.03, twist=.42, pitch=-5, yaw=0,
             hf=('board', .57, 1, .045), ef=[.6, -.3, .2], hb=('board', .07, 1, .045), eb=[-.6, -.3, .2], af=[.13, -.2, -.06],
             kf=[0, .2, 1], ab=[-.13, -.2, -.08], kb=[0, .2, 1], spin=-153, piv=TOE_RAIL_MID, bo=[-.37, 0, -.07],
             lift=1.2),
        dict(t=.78, pel=[0, .44, -.12], up=[0, 1, -.01], face=[.05, .1, 1], bend=0, twist=.35, pitch=-25, yaw=0,
             hf=('board', .57, 1, .045), ef=[.6, -.4, .3], hb=('board', .07, 1, .045), eb=[-.6, -.4, .3], af=[.2, .01, -.02],
             kf=[.1, .3, 1], ab=[-.2, .01, -.04], kb=[-.1, .3, 1], spin=-90, piv=TOE_RAIL_MID, bo=[-.34, 0, .2],
             lift=1),
        dict(t=.84, pel=[0, .43, -.12], up=[0, 1, .25], face=[.05, .05, 1], bend=.04, twist=.3, pitch=-35, yaw=5,
             hf=('board', .57, 1, .045), ef=[.5, -.45, .4], hb=('board', .07, 1, .045), eb=[-.5, -.45, .4], af=[.2, .3, -.05],
             kf=[.15, .3, 1], ab=[-.2, .3, -.07], kb=[-.15, .3, 1], spin=-66, piv=TOE_RAIL_MID, bo=[-.26, 0, .24],
             lift=.61),
        dict(t=.9, pel=[0, .47, -.06], up=[.03, .9, .35], bend=.04, pitch=-35, yaw=10, hf=('board', .22, 1, .045),
             ef=[.3, -.5, .6], hb=('board', -.22, 1, .045), eb=[-.3, -.5, .6], spin=-27, piv=TOE_RAIL_MID, bo=[0, 0, .08],
             lift=.43)), SMOOTH),
    # (Lifted by the heel rail's middle in the back hand like the cross air's, slid out from under his lifted feet
    # first, turning about it out in front and on over his head, then the palm slid under the middle of the board and
    # the board spun about it there, carried over the back hand so that arm goes straight up, legs hanging long: lifted
    # by the deck it rose and fell through his legs and body, the hand reaching through the board; held at the stance
    # the hand was out by the tail pad and the board sat on his head, his legs knelt. QA, Oct 2026.)
    'AirTrick_helicopter': (keys(
        dict(t=.14, pel=[0, .43, -.1], up=[0, 1, .59], face=[.05, -.4, 1], bend=.12, twist=.15, pitch=-50, yaw=-5,
             hb=('board', 0, -1, .04), eb=[-.3, -.3, 1], hf=[.6, .9, .3], ef=[.3, -.6, .2], kf=[.75, .5, .4],
             kb=[-.75, .5, .4], bt=[12, 0, 0], piv=HEEL_RAIL_MID, bo=[-.01, 0, .29], lift=.38),
        dict(t=.185, pel=[0, .42, -.05], up=[0, 1, .4], face=[.05, -.2, 1], bend=.06, twist=.22, pitch=-38, yaw=-3,
             hb=('board', .37, -1, .04), eb=[-.45, -.3, .65], hf=[.7, .95, .3], ef=[.3, -.6, .2], af=[.2, .36, .14],
             kf=[.4, .5, .7], ab=[-.2, .36, .12], kb=[-.4, .5, .7], bt=[46, 0, 5], piv=HEEL_RAIL_MID,
             bo=[-.32, 0, .62], lift=.46),
        dict(t=.23, pel=[0, .42, -.2], up=[0, 1, .12], face=[.1, 0, 1], twist=.3, pitch=-25, yaw=0,
             hb=('board', .37, -1, .04), eb=[-.6, -.3, .3], hf=[.8, 1, .3], ef=[.3, -.6, .2], af=[.15, .02, .17],
             kf=[.2, .3, 1], ab=[-.15, .02, .15], kb=[-.1, .3, 1], bt=[90, 0, 10], piv=HEEL_RAIL_MID,
             bo=[-.36, 0, .6], lift=.82),
        dict(t=.29, pel=[0, .34, -.09], up=[0, 1, .04], face=[.1, 0, 1], twist=.3, pitch=-18, yaw=0,
             hb=('board', .37, -1, .045, -.045), eb=[-.6, -.1, .3], hf=[.82, 1.02, .25], ef=[.3, -.6, .2],
             af=[.13, -.36, .06], kf=[.2, .3, 1], ab=[-.13, -.34, .04], kb=[-.1, .3, 1], bt=[45, 0, 20],
             piv=HEEL_RAIL_MID, bo=[-.41, 0, .69], lift=1.15),
        dict(t=.37, pel=[0, .36, 0], up=[0, 1, .02], face=[.1, 0, 1], twist=.3, pitch=-10, yaw=0,
             hb=('deck', .37, 0, -.16), eb=[-.6, .1, -.3], hf=[.85, 1.05, .2], ef=[.3, -.6, .2], af=[.1, -.63, .06],
             kf=[.15, .2, 1], ab=[-.1, -.6, .03], kb=[-.1, .2, 1], lift=1.45, bo=[-.59, 0, 0], bt=[0, 0, 30],
             piv=MIDDLE),
        dict(t=.5, pel=[0, .34, 0], up=[0, 1, .02], face=[.1, 0, 1], twist=.3, pitch=-15, yaw=-20,
             hb=('deck', .37, 0, -.16), eb=[-.6, .1, -.3], hf=[.9, 1.1, .1], ef=[.3, -.6, .2], af=[.08, -.68, .1],
             kf=[.15, .2, 1], ab=[-.08, -.65, .06], kb=[-.1, .2, 1], lift=1.47, bo=[-.59, 0, 0], bt=[0, 0, 190],
             piv=MIDDLE),
        dict(t=.63, pel=[0, .36, 0], up=[0, 1, .02], face=[.1, 0, 1], twist=.3, pitch=-10, yaw=10,
             hb=('deck', .37, 0, -.16), eb=[-.6, .1, -.3], hf=[.85, 1.05, .2], ef=[.3, -.6, .2], af=[.1, -.63, .06],
             kf=[.15, .2, 1], ab=[-.1, -.6, .03], kb=[-.1, .2, 1], lift=1.45, bo=[-.59, 0, 0], bt=[0, 0, 340],
             piv=MIDDLE),
        dict(t=.71, pel=[0, .34, -.09], up=[0, 1, .04], face=[.1, 0, 1], twist=.3, pitch=-18, yaw=8,
             hb=('board', .37, -1, .045, -.045), eb=[-.6, -.1, .3], hf=[.82, 1.02, .25], ef=[.3, -.6, .2],
             af=[.13, -.36, .06], kf=[.2, .3, 1], ab=[-.13, -.34, .04], kb=[-.1, .3, 1], bt=[45, 0, 345],
             piv=HEEL_RAIL_MID, bo=[-.41, 0, .69], lift=1.15),
        dict(t=.77, pel=[0, .42, -.21], up=[0, 1, .12], face=[.1, 0, 1], twist=.3, pitch=-25, yaw=5,
             hb=('board', .37, -1, .04), eb=[-.6, -.3, .3], hf=[.8, 1, .3], ef=[.3, -.6, .2], af=[.15, .02, .17],
             kf=[.2, .3, 1], ab=[-.15, .02, .15], kb=[-.1, .3, 1], bt=[90, 0, 350], piv=HEEL_RAIL_MID,
             bo=[-.36, 0, .6], lift=.82),
        dict(t=.815, pel=[0, .42, -.05], up=[0, 1, .4], face=[.05, -.2, 1], bend=.06, twist=.22, pitch=-38, yaw=-3,
             hb=('board', .37, -1, .04), eb=[-.45, -.3, .65], hf=[.7, .95, .3], ef=[.3, -.6, .2], af=[.2, .37, .09],
             kf=[.4, .5, .7], ab=[-.2, .37, .07], kb=[-.4, .5, .7], bt=[14, 0, 355], piv=HEEL_RAIL_MID,
             bo=[-.32, 0, .69], lift=.49),
        dict(t=.86, pel=[0, .43, -.1], up=[0, 1, .59], face=[.05, -.4, 1], bend=.1, twist=.15, pitch=-40, yaw=0,
             hb=('board', 0, -1, .04), eb=[-.3, -.3, 1], hf=[.6, .9, .3], ef=[.3, -.6, .2], kf=[.75, .5, .4],
             kb=[-.75, .5, .4], bt=[12, 0, 360], piv=HEEL_RAIL_MID, bo=[-.01, 0, .29], lift=.38),
        dict(t=.93, pel=[0, .6, -.03], hb=[-.5, .72, .22], lift=0, bt=[0, 0, 360], piv=HEEL_RAIL_MID), final=dict(bt=[0, 0, 360])), SMOOTH),
    # (Lifted by the heel rail, turning about its middle: slid forward from under his lifted feet, then up onto its toe
    # rail out in front, then on over into his hands overhead, deck up, its middle carried over him (the stance sits
    # 37 cm toward the tail of it) and held there, the back hand passing under it to the toe rail to cross, the hands a
    # hand apart along it so it clears his bowed head (gripped together at the middle, the arms couldn't hold it off his
    # crown). Lifted by the toe rail, the heel half swept through his chest on the way up whichever way it turned;
    # rolled up under his feet before they left it, they passed through it; swapping rails across the deck, a hand went
    # through the board; held at the stance, most of it hung out past his front hand. QA, Oct 2026.)
    'AirTrick_cross-air': (keys(
        dict(t=.129, pel=[0, .48, -.01], up=[0, 1, .49], face=[.05, -.4, 1], bend=.12, twist=.15, pitch=-50, yaw=-5,
             hf=('board', .23, -1, .04), ef=[.3, -.3, 1], hb=('board', -.09, -1, .04), eb=[-.3, -.3, 1],
             kf=[.75, .5, .4], kb=[-.75, .5, .4], bt=[35, 0, 0], piv=HEEL_RAIL_MID, bo=[-.01, 0, .29], lift=.43),
        dict(t=.181, pel=[0, .45, -.04], up=[0, 1, .4], face=[.05, -.2, 1], bend=.06, twist=.22, pitch=-38, yaw=-3,
             hf=('board', .53, -1, .04), ef=[.45, -.3, .65], hb=('board', .21, -1, .04), eb=[-.45, -.3, .65],
             af=[.2, .39, .14], kf=[.4, .5, .7], ab=[-.2, .39, .12], kb=[-.4, .5, .7], bt=[52, 0, 0],
             piv=HEEL_RAIL_MID, bo=[-.32, 0, .57], lift=.4),
        dict(t=.253, pel=[0, .42, -.2], up=[0, 1, -.01], face=[.05, 0, 1], twist=.3, pitch=-25, yaw=0,
             hf=('board', .53, -1, .04), ef=[.6, -.3, .3], hb=('board', .21, -1, .04), eb=[-.6, -.3, .3],
             af=[.15, -.1, .16], kf=[.2, .3, 1], ab=[-.15, -.1, .14], kb=[-.1, .3, 1], bt=[90, 0, 0],
             piv=HEEL_RAIL_MID, bo=[-.24, 0, .56], lift=.96),
        dict(t=.285, pel=[0, .39, -.09], up=[0, 1, .03], face=[.05, 0, 1], twist=.32, pitch=-15, yaw=0,
             hf=('board', .47, -1, .04), ef=[.6, -.3, .3], hb=('board', .27, -1, .04), eb=[-.6, -.3, .3],
             af=[.06, -.15, .07], kf=[.15, .25, 1], ab=[-.05, -.15, .05], kb=[-.15, .25, 1], bt=[45, 0, 0],
             piv=HEEL_RAIL_MID, bo=[-.37, 0, .63], lift=1.21),
        dict(t=.335, pel=[0, .37, 0], up=[0, 1, .02], face=[.05, 0, 1], twist=.34, pitch=-30, yaw=0,
             hf=('board', .37, -1, .04), ef=[.6, -.4, .4], hb=('board', .35, 0, 0, -.1), eb=[-.65, -.1, .3],
             af=[0, -.22, .07], kf=[.12, .2, 1], ab=[0, -.22, .03], kb=[-.12, .2, 1], bt=[12, 0, 0],
             piv=HEEL_RAIL_MID, bo=[-.37, 0, .35], lift=1.36),
        dict(t=.39, pel=[0, .47, -.12], up=[0, 1, 0], face=[.05, 0, 1], twist=.35, pitch=-75, yaw=0,
             hf=('board', .31, -1, .04, -.05), ef=[.5, -.5, .6], hb=('board', .43, 1, .04, -.05), eb=[-.7, .1, .3],
             af=[-.04, -.42, .06], kf=[.15, .2, 1], ab=[.05, -.4, -.02], kb=[-.15, .2, 1], piv=HEEL_RAIL_MID,
             bo=[-.37, 0, -.04], lift=1.4),
        dict(t=.48, pel=[0, .46, -.13], up=[0, 1, .02], face=[.05, 0, 1], twist=.35, pitch=-80, yaw=-10,
             hf=('board', .31, -1, .04, -.05), ef=[.5, -.5, .6], hb=('board', .43, 1, .04, -.05), eb=[-.7, .1, .3],
             af=[-.05, -.52, .07], kf=[.15, .1, 1], ab=[.06, -.52, -.03], kb=[-.15, .1, 1], piv=HEEL_RAIL_MID,
             bo=[-.37, 0, -.04], lift=1.4),
        dict(t=.55, pel=[0, .46, -.13], up=[0, 1, .03], face=[.05, 0, 1], twist=.35, pitch=-82, yaw=10,
             hf=('board', .31, -1, .04, -.05), ef=[.5, -.5, .6], hb=('board', .43, 1, .04, -.05), eb=[-.7, .1, .3],
             af=[-.06, -.54, .08], kf=[.15, .1, 1], ab=[.07, -.54, -.04], kb=[-.15, .1, 1], piv=HEEL_RAIL_MID,
             bo=[-.37, 0, -.04], lift=1.4),
        dict(t=.61, pel=[0, .36, 0], up=[0, 1, .03], face=[.05, 0, 1], twist=.34, pitch=-32, yaw=8,
             hf=('board', .37, -1, .04), ef=[.6, -.4, .4], hb=('board', .35, 0, 0, -.1), eb=[-.65, -.1, .3],
             af=[0, -.36, .07], kf=[.12, .15, 1], ab=[0, -.36, .03], kb=[-.12, .15, 1], bt=[12, 0, 0],
             piv=HEEL_RAIL_MID, bo=[-.37, 0, .35], lift=1.36),
        dict(t=.67, pel=[0, .39, -.09], up=[0, 1, .03], face=[.05, 0, 1], twist=.32, pitch=-15, yaw=5,
             hf=('board', .47, -1, .04), ef=[.6, -.3, .3], hb=('board', .27, -1, .04), eb=[-.6, -.3, .3],
             af=[.05, -.22, .07], kf=[.15, .2, 1], ab=[-.05, -.22, .05], kb=[-.15, .2, 1], bt=[45, 0, 0],
             piv=HEEL_RAIL_MID, bo=[-.37, 0, .63], lift=1.21),
        dict(t=.725, pel=[0, .42, -.21], up=[0, 1, -.01], face=[.05, 0, 1], twist=.3, pitch=-25, yaw=5,
             hf=('board', .53, -1, .04), ef=[.6, -.3, .3], hb=('board', .21, -1, .04), eb=[-.6, -.3, .3],
             af=[.15, -.1, .16], kf=[.2, .3, 1], ab=[-.15, -.1, .14], kb=[-.1, .3, 1], bt=[90, 0, 0],
             piv=HEEL_RAIL_MID, bo=[-.24, 0, .56], lift=.96),
        dict(t=.792, pel=[0, .45, -.04], up=[0, 1, .4], face=[.05, -.2, 1], bend=.06, twist=.22, pitch=-38, yaw=-3,
             hf=('board', .53, -1, .04), ef=[.45, -.3, .65], hb=('board', .21, -1, .04), eb=[-.45, -.3, .65],
             af=[.2, .39, .14], kf=[.4, .5, .7], ab=[-.2, .39, .12], kb=[-.4, .5, .7], bt=[39, 0, 0],
             piv=HEEL_RAIL_MID, bo=[-.32, 0, .59], lift=.41),
        dict(t=.83, pel=[0, .48, -.01], up=[0, 1, .49], face=[.05, -.4, 1], bend=.1, twist=.15, pitch=-40, yaw=0,
             hf=('board', .23, -1, .04), ef=[.3, -.3, 1], hb=('board', -.09, -1, .04), eb=[-.3, -.3, 1],
             kf=[.75, .5, .4], kb=[-.75, .5, .4], bt=[35, 0, 0], piv=HEEL_RAIL_MID, bo=[-.01, 0, .29], lift=.43),
        dict(t=.92, pel=[0, .6, -.03], hf=[.55, .9, .3], hb=[-.55, .9, .25], lift=0, piv=HEEL_RAIL_MID)), SMOOTH),
    'AirTrick_jc-air': (keys(
        dict(t=.16, pel=[.35, .66, -.02], up=[.47, .97, .18], bend=.05, pitch=-40, yaw=30,
             hf=('board', .86, 1, .02, .02), ef=[.3, -.4, .7], hb=[-.6, .95, .2], ab=[-.4, .15, -.01], kb=[-.2, .6, .8],
             bt=[0, 29, 0], bo=[-.23, 0, 0], lift=.07),
        dict(t=.26, pel=[.34, .66, -.02], up=[.37, 1, .1], face=[.05, 0, 1], twist=.25, pitch=-30, yaw=10,
             hf=('board', .88, 1, .02, .02), ef=[.15, -.35, .85], hb=[-.8, 1.2, .12], eb=[0, -.5, .8],
             af=[.15, .15, .02], kf=[.1, .3, 1], ab=[-.1, .15, .02], kb=[0, .3, 1],
             bt=[-38, 21, 0], piv=[.9, 0, 0], bo=[-.14, .69, .45]),
        dict(t=.36, pel=[.14, .82, -.02], up=[0, 1, .02], face=[.05, 0, 1], twist=.25, pitch=-20, yaw=-15,
             hf=('board', .9, 1, .02, .02), ef=[0, -.3, 1], hb=[-.95, 1.42, .05], eb=[0, -.5, .8],
             af=[.07, .12, .02], kf=[0, .2, 1], ab=[-.07, .12, .02], kb=[0, .2, 1],
             bt=[45, 79, 0], piv=[.9, 0, 0], bo=[-.39, 1.33, .09]),
        dict(t=.56, pel=[.14, .84, -.02], up=[0, 1, 0], face=[.05, 0, 1], twist=.25, pitch=-30, yaw=-25,
             hf=('board', .9, 1, .02, .02), ef=[0, -.3, 1], hb=[-.98, 1.44, .02], eb=[0, -.5, .8],
             af=[.06, .06, .02], kf=[0, .15, 1], ab=[-.06, .06, .02], kb=[0, .15, 1],
             bt=[45, 81, 0], piv=[.9, 0, 0], bo=[-.39, 1.35, .09]),
        dict(t=.72, pel=[.14, .82, -.02], up=[0, 1, .02], face=[.05, 0, 1], twist=.25, pitch=-30, yaw=-20,
             hf=('board', .9, 1, .02, .02), ef=[0, -.3, 1], hb=[-.96, 1.4, .04], eb=[0, -.5, .8],
             af=[.06, .07, .02], kf=[0, .15, 1], ab=[-.06, .07, .02], kb=[0, .15, 1],
             bt=[45, 79, 0], piv=[.9, 0, 0], bo=[-.39, 1.33, .09]),
        dict(t=.79, pel=[.33, .66, -.03], up=[.37, 1, .1], face=[.05, 0, 1], twist=.25, pitch=-30, yaw=15,
             hf=('board', .88, 1, .02, .02), ef=[.15, -.35, .85], hb=[-.8, 1.2, .12], eb=[0, -.5, .8],
             af=[.15, .15, .02], kf=[.1, .3, 1], ab=[-.1, .15, .02], kb=[0, .3, 1],
             bt=[-38, 21, 0], piv=[.9, 0, 0], bo=[-.14, .69, .45]),
        dict(t=.88, pel=[.35, .66, -.02], up=[.47, .97, .18], bend=.05, pitch=-35, yaw=25,
             hf=('board', .86, 1, .02, .02), ef=[.3, -.4, .7], hb=[-.6, .95, .2], ab=[-.4, .15, -.01], kb=[-.2, .6, .8],
             bt=[0, 29, 0], bo=[-.23, 0, 0], lift=.07)), SMOOTH),
}
