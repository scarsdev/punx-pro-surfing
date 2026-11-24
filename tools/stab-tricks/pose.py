"""STAB's own trick poses (tools/stab-tricks -> public/assets/surfer-tricks).

Builds SMPL-22 joint positions from a few key-pose parameters, in the board frame the trick bake reads (bake.ts):
x toward the front foot (the nose), y up off the deck, z the rider's facing (the toe rail). The deck is y=0, the
stance ankles sit at (+-ANKLE_X, ANKLE_Y, 0) and the rider's left is the front (regular stance; the game mirrors
goofy). Each key gives the body in the flight frame (as if the board were flat), the board's tilt under it, and
where the hands and feet go: hands on a rail are given on the board; the body is turned into the board's frame so
it stays upright in the air while the board is tweaked under it.

Key fields (all optional but t): t (s); pel (pelvis); up (pelvis to neck); face (chest facing); bend (spine curl
toward the face, m); twist (hips 0 square to the stance line .. 1 with the shoulders); pitch, yaw (head, deg: pitch
- chin down, yaw + toward the nose); hf, hb (front/back hand: ('board', x, side) on a rail, side +1 toe/-1 heel,
('deck', x, z) flat on the deck, or a point in the flight frame); ef, eb (elbow poles); af, ab (front/back ankle:
None = on the deck at the stance, ('deck', x, z) planted elsewhere on the deck, else a point in the flight frame; a
foot off the deck points its toes the way its knee faces); tf, tb (a planted foot's toe direction on the deck,
default [0,0,1] across the board; [1,0,0] along it to the nose); kf, kb (knee poles); board (roll, pitch, yaw deg:
+ roll tips the toe rail down, + pitch lifts the nose, + yaw turns the nose toward the heels).

The board track (the board moving under the rider, in the board's own frame; written only when a trick uses it, and
it frees the feet from the deck in the game): spin (deg about the long axis, a flip), bt (roll, pitch, yaw deg),
piv (the point it turns about: [-.75, 0, 0] lifts the nose on the tail), bo (offset, m), lift (m, up). Planted feet,
hands on the board and rail grabs ride with it.

Interpolation: keys ease in and out of each other (smoothstep), or with smooth=True a cubic through the keys
(Catmull-Rom tangents) so the motion carries on through a key instead of stopping at every one."""
import math
import numpy as np

FPS = 60
# The game's hand runs straight on from the forearm: its palm sits this far past the wrist (measured in game). A hand
# on the board is aimed by its palm, not its wrist (aimed by the wrist, the hand carried on past the rail, the palm
# through or under the board: the flips' grabs).
PALM = .063
# The game rider's own proportions (measured on the game's rig, legacy body): a pose built with others lands
# elsewhere in the game, which copies the limbs' directions; with these the hands go where the keys put them.
THIGH, SHIN, UPPER, FORE = .419, .449, .246, .238
ANKLE_X, ANKLE_Y = .38, .08
NOSE_X, TAIL_X, HALF_WIDTH = .95, -.9, .25
# Where the game stands the rider on its board (surf-board.ts RIDER_STANCE: front foot 0.01, back foot -0.75 on the
# tail pad): the stance centre on the hull (across it the body sits as here, on the stringer: measured over the whole
# leg), the deck's drop below this frame's heights there (the game's ankles ride ANKLE_LIFT over its deck), so contacts
# given on the board meet the game's board, not one centred on the feet (QA, Oct 2026: rail grabs floated 10-30 cm off
# the rail in the game, the lien looked three-armed).
STANCE_HULL_X, STANCE_HULL_Z, DECK_DROP, ANKLE_LIFT = (-.75 + .01) / 2, 0., .05, .093
# The keys were written for a board centred on the stance (feet at +-.38, nose .95, tail -.9): a position on it maps
# onto the game's board keeping its place between the feet and toward either end.
_KEYED_TO_HULL = np.array([[-.9, -.92], [-.38, -.75], [.38, .01], [.95, .88]])


def hull_x(x):
    """A keyed x along the board (the stance-centred board the keys were written on) on the game's hull."""
    return float(np.interp(x, _KEYED_TO_HULL[:, 0], _KEYED_TO_HULL[:, 1]))


