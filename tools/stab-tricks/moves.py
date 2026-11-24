"""The □ + △ moves in STAB's own key poses (the user, Oct 18 2026), and the backside versions of the moves that lean to a
rail or reach for the wall. The turn moves' timing is their legs' in src/surf-arc-moves.ts (the board's heading and
bank come from the physics; the clip is the rider on it). Frontside the top-turn rail is the heel side and the wall is
on the toes; backside the other way round: `r` is the side he leans to (-1 heel, +1 toe), `w` the wall's side.
- Gouge: down into a deep crouch on the rail, the back hand trailing on the water, the front arm leading round.
- Revert Cutback: the cutback's lean, then up over the board as it spins on round under him, arms out, and back down.
- Rebound: the cutback's lean, then compressed hard into the foam, arms up, and extended out of it.
- Tail Chuck: up tall, then a violent compression kicking the tail out, arms thrown forward, and absorbed.
- Layback Slide: snapped, then laid right back off the rail as the tail slides, the back hand on the water, and up.
- Chop Hop: a crouch and a little ollie, the board popped up under his feet, and landed.
- Super Stall (held): sat back on the tail, both hands buried in the wall.
The backside tube drags (_bs): the frontside drags with the hands, the lean and the rail grab on the other side."""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from airs_cross_circle import N  # noqa: E402
import tube  # noqa: E402

OPTS = {'smooth': True}
HELD = {'smooth': True}


def keys(*ks, end):
    return [dict(t=0, **N), *ks, dict(t=end, **N)]


def lean(r, compress=.5, k=.3):
    """The body down on the rail on side r: hips low, chest over toward it."""
    return dict(pel=[0, .66 - .24 * compress, -.04 + .07 * r], up=[.06, .93, .12 + k * r], face=[.2, -.1, 1], bend=.06 + .06 * compress,
                twist=.35, pitch=-30, yaw=30, kf=[.3, .7, .7], kb=[-.1, .7, .8])


def carve(r, deep=1.):
    """The carve's arms: the back hand trailing low on the water on the rail side, the front arm leading round.
    (The leading hand low and out over the nose, below his eyes: backside it sat in front of his face, frontside it
    waved at head height; the trailing hand within reach of the water. QA, Oct 2026.)"""
    lead = max(r, 0)
    return dict(hb=[-.45, .55 - .3 * deep, .1 + .42 * r], eb=[-.3, -.6, .5 * r],
                hf=[.6 + .08 * lead, .85 - .1 * deep - .18 * lead, .12 + .42 * r], ef=[.3, -.6, .5 * r])


def gouge(r):
    return keys(
        dict(t=.22, **lean(r, .6), **carve(r, .5)),
        dict(t=.55, **lean(r, 1.05, .48), **carve(r, 1.)),
        dict(t=.8, **lean(r, .7, .25), **carve(r, .6)),
        end=1.0)


def revert(r):
    return keys(
        dict(t=.3, **lean(r, .8, .32), **carve(r, .8)),
        dict(t=.7, **lean(r, 1.0, .36), **carve(r, 1.)),
        dict(t=.9, pel=[0, .6, -.03], up=[.04, 1, .1], face=[.35 * r + .15, 0, 1], twist=.45, pitch=-25, yaw=-30 * r,
             hf=[.75, 1.2, -.3 * r], ef=[.2, -.7, .3], hb=[-.75, 1.15, .3 * r], eb=[-.2, -.7, .3]),
        dict(t=1.15, pel=[0, .58, -.03], up=[.02, 1, .08], face=[.5 * r + .15, 0, 1], twist=.55, pitch=-25, yaw=-40 * r,
             hf=[.8, 1.2, -.4 * r], ef=[.2, -.7, .3], hb=[-.8, 1.2, .4 * r], eb=[-.2, -.7, .3]),
        dict(t=1.38, pel=[0, .5, -.04], up=[.06, .95, .2], bend=.06, twist=.35, pitch=-30, yaw=25,
             hf=[.7, .9, .35], hb=[-.65, .9, .2]),
        end=1.64)


def rebound(r):
    return keys(
        dict(t=.3, **lean(r, .8, .32), **carve(r, .8)),
        dict(t=.72, **lean(r, 1.0, .36), **carve(r, 1.)),
        dict(t=.95, pel=[0, .4, -.04 + .05 * r], up=[.1, .88, .3 + .15 * r], face=[.2, -.2, 1], bend=.12, twist=.35, pitch=-20, yaw=20,
             hf=[.55, 1.25, .15], ef=[.2, -.6, .3], hb=[-.55 - .15 * max(r, 0), 1.2 - .25 * max(r, 0), .1], eb=[-.2, -.6, .3], kf=[.35, .7, .7], kb=[-.1, .7, .8]),
        dict(t=1.12, pel=[0, .42, -.04 + .05 * r], up=[.1, .9, .28 + .12 * r], face=[.2, -.2, 1], bend=.1, twist=.35, pitch=-25, yaw=20,
             hf=[.6, 1.15, .2], ef=[.2, -.6, .3], hb=[-.6, 1.1, .15], eb=[-.2, -.6, .3], kf=[.35, .7, .7], kb=[-.1, .7, .8]),
        dict(t=1.38, pel=[0, .62, -.03], up=[.04, 1, .1], twist=.3, pitch=-20, yaw=30, hf=[.85, 1.05, .35], hb=[-.8, 1.0, .2]),
        end=1.6)


