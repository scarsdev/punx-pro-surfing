"""STAB's own trick poses (a trial kept apart from the game: tools/stab-tricks -> public/stab-tricks).

Builds SMPL-22 joint positions from a few key-pose parameters, in the board frame the trick bake reads (bake.ts):
x toward the front foot (the nose), y up off the deck, z the rider's facing (the toe rail). The deck is y=0, the
stance ankles sit at (+-ANKLE_X, ANKLE_Y, 0) and the rider's left is the front (regular stance; the game mirrors
goofy). Each key gives the body in the flight frame (as if the board were flat), the board's tilt under it, and
where the hands and feet go: hands on a rail are given on the board; the body is turned into the board's frame so
it stays upright in the air while the board is tweaked under it.

Key fields (all optional but t): t (s); pel (pelvis); up (pelvis to neck); face (chest facing); bend (spine curl
toward the face, m); twist (hips 0 square to the stance line .. 1 with the shoulders); pitch, yaw (head, deg: pitch
- chin down, yaw + toward the nose); hf, hb (front/back hand: ('board', x, side) on a rail, side +1 toe/-1 heel,
or a point in the flight frame); ef, eb (elbow poles); af, ab (front/back ankle: None = on the deck at the stance,
else a point in the flight frame; a foot off the deck points its toes the way its knee faces); kf, kb (knee poles);
board (roll, pitch, yaw deg: + roll tips the toe rail down, + pitch lifts the nose, + yaw turns the nose toward the
toes); spin (deg about the board's long axis, the board flipping under the rider: written as a board track);
lift (m: the flipping board's rise toward the feet)."""
import math
import numpy as np

FPS = 60
THIGH, SHIN, UPPER, FORE = .44, .43, .29, .27
ANKLE_X, ANKLE_Y = .38, .08
NOSE_X, TAIL_X, HALF_WIDTH = .95, -.9, .25


def n(v):
    v = np.array(v, float)
    return v / max(1e-9, np.linalg.norm(v))


def ease(t):
    return t * t * (3 - 2 * t)


def quat_axis(axis, deg):
    a = math.radians(deg) / 2
    s = math.sin(a)
    x, y, z = n(axis)
    return np.array([x * s, y * s, z * s, math.cos(a)])


def qmul(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return np.array([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx,
                     aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz])


def qrot(q, v):
    x, y, z, w = q
    u = np.array([x, y, z])
    v = np.array(v, float)
    return v + 2 * np.cross(u, np.cross(u, v) + w * v)


def qinv(q):
    return np.array([-q[0], -q[1], -q[2], q[3]])


def board_quat(roll, pitch, yaw):
    """The board's tilt: yaw about up, then pitch about the facing axis (nose up), then roll about the long axis."""
    return qmul(qmul(quat_axis([0, 1, 0], yaw), quat_axis([0, 0, 1], pitch)), quat_axis([1, 0, 0], roll))


def rail(x, side, out=.05, up=.04):
    """The wrist of a hand holding a rail at x (side +1 toe, -1 heel): just outside and over the rail."""
    w = HALF_WIDTH * (1 - .55 * min(1, (x / (NOSE_X if x > 0 else -TAIL_X)) ** 2))
    return np.array([x, up, side * (w + out)])


def two_bone(root, target, l1, l2, pole, reach=.999):
    d = target - root
    dist = min(np.linalg.norm(d), (l1 + l2) * reach)
    dn = d / max(1e-9, np.linalg.norm(d))
    a = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)
    a = max(-1, min(1, a))
    p = n(np.array(pole, float) - dn * np.dot(pole, dn))
    return root + dn * l1 * a + p * l1 * math.sqrt(1 - a * a), root + dn * dist


NEUTRAL = dict(pel=[0, .64, -.04], up=[.04, 1, .12], face=[.15, 0, 1], bend=.02, twist=.25, pitch=-25, yaw=25,
               hf=[.62, .92, .28], hb=[-.62, .92, .2], ef=[.2, -.6, .3], eb=[-.2, -.6, .3],
               af=None, ab=None, kf=[.25, .6, .8], kb=[-.1, .6, .8],
               board=[0, 0, 0], spin=0, lift=0)
VECTOR_FIELDS = ['pel', 'up', 'face', 'ef', 'eb', 'kf', 'kb', 'board']
SCALAR_FIELDS = ['bend', 'twist', 'pitch', 'yaw', 'spin', 'lift']