def hull_to_frame(p):
    """A point on the game's hull (its own coordinates) in this frame (stance-centred, ankles at +-ANKLE_X)."""
    return np.array(p, float) + np.array([-STANCE_HULL_X, -DECK_DROP, -STANCE_HULL_Z])


def frame_to_hull(p):
    return np.array(p, float) - np.array([-STANCE_HULL_X, -DECK_DROP, -STANCE_HULL_Z])
# The game's shortboard (surf-board.ts boardDeck / boardBottom at the stringer, and the half-width along it).
_DECK = np.array([[-.92, .0525, .0338], [-.82, .049, .02], [-.72, .0447, .0088], [-.62, .0408, -.0006],
                  [-.52, .0373, -.0085], [-.42, .0344, -.0149], [-.32, .0322, -.02], [-.22, .0305, -.0237],
                  [-.12, .0294, -.026], [-.02, .029, -.027], [.08, .0289, -.0268], [.18, .0292, -.0256],
                  [.28, .0305, -.0226], [.38, .0337, -.0169], [.48, .0397, -.0077], [.58, .0492, .006],
                  [.68, .0631, .0249], [.78, .082, .05], [.88, .1063, .0827]])
_WIDTH = np.array([[-.9, .145], [-.75, .185], [-.6, .215], [-.45, .23], [-.3, .24], [-.15, .245], [0, .24],
                   [.15, .23], [.3, .205], [.45, .18], [.6, .14], [.75, .09], [.9, .02]])


def deck_y(x):
    return float(np.interp(x, _DECK[:, 0], _DECK[:, 1]))


def rail_y(x):
    return float(np.interp(x, _DECK[:, 0], (_DECK[:, 1] + _DECK[:, 2]) / 2))


def half_width(x):
    return float(np.interp(x, _WIDTH[:, 0], _WIDTH[:, 1]))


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


def rail(x, side, out=.01, up=.025):
    """The palm of a hand holding a rail at keyed x (side +1 toe, -1 heel): on the rail's edge, a touch outside and
    over it, on the game's hull (its own coordinates)."""
    hx = hull_x(x)
    return np.array([hx, rail_y(hx) - .001 + up, side * (half_width(hx) + out)])


MAX_BEND_TURN = 7.  # deg a limb's bend may turn about the limb in one frame (60 Hz)
MAX_FOOT_TURN = 15.  # deg a foot's heading (and its tilt) may turn in one frame


def two_bone(root, target, l1, l2, pole, reach=.999, prev=None, key=None):
    """Elbow/knee and wrist/ankle for a two-bone limb bent toward `pole`. With `prev` (a dict carried frame to
    frame) the bend turns continuously: where the pole lines up with the limb its bend is ill-defined and would flip
    the joint's twist in a frame or two (the retargeter takes the twist from it), so the last frame's bend carries
    on there, and the bend never turns about the limb faster than MAX_BEND_TURN a frame."""
    d = target - root
    # A soft reach: near full stretch the joint angle runs away with the distance, so a target swinging past reach
    # would snap the limb straight in a frame; past 80% the reach eases toward its limit instead.
    L, raw = (l1 + l2) * reach, np.linalg.norm(d)
    x = raw / L
    dist = raw if x <= .8 else L * (.8 + .2 * (1 - math.exp(-(x - .8) / .2)))
    dist = max(dist, abs(l1 - l2) + 1e-3)
    dn = d / max(1e-9, raw)
    a = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)
    a = max(-1, min(1, a))
    pole = np.array(pole, float)
    perp = pole - dn * np.dot(pole, dn)
    p = n(perp)
    if prev is not None and key in prev:
        last = prev[key] - dn * np.dot(prev[key], dn)
        if np.linalg.norm(last) > 1e-6:
            last = n(last)
            sharp = min(1, np.linalg.norm(perp) / max(1e-9, np.linalg.norm(pole)) / .35)
            p = n(last * (1 - sharp) + p * sharp)
            ang = math.degrees(math.acos(max(-1, min(1, float(np.dot(last, p))))))
            if ang > MAX_BEND_TURN:
                axis = np.cross(last, p)
                axis = axis if np.linalg.norm(axis) > 1e-9 else dn
                p = n(qrot(quat_axis(axis, MAX_BEND_TURN), last))
    if prev is not None:
        prev[key] = p
    return root + dn * l1 * a + p * l1 * math.sqrt(1 - a * a), root + dn * dist