def chuck(r):
    return keys(
        dict(t=.1, pel=[0, .72, -.03], up=[.02, 1, .08], twist=.3, pitch=-15, yaw=30, hf=[.6, 1.05, .3], hb=[-.6, 1.0, .25]),
        # (The arms thrown low and wide, below his chin, and the back one swept back low past the hip: thrown to face
        # height they covered his face and came back through the shoulder, a pop; thrown in 0.16 s they whipped round.
        # QA, Oct 2026.)
        dict(t=.3, pel=[-.04, .45, -.04 + .06 * r], up=[.16, .88, .3 + .25 * r], face=[.3, -.2, 1], bend=.1, twist=.45, pitch=-35, yaw=40,
             hf=[.85, .7, .35 + .2 * r], ef=[.3, -.5, .4], hb=[.45, .65, .35 + .2 * r], eb=[-.1, -.5, .6],
             kf=[.35, .7, .7], kb=[-.3, .5, .8]),
        dict(t=.39, pel=[-.02, .48, -.04 + .03 * r], up=[.12, .9, .27 + .12 * r], face=[.25, -.2, 1], bend=.08, twist=.4, pitch=-32, yaw=35,
             hf=[.78, .8, .35 + .1 * r], ef=[.3, -.5, .4], hb=[-.1, .55, .35 + .1 * r], eb=[-.2, -.5, .5],
             kf=[.35, .7, .7], kb=[-.2, .6, .8]),
        dict(t=.48, pel=[0, .5, -.04], up=[.08, .93, .25], bend=.07, twist=.35, pitch=-30, yaw=30, hf=[.7, .9, .35], hb=[-.5, .9, .3]),
        end=.63)


def layback(r):
    return keys(
        dict(t=.18, pel=[0, .5, -.04], up=[.1, .92, .3], bend=.07, twist=.4, pitch=-30, yaw=35, hf=[.7, .95, .35], hb=[-.5, .9, .25]),
        # (Its chest facing mirrored with the side: one facing for both sides turned the backside chest 140 degrees
        # against the hips, crossed the arms and flipped the torso. QA, Oct 2026.)
        dict(t=.45, pel=[-.06, .36, .2 * r], up=[-.05, .55, .83 * r], face=[.15, -.75 * r, .65], bend=-.02, twist=.35,
             pitch=10, yaw=20, hb=[-.45, .0, .7 * r], eb=[-.3, .6, .3 * r], hf=[.62, .95, -.25 * r], ef=[.2, -.7, -.3 * r],
             kf=[.35, .7, .7], kb=[-.1, .7, .8]),
        dict(t=.7, pel=[-.07, .35, .22 * r], up=[-.06, .52, .85 * r], face=[.15, -.75 * r, .65], bend=-.02, twist=.35,
             pitch=12, yaw=25, hb=[-.5, -.02, .72 * r], eb=[-.3, .6, .3 * r], hf=[.66, 1.0, -.28 * r], ef=[.2, -.7, -.3 * r],
             kf=[.35, .7, .7], kb=[-.1, .7, .8]),
        dict(t=.95, pel=[0, .5, -.04], up=[.06, .95, .2], bend=.06, twist=.35, pitch=-30, yaw=25, hf=[.7, .9, .35], hb=[-.6, .9, .2]),
        end=1.1)


def stall(w):
    """Sat back on the tail, both hands buried in the wall on side w."""
    # (Backside sat further back toward the wall and lower, or the hands stop at the knee. QA, Oct 2026.)
    if w > 0:
        pose = dict(pel=[-.28, .42, -.04 + .05 * w], up=[-.2, .95, .18 * w], face=[.2, -.1, 1], bend=.06, twist=.35, pitch=-20, yaw=35,
                    ab=('deck', -.62, 0), kb=[-.2, .6, .8], kf=[.3, .6, .8],
                    hf=[.12, .3, .76 * w], ef=[.3, .6, .4 * w], hb=[-.42, .24, .76 * w], eb=[-.3, .6, .4 * w])
        return tube.held(pose, dict(pel=[-.3, .41, -.04 + .05 * w], hf=[.08, .28, .78 * w], hb=[-.46, .22, .78 * w]))
    pose = dict(pel=[-.3, .34, -.15], up=[-.3, .8, -.55], face=[.2, -.1, 1], bend=0, twist=.35, pitch=-20, yaw=35,
                ab=('deck', -.62, 0), kb=[-.2, .6, .8], kf=[.3, .6, .8],
                hf=[.12, .15, -.55], ef=[.3, .2, -1], hb=[-.42, .15, -.55], eb=[-.3, .2, -1])
    return tube.held(pose, dict(pel=[-.32, .33, -.15], hf=[.08, .14, -.56], hb=[-.46, .14, -.56]))


