"""The ○ + △ face tricks in STAB's own key poses: held while riding the face, the board on its ordinary physics under
him (the game frees the feet for these clips, so they stand where the clip puts them). One-shot, out of the riding
stance and back to it (2.67 s, the shove-it 2.5 s), smooth through the keys.
- Hang Ten: cross-steps up to the nose, both feet side by side with the toes over it, leaning back, and walks back,
  the arms loose and low the whole way.
- Cheater's Five: drops into a deep crouch on the back leg and slides the front foot out to the nose.
- Cruzer: stands up tall and casual, arms folded across his chest, leaning back, chin up.
- Manual: steps back onto the tail and wheelies the nose up out of the water, arms out balancing it.
- Sitter: turns to face the nose and sits down on the deck, knees up, hands on them, then stands again.
- Dark Slide: hops the board over fins up, rides it upside down in a low crouch, then hops it back.
- Head Stand: bends down, hands on the deck either side, head on the stringer, and kicks his legs straight up.
- Shove-it Ollie: pops the board up, shoves it round a full turn under his feet, lands it and claims it, arms up."""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from airs_cross_circle import N  # noqa: E402

OPTS = {'smooth': True}


def keys(*ks, end=2.67, final=None, ends=None):
    """From the riding stance through the keys and back to it (`final`: what the end keeps, such as a board turned a
    full 360, so it doesn't unwind; `ends`: what both ends hold instead of the stance's own, such as its arms)."""
    return [dict(t=0, **N, **(ends or {})), *ks, dict(t=end, **N, **(ends or {}), **(final or {}))]


ARMS_OUT = dict(hf=[.95, 1.12, .32], ef=[.2, -.7, .3], hb=[-.85, 1.1, .18], eb=[-.2, -.7, .3])
# The hang ten's arms (user, Nov 6 2026: "did a hang ten and the arms are going wild"): loose and low the whole way, as
# noseriders carry them. The hands hang out from the hips a forearm below the chest, elbows soft and pointing back (the
# rig rolls the forearm with the elbow's bend, so the palms face in toward him, not up), keyed from the pelvis so they
# walk up the board with him and sway only a few centimetres with each step. Keyed at shoulder height out along the
# board, fixed in the board's frame as he walked past them, and swapped across a single step (the back hand from in
# front of him to out of reach behind him), they flew about at up to 600 deg/s, the shoulders wrung round.
def calm(pel, f, b, ef, eb):
    """Arms at offsets from the pelvis key (front hand f, back hand b), with their elbow poles."""
    return dict(hf=[pel[0] + f[0], pel[1] + f[1], pel[2] + f[2]], ef=ef, hb=[pel[0] + b[0], pel[1] + b[1], pel[2] + b[2]], eb=eb)


WALK_EF, WALK_EB = [.17, -.13, -.98], [-.45, -.14, -.88]  # (elbows back and a little out, square to the board)
HANG_EF, HANG_EB = [-.18, -.18, -.97], [-.7, -.27, -.66]  # (the same, the chest turned to the nose)
HANG_PEL = [.66, .78, .02]
HANG = dict(pel=HANG_PEL, up=[-.14, 1, .05], face=[.55, 0, 1], twist=.45, pitch=-25, yaw=40,
            af=('deck', .82, -.05), tf=[1, 0, .1], ab=('deck', .72, .1), tb=[1, 0, .3], kf=[.6, .4, .7], kb=[.5, .4, .8],
            **calm(HANG_PEL, [.49, .07, -.11], [-.56, 0, .11], HANG_EF, HANG_EB))
# (QA, Oct 2026: the front foot planted where the leg reaches on the game's longer nose (further out it hovered 4 cm
# off the deck), the pelvis forward and down over it, the hands out at chest height, not a hands-up W.)
CHEAT = dict(pel=[-.04, .36, -.06], up=[.18, .94, .26], face=[.35, -.1, 1], bend=.08, twist=.35, pitch=-35, yaw=40,
             af=('deck', .58, 0), tf=[.7, 0, .7], kf=[.6, .5, .6], kb=[-.1, .7, .8],
             hf=[1.0, .66, .4], ef=[.2, -.7, .3], hb=[-.7, .66, .2], eb=[-.2, -.7, .3])