def resolve(key):
    k = dict(NEUTRAL)
    k.update({a: b for a, b in key.items()})
    return k


def point(v, R, lift=0.):
    """A key's target: ('board', x, side) on a rail (board frame; raised with the board when it lifts to the rider) or
    a flight-frame point taken into the board frame."""
    if v is None:
        return None
    if isinstance(v, tuple) and v[0] == 'board':
        return rail(v[1], v[2], *v[3:]) + np.array([0, lift, 0])
    return qrot(qinv(R), v)


def sample(keys, t):
    keys = [resolve(k) for k in keys]
    for a, b in zip(keys, keys[1:]):
        if t <= b['t']:
            k = ease((t - a['t']) / max(1e-9, b['t'] - a['t']))
            break
    else:
        a = b = keys[-1]
        k = 0
    out = {}
    for f in VECTOR_FIELDS:
        out[f] = np.array(a[f], float) * (1 - k) + np.array(b[f], float) * k
    for f in SCALAR_FIELDS:
        out[f] = a[f] * (1 - k) + b[f] * k
    Ra, Rb = board_quat(*a['board']), board_quat(*b['board'])
    R = board_quat(*out['board'])
    grab = lambda v: 1. if isinstance(v, tuple) and v[0] == 'board' else 0.
    out['gf'] = grab(a['hf']) * (1 - k) + grab(b['hf']) * k
    out['gb'] = grab(a['hb']) * (1 - k) + grab(b['hb']) * k
    for f in ['hf', 'hb', 'af', 'ab']:
        if a[f] is None and b[f] is None:
            out[f] = None
            continue
        side = 1 if f == 'af' else -1
        stance = np.array([side * ANKLE_X, ANKLE_Y, 0.]) if f in ('af', 'ab') else None
        pa = point(a[f], Ra, a['lift']) if a[f] is not None else stance
        pb = point(b[f], Rb, b['lift']) if b[f] is not None else stance
        out[f] = pa * (1 - k) + pb * k
    out['R'] = R
    return out