NEUTRAL = dict(pel=[0, .64, -.04], up=[.04, 1, .12], face=[.15, 0, 1], bend=.02, twist=.25, pitch=-25, yaw=25,
               hf=[.62, .92, .28], hb=[-.62, .92, .2], ef=[.2, -.6, .3], eb=[-.2, -.6, .3],
               af=None, ab=None, kf=[.25, .6, .8], kb=[-.1, .6, .8], tf=[0, 0, 1], tb=[0, 0, 1],
               board=[0, 0, 0], spin=0, lift=0, bt=[0, 0, 0], piv=[0, 0, 0], bo=[0, 0, 0])
VECTOR_FIELDS = ['pel', 'up', 'face', 'ef', 'eb', 'kf', 'kb', 'tf', 'tb', 'board', 'bt', 'piv', 'bo']
SCALAR_FIELDS = ['bend', 'twist', 'pitch', 'yaw', 'spin', 'lift']
TRACK_FIELDS = ['spin', 'lift', 'bt', 'bo']


def resolve(key):
    k = dict(NEUTRAL)
    k.update({a: b for a, b in key.items()})
    # The body walks the board with its feet: where the pelvis is keyed along the stance-centred board, it goes to the
    # same place on the game's (hull_x), carrying the free hands and feet with it (a hang ten's or a cheater's five's
    # body over feet planted at the nose; nothing moves for a rider between his feet).
    dx = hull_x(k['pel'][0]) - STANCE_HULL_X - k['pel'][0]
    if abs(dx) > 1e-9:
        shift = lambda v: [v[0] + dx, v[1], v[2]] if isinstance(v, (list, np.ndarray)) else v
        k.update({f: shift(k[f]) for f in ('pel', 'hf', 'hb', 'af', 'ab')})
    return k


def track(k):
    """A key's board track: its rotation and where it puts the board's origin (the hull's own coordinates, as the game
    moves the board: its pivot keyed on the stance-centred board)."""
    roll, pitch, yaw = k['bt']
    Q = board_quat(roll + k['spin'], pitch, yaw)
    piv = np.array(k['piv'], float)
    piv[0] = hull_x(piv[0])
    return Q, piv - qrot(Q, piv) + np.array(k['bo'], float) + np.array([0, k['lift'], 0])


def on_board(p, k):
    """A point on the hull (its own coordinates) carried by the board track, in this frame."""
    Q, o = track(k)
    return hull_to_frame(qrot(Q, p) + o)


def point(v, R, k, foot=None):
    """A key's target in the board frame: ('board', x, side) on a rail or ('deck', x, z) on the deck (both riding the
    board track), None for a foot at its stance spot (riding it too), or a flight-frame point."""
    if v is None:
        return on_board(frame_to_hull([foot * ANKLE_X, ANKLE_Y, 0.]), k) if foot else None
    if isinstance(v, tuple) and v[0] == 'board':
        return on_board(rail(v[1], v[2], *v[3:]), k)
    if isinstance(v, tuple) and v[0] == 'deck':
        lift = v[3] if len(v) > 3 else (ANKLE_LIFT if foot else .03)
        hx = hull_x(v[1])
        return on_board(np.array([hx, deck_y(hx) + lift, v[2]]), k)
    if isinstance(v, tuple) and v[0] == 'top':
        # (Standing on whatever face of the board is up now, as on a board flipped fins up: not carried by the track.)
        return np.array([hull_x(v[1]) - STANCE_HULL_X, ANKLE_Y + (v[3] if len(v) > 3 else 0), v[2] - STANCE_HULL_Z])
    return qrot(qinv(R), v)


def hull_point(v, foot=None):
    """A key's board contact on the hull, before the board track carries it (None if it isn't one: a free point, or a
    foot on a flipped board's 'top')."""
    if v is None:
        return frame_to_hull([foot * ANKLE_X, ANKLE_Y, 0.]) if foot else None
    if isinstance(v, tuple) and v[0] == 'board':
        return rail(v[1], v[2], *v[3:])
    if isinstance(v, tuple) and v[0] == 'deck':
        lift = v[3] if len(v) > 3 else (ANKLE_LIFT if foot else .03)
        hx = hull_x(v[1])
        return np.array([hx, deck_y(hx) + lift, v[2]])
    return None