FOLD = dict(pel=[-.04, .7, -.04], up=[-.18, 1, 0], face=[.2, .1, 1], twist=.3, pitch=18, yaw=30,
            hf=[-.13, 1.28, .2], ef=[.2, -.7, .9], hb=[.13, 1.26, .22], eb=[-.2, -.7, .9], kf=[.2, .6, .8], kb=[-.1, .6, .8])
MANUAL = dict(pel=[-.36, .62, -.04], up=[-.2, 1, .08], face=[.2, 0, 1], twist=.3, pitch=-20, yaw=35,
              ab=('deck', -.64, 0), kb=[-.2, .6, .8], hf=[.75, .95, .5], ef=[.2, -.7, .3], hb=[-.9, .95, -.3],
              eb=[-.2, -.7, .3], bt=[0, 16, 0], piv=[-.86, 0, 0])
SIT = dict(pel=[-.14, .16, 0], up=[.04, 1, 0], face=[1, 0, 0], twist=1, bend=.06, pitch=-8, yaw=0,
           af=('deck', .34, -.11), tf=[1, 0, 0], kf=[.4, 1, -.1], ab=('deck', .34, .11), tb=[1, 0, 0], kb=[.4, 1, .1],
           hf=[.24, .5, -.16], ef=[-.2, -.3, -1], hb=[.24, .5, .16], eb=[-.2, -.3, 1])
DARK = dict(pel=[0, .5, -.04], up=[.05, .95, .2], face=[.15, -.1, 1], bend=.06, twist=.3, pitch=-35, yaw=25,
            af=('top', .38, 0), ab=('top', -.38, 0), kf=[.3, .6, .8], kb=[-.1, .6, .8],
            hf=[.85, .9, .42], ef=[.2, -.7, .3], hb=[-.8, .92, .3], eb=[-.2, -.7, .3], spin=180, bt=[0, 0, 14])
# (High enough over the hands for the crown to rest on the deck: 7 cm lower his head sank into it. QA, Oct 2026.)
STAND = dict(pel=[.1, .79, 0], up=[0, -1, 0], face=[0, 0, -1], twist=.25, pitch=0, yaw=0,
             hf=('deck', .34, .13, .03), ef=[.3, .3, -1], hb=('deck', -.14, .13, .03), eb=[-.3, .3, -1],
             af=[.18, 1.48, -.04], kf=[0, 0, -1], ab=[.02, 1.48, -.04], kb=[0, 0, -1])

