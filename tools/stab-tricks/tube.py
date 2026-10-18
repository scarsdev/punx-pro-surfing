"""The tube tricks in STAB's own key poses, posed for a frontside rider (facing the wall: it rises on his toe side, +z;
the curtain falls beyond his heels). The board stays on its physics under him (the game frees the feet for these).
Held ones (the drags and stances) are 1.0 s loops that start and end on their held pose, swaying between; the
one-shots go out of the tube crouch and back to it.
○ + △:
- Caveman: hunches down knuckle-dragging, arms hanging to the deck, then rears up and beats his chest.
- Coffin: lies back flat along the board, arms crossed on his chest, then sits up and stands.
- Lawndart: stretches out flat over the board like a thrown dart, both hands on the nose, legs out behind him.
- Tube Spit: ducks with his arm over his head as the spit blasts past, then pops up, arms wide.
- Christ Tube (held): stands tall with his arms spread wide.
- Grab 'n' Drag (held): front hand on the toe rail, the back hand trailing in the wall behind.
- Foot Drag (held): crouched on the front leg, the back foot off and dragging in the water behind.
- Layback Drag (held): laid back off the heel side, the back hand trailing in the water behind, front arm forward.
✕ + ○:
- One / Two Hand Drag (held): the back hand, or both, dragging in the wall in a low crouch into it.
- One / Two Hand Roof Drag (held): the front hand, or both, up on the roof of the tube.
- Quick Cut Left / Right: a quick snap of the board one way under him and back, the body countering it.
- Tube Tailslide: the tail breaks loose and slides out round the front foot, then grips again."""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from airs_cross_circle import N  # noqa: E402

ONE = {'smooth': True}
HELD = {'smooth': True}


def keys(*ks, end):
    return [dict(t=0, **N), *ks, dict(t=end, **N)]


def held(pose, sway):
    """A 1.0 s loop on `pose`: out to `sway` (the pose with a few fields changed) at 0.5 s and back."""
    return [dict(t=0, **pose), dict(t=.5, **dict(pose, **sway)), dict(t=1.0, **pose)]


CROUCH = dict(pel=[0, .52, -.02], up=[.08, .93, .35], face=[.15, -.2, 1], bend=.08, twist=.3, pitch=-25, yaw=30,
              kf=[.3, .7, .7], kb=[-.1, .7, .8])
HUNCH = dict(pel=[0, .44, -.04], up=[.04, .78, .62], face=[.1, -.6, .8], bend=.14, twist=.3, pitch=25, yaw=0,
             hf=[.26, .12, .42], ef=[.6, -.2, .2], hb=[-.26, .12, .4], eb=[-.6, -.2, .2], kf=[.3, .6, .8], kb=[-.1, .6, .8])
BEAT = dict(pel=[0, .7, -.03], up=[-.04, 1, .02], face=[.1, .05, 1], twist=.3, pitch=15, yaw=10, kf=[.3, .6, .8], kb=[-.1, .6, .8])
COFFIN = dict(pel=[-.08, .13, 0], up=[-1, .1, 0], face=[0, 1, 0], twist=1, bend=0, pitch=-15, yaw=0,
              af=('deck', .78, -.08, .02), tf=[1, 0, 0], kf=[0, 1, -.1], ab=('deck', .78, .08, .02), tb=[1, 0, 0], kb=[0, 1, .1],
              hf=[-.42, .3, .11], ef=[0, .8, -.6], hb=[-.42, .3, -.11], eb=[0, .8, .6])
SITUP = dict(pel=[-.12, .16, 0], up=[.15, 1, 0], face=[1, 0, 0], twist=1, bend=.04, pitch=-10, yaw=0,
             af=('deck', .5, -.1), tf=[1, 0, 0], kf=[.4, 1, -.1], ab=('deck', .5, .1), tb=[1, 0, 0], kb=[.4, 1, .1],
             hf=('deck', -.2, -.2, .02), hb=('deck', -.2, .2, .02))
DART = dict(pel=[-.12, .42, 0], up=[1, .14, 0], face=[0, -1, .05], twist=1, bend=0, pitch=40, yaw=0,
            hf=('board', .8, -1), ef=[0, 1, -.6], hb=('board', .8, 1), eb=[0, 1, .6],
            af=[-.62, .5, -.1], kf=[0, -1, 0], ab=[-.66, .46, .1], kb=[0, -1, 0])
CHRIST = dict(pel=[0, .7, -.03], up=[-.03, 1, .02], face=[.12, .05, 1], twist=.28, pitch=8, yaw=20,
              hf=[.96, 1.3, .06], ef=[0, -1, .2], hb=[-.96, 1.3, .06], eb=[0, -1, .2], kf=[.3, .6, .8], kb=[-.1, .6, .8])
GRAB_DRAG = dict(CROUCH, pel=[.02, .46, 0], up=[.06, .88, .48], hf=('board', .25, 1), ef=[.3, .4, .8],
                 hb=[-.48, .2, .76], eb=[-.3, .6, .4], yaw=10)