def planted(v, foot):
    return v is None or isinstance(v, tuple) and v[0] in ('deck', 'top')


def _hermite(ts, vals, t, smooth):
    """Interpolate a key series at t: smoothstep between neighbours, or a cubic with Catmull-Rom tangents."""
    vals = [np.array(v, float) for v in vals]
    if t <= ts[0]:
        return vals[0]
    if t >= ts[-1]:
        return vals[-1]
    i = max(0, min(len(ts) - 2, int(np.searchsorted(ts, t, side='right')) - 1))
    a, b = ts[i], ts[i + 1]
    h = max(1e-9, b - a)
    s = (t - a) / h
    if not smooth:
        k = ease(s)
        return vals[i] * (1 - k) + vals[i + 1] * k
    def tangent(j):
        if j == 0 or j == len(ts) - 1:
            return vals[j] * 0
        return (vals[j + 1] - vals[j - 1]) / max(1e-9, ts[j + 1] - ts[j - 1])
    m0, m1 = tangent(i) * h, tangent(i + 1) * h
    s2, s3 = s * s, s * s * s
    return (2 * s3 - 3 * s2 + 1) * vals[i] + (s3 - 2 * s2 + s) * m0 + (-2 * s3 + 3 * s2) * vals[i + 1] + (s3 - s2) * m1


def sample(keys, t, smooth=False):
    keys = [resolve(k) for k in keys]
    ts = [k['t'] for k in keys]
    out = {}
    for f in VECTOR_FIELDS + SCALAR_FIELDS:
        out[f] = _hermite(ts, [k[f] for k in keys], t, smooth)
        if f in SCALAR_FIELDS:
            out[f] = float(out[f])
    Rs = [board_quat(*k['board']) for k in keys]
    R = board_quat(*out['board'])
    grab = lambda v: 1. if isinstance(v, tuple) and v[0] in ('board', 'deck') else 0.
    out['gf'] = float(_hermite(ts, [grab(k['hf']) for k in keys], t, False))
    out['gb'] = float(_hermite(ts, [grab(k['hb']) for k in keys], t, False))
    for f in ['hf', 'hb', 'af', 'ab']:
        if all(k[f] is None for k in keys) and f in ('hf', 'hb'):
            out[f] = None
            continue
        foot = (1 if f == 'af' else -1) if f in ('af', 'ab') else None
        pts = []
        for k, Rk in zip(keys, Rs):
            v = k[f]
            pts.append(point(v, Rk, k, foot) if v is not None or foot else qrot(qinv(Rk), NEUTRAL[f]))
        # A hand holding on, or a foot planted, from one key to the next stays on the board: eased from contact to
        # contact on the hull and carried by the board where it is now, not blended through space between where the
        # board was at each key (a cubic swung a grip up to 18 cm under the board mid-hold, the flips; a straight line
        # cut the arc of a turning board and left it 40 cm off the rail, a jc-air's; QA Oct 2026).
        i = max(0, min(len(ts) - 2, int(np.searchsorted(ts, t, side='right')) - 1))
        a_h, b_h = hull_point(keys[i][f], foot), hull_point(keys[i + 1][f], foot)
        held = (f in ('hf', 'hb') and grab(keys[i][f]) and grab(keys[i + 1][f])) or (foot and planted(keys[i][f], foot) and planted(keys[i + 1][f], foot))
        if held and a_h is not None and b_h is not None and t > ts[0] and t < ts[-1]:
            out[f] = None  # (set after the track is sampled, below)
            out[f + '_hull'] = _hermite([ts[i], ts[i + 1]], [a_h, b_h], t, False)
        else:
            out[f] = _hermite(ts, pts, t, smooth and not (f in ('hf', 'hb') and grab(keys[i][f]) and grab(keys[i + 1][f])))
        if foot:
            # Where this foot would stand on the deck now (its planted spot, or its stance spot while it is up), for
            # how far it has lifted off it: a foot on the deck lies flat on it, toes the way it is planted.
            spots = [point(k[f] if planted(k[f], foot) else None, Rk, k, foot) for k, Rk in zip(keys, Rs)]
            out[f + '_spot'] = _hermite(ts, spots, t, smooth)
            out[f + '_free'] = float(_hermite(ts, [0. if planted(k[f], foot) else 1. for k in keys], t, False))
            top = lambda v: isinstance(v, tuple) and v[0] == 'top'
            out[f + '_top'] = float(_hermite(ts, [1. if top(k[f]) else 0. for k in keys], t, False))
    for f in ['hf', 'hb', 'af', 'ab']:
        if out.get(f + '_hull') is not None:
            out[f] = on_board(out.pop(f + '_hull'), out)
            if f in ('af', 'ab'):
                out[f + '_spot'] = out[f]  # (a planted foot is on its spot)
    Q, _ = track(out)
    out['Q'] = Q
    out['R'] = R
    return out