def joints(s):
    """One frame's SMPL-22 joints (board frame) from a sampled key."""
    R = s['R']
    to_board = lambda p: qrot(qinv(R), p)
    up, face = n(s['up']), np.array(s['face'], float)
    fc = n(face - up * np.dot(face, up))
    side = n(np.cross(up, fc))  # the rider's left: the front, toward the nose
    pel = np.array(s['pel'], float)
    hx = n(np.array([1, 0, 0]) * (1 - s['twist']) + side * s['twist'])
    hx = n(hx - up * np.dot(hx, up) * .5)
    lhip, rhip = pel + hx * .10, pel - hx * .10
    curl = lambda h: pel + up * h + fc * s['bend'] * (h / .52) ** 2
    sp1, sp2, sp3, neck = curl(.12), curl(.25), curl(.38), curl(.52)
    up_n = n(neck - sp3)
    th, ya = math.radians(s['pitch']), math.radians(s['yaw'])
    look = n(fc * math.cos(ya) + side * math.sin(ya))
    head = neck + (up_n * math.cos(th) - look * math.sin(th)) * .10
    lcol, rcol = neck - up_n * .04 + side * .06, neck - up_n * .04 - side * .06
    lsh, rsh = neck - up_n * .05 + side * .19, neck - up_n * .05 - side * .19
    # Body points into the board frame (the board tweaked under an upright rider).
    B = {k: to_board(v) for k, v in dict(pel=pel, lhip=lhip, rhip=rhip, sp1=sp1, sp2=sp2, sp3=sp3, neck=neck, head=head,
                                           lcol=lcol, rcol=rcol, lsh=lsh, rsh=rsh).items()}
    pole = lambda v: qrot(qinv(R), v)
    hf = s['hf'] if s['hf'] is not None else to_board(np.array(NEUTRAL['hf']))
    hb = s['hb'] if s['hb'] is not None else to_board(np.array(NEUTRAL['hb']))
    # A hand on a rail out of reach: the rider tucks and leans to it (the board pulled up to the hand), so the whole
    # upper body comes toward the grab until the arm reaches with its elbow still bent; the legs fold under.
    reach = .93 * (UPPER + FORE)
    shift, count = np.zeros(3), 0
    for target, sh, w in ((hf, B['lsh'], s.get('gf', 0)), (hb, B['rsh'], s.get('gb', 0))):
        gap = np.linalg.norm(target - sh) - reach
        if w > 0 and gap > 0:
            shift += n(target - sh) * gap * w
            count += 1
    if count:
        shift /= count
        shift *= min(1, .55 / max(1e-9, np.linalg.norm(shift)))
        shift[1] = max(shift[1], .30 - B['pel'][1])  # the pelvis stays a tucked rider's height over the deck
        B = {k: v + shift for k, v in B.items()}
        # Still short (a shoulder can't come lower than a tucked rider's): fold over from the hips toward the grab.
        upper = ['sp1', 'sp2', 'sp3', 'neck', 'head', 'lcol', 'rcol', 'lsh', 'rsh']
        grabs = [(t, k) for t, k, w in ((hf, 'lsh', s.get('gf', 0)), (hb, 'rsh', s.get('gb', 0))) if w > .5]
        for _ in range(9):  # (at most 45 degrees: past that he is falling, not grabbing)
            gaps = [np.linalg.norm(t - B[k]) - reach for t, k in grabs]
            if not grabs or max(gaps) <= 0:
                break
            t, k = grabs[int(np.argmax(gaps))]
            axis = np.cross(B[k] - B['pel'], t - B['pel'])
            if np.linalg.norm(axis) < 1e-6:
                break
            q = quat_axis(axis, 5)
            B.update({j: B['pel'] + qrot(q, B[j] - B['pel']) for j in upper})
    la = s['af'] if s['af'] is not None else np.array([ANKLE_X, ANKLE_Y, 0.])
    ra = s['ab'] if s['ab'] is not None else np.array([-ANKLE_X, ANKLE_Y, 0.])
    # (Never quite straight: a locked knee or elbow has no bend to turn the limb by, and the retargeter flips it.)
    lknee, lank = two_bone(B['lhip'], la, THIGH, SHIN, pole(s['kf']), .97)
    rknee, rank = two_bone(B['rhip'], ra, THIGH, SHIN, pole(s['kb']), .97)
    def toe(knee, ank, stance, kpole):
        # On the deck: forward and down to it. Off it: pointed, but never along the shin (the ankle is a hinge),
        # forward the way the knee faces. Blended by how far the foot has left its spot.
        shin = n(ank - knee)
        fwd = n(kpole - shin * np.dot(kpole, shin))
        air = n(shin * .45 + fwd * .89)
        w = min(1, np.linalg.norm(ank - stance) / .15)
        return ank + n(np.array([0, -.42, .91]) * (1 - w) + air * w) * .143
    lfoot = toe(lknee, lank, np.array([ANKLE_X, ANKLE_Y, 0.]), pole(s['kf']))
    rfoot = toe(rknee, rank, np.array([-ANKLE_X, ANKLE_Y, 0.]), pole(s['kb']))
    lel, lwr = two_bone(B['lsh'], hf, UPPER, FORE, pole(s['ef']), .95)
    rel, rwr = two_bone(B['rsh'], hb, UPPER, FORE, pole(s['eb']), .95)
    J = [B['pel'], B['lhip'], B['rhip'], B['sp1'], lknee, rknee, B['sp2'], lank, rank, B['sp3'], lfoot, rfoot,
         B['neck'], B['lcol'], B['rcol'], B['head'], B['lsh'], B['rsh'], lel, rel, lwr, rwr]
    return [[round(float(c), 4) for c in j] for j in J]


def capture(name, keys, duration=None):
    """A trick's capture for bake.ts: joints, the board's tilt per frame, and a board flip track when it has one."""
    duration = duration or keys[-1]['t']
    frames, board, spin, spin_pos = [], [], [], []
    flips = any(k.get('spin') or k.get('af') is not None or k.get('ab') is not None for k in keys)
    for f in range(int(round(duration * FPS)) + 1):
        s = sample(keys, f / FPS)
        frames.append(joints(s))
        board.append([round(float(c), 6) for c in s['R']])
        q = quat_axis([1, 0, 0], s['spin'])
        spin.append([round(float(c), 6) for c in q])
        spin_pos.append([0, round(float(s['lift']), 4), 0])
    cap = {'name': name, 'fps': FPS, 'duration': duration, 'rootFrom': 'board', 'joints': frames, 'board': board,
           'source': 'STAB key poses (tools/stab-tricks)'}
    # A board track frees the feet from the deck in the game (a flip, or a foot taken off the board).
    if flips:
        cap['spin'], cap['spinPos'] = spin, spin_pos
    return cap
