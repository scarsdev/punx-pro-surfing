"""The □ + △ exits in STAB's own key poses: he bails off the board on purpose in the air and rides the pose into the
water (no catch: the game holds the clip's last pose until touchdown ends the ride as an exit). The board leaves him on
its own track. One 1.0 s clip each, the bail made by about 0.6 s so even a short air shows it.
- Pressure Drop: stomps the board away down under him and drops after it like a pencil, arms straight up.
- Fist Pump: stands tall on the board pumping his front fist, then tips back off it, fist still up.
- Back Flop: stands, spreads his arms and falls back flat as a board, legs up, the board kicked out ahead.
- Tuck & Roll: balls up hugging his shins and somersaults forward, the board thrown off behind.
- Nose Dive: reaches out and dives head first toward the face, legs together behind him, the board kicked back.
- Cannonball Exit: jumps off and hugs his knees to his chest, tipped back, the board dropped away to the side.
- Flapper: flaps his arms like wings and pedals his legs as the board falls away below.
- Indy Bail: an indy grab (back hand on the toe rail), then lets the board go behind him and opens into a starfish."""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from airs_cross_circle import N  # noqa: E402
from pose import qrot, quat_axis  # noqa: E402

OPTS = {'smooth': True, 'board_track': True}


def keys(*ks):
    return [dict(t=0, **N), *ks]


def roll(key, deg, center, axis=(1, 0, 0)):
    """The key's body turned whole about `axis` through `center` (flight frame): points, directions and poles."""
    q = quat_axis(axis, deg)
    c = np.array(center, float)
    out = dict(key)
    for f in ['pel', 'hf', 'hb', 'af', 'ab']:
        v = out.get(f)
        if v is not None and not isinstance(v, tuple):
            out[f] = list(c + qrot(q, np.array(v, float) - c))
    for f in ['up', 'face', 'ef', 'eb', 'kf', 'kb']:
        if out.get(f) is not None:
            out[f] = list(qrot(q, out[f]))
    return out


TUCK = dict(pel=[0, .6, 0], up=[0, .88, .45], face=[0, -.3, 1], bend=.14, twist=.2, pitch=-60, yaw=0,
            af=[.12, .44, .14], kf=[0, .7, 1], ab=[-.12, .44, .14], kb=[0, .7, 1],
            hf=[.14, .62, .4], ef=[.7, 0, .2], hb=[-.14, .62, .4], eb=[-.7, 0, .2])
STAR = dict(pel=[0, .8, -.05], up=[0, 1, -.3], face=[0, .3, 1], bend=-.04, twist=.3, pitch=15, yaw=0,
            hf=[.95, 1.45, -.1], ef=[0, -1, .2], hb=[-.95, 1.45, -.1], eb=[0, -1, .2],
            af=[.45, .1, .12], kf=[.3, .2, 1], ab=[-.45, .1, .12], kb=[-.3, .2, 1])

