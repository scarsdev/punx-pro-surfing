"""The ✕ + ○ air family in STAB's own key poses (a trial kept apart from the game; the user, Oct 14 2026: "try doing
all of the circle+X air tricks as a test", "keep them separate from the stab game files").

Each is one cycle of an air (1.0 s, the game's KSPS-trick slot): out of the flight crouch, into the trick, held, and
back to the crouch for the landing. The tricks as they are known (no reference data; the poses are ours):
- Lien Air: the front hand grabs the heel rail just ahead of the front foot; knees bent, the front one tucked, the board
  drawn up and tweaked into the hand (heel rail up, nose up) so he stands out over the heel rail, upright and laid
  back a little, the back arm up and back with its elbow bent, looking down the line at the landing.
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
(Captured by tricks.py.)"""
N = {}  # the flight crouch (pose.NEUTRAL)


def trick(*holds, into=.2, out=.78):
    """Out of the crouch into the first hold by `into` s, through the holds, back to the crouch at 1.0 s."""
    keys = [dict(t=0, **N)]
    for i, h in enumerate(holds):
        keys.append(dict(t=into + (out - into) * (i / max(1, len(holds) - 1)), **h))
    keys.append(dict(t=1.0, **N))
    return keys


TRICKS = {
    # (Rolling the heel rail up keeps the grab, just ahead of the front foot, in reach of a body that stays upright, and
    # shows him beside the board, not behind it, when it faces the camera in the air.)
    'lien': trick(
        dict(pel=[.05, .4, .05], up=[.18, .9, -.36], face=[.5, -.12, 1], bend=.05, twist=.45, pitch=-22, yaw=55,
             hf=('board', .4, -1), ef=[.5, .3, -.8], hb=[-.42, 1.52, -.3], eb=[-.3, -.6, -.5],
             kf=[.75, .55, .35], kb=[.8, .25, .45], board=[45, 20, 0]),
        dict(pel=[.05, .4, .05], up=[.18, .9, -.36], face=[.5, -.12, 1], bend=.05, twist=.45, pitch=-22, yaw=55,
             hf=('board', .4, -1), ef=[.5, .3, -.8], hb=[-.45, 1.56, -.32], eb=[-.3, -.6, -.5],
             kf=[.75, .55, .35], kb=[.8, .25, .45], board=[52, 22, 0])),
    # (The board brought to the hand by its own motion, not the body dragged down to it: slid back under him toward the
    # toe side, rolled toe rail up and its nose lifted about his back foot, so the toe rail by his front foot comes up
    # within reach of a body that stays nearly upright, front knee up, the back leg reaching to the tail. Grabbed
    # further down, the reach code sank him onto the deck in a ball; pitched up hard about the back foot, the deck ran
    # through his hips; leaning out to it he read as a hunched ball. QA, Oct 2026.)
    'tweaker': trick(
        dict(pel=[.1, .5, -.07], up=[.24, 1, .21], face=[.6, -.2, 1], bend=.08, twist=.55, pitch=-25, yaw=45,
             hb=('board', .43, 1, .045), eb=[-.2, -.3, .8], hf=[.95, 1.0, .45], ef=[.2, -.5, .2],
             kf=[.45, .85, .55], kb=[-1.24, -.1, .7], bt=[-45, 21, 0], piv=[-.38, 0, 0], bo=[-.23, 0, .29], lift=.23),
        dict(pel=[.11, .5, -.07], up=[.25, 1, .22], face=[.65, -.2, 1], bend=.09, twist=.6, pitch=-28, yaw=50,
             hb=('board', .43, 1, .045), eb=[-.2, -.3, .8], hf=[1.0, 1.02, .48], ef=[.2, -.5, .2],
             kf=[.45, .85, .55], kb=[-1.24, -.1, .7], bt=[-46, 22, 0], piv=[-.38, 0, 0], bo=[-.24, 0, .3], lift=.24)),
    'roastbeef': trick(
        # (The board rolled heel rail up and lifted toward the toe side, so the back hand reaches down between the knees
        # to the middle of the heel rail from a crouch: squatted to the deck he folded short of it. QA, Oct 2026.)
        dict(pel=[0, .42, -.04], up=[0, 1, .55], face=[.05, -.4, 1], bend=.12, twist=.15, pitch=-50, yaw=-5,
             hb=('board', -.12, -1, .02, 0), eb=[-.1, -.3, 1], hf=[.85, .9, .55], ef=[.3, -.6, .3],
             kf=[.75, .5, .4], kb=[-.75, .5, .4], bt=[58, 0, 0], lift=.2, bo=[0, 0, .2]),
        dict(pel=[0, .43, -.04], up=[0, 1, .57], face=[.05, -.45, 1], bend=.12, twist=.15, pitch=-53, yaw=-5,
             hb=('board', -.1, -1, .02, 0), eb=[-.1, -.3, 1], hf=[.9, .92, .58], ef=[.3, -.6, .3],
             kf=[.78, .5, .4], kb=[-.78, .5, .4], bt=[61, 2, 0], lift=.21, bo=[0, 0, .21])),
    # (The board brought up beside his heel-side hip, its deck turned to him, held by the middle of the heel rail, so
    # both legs scissor free of it: pulled up under him he sat astride it in a split. QA, Oct 2026.)
    'indian': trick(
        dict(pel=[0, .62, -.02], up=[.02, 1, -.2], face=[.1, 0, 1], bend=.03, twist=.2, pitch=-35, yaw=10,
             hf=[.75, 1.05, .45], ef=[.3, -.5, .3], hb=('board', -.05, -1), eb=[-.6, -.3, -.2],
             af=[.95, .45, .15], kf=[.5, .9, .2], ab=[-.8, .35, .05], kb=[-.4, -.2, .5], bt=[75, 4, 0], lift=.55, bo=[0, 0, -.25]),
        dict(pel=[0, .63, -.02], up=[.02, 1, -.2], face=[.1, 0, 1], bend=.03, twist=.2, pitch=-38, yaw=10,
             hf=[.8, 1.1, .48], ef=[.3, -.5, .3], hb=('board', -.05, -1), eb=[-.6, -.3, -.2],
             af=[1.0, .48, .18], kf=[.5, .9, .2], ab=[-.86, .33, .03], kb=[-.4, -.2, .5], bt=[77, 6, 0], lift=.56, bo=[0, 0, -.26]), into=.24, out=.74),
    'heelflip': [
        dict(t=0, **N),
        dict(t=.14, pel=[0, .74, -.03], up=[.03, 1, .1], twist=.25, af=[.36, .2, -.02], ab=[-.36, .22, -.02],
             kf=[.3, .6, .8], kb=[-.1, .6, .8], hf=[.7, 1.0, .25], hb=[-.7, 1.0, .2], pitch=-45, yaw=10, spin=40, lift=.06),
        dict(t=.36, pel=[0, .86, -.04], up=[.03, 1, .12], twist=.25, af=[.33, .48, .06], ab=[-.33, .5, .06],
             kf=[.3, .6, .8], kb=[-.1, .6, .8],
             hf=[.78, 1.05, .2], hb=[-.78, 1.05, .15], pitch=-60, yaw=5, spin=180, lift=.16),
        dict(t=.6, pel=[0, .8, -.04], up=[.03, 1, .12], twist=.25, af=[.35, .5, .03], ab=[-.35, .52, .03],
             kf=[.3, .6, .8], kb=[-.1, .6, .8],
             hf=[.72, 1.0, .25], hb=[-.72, 1.0, .2], pitch=-58, yaw=8, spin=330, lift=.12),
        dict(t=.74, pel=[0, .62, -.04], up=[.04, 1, .12], twist=.25, kf=[.3, .6, .8], kb=[-.1, .6, .8],
             hf=[.66, .95, .27], hb=[-.66, .95, .22], pitch=-35, yaw=20, spin=360, lift=0),
        dict(t=1.0, spin=360, **N)],
    # (Out over the nose with the nose lifted to his hand about the back foot: reaching on along a flat board, he was
    # dragged 26 cm after it. QA, Oct 2026.)
    'monkeyman': trick(
        dict(pel=[.38, .51, .02], up=[.63, .7, .12], face=[.6, -.6, 1], bend=.12, twist=.4, pitch=-15, yaw=15,
             hf=('board', .73, 1, .03, .03), ef=[.3, -.4, .8], hb=[-.65, 1.25, -.2], eb=[-.3, .1, -.8],
             ab=[-.7, .72, -.1], kb=[-.5, -.4, .3], kf=[.4, .6, .6], board=[0, -6, 0], bt=[0, 17, 0], piv=[-.38, 0, 0]),
        dict(pel=[.4, .49, .02], up=[.67, .66, .12], face=[.6, -.62, 1], bend=.13, twist=.42, pitch=-12, yaw=15,
             hf=('board', .75, 1, .03, .03), ef=[.3, -.4, .8], hb=[-.72, 1.32, -.24], eb=[-.3, .1, -.8],
             ab=[-.78, .82, -.12], kb=[-.5, -.4, .3], kf=[.4, .6, .6], board=[0, -8, 0], bt=[0, 18, 0], piv=[-.38, 0, 0]), out=.72),
    'nuclear': trick(
        # (The board slid out under his toes and its toe rail rolled up, so the back hand takes it by the front foot
        # reaching across, both feet staying on their spots, the front knee bent but not shut, the front arm up and back:
        # the nose pitched up only for show, he was dragged down to the rail, front knee folded to 25 degrees; reached
        # for from an upright stance, the back foot slid 25 cm up the deck. QA, Oct 2026.)
        dict(pel=[.05, .49, .04], up=[.36, .9, .48], face=[1, -.1, .55], bend=.08, twist=.7, pitch=-30, yaw=35,
             hb=('board', .54, 1, .05, .025), eb=[.1, -.6, .9], hf=[-.05, 1.45, -.45], ef=[.3, .4, -1],
             kf=[.96, .9, .19], kb=[-.2, .4, .9], board=[-12, 38, 10], bt=[-40, -5, 0], lift=.01, bo=[-.02, 0, .44]),
        dict(pel=[.06, .49, .05], up=[.37, .89, .49], face=[1, -.12, .52], bend=.09, twist=.72, pitch=-32, yaw=38,
             hb=('board', .54, 1, .05, .025), eb=[.1, -.6, .9], hf=[-.08, 1.5, -.5], ef=[.3, .4, -1],
             kf=[.96, .9, .19], kb=[-.2, .4, .9], board=[-14, 40, 12], bt=[-41, -5, 0], lift=.01, bo=[-.02, 0, .45]), into=.32, out=.7),
}