FOOT_DRAG = dict(pel=[.12, .5, -.04], up=[.12, .93, .3], face=[.2, -.15, 1], bend=.08, twist=.35, pitch=-25, yaw=35,
                 ab=[-.72, -.06, -.38], kb=[-.3, .5, -.8], kf=[.4, .7, .6],
                 hf=[.72, .9, .42], ef=[.2, -.7, .3], hb=[-.45, 1.0, -.4], eb=[-.2, -.7, -.3])
LAYBACK = dict(pel=[-.06, .5, -.18], up=[-.05, .6, -.8], face=[.1, .8, .6], bend=-.02, twist=.3, pitch=10, yaw=20,
               hb=[-.5, -.04, -.62], eb=[-.3, .6, -.6], hf=[.65, 1.0, .25], ef=[.2, -.7, .3], kf=[.3, .7, .7], kb=[-.1, .7, .7])
ONE_DRAG = dict(CROUCH, pel=[0, .46, 0], up=[.05, .88, .48], hb=[-.32, .16, .76], eb=[-.3, .6, .4], hf=[.66, .85, .42], ef=[.2, -.7, .3])
TWO_DRAG = dict(CROUCH, pel=[0, .42, .02], up=[.04, .82, .58], bend=.1, hf=[.32, .15, .78], ef=[.3, .6, .4],
                hb=[-.26, .13, .78], eb=[-.3, .6, .4], yaw=0, pitch=-15)
ONE_ROOF = dict(pel=[0, .68, -.02], up=[0, 1, .1], face=[.12, .05, 1], twist=.28, pitch=20, yaw=10,
                hf=[.18, 1.94, .32], ef=[.6, .2, -.4], hb=[-.62, .86, .12], eb=[-.2, -.7, .3], kf=[.3, .6, .8], kb=[-.1, .6, .8])
TWO_ROOF = dict(ONE_ROOF, hb=[-.14, 1.94, .32], eb=[-.6, .2, -.4], pitch=25, yaw=0)


def cut(sign):
    return keys(
        dict(t=.12, pel=[0, .5, -.02], up=[.06, .95, .3], bend=.06, pitch=-25, yaw=25, hf=[.6, .9, .3], hb=[-.6, .9, .25]),
        dict(t=.32, pel=[0, .46, -.02], up=[.08 - .1 * sign, .93, .3], face=[.15 - .45 * sign, -.15, 1], bend=.08,
             twist=.3 + .2 * sign, pitch=-25, yaw=25 - 20 * sign, hf=[.55 + .2 * sign, .92, .35 + .25 * sign],
             hb=[-.6 + .2 * sign, .95, .2 - .25 * sign], bt=[-4 * sign, 0, 30 * sign]),
        dict(t=.55, pel=[0, .5, -.02], up=[.06, .95, .3], bend=.06, pitch=-25, yaw=25, hf=[.6, .9, .3], hb=[-.6, .9, .25],
             bt=[0, 0, -7 * sign]),
        dict(t=.78, bt=[0, 0, 0], **{k: v for k, v in N.items()}), end=1.0)