def joints(s, prev=None):
    """One frame's SMPL-22 joints (board frame) from a sampled key (prev: the limbs' bends carried between frames)."""
    R = s['R']
    to_board = lambda p: qrot(qinv(R), p)
    up, face = n(s['up']), np.array(s['face'], float)
    fc = n(face - up * np.dot(face, up))
    side = n(np.cross(up, fc))  # the rider's left: the front, toward the nose
    pel = np.array(s['pel'], float)
    hx = n(np.array([1, 0, 0]) * (1 - s['twist']) + side * s['twist'])
    hx = n(hx - up * np.dot(hx, up) * .5)
    # (The game rig's hips, spine and shoulder girdle, as its limbs: see THIGH..FORE.)
    lhip, rhip = pel + hx * .111 + up * .023, pel - hx * .111 + up * .023
    curl = lambda h: pel + up * h + fc * s['bend'] * (h / .57) ** 2
    sp1, sp2, sp3, neck = curl(.12), curl(.24), curl(.36), curl(.57)
    up_n = n(neck - sp3)
    th, ya = math.radians(s['pitch']), math.radians(s['yaw'])
    look = n(fc * math.cos(ya) + side * math.sin(ya))
    head = neck + (up_n * math.cos(th) - look * math.sin(th)) * .10
    lcol, rcol = neck - up_n * .042 + side * .031 + fc * .065, neck - up_n * .042 - side * .031 + fc * .065
    lsh, rsh = neck - up_n * .058 + side * .235 + fc * .065, neck - up_n * .058 - side * .235 + fc * .065
    # Body points into the board frame (the board tweaked under an upright rider).
    B = {k: to_board(v) for k, v in dict(pel=pel, lhip=lhip, rhip=rhip, sp1=sp1, sp2=sp2, sp3=sp3, neck=neck, head=head,
                                           lcol=lcol, rcol=rcol, lsh=lsh, rsh=rsh).items()}
    pole = lambda v: qrot(qinv(R), v)
    hf = s['hf'] if s['hf'] is not None else to_board(np.array(NEUTRAL['hf']))
    hb = s['hb'] if s['hb'] is not None else to_board(np.array(NEUTRAL['hb']))
    # A hand on a rail out of reach: the rider tucks and leans to it (the board pulled up to the hand), so the whole
    # upper body comes toward the grab until the arm reaches with its elbow still bent; the legs fold under.
    reach = .93 * (UPPER + FORE) + PALM  # (to the palm: grabs are aimed by it)
    shift, count, wsum, gmax = np.zeros(3), 0, 0., 0.
    low = False
    for target, sh, w in ((hf, B['lsh'], s.get('gf', 0)), (hb, B['rsh'], s.get('gb', 0))):
        gap = np.linalg.norm(target - sh) - reach
        if w > 0 and gap > 0:
            shift += n(target - sh) * gap * w
            count += 1
            wsum = max(wsum, w)
            gmax = max(gmax, gap)
            low = low or target[1] < B['pel'][1]
    if count:
        shift /= count
        shift *= min(1, .55 / max(1e-9, np.linalg.norm(shift)))
        if low:  # (a grab down at the board: the pelvis stays a tucked rider's height over the deck)
            # (Eased in over the first 10 cm the hand is short: switched on whole with the grab just out of reach, it
            # dropped the pelvis 11 cm in a frame as the hand came within it, a sitter's sit-down; QA Oct 2026.)
            shift[1] = max(shift[1], (.30 - B['pel'][1]) * wsum * min(1, gmax / .1))
        B = {k: v + shift for k, v in B.items()}
        # (Feet off the board go where the body goes: only planted ones stay on the deck.)
        s = dict(s, af=s['af'] + shift * s['af_free'], ab=s['ab'] + shift * s['ab_free'])
        # Still short (a shoulder can't come lower than a tucked rider's): fold over from the hips toward the grab,
        # as far as the hand is committed to it (no fold switching on at once).
        upper = ['sp1', 'sp2', 'sp3', 'neck', 'head', 'lcol', 'rcol', 'lsh', 'rsh']
        grabs = [(t, k) for t, k, w in ((hf, 'lsh', s.get('gf', 0)), (hb, 'rsh', s.get('gb', 0))) if w > 0]
        F = {j: B[j].copy() for j in upper}
        total = np.array([0., 0., 0., 1.])
        for _ in range(9):  # (at most 45 degrees: past that he is falling, not grabbing)
            gaps = [np.linalg.norm(t - F[k]) - reach for t, k in grabs]
            if not grabs or max(gaps) <= 0:
                break
            t, k = grabs[int(np.argmax(gaps))]
            axis = np.cross(F[k] - B['pel'], t - B['pel'])
            if np.linalg.norm(axis) < 1e-6:
                break
            q = quat_axis(axis, 5)
            total = qmul(q, total)
            F = {j: B['pel'] + qrot(q, F[j] - B['pel']) for j in upper}
        angle = 2 * math.degrees(math.acos(max(-1, min(1, total[3]))))
        if angle > 1e-3:
            # (Eased in over the first 10 cm short too: a fold that can't close the gap runs its whole 45 degrees at
            # once, and switched on whole it threw a coffin's head 40 cm in a frame as his hands went behind him.)
            q = quat_axis(total[:3], angle * ease(min(1, wsum)) * min(1, gmax / .1))
            B.update({j: B['pel'] + qrot(q, B[j] - B['pel']) for j in upper})
    la, ra = s['af'], s['ab']
    # (Never quite straight: a locked knee or elbow has no bend to turn the limb by, and the retargeter flips it.)
    lknee, lank = two_bone(B['lhip'], la, THIGH, SHIN, pole(s['kf']), .97, prev, 'kl')
    rknee, rank = two_bone(B['rhip'], ra, THIGH, SHIN, pole(s['kb']), .97, prev, 'kr')
    Q = s['Q']
    def toe(hip, knee, ank, spot, kpole, tdir, top, key=None):
        # On the deck: flat on it, forward and down to it, the way the foot is planted (across the board unless
        # turned). Off it: pointed, but never along the shin (the ankle is a hinge), forward the way the knee faces
        # (the knee's own bend, which turns continuously, not its pole hint). Blended by how far the foot has left
        # its spot.
        shin = n(ank - knee)
        axis = n(ank - hip)
        bent = knee - hip - axis * np.dot(knee - hip, axis)
        fwd = n(bent - shin * np.dot(bent, shin)) if np.linalg.norm(bent) > 1e-4 else n(kpole - shin * np.dot(kpole, shin))
        air = n(shin * .45 + fwd * .89)
        w = ease(min(1, np.linalg.norm(ank - spot) / .3))
        flat0 = n(n([tdir[0], 0, tdir[2]]) * .91 + np.array([0, -.42, 0]))
        flat = n(qrot(Q, flat0) * (1 - top) + flat0 * top)
        d = n(flat * (1 - w) + air * w)
        # (Never straight up or down: the retargeter turns the foot about world up, which a vertical foot lacks.) Kept
        # as a heading round world up and a tilt, each turning at most MAX_FOOT_TURN a frame: blending flat into
        # pointed swung the foot through vertical, where the heading left reversed in a frame (a dark slide's feet
        # landing on the flipped board turned 51 degrees in one; QA, Oct 2026).
        h = np.array([d[0], 0, d[2]])
        if np.linalg.norm(h) < 1e-3:
            h = fwd - np.array([0, fwd[1], 0])
        head, tilt = math.atan2(h[2], h[0]), math.asin(max(-.82, min(.82, d[1])))
        if prev is not None and key is not None:
            last = prev.get(key)
            if last is not None:
                lim = math.radians(MAX_FOOT_TURN)
                dh = (head - last[0] + math.pi) % (2 * math.pi) - math.pi
                head = last[0] + max(-lim, min(lim, dh))
                tilt = last[1] + max(-lim, min(lim, tilt - last[1]))
            prev[key] = (head, tilt)
        d = np.array([math.cos(head) * math.cos(tilt), math.sin(tilt), math.sin(head) * math.cos(tilt)])
        # (The toes kept out of the board: pointed as a foot left it or met it, a few centimetres up, they went up to 4 cm
        # into it; QA, Oct 2026.) Tested against the hull where the toes are, on the side the ankle is on, and moved out
        # only as far as they are in, so the foot turns on continuously.
        tQ, to = track(s)
        to_hull = lambda p: qrot(qinv(tQ), frame_to_hull(p) - to)
        a_h = to_hull(ank)
        for _ in range(2):
            t_h = to_hull(ank + d * .143)
            hx = float(np.clip(t_h[0], -.92, .88))
            if not (-.92 < t_h[0] < .88 and abs(t_h[2]) < half_width(hx)):
                break
            top_y, bot_y = deck_y(hx) + .008, float(np.interp(hx, _DECK[:, 0], _DECK[:, 2])) - .008
            if a_h[1] >= rail_y(hx) and t_h[1] < top_y:
                t_h = np.array([t_h[0], top_y, t_h[2]])
            elif a_h[1] < rail_y(hx) and t_h[1] > bot_y:
                t_h = np.array([t_h[0], bot_y, t_h[2]])
            else:
                break
            d = n(hull_to_frame(qrot(tQ, t_h) + to) - ank)
        if prev is not None and key is not None:
            prev[key] = (math.atan2(d[2], d[0]), math.asin(max(-.82, min(.82, d[1]))))
        return ank + d * .143
    lfoot = toe(B['lhip'], lknee, lank, s['af_spot'], pole(s['kf']), s['tf'], s['af_top'], 'tl')
    rfoot = toe(B['rhip'], rknee, rank, s['ab_spot'], pole(s['kb']), s['tb'], s['ab_top'], 'tr')
    def arm(sh, target, ep, key, grip):
        # (A hand on the board: the wrist set back from the palm's spot along the forearm it ends up on.)
        if grip > 0:
            el, wr = two_bone(sh, target, UPPER, FORE, ep, .95, dict(prev) if prev is not None else None, key)
            target = target - n(wr - el) * PALM * grip
        return two_bone(sh, target, UPPER, FORE, ep, .95, prev, key)
    lel, lwr = arm(B['lsh'], hf, pole(s['ef']), 'el', s.get('gf', 0))
    rel, rwr = arm(B['rsh'], hb, pole(s['eb']), 'er', s.get('gb', 0))
    J = [B['pel'], B['lhip'], B['rhip'], B['sp1'], lknee, rknee, B['sp2'], lank, rank, B['sp3'], lfoot, rfoot,
         B['neck'], B['lcol'], B['rcol'], B['head'], B['lsh'], B['rsh'], lel, rel, lwr, rwr]
    return [[round(float(c), 4) for c in j] for j in J]