TRICKS = {
    'AirTrick_pressure-drop': (keys(
        dict(t=.14, pel=[0, .5, -.02], up=[.02, .96, .2], bend=.06, pitch=-45, yaw=10, hf=[.5, .95, .3], hb=[-.5, .95, .25],
             kf=[.3, .7, .7], kb=[-.1, .7, .8], af=[.38, .1, 0], ab=[-.38, .1, 0], bo=[0, -.02, 0]),
        dict(t=.34, pel=[0, .82, 0], up=[0, 1, .04], face=[.05, 0, 1], twist=.2, pitch=-20, yaw=0,
             hf=[.15, 1.95, .08], ef=[.2, 0, -.6], hb=[-.15, 1.95, .06], eb=[-.2, 0, -.6],
             af=[.18, .1, .04], kf=[0, .3, 1], ab=[-.18, .1, .04], kb=[0, .3, 1], bo=[.05, -.55, .05], bt=[6, -10, 0]),
        dict(t=.6, pel=[0, .96, 0], up=[0, 1, 0], face=[.05, 0, 1], twist=.2, pitch=-5, yaw=0,
             hf=[.15, 2.15, .04], ef=[.2, 0, -.6], hb=[-.15, 2.15, .02], eb=[-.2, 0, -.6],
             af=[.06, .06, .02], kf=[0, .15, 1], ab=[-.06, .06, .02], kb=[0, .15, 1], bo=[.2, -1.35, .12], bt=[10, -24, 4]),
        dict(t=1.0, pel=[0, .97, 0], up=[0, 1, -.02], face=[.05, 0, 1], twist=.2, pitch=0, yaw=0,
             hf=[.15, 2.15, .02], ef=[.2, 0, -.6], hb=[-.15, 2.15, 0], eb=[-.2, 0, -.6],
             af=[.05, .06, .0], kf=[0, .15, 1], ab=[-.05, .06, 0], kb=[0, .15, 1], bo=[.3, -1.9, .18], bt=[14, -34, 6])), OPTS),
    # (A shorter pump, overhead to the forehead: the full swing to the chest every 0.12 s whipped the arm round.
    # QA, Oct 2026.)
    'AirTrick_fist-pump': (keys(
        dict(t=.18, pel=[0, .76, -.02], up=[0, 1, .04], face=[.15, 0, 1], twist=.25, pitch=-10, yaw=20,
             hf=[.3, 1.66, .18], ef=[.6, -.2, .5], hb=[-.32, .86, .22], eb=[-.3, -.4, -.6]),
        dict(t=.3, pel=[0, .76, -.02], up=[0, 1, .06], pitch=-15, yaw=20,
             hf=[.42, 1.34, .12], ef=[.6, -.8, .1], hb=[-.32, .86, .22], eb=[-.3, -.4, -.6]),
        dict(t=.42, pel=[0, .76, -.02], up=[0, 1, .03], pitch=-8, yaw=20,
             hf=[.28, 1.7, .16], ef=[.6, -.2, .5], hb=[-.32, .88, .2], eb=[-.3, -.4, -.6]),
        dict(t=.54, pel=[0, .76, -.02], up=[0, 1, .06], pitch=-15, yaw=20,
             hf=[.42, 1.34, .12], ef=[.6, -.8, .1], hb=[-.34, .9, .18], eb=[-.3, -.4, -.6]),
        dict(t=.68, pel=[0, .82, -.08], up=[0, .96, -.28], face=[.15, .2, 1], pitch=5, yaw=20,
             hf=[.25, 1.74, -.05], ef=[.6, -.2, .5], hb=[-.6, 1.05, -.35], eb=[-.3, -.6, .2],
             af=[.38, .12, .06], ab=[-.38, .12, .04], bo=[.03, -.02, .12]),
        dict(t=1.0, pel=[0, .74, -.22], up=[0, .72, -.7], face=[.15, .7, .7], bend=-.03, pitch=20, yaw=20,
             hf=[.22, 1.42, -.68], ef=[.6, -.2, .5], hb=[-.7, .9, -.75], eb=[-.3, -.6, .2],
             af=[.36, .3, .22], kf=[.2, .5, .8], ab=[-.36, .24, .18], kb=[-.1, .5, .8], bo=[.12, -.25, .65], bt=[-8, 6, 0])), OPTS),
    'AirTrick_back-flop': (keys(
        dict(t=.2, pel=[0, .77, -.02], up=[0, 1, -.04], face=[.05, .1, 1], twist=.25, pitch=-5, yaw=0,
             hf=[.92, 1.32, 0], ef=[0, -1, .3], hb=[-.92, 1.32, 0], eb=[0, -1, .3]),
        dict(t=.45, pel=[0, .8, -.2], up=[0, .55, -.84], face=[.05, .85, .55], twist=.25, pitch=10, yaw=0,
             hf=[.95, 1.0, -.62], ef=[0, -1, .3], hb=[-.95, 1.0, -.62], eb=[0, -1, .3],
             af=[.22, .42, .3], kf=[.1, .7, .7], ab=[-.22, .38, .28], kb=[-.1, .7, .7], bo=[0, -.3, .55], bt=[30, 0, 0]),
        dict(t=.72, pel=[0, .7, -.32], up=[0, .12, -1], face=[.05, 1, .1], twist=.25, pitch=12, yaw=0,
             hf=[.98, .68, -.72], ef=[0, -1, .3], hb=[-.98, .68, -.72], eb=[0, -1, .3],
             af=[.14, .95, .85], kf=[0, .6, -.8], ab=[-.14, .92, .87], kb=[0, .6, -.8], bo=[0, -.9, 1.2], bt=[55, 0, 10]),
        dict(t=1.0, pel=[0, .66, -.34], up=[0, .06, -1], face=[.05, 1, .05], twist=.25, pitch=12, yaw=0,
             hf=[1.0, .62, -.74], ef=[0, -1, .3], hb=[-1.0, .62, -.74], eb=[0, -1, .3],
             af=[.14, 1.0, .85], kf=[0, .6, -.8], ab=[-.14, .96, .87], kb=[0, .6, -.8], bo=[0, -1.4, 1.7], bt=[75, 0, 15])), OPTS),
    'AirTrick_tuck-and-roll': (keys(
        dict(t=.14, **TUCK, bo=[0, -.05, -.05]),
        dict(t=.3, **roll(TUCK, 80, [0, .62, .1]), bo=[0, -.5, -.6], spin=-40),
        dict(t=.48, **roll(TUCK, 170, [0, .62, .1]), bo=[0, -.95, -1.2], spin=-110),
        dict(t=.68, **roll(TUCK, 255, [0, .62, .1]), bo=[0, -1.35, -1.75], spin=-180),
        dict(t=1.0, **roll(TUCK, 320, [0, .62, .1]), bo=[0, -1.9, -2.4], spin=-250)), OPTS),
    'AirTrick_nose-dive': (keys(
        dict(t=.16, pel=[0, .52, -.04], up=[0, .9, .4], face=[.05, -.2, 1], bend=.1, pitch=-30, yaw=0,
             hf=[.3, .62, .5], ef=[.5, -.4, .2], hb=[-.3, .62, .5], eb=[-.5, -.4, .2], kf=[.2, .7, .8], kb=[-.2, .7, .8]),
        dict(t=.26, pel=[0, .66, .02], up=[0, .78, .6], face=[.05, -.5, .85], bend=.06, twist=.1, pitch=-5, yaw=0,
             hf=[.12, 1.05, .9], ef=[.6, -.4, -.2], hb=[-.12, 1.05, .88], eb=[-.6, -.4, -.2],
             af=[.08, .32, -.1], kf=[.1, .05, 1], ab=[-.08, .33, -.11], kb=[-.1, .05, 1], bo=[0, -.12, -.27], bt=[-10, 5, 0]),
        dict(t=.36, pel=[0, .78, .08], up=[0, .62, .78], face=[.05, -.75, .62], bend=.02, twist=.2, pitch=20, yaw=0,
             hf=[.12, 1.5, 1.15], ef=[.6, -.5, -.3], hb=[-.12, 1.5, 1.13], eb=[-.6, -.5, -.3],
             af=[.08, .22, -.24], kf=[0, -.6, 1], ab=[-.08, .24, -.26], kb=[0, -.6, 1], bo=[0, -.25, -.55], bt=[-20, 10, 0]),
        dict(t=.6, pel=[0, .86, .2], up=[0, -.42, .91], face=[.05, -.9, -.42], bend=0, twist=.2, pitch=35, yaw=0,
             hf=[.07, .4, 1.22], ef=[.6, .3, 0], hb=[-.07, .4, 1.21], eb=[-.6, .3, 0],
             af=[.06, 1.22, -.58], kf=[0, -1, -.3], ab=[-.06, 1.2, -.6], kb=[0, -1, -.3], bo=[0, -1.0, -1.35], bt=[-40, 30, 0]),
        dict(t=1.0, pel=[0, .86, .24], up=[0, -.55, .84], face=[.05, -.84, -.55], bend=0, twist=.2, pitch=35, yaw=0,
             hf=[.06, .32, 1.2], ef=[.6, .3, 0], hb=[-.06, .32, 1.19], eb=[-.6, .3, 0],
             af=[.05, 1.32, -.5], kf=[0, -1, -.3], ab=[-.05, 1.3, -.52], kb=[0, -1, -.3], bo=[0, -1.6, -1.9], bt=[-55, 45, 0])), OPTS),
    'AirTrick_cannonball-exit': (keys(
        dict(t=.16, pel=[0, .52, -.02], up=[.02, .95, .22], bend=.08, pitch=-45, yaw=10, hf=[.5, .9, .3], hb=[-.5, .9, .25]),
        # (The feet spring off the deck before they tuck: tucked straight from it, they rose while still held to it.)
        dict(t=.21, pel=[0, .62, -.01], up=[.02, .93, .1], bend=.1, pitch=-50, yaw=6, hf=[.35, .92, .35], hb=[-.35, .92, .32],
             af=[.34, .2, .04], kf=[.2, .9, .5], ab=[-.34, .2, .04], kb=[-.2, .9, .5]),
        dict(t=.36, pel=[0, .82, 0], up=[0, .85, -.5], face=[0, .5, .85], bend=.12, twist=.2, pitch=-55, yaw=0,
             af=[.1, .77, .22], kf=[0, 1, .5], ab=[-.1, .77, .22], kb=[0, 1, .5],
             hf=[.12, .98, .42], ef=[.7, 0, .1], hb=[-.12, .98, .42], eb=[-.7, 0, .1], bo=[.3, -.45, .25], bt=[30, 0, 10]),
        dict(t=.6, pel=[0, .84, 0], up=[0, .85, -.5], face=[0, .5, .85], bend=.14, twist=.2, pitch=-55, yaw=0,
             af=[.1, .79, .22], kf=[0, 1, .5], ab=[-.1, .79, .22], kb=[0, 1, .5],
             hf=[.12, .98, .42], ef=[.7, 0, .1], hb=[-.12, .98, .42], eb=[-.7, 0, .1], bo=[.55, -1.0, .45], bt=[60, 0, 20]),
        dict(t=1.0, pel=[0, .84, 0], up=[0, .85, -.52], face=[0, .52, .85], bend=.14, twist=.2, pitch=-55, yaw=0,
             af=[.1, .79, .22], kf=[0, 1, .5], ab=[-.1, .79, .22], kb=[0, 1, .5],
             hf=[.12, .98, .42], ef=[.7, 0, .1], hb=[-.12, .98, .42], eb=[-.7, 0, .1], bo=[.8, -1.6, .65], bt=[85, 0, 30])), OPTS),
    'AirTrick_flapper': (keys(*[
        dict(t=t, pel=[0, .84, -.02], up=[0, 1, .02], face=[.05, 0, 1], twist=.25, pitch=-10, yaw=0,
             **(dict(hf=[.82, 1.58, -.05], ef=[0, -1, .2], hb=[-.82, 1.58, -.05], eb=[0, -1, .2]) if i % 2 == 0 else
                dict(hf=[.8, .82, .08], ef=[0, 1, .2], hb=[-.8, .82, .08], eb=[0, 1, .2])),
             **(dict(af=[.14, .32, .32], kf=[0, .6, 1], ab=[-.14, .14, -.18], kb=[0, .2, 1]) if i % 2 == 0 else
                dict(af=[.14, .14, -.18], kf=[0, .2, 1], ab=[-.14, .32, .32], kb=[0, .6, 1])),
             bo=[0, -.35 - 1.5 * t, .15 + .25 * t], bt=[10 * t, 25 * t, 0])
        for i, t in enumerate([.2, .32, .44, .56, .68, .8, 1.0])]), OPTS),
    # (The board pulled up under him toe rail up to the back hand, so he grabs it crouched, not folded onto the deck:
    # reaching down to a flat board, his front knee shut to 31 degrees. QA, Oct 2026.)
    'AirTrick_indy-bail': (keys(
        dict(t=.16, pel=[-.05, .43, 0], up=[.17, .98, .54], face=[.02, -.2, 1], bend=.06, twist=.3, pitch=0, yaw=15,
             hb=('board', 0, 1), eb=[-.2, -.4, .8], hf=[.7, 1.05, .35], ef=[.3, -.5, .3], kf=[.4, .8, .5], kb=[-.2, .7, .6],
             bt=[-54, -14, 0], lift=.18, bo=[-.17, 0, .28]),
        dict(t=.38, pel=[-.05, .43, 0], up=[.17, .98, .55], face=[.02, -.2, 1], bend=.06, twist=.3, pitch=0, yaw=15,
             hb=('board', .01, 1), eb=[-.2, -.4, .8], hf=[.75, 1.1, .35], ef=[.3, -.5, .3], kf=[.4, .8, .5], kb=[-.2, .7, .6],
             bt=[-56, -10, 0], lift=.19, bo=[-.17, 0, .29]),
        dict(t=.56, **dict(STAR, pel=[0, .74, -.04], up=[0, 1, -.2]), bo=[-.3, -.6, -.35], bt=[40, -20, -30]),
        dict(t=1.0, **STAR, bo=[-.6, -1.5, -.8], bt=[80, -45, -70])), OPTS),
}
