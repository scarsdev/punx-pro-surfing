"""The ✕ + ○ air family in STAB's own key poses (a trial kept apart from the game; the user, Oct 14 2026: "try doing
all of the circle+X air tricks as a test", "keep them separate from the stab game files").

Each is one cycle of an air (1.0 s, the game's KSPS-trick slot): out of the flight crouch, into the trick, held, and
back to the crouch for the landing. The tricks as they are known (no reference data; the poses are ours):
- Lien Air: the front hand grabs the heel rail ahead of the front foot; he leans out over the heel side with the back
  arm thrown up and back, the front knee tucked, the board tipped heel-side.
- Tweaker: the back hand grabs the toe rail between the feet; the front knee comes up to the chest, the back leg
  straightens and shoves the tail out behind him, the front arm points down the line.
- Nac Nac: the back foot comes off the board and swings out behind, away from the wave, leg straight; the front hand
  holds the toe rail by the front foot, the back arm reaches up.
- Roastbeef: a deep crouch, the back hand reaching down between his legs to the heel rail; the front arm out over
  the nose for balance, head down to the grab.
- Indian Air: the back hand holds the heel rail at the middle of the board, both feet off: the legs scissor, the front
  leg kicking out over the nose and the back leg back past the tail, the front arm out ahead for balance.
- Heelflip: he pops his feet up off the deck, knees tucked, arms wide, while the board turns a full flip under him
  (the other way to a kickflip), and catches it with both feet.
- Monkeyman: hunched far forward over the nose like a monkey on a branch, the front hand holding the nose, the back
  leg kicked up behind him and the back arm swinging up.
- Nuclear: the back hand reaches across his body to the toe rail ahead of the front foot; the front arm swings up and
  back overhead, the front knee tucked high, the chest turned to the nose and the board's nose up.
Usage: python airs_cross_circle.py <out-dir>   (then: node --import tsx tools/stab-tricks/bake.ts)"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from pose import capture  # noqa: E402

N = {}  # the flight crouch (pose.NEUTRAL)


def trick(*holds, into=.2, out=.78):
    """Out of the crouch into the first hold by `into` s, through the holds, back to the crouch at 1.0 s."""
    keys = [dict(t=0, **N)]
    for i, h in enumerate(holds):
        keys.append(dict(t=into + (out - into) * (i / max(1, len(holds) - 1)), **h))
    keys.append(dict(t=1.0, **N))
    return keys


TRICKS = {
    'lien': trick(
        dict(pel=[.12, .5, -.16], up=[.05, .86, -.5], face=[.35, .1, 1], bend=.05, twist=.35, pitch=-45, yaw=30,
             hf=('board', .55, -1), ef=[.3, .1, 1], hb=[-.55, 1.62, -.55], eb=[-.3, .2, -1],
             kf=[.35, .7, .7], kb=[-.2, .3, .9], board=[-22, 16, 0]),
        dict(pel=[.13, .48, -.2], up=[.04, .82, -.56], face=[.35, .12, 1], bend=.06, twist=.38, pitch=-48, yaw=32,
             hf=('board', .58, -1), ef=[.3, .1, 1], hb=[-.6, 1.68, -.6], eb=[-.3, .2, -1],
             kf=[.35, .7, .7], kb=[-.2, .3, .9], board=[-28, 20, 0])),
    'tweaker': trick(
        dict(pel=[.06, .58, .02], up=[.18, .96, .05], face=[.6, 0, 1], bend=.08, twist=.55, pitch=-35, yaw=45,
             hb=('board', -.08, 1), eb=[-.2, -.3, .8], hf=[.95, .95, .45], ef=[.2, -.5, .2],
             kf=[.45, .85, .55], kb=[-.4, -.1, .7], board=[-26, 14, -26]),
        dict(pel=[.08, .56, .03], up=[.2, .95, .06], face=[.65, 0, 1], bend=.09, twist=.6, pitch=-38, yaw=50,
             hb=('board', -.1, 1), eb=[-.2, -.3, .8], hf=[1.0, .98, .48], ef=[.2, -.5, .2],
             kf=[.45, .85, .55], kb=[-.4, -.1, .7], board=[-30, 18, -32])),
    'nacnac': trick(
        dict(pel=[.06, .7, .02], up=[.1, 1, .16], face=[.1, 0, 1], bend=.04, twist=.2, pitch=-20, yaw=-40,
             hf=('board', .45, 1), ef=[.2, -.4, .6], hb=[-.45, 1.58, -.15], eb=[-.4, .2, -.5],
             ab=[-.72, .42, -.58], kb=[-.4, .2, -.6], board=[0, 6, 0]),
        dict(pel=[.07, .72, .02], up=[.1, 1, .18], face=[.1, 0, 1], bend=.04, twist=.2, pitch=-20, yaw=-48,
             hf=('board', .47, 1), ef=[.2, -.4, .6], hb=[-.5, 1.62, -.2], eb=[-.4, .2, -.5],
             ab=[-.8, .5, -.66], kb=[-.4, .2, -.6], board=[0, 8, 0]), out=.74),
    'roastbeef': trick(
        dict(pel=[0, .44, .06], up=[-.05, .86, .5], face=[.05, -.4, 1], bend=.1, twist=.15, pitch=-55, yaw=-5,
             hb=('board', -.02, -1, .02, .0), eb=[-.1, -.3, 1], hf=[.85, .78, .55], ef=[.3, -.6, .3],
             kf=[.6, .6, .5], kb=[-.6, .6, .5], board=[28, 10, 0]),
        dict(pel=[0, .42, .07], up=[-.05, .84, .54], face=[.05, -.45, 1], bend=.11, twist=.15, pitch=-58, yaw=-5,
             hb=('board', 0, -1, .02, .0), eb=[-.1, -.3, 1], hf=[.9, .8, .58], ef=[.3, -.6, .3],
             kf=[.65, .6, .5], kb=[-.65, .6, .5], board=[32, 12, 0])),
    'indian': trick(
        dict(pel=[0, .68, -.02], up=[.02, 1, .1], face=[.1, 0, 1], bend=.03, twist=.2, pitch=-35, yaw=10,
             hf=[.75, 1.05, .45], ef=[.3, -.5, .3], hb=('board', -.05, -1), eb=[-.6, -.3, -.2],
             af=[.82, .5, .18], kf=[.5, .9, .2], ab=[-.85, .3, -.12], kb=[-.4, -.2, .5], board=[22, 4, 0], lift=.3),
        dict(pel=[0, .7, -.02], up=[.02, 1, .1], face=[.1, 0, 1], bend=.03, twist=.2, pitch=-38, yaw=10,
             hf=[.8, 1.1, .48], ef=[.3, -.5, .3], hb=('board', -.05, -1), eb=[-.6, -.3, -.2],
             af=[.9, .58, .22], kf=[.5, .9, .2], ab=[-.92, .26, -.16], kb=[-.4, -.2, .5], board=[24, 6, 0], lift=.32), into=.24, out=.74),
    'heelflip': [
        dict(t=0, **N),
        dict(t=.14, pel=[0, .74, -.03], up=[.03, 1, .1], twist=.25, af=[.36, .2, -.02], ab=[-.36, .22, -.02],
             kf=[.3, .6, .8], kb=[-.1, .6, .8], hf=[.7, 1.0, .25], hb=[-.7, 1.0, .2], pitch=-45, yaw=10, spin=40, lift=.06),
        dict(t=.36, pel=[0, .86, -.04], up=[.03, 1, .12], twist=.25, af=[.33, .48, .06], ab=[-.33, .5, .06],
             kf=[.3, .6, .8], kb=[-.1, .6, .8],
             hf=[.78, 1.05, .2], hb=[-.78, 1.05, .15], pitch=-60, yaw=5, spin=180, lift=.16),
        dict(t=.6, pel=[0, .8, -.04], up=[.03, 1, .12], twist=.25, af=[.35, .36, .03], ab=[-.35, .38, .03],
             kf=[.3, .6, .8], kb=[-.1, .6, .8],
             hf=[.72, 1.0, .25], hb=[-.72, 1.0, .2], pitch=-58, yaw=8, spin=330, lift=.12),
        dict(t=.74, pel=[0, .62, -.04], up=[.04, 1, .12], twist=.25, kf=[.3, .6, .8], kb=[-.1, .6, .8],
             hf=[.66, .95, .27], hb=[-.66, .95, .22], pitch=-35, yaw=20, spin=360, lift=0),
        dict(t=1.0, spin=360, **N)],
    'monkeyman': trick(
        dict(pel=[.18, .5, .02], up=[.66, .7, .12], face=[.6, -.6, 1], bend=.12, twist=.4, pitch=-15, yaw=15,
             hf=('board', .8, 1, .03, .03), ef=[.3, -.4, .8], hb=[-.65, 1.25, -.2], eb=[-.3, .1, -.8],
             ab=[-.9, .72, -.1], kb=[-.5, -.4, .3], kf=[.4, .6, .6], board=[0, -6, 0]),
        dict(pel=[.2, .48, .02], up=[.7, .66, .12], face=[.6, -.62, 1], bend=.13, twist=.42, pitch=-12, yaw=15,
             hf=('board', .82, 1, .03, .03), ef=[.3, -.4, .8], hb=[-.72, 1.32, -.24], eb=[-.3, .1, -.8],
             ab=[-.98, .82, -.12], kb=[-.5, -.4, .3], kf=[.4, .6, .6], board=[0, -8, 0])),
    'nuclear': trick(
        dict(pel=[.1, .52, .04], up=[.22, .9, .2], face=[1, -.1, .55], bend=.08, twist=.7, pitch=-30, yaw=35,
             hb=('board', .6, 1), eb=[.1, -.6, .9], hf=[.25, 1.75, -.45], ef=[.3, .4, -1],
             kf=[.55, .8, .45], kb=[-.2, .4, .9], board=[12, 24, 10]),
        dict(pel=[.11, .5, .05], up=[.24, .88, .22], face=[1, -.12, .52], bend=.09, twist=.72, pitch=-32, yaw=38,
             hb=('board', .63, 1), eb=[.1, -.6, .9], hf=[.2, 1.8, -.52], ef=[.3, .4, -1],
             kf=[.55, .8, .45], kb=[-.2, .4, .9], board=[14, 28, 12])),
}

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '_captures')
    os.makedirs(out, exist_ok=True)
    for name, keys in TRICKS.items():
        cap = capture('AirTrick_' + name, keys)
        json.dump(cap, open(os.path.join(out, f'AirTrick_{name}.json'), 'w'))
        print(name, len(cap['joints']), 'frames', 'board track' if 'spin' in cap else '')