TRICKS = {
    'FaceTrick_caveman': (keys(
        dict(t=.5, **HUNCH),
        dict(t=.85, **dict(HUNCH, pel=[.04, .43, -.04], hf=[.3, .1, .45], hb=[-.22, .14, .38], pitch=30, yaw=-10)),
        dict(t=1.2, **dict(HUNCH, pel=[-.04, .45, -.04], hf=[.24, .15, .4], hb=[-.3, .1, .42], pitch=30, yaw=15)),
        dict(t=1.5, **BEAT, hf=[.12, 1.22, .24], ef=[.4, -.5, .7], hb=[-.32, 1.1, .38], eb=[-.4, -.5, .7]),
        dict(t=1.66, **BEAT, hf=[.3, 1.1, .38], ef=[.4, -.5, .7], hb=[-.12, 1.22, .24], eb=[-.4, -.5, .7]),
        dict(t=1.82, **BEAT, hf=[.12, 1.22, .24], ef=[.4, -.5, .7], hb=[-.32, 1.1, .38], eb=[-.4, -.5, .7]),
        dict(t=1.98, **BEAT, hf=[.3, 1.1, .38], ef=[.4, -.5, .7], hb=[-.12, 1.22, .24], eb=[-.4, -.5, .7]),
        dict(t=2.25, **dict(BEAT, pitch=35), hf=[.55, 1.45, .35], ef=[.4, -.5, .4], hb=[-.55, 1.45, .3], eb=[-.4, -.5, .4]),
        end=2.67), ONE),
    'FaceTrick_coffin': (keys(
        dict(t=.4, pel=[-.04, .36, -.02], up=[.12, .94, .2], face=[.5, -.1, .85], bend=.06, twist=.5, pitch=-30, yaw=20,
             hf=[.4, .5, .35], hb=[-.35, .45, .3]),
        dict(t=.75, **SITUP),
        dict(t=1.1, **COFFIN),
        dict(t=1.8, **dict(COFFIN, pel=[-.08, .14, 0], pitch=-10)),
        dict(t=2.35, **COFFIN),
        dict(t=2.7, **SITUP),
        dict(t=2.95, pel=[-.06, .38, -.02], up=[.12, .94, .2], face=[.5, -.1, .85], bend=.06, twist=.5, pitch=-30, yaw=20,
             af=('deck', .36, -.06), tf=[.8, 0, .4], hf=[.4, .5, .35], hb=[-.35, .45, .3]),
        end=3.17), ONE),
    'FaceTrick_lawndart': (keys(
        dict(t=.4, pel=[0, .46, -.04], up=[.4, .85, .3], face=[.3, -.4, .85], bend=.1, twist=.5, pitch=-10, yaw=40,
             hf=('board', .7, -1), hb=('board', .7, 1)),
        dict(t=.75, **DART),
        dict(t=1.15, **dict(DART, af=[-.6, .56, -.12], ab=[-.68, .42, .12])),
        dict(t=1.5, **DART),
        dict(t=1.85, pel=[0, .46, -.04], up=[.4, .85, .3], face=[.3, -.4, .85], bend=.1, twist=.5, pitch=-10, yaw=40,
             hf=('board', .7, -1), hb=('board', .7, 1)),
        end=2.17), ONE),
    'FaceTrick_tube-spit': (keys(
        dict(t=.22, pel=[0, .42, -.02], up=[.1, .85, .5], face=[.1, -.4, .9], bend=.12, twist=.3, pitch=-40, yaw=40,
             hf=[-.02, 1.06, .32], ef=[.6, .5, .5], hb=[-.45, .7, .3], eb=[-.3, -.6, .5]),
        dict(t=.42, pel=[0, .4, -.02], up=[.12, .83, .52], face=[.1, -.4, .9], bend=.13, twist=.3, pitch=-42, yaw=45,
             hf=[-.04, 1.02, .34], ef=[.6, .5, .5], hb=[-.45, .7, .3], eb=[-.3, -.6, .5]),
        dict(t=.66, pel=[0, .66, -.03], up=[-.04, 1, .04], twist=.3, pitch=15, yaw=15,
             hf=[.85, 1.42, .2], ef=[0, -1, .2], hb=[-.85, 1.42, .15], eb=[0, -1, .2]),
        end=1.0), ONE),
    'FaceTrick_christ-tube': (held(CHRIST, dict(hf=[.95, 1.36, .02], hb=[-.95, 1.24, .1], up=[-.06, 1, 0], yaw=30)), HELD),
    'FaceTrick_grab-n-drag': (held(GRAB_DRAG, dict(hb=[-.52, .14, .74], pel=[.02, .45, .01], yaw=0)), HELD),
    'FaceTrick_foot-drag': (held(FOOT_DRAG, dict(ab=[-.78, -.08, -.32], pel=[.13, .49, -.03], hb=[-.5, 1.06, -.36])), HELD),
    'FaceTrick_layback-drag': (held(LAYBACK, dict(hb=[-.58, -.05, -.6], up=[-.06, .56, -.83], hf=[.7, 1.05, .2])), HELD),
    'FaceTrick_one-hand-drag': (held(ONE_DRAG, dict(hb=[-.38, .14, .75], up=[.06, .87, .5])), HELD),
    'FaceTrick_two-hand-drag': (held(TWO_DRAG, dict(hf=[.36, .13, .77], hb=[-.3, .12, .77], pel=[0, .41, .03])), HELD),
    'FaceTrick_one-hand-roof-drag': (held(ONE_ROOF, dict(hf=[.12, 1.95, .3], pel=[0, .67, -.02])), HELD),
    'FaceTrick_two-hand-roof-drag': (held(TWO_ROOF, dict(hf=[.14, 1.95, .3], hb=[-.2, 1.95, .3], pel=[0, .67, -.02])), HELD),
    'FaceTrick_quick-cut-left': (cut(1), ONE),
    'FaceTrick_quick-cut-right': (cut(-1), ONE),
    'FaceTrick_tube-tailslide': (keys(
        dict(t=.1, pel=[0, .5, -.02], up=[.06, .95, .3], bend=.06, pitch=-25, yaw=25, hf=[.6, .9, .3], hb=[-.6, .9, .25]),
        dict(t=.26, pel=[.06, .5, -.04], up=[.12, .94, .25], face=[.3, -.1, 1], bend=.07, twist=.4, pitch=-25, yaw=35,
             hf=[.7, .95, .35], hb=[-.5, .9, -.1], bt=[6, 0, -38], piv=[.38, 0, 0]),
        dict(t=.44, pel=[.02, .52, -.03], up=[.08, .95, .28], bend=.06, pitch=-25, yaw=30, hf=[.62, .92, .3], hb=[-.58, .9, .15],
             bt=[2, 0, -10], piv=[.38, 0, 0]),
        end=.6), ONE),
}