def mirror_wall(keys):
    """A frontside tube drag reached the other way: hands, elbows, the lean and a rail grab onto the other side."""
    out = []
    for k in keys:
        k = dict(k)
        for f in ['hf', 'hb']:
            v = k.get(f)
            if isinstance(v, tuple) and v[0] == 'board':
                k[f] = (v[0], v[1], -v[2], *v[3:])
            elif v is not None and not isinstance(v, tuple):
                k[f] = [v[0], v[1], -v[2]]
        for f in ['ef', 'eb']:
            if k.get(f) is not None:
                k[f] = [k[f][0], k[f][1], -k[f][2]]
        # (A low drag keeps its whole lean into the wall, lower, the spine not curled away from it: eased upright it
        # stopped with the hands at the knees, an upright squat. QA, Oct 2026.)
        low = any(isinstance(k.get(f), list) and k[f][1] < .6 for f in ('hf', 'hb')) or isinstance(k.get('hf'), tuple)
        if k.get('up') is not None:
            k['up'] = [k['up'][0], k['up'][1], -k['up'][2] + (0 if low else .2)]
        if k.get('pel') is not None:
            # (Not lower still from a crouch already this deep: at 0.28 the game's leg sank the planted foot 3 cm into
            # the deck.)
            drop = .04 if low and k['pel'][1] > .38 else 0
            k['pel'] = [k['pel'][0], k['pel'][1] - drop, -k['pel'][2] - (.12 if low else .08)]
        if low and k.get('bend') is not None:
            k['bend'] = 0
        if low and isinstance(k.get('hf'), list) and k['hf'][1] > .7:
            k['hf'] = [k['hf'][0], k['hf'][1] - .15, k['hf'][2]]
        out.append(k)
    return out


TRICKS = {}
for name, make in [('gouge', gouge), ('revert-cutback', revert), ('rebound', rebound), ('tail-chuck', chuck), ('layback-slide', layback)]:
    TRICKS['FaceTrick_' + name] = (make(-1), OPTS)
    TRICKS['FaceTrick_' + name + '_bs'] = (make(1), OPTS)
TRICKS['FaceTrick_chop-hop'] = (keys(
    dict(t=.14, pel=[0, .46, -.04], up=[.04, .96, .22], bend=.06, pitch=-35, yaw=20, hf=[.55, .82, .35], hb=[-.55, .82, .3]),
    dict(t=.3, pel=[0, .76, -.03], up=[.03, 1, .1], pitch=-40, yaw=20, af=[.37, .4, 0], ab=[-.37, .44, 0],
         hf=[.75, 1.08, .3], hb=[-.75, 1.08, .25], lift=.3, bt=[0, 8, 0]),
    dict(t=.46, pel=[0, .78, -.03], up=[.03, 1, .1], pitch=-40, yaw=20, af=[.37, .42, 0], ab=[-.37, .44, 0],
         hf=[.75, 1.1, .3], hb=[-.75, 1.1, .25], lift=.33, bt=[0, -4, 0]),
    dict(t=.62, pel=[0, .5, -.04], up=[.05, .96, .2], bend=.06, pitch=-30, yaw=20, hf=[.6, .85, .35], hb=[-.6, .85, .3]),
    end=.9), OPTS)
TRICKS['FaceTrick_super-stall'] = (stall(1), HELD)
TRICKS['FaceTrick_super-stall_bs'] = (stall(-1), HELD)
for name in ['grab-n-drag', 'one-hand-drag', 'two-hand-drag', 'one-hand-roof-drag', 'two-hand-roof-drag']:
    keys_, opts = tube.TRICKS['FaceTrick_' + name]
    TRICKS['FaceTrick_' + name + '_bs'] = (mirror_wall(keys_), opts)
# (Leaned this far into the wall the game's leg lands the planted front foot 3 cm under where it's keyed, into the
# deck; keyed that much higher it stands on it. QA, Oct 2026.)
TRICKS['FaceTrick_grab-n-drag_bs'] = ([dict(k, af=('deck', .38, 0, .123)) for k in TRICKS['FaceTrick_grab-n-drag_bs'][0]], HELD)