def moves_board(keys):
    return any(any(np.any(np.array(k.get(f, 0), float) != 0) for f in TRACK_FIELDS) or
               (k.get('af') is not None and not planted(k.get('af'), 1)) or
               (k.get('ab') is not None and not planted(k.get('ab'), -1)) for k in keys)


def capture(name, keys, duration=None, smooth=False, board_track=None):
    """A trick's capture for bake.ts: joints, the board's tilt per frame, and a board track when it has one (a flip,
    the board moved, or a foot taken off it; board_track=True forces one, which frees the feet in the game)."""
    duration = duration or keys[-1]['t']
    frames, board, spin, spin_pos = [], [], [], []
    flips = moves_board(keys) if board_track is None else board_track
    prev = {}
    for f in range(int(round(duration * FPS)) + 1):
        s = sample(keys, f / FPS, smooth)
        frames.append(joints(s, prev))
        board.append([round(float(c), 6) for c in s['R']])
        Q, o = track(s)
        spin.append([round(float(c), 6) for c in Q])
        spin_pos.append([round(float(c), 4) for c in o])
    cap = {'name': name, 'fps': FPS, 'duration': duration, 'rootFrom': 'board', 'joints': frames, 'board': board,
           'source': 'STAB key poses (tools/stab-tricks)'}
    if flips:
        cap['spin'], cap['spinPos'] = spin, spin_pos
    return cap