TRICKS = {
    'FaceTrick_hang-ten': (keys(
        dict(t=.28, pel=[.14, .66, -.02], up=[.05, 1, .1], twist=.3, yaw=35, ab=[.02, .27, .14], kb=[0, .6, 1],
             **calm([.14, .66, -.02], [.58, 0, .07], [-.49, .01, .25], WALK_EF, WALK_EB)),
        dict(t=.5, pel=[.34, .7, 0], up=[0, 1, .08], twist=.35, yaw=40, ab=('deck', .56, .12), tb=[.6, 0, .8],
             **calm([.34, .7, 0], [.55, .01, .09], [-.53, .01, .22], WALK_EF, WALK_EB)),
        dict(t=.74, pel=[.48, .72, .01], up=[-.04, 1, .06], twist=.4, yaw=40, ab=('deck', .56, .12), tb=[.6, 0, .8],
             af=[.72, .3, -.06], kf=[.5, .5, .7], **calm([.48, .72, .01], [.55, .04, .05], [-.52, -.01, .23], WALK_EF, WALK_EB)),
        dict(t=.98, pel=[.58, .75, .02], up=[-.08, 1, .05], twist=.42, yaw=40, ab=('deck', .56, .12), tb=[.6, 0, .8],
             af=('deck', .82, -.05), tf=[1, 0, .1], **calm([.58, .75, .02], [.52, .04, .06], [-.56, -.01, .16], WALK_EF, WALK_EB)),
        # (Into the hang as the chest turns to the nose with the last step: the arms turn with it.)
        dict(t=1.12, **dict(HANG, ab=[.66, .28, .12], tb=[.8, 0, .5],
                            **calm(HANG_PEL, [.48, .07, -.13], [-.54, -.02, .21], HANG_EF, HANG_EB))),
        dict(t=1.32, **HANG),
        dict(t=1.7, **dict(HANG, pel=[.67, .8, .02], up=[-.18, 1, .04],
                           **calm([.67, .8, .02], [.49, .09, -.13], [-.59, 0, .12], HANG_EF, HANG_EB))),
        dict(t=1.98, **HANG),
        dict(t=2.12, **dict(HANG, pel=[.5, .74, 0], ab=[.42, .28, .08], tb=[.6, 0, .8],
                            **calm([.5, .74, 0], [.48, .07, -.13], [-.54, -.02, .21], HANG_EF, HANG_EB))),
        dict(t=2.26, pel=[.3, .7, -.02], up=[0, 1, .08], twist=.35, yaw=35, ab=('deck', .02, .02), tb=[0, 0, 1],
             af=[.66, .3, -.04], tf=[1, 0, .1], **calm([.3, .7, -.02], [.55, .02, .07], [-.53, .01, .17], WALK_EF, WALK_EB)),
        dict(t=2.42, pel=[.12, .66, -.03], up=[.03, 1, .1], twist=.3, yaw=30, ab=('deck', -.3, 0), af=[.5, .26, 0],
             **calm([.12, .66, -.03], [.56, 0, .08], [-.5, .01, .24], WALK_EF, WALK_EB)),
        # (Out of and back to the riding stance with the arms as low as the game holds them riding, not the stance's
        # own, a hand higher: the hand-over each way is short.)
        ends=calm([0, .64, -.04], [.57, 0, .09], [-.5, .01, .25], WALK_EF, WALK_EB)), OPTS),
    'FaceTrick_cheaters-five': (keys(
        dict(t=.3, pel=[-.06, .52, -.05], up=[.1, .97, .2], bend=.05, twist=.3, pitch=-30, yaw=35, af=[.58, .2, 0],
             kf=[.5, .6, .6], hf=[.8, .85, .4], hb=[-.6, .85, .3]),
        dict(t=.6, **CHEAT),
        dict(t=1.3, **dict(CHEAT, pel=[-.08, .38, -.06], hf=[1.0, .78, .5], hb=[-.6, .9, .32])),
        dict(t=2.0, **CHEAT),
        dict(t=2.28, pel=[-.06, .52, -.05], up=[.1, .97, .2], bend=.05, twist=.3, pitch=-30, yaw=35, af=[.58, .2, 0],
             kf=[.5, .6, .6], hf=[.8, .85, .4], hb=[-.6, .85, .3])), OPTS),
    'FaceTrick_cruzer': (keys(
        dict(t=.45, **FOLD),
        dict(t=1.2, **dict(FOLD, pel=[-.05, .71, -.05], up=[-.13, 1, 0], yaw=15, pitch=12)),
        dict(t=1.8, **dict(FOLD, pel=[-.03, .7, -.04], up=[-.08, 1, .03], yaw=40, pitch=6)),
        dict(t=2.25, **dict(FOLD, pel=[-.03, .7, -.04])),
    ), OPTS),
    'FaceTrick_manual': (keys(
        dict(t=.22, pel=[-.14, .64, -.04], up=[0, 1, .1], twist=.3, yaw=30, ab=[-.52, .26, 0], kb=[-.2, .6, .8], **ARMS_OUT),
        dict(t=.42, pel=[-.28, .61, -.04], up=[-.08, 1, .1], twist=.3, yaw=30, ab=('deck', -.64, 0), kb=[-.2, .6, .8], **ARMS_OUT),
        dict(t=.7, **MANUAL),
        dict(t=1.1, **dict(MANUAL, bt=[0, 19, 0], hf=[.65, 1.05, .5], hb=[-.9, .95, -.3])),
        dict(t=1.5, **dict(MANUAL, bt=[0, 14, 0], hf=[.7, 1.0, .4], hb=[-.9, .95, -.25])),
        dict(t=1.9, **dict(MANUAL, bt=[0, 18, 0])),
        dict(t=2.2, pel=[-.26, .62, -.04], up=[-.04, 1, .1], twist=.3, yaw=30, ab=('deck', -.64, 0), kb=[-.2, .6, .8],
             bt=[0, 0, 0], piv=[-.86, 0, 0], **ARMS_OUT),
        dict(t=2.4, pel=[-.12, .63, -.04], up=[0, 1, .1], twist=.3, yaw=30, ab=[-.52, .26, 0], kb=[-.2, .6, .8], **ARMS_OUT)), OPTS),
    # (The back foot steps up beside the front one before he sits, and the hands go to his knees, no hand back on the
    # deck: sat down onto a back foot still planted behind him, the back knee folded shut, and the deck hand, just out
    # of reach, flew up to the knee in a frame with the body. QA, Oct 2026.)
    'FaceTrick_sitter': (keys(
        dict(t=.3, pel=[-.04, .4, -.02], up=[.12, .94, .2], face=[.5, -.1, .85], bend=.06, twist=.5, pitch=-30, yaw=20,
             hf=[.4, .55, .35], hb=[-.35, .5, .3]),
        dict(t=.55, pel=[-.1, .3, 0], up=[.08, 1, .05], face=[.85, 0, .5], bend=.06, twist=.8, pitch=-15, yaw=10,
             af=('deck', .36, -.06), tf=[.8, 0, .4], kf=[.4, 1, -.1], ab=[-.04, .17, .16], kb=[.6, .7, .4],
             hf=[.3, .5, -.05], ef=[-.2, -.3, -1], hb=[.02, .44, .24], eb=[-.2, -.3, 1]),
        dict(t=.8, **dict(SIT, ab=[.22, .22, .12], kb=[.4, 1, .1])),
        dict(t=1.0, **SIT),
        dict(t=1.45, **dict(SIT, up=[-.04, 1, 0], pitch=-2, yaw=-15)),
        dict(t=1.9, **SIT),
        dict(t=2.1, **dict(SIT, ab=[.22, .22, .12], kb=[.4, 1, .1])),
        dict(t=2.33, pel=[-.1, .3, 0], up=[.08, 1, .05], face=[.85, 0, .5], bend=.06, twist=.8, pitch=-15, yaw=10,
             af=('deck', .36, -.06), tf=[.8, 0, .4], kf=[.4, 1, -.1], ab=[-.04, .17, .16], kb=[.6, .7, .4],
             hf=[.3, .5, -.05], ef=[-.2, -.3, -1], hb=[.02, .44, .24], eb=[-.2, -.3, 1])), OPTS),
    # (Feet hopped higher and the board lifted less as it flips under them: its rail swung up through his shins. Held
    # flat upside down until he hops off it: the turn sagged 8 degrees short of flat into his toes. QA, Oct 2026.)
    'FaceTrick_dark-slide': (keys(
        dict(t=.25, pel=[0, .48, -.04], up=[.04, .97, .2], bend=.06, pitch=-35, yaw=20, hf=[.6, .85, .35], hb=[-.6, .85, .3]),
        dict(t=.42, pel=[0, .76, -.03], up=[.03, 1, .12], pitch=-45, yaw=15, af=[.36, .5, -.12], ab=[-.36, .52, -.12],
             hf=[.75, 1.05, .35], hb=[-.75, 1.05, .3], spin=95, lift=.2),
        dict(t=.6, **dict(DARK, pel=[0, .58, -.04], bt=[0, 0, 4]), lift=.03),
        dict(t=1.1, **DARK),
        dict(t=1.6, **dict(DARK, pel=[0, .47, -.05], bt=[0, 0, 20], hf=[.9, .85, .45], hb=[-.85, .95, .28])),
        dict(t=1.85, **dict(DARK, bt=[0, 0, 8])),
        dict(t=1.89, **dict(DARK, bt=[0, 0, 8])),
        dict(t=2.02, pel=[0, .76, -.03], up=[.03, 1, .12], pitch=-45, yaw=15, af=[.36, .5, -.12], ab=[-.36, .52, -.12],
             hf=[.75, 1.05, .35], hb=[-.75, 1.05, .3], spin=275, lift=.2),
        dict(t=2.2, pel=[0, .52, -.04], up=[.04, .97, .2], bend=.06, pitch=-35, yaw=20, hf=[.6, .85, .35], hb=[-.6, .85, .3],
             spin=360), final=dict(spin=360)), OPTS),
    'FaceTrick_head-stand': (keys(
        dict(t=.45, pel=[.08, .5, -.22], up=[0, .25, .97], face=[0, -.97, .25], bend=.08, twist=.25, pitch=-20, yaw=0,
             hf=('deck', .34, .13, .03), ef=[.3, .5, -.6], hb=('deck', -.14, .13, .03), eb=[-.3, .5, -.6]),
        dict(t=.75, pel=[.1, .67, -.08], up=[0, -.75, .66], face=[0, -.66, -.75], twist=.25, pitch=0, yaw=0,
             hf=('deck', .34, .13, .03), ef=[.3, .3, -1], hb=('deck', -.14, .13, .03), eb=[-.3, .3, -1],
             af=[.2, .67, -.3], kf=[0, .3, -1], ab=[0, .6, -.3], kb=[0, .3, -1]),
        dict(t=1.05, **STAND),
        dict(t=1.55, **dict(STAND, af=[.22, 1.47, -.1], ab=[-.02, 1.47, .02])),
        dict(t=1.95, **STAND),
        dict(t=2.2, pel=[.1, .67, -.08], up=[0, -.75, .66], face=[0, -.66, -.75], twist=.25, pitch=0, yaw=0,
             hf=('deck', .34, .13, .05), ef=[.3, .3, -1], hb=('deck', -.14, .13, .05), eb=[-.3, .3, -1],
             af=[.2, .62, -.3], kf=[0, .3, -1], ab=[0, .6, -.3], kb=[0, .3, -1]),
        dict(t=2.45, pel=[.06, .5, -.2], up=[0, .3, .95], face=[0, -.95, .3], bend=.08, twist=.25, pitch=-20, yaw=0,
             hf=('deck', .34, .13, .03), ef=[.3, .5, -.6], hb=('deck', -.14, .13, .03), eb=[-.3, .5, -.6])), OPTS),
    'FaceTrick_shove-it-ollie': (keys(
        dict(t=.28, pel=[0, .46, -.04], up=[.04, .96, .22], bend=.06, pitch=-35, yaw=20, hf=[.55, .82, .35], hb=[-.55, .82, .3]),
        dict(t=.45, pel=[0, .8, -.03], up=[.03, 1, .1], pitch=-45, yaw=15, af=[.36, .52, 0], ab=[-.36, .55, 0],
             hf=[.8, 1.15, .3], hb=[-.8, 1.15, .25], lift=.2, bt=[0, 0, 70]),
        dict(t=.68, pel=[0, .86, -.03], up=[.03, 1, .1], pitch=-55, yaw=10, af=[.36, .6, 0], ab=[-.36, .62, 0],
             hf=[.85, 1.2, .3], hb=[-.85, 1.2, .25], lift=.26, bt=[0, 0, 200]),
        dict(t=.9, pel=[0, .7, -.03], up=[.03, 1, .1], pitch=-45, yaw=15, af=[.37, .22, 0], ab=[-.37, .24, 0],
             hf=[.75, 1.05, .3], hb=[-.75, 1.05, .25], lift=.12, bt=[0, 0, 340]),
        dict(t=1.05, pel=[0, .48, -.04], up=[.05, .96, .2], bend=.06, pitch=-30, yaw=20, hf=[.6, .85, .35], hb=[-.6, .85, .3],
             bt=[0, 0, 360]),
        dict(t=1.4, pel=[0, .72, -.03], up=[-.03, 1, .04], twist=.25, pitch=-5, yaw=25, bt=[0, 0, 360],
             hf=[.42, 1.82, .1], ef=[.6, 0, .4], hb=[-.42, 1.82, .08], eb=[-.6, 0, .4]),
        dict(t=1.9, pel=[0, .74, -.03], up=[-.05, 1, .03], twist=.25, pitch=0, yaw=30, bt=[0, 0, 360],
             hf=[.45, 1.85, .05], ef=[.6, 0, .4], hb=[-.45, 1.85, .05], eb=[-.6, 0, .4]),
        dict(t=2.2, pel=[0, .64, -.04], bt=[0, 0, 360], **ARMS_OUT), end=2.5, final=dict(bt=[0, 0, 360])), OPTS),
}
