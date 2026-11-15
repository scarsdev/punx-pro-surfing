"""Frontside and backside roundhouse cutbacks, authored from key poses matched
to the player's clips (Oct 2026, ~/Downloads/FS cutback.mp4 and backside
cutback.mp4) and, frontside, re-posed (12 Oct 2026) to the carve the game now
runs (surf-cutback.ts: from the top of a projection, one round carve down the
face) and the player's photos of a frontside cutback mid-turn and coming round.
Timed to the game's cutback contract (surf-cutback.ts CUTBACK_CLIP): the arc
0-1.05 s (played by how far round the board has come), the drive's pose
1.05-1.33 s; the old rebound keys after that are never reached. Authored in the
feet frame (x nose, y deck, z toes); the game mirrors the rig so a frontside
rider faces the wave.

Posed against world up as the game measures it in the feet frame (UP below,
from __breakwaterDev.state().board.up through the carve): on top of the face
the board stands on its heel rail on a near-vertical wall, world up along his
toes; it comes round to deck-up by the end.

  frontside (heels on the rail; the photos)
    laying over at the top (re-posed 3 Nov 2026 to the player's notes): his chest
    square to the wave out to sea, the front arm relaxed by his side, the back arm
    out in front of his chest raised up toward the sky, looking ahead at the front
    of the board, never back at the curl; his front shoulder turning back first as
    he drives round, opening his shoulders into mid-turn (photo 3)
    laid back over the tail toward the wave, hips low, chest twisted open down
    the board toward the nose, the back arm flung up and back over the tail
    toward the spray, the front arm out toward the nose; coming round, compressing,
    the back arm down toward the water, the front arm folding up; at the end and
    driving out (photo 4) compressed deep, the front arm folded across his chest
    with the elbow up by his head, the back hand trailing low at the water, his
    chest turned toward the curl he is heading for
  backside (toes on the rail; backside cutback.mp4 and the player's photo), re-posed
  20 Oct 2026 limb by limb against the clip's stills as the game films them from
  the beach, on world up measured with the cutback's deck limit (CUTBACK.deckMinY)
    climbing off the bottom turn, the front arm relaxed down by his side, the back
    arm already out low toward the face on the tail side, hand open to feel it;
    compressing, knees forward and apart; folding down over his toes toward the
    face (posed off the deck through the fold and the lay-out: the deck share),
    head down by the toe rail; from a third of the way round the back hand on the
    water beside the toe rail, palm to it, reaching long through the explosive
    part of the turn and scraping its own wake (surf-hand-wake.ts) to the end;
    knock-kneed from the lay-out on; his chest turning with the board toward the
    nose and the curl; coming out bent over at the hips toward the nose only as the
    board comes round under him, then rising fast to stand tall riding out at the
    foam, the arms relaxed a little out from his sides (re-posed 7 Nov 2026)

  python cutback.py out.json fs
  python cutback.py out.json bs
"""
import sys,json,math
import numpy as np
FPS=30
THIGH,SHIN,UPPER,FORE=.44,.43,.29,.27
ANKLE_X=.38
def n(v):v=np.array(v,float);return v/np.linalg.norm(v)
def ease(t):return t*t*(3-2*t)
# time; world up in the feet frame (measured in game); pelvis (x weight
# fore/aft, height off the deck, share of up's slant in the deck plane the hips
# follow, and optionally z out toward his toes); torso lean from upright (deg toward his chest, deg toward the nose;
# negative: back toward his heels / the tail); chest twist about up (deg, +
# toward the nose); back hand and front hand from their shoulders (m: his
# right, up, his front); back-knee push (0 tucked - 1 driving the tail); and,
# where a key sets them, the back and front elbows' poles (his right, up, his
# front), kept off the reach so an arm never flips through; and where a key sets
# it, where he looks (+ toward his front foot, - his back foot, 0 the way his
# chest faces; how far, 0-1).
BACK_POLE,FRONT_POLE=[.6,.2,-.3],[-.4,-.4,.5]   # back elbow out behind him, front elbow out and down
def reachArm(upper,fore):
 # The upper arm's and forearm's directions (his right, up, his front) -> the hand from the shoulder, and the elbow's pole.
 a=n(upper);b=n(fore);return [round(float(c),3) for c in a*UPPER+b*FORE],[round(float(c),3) for c in a]
# Frontside, coming round and driving out (photo 4; the player, Oct 13): the front upper arm up over the front
# knee with the elbow above his head, the forearm folded back down so the hand is beside his face (measured
# against the folded end pose: his head is level with that shoulder).
FOLD=reachArm([-.21,.95,.21],[.63,-.72,.28])
# The back arm down along the extended back leg (its direction in the end pose).
TRAIL=[.45,-.29,.00]
FS=[
 # The first part (the player, 3 Nov 2026: "NO head facing the barrel"), from the start of the carve to 0.74, where it
 # runs on into the second part's keys unchanged: laying over at the top, his chest square to the wave out to sea, the
 # front arm relaxed down by his side with the elbow a little bent, the hand just outside his front thigh toward the
 # shoulder of the wave (it hung inside the thigh, his knee up by his hip in the crouch), the back arm out straight in
 # front of his chest and raised well up toward the sky (about 40 deg; lower looked wrong to the player), looking where
 # he is going (down at the front of the board, never up or back at the curl); then as he drives round the front
 # shoulder turns back first, opening his shoulders, the back arm sweeping out round to his side and the front hand
 # easing out as the turn comes round. (Up there: fs_up.)
 (0.00,[ .29, .96, .02],[ .00,.44,.10],[  4,  0],  0,[-.02, .34, .41],[-.25,-.45,-.04],.2,[.4,-.8,-.2],[-.3,-.1,-.9],.45),
 (0.12,[ .13, .10, .99],[-.02,.42,.08],[ -2,  0],  0,[-.02, .34, .41],[-.25,-.45,-.04],.3,[.4,-.8,-.2],[-.3,-.1,-.9],.5),
 (0.33,[-.46, .15, .87],[-.05,.37,.04],[ -7, -4],  3,[ .00, .34, .41],[-.24,-.46,-.02],.4,[.4,-.8,-.2],[-.3,-.1,-.9],.55),
 (0.50,[-.86, .15, .48],[-.02,.45,.00],[ -7, -4], 10,[ .04, .34, .40],[-.22,-.48, .02],.5,[.4,-.8,-.2],[-.3,-.1,-.9],.62),
 (0.65,[-.90, .40, .19],[ .12,.66,.00,-.45],[ -6,  1], 26,[ .27, .33, .30],[-.23,-.49, .05],.5,[.2,-.6,-.6],[-.3,-.05,-.85],.75),
 # the second part's pose as it was (between its own keys at .65 and .78), so from here on it runs exactly as before
 (0.74,[-.532,.804,.183],[ .12,.66,.00,-.45],[ -5,  5], 40,[ .45, .31, .00],[-.27,-.48, .05],.5,[0,-.3,-1],[-.3,0,-.8],.85),
 # mid-turn (photo 3: past straight down, pointing back at the curl): laid back over the tail toward the wave, chest
 # turned open to the beach down the board, the back arm flung up and back toward the tail and the spray, the front
 # arm out toward the nose
 (0.78,[-.48, .86, .14],[ .12,.66,.00,-.45],[ -5,  5], 40,[ .45, .31, .00],[-.27,-.48, .05],.5,[0,-.3,-1],[-.3,0,-.8],.85),
 # on his way round to photo 4: the lead arm sweeps up round the outside (straight from his hip to his face it
 # folded through his shoulder and the elbow flipped)
 (0.85,[-.35, .91, .02],[ .22,.58,.00,-.30],[ 17,-22], 20,[ .49,-.10, .01],[-.30, .12, .30],.5,[.3,-.4,-.3],[-.6,.4,.2],.2),
 # coming round: compressing, the back arm coming down to the water, the front arm folding up
 (0.92,[-.22, .96,-.11],[ .32,.50,.00,-.15],[ 40,-30],  0,TRAIL,FOLD[0],.5,BACK_POLE,FOLD[1],-.5),
 (1.05,[-.06, .94,-.35],[ .32,.50,.00,-.15],[ 40,-30],  0,TRAIL,FOLD[0],.4,BACK_POLE,FOLD[1],-.9),
 (1.33,[ .01, .93,-.36],[ .32,.50,.00,-.15],[ 40,-30],  0,TRAIL,FOLD[0],.4,BACK_POLE,FOLD[1],-.9),
 (1.60,[ .00, .86, .50],[ .03,.40,.05],[ 10,  5],  5,[ .35,-.25, .05],[-.35,-.05, .15],.3,BACK_POLE,FRONT_POLE),
 (2.20,[ .00, .86, .50],[ .03,.46,.08],[ 12,  5],  5,[ .35,-.20, .00],[-.40,-.10, .10],.2,BACK_POLE,FRONT_POLE),
]
# World up through the first part of the frontside carve as the game runs it (3 Nov 2026, __breakwaterDev.state()
# board.up against the clip time, Snapper, projecting into it off a bottom turn): it comes in off the ride's own board
# frame deck-up, stands on its heel rail on top of the face by 0.14 (world up along his toes), the nose comes down the
# face (world up toward the tail) and the deck comes back up; into the second part's keyed up by 0.74.
FS_UP=[(0,[.29,.96,.02]),(.08,[.19,.53,.83]),(.14,[.06,.10,.99]),(.21,[-.11,.10,.99]),(.27,[-.29,.12,.95]),
 (.33,[-.47,.15,.87]),(.39,[-.64,.15,.75]),(.45,[-.78,.15,.60]),(.51,[-.88,.15,.44]),(.57,[-.93,.15,.33]),
 (.63,[-.92,.31,.24]),(.74,[-.532,.804,.183])]
def fs_up(t):
 for a,b in zip(FS_UP,FS_UP[1:]):
  if t<=b[0]:k=(t-a[0])/(b[0]-a[0]);return [x*(1-k)+y*k for x,y in zip(a[1],b[1])]
 return FS_UP[-1][1]
# World up through the backside carve as the game runs it (Oct 20 2026, measured with __breakwaterDev.state()
# board.up against the clip time on Duranbah walls): on top of the face the board stands past vertical on its toe
# rail, world up along his heels (and toward the nose as it climbs); it rolls down to deck-up by the end of the arc,
# then onto the heel rail for the drive off.
BS_UP=[(0,[.25,.10,-.96]),(.1,[.13,.09,-.99]),(.2,[-.10,.11,-.99]),(.3,[-.37,.14,-.92]),(.4,[-.67,.15,-.72]),
 (.5,[-.87,.15,-.47]),(.6,[-.93,.22,-.28]),(.7,[-.84,.51,-.12]),(.8,[-.60,.78,0]),(.9,[-.39,.88,.20]),
 (1.0,[-.13,.83,.50]),(1.05,[.03,.80,.57]),(1.15,[-.32,.62,.68]),(1.25,[-.54,.68,.43]),(1.33,[-.43,.83,.25]),(1.6,[-.2,.95,.2])]
# The back hand on the water (the player, Oct 2026: Andy's hand "scrapes and leaves its own wake from the moment it
# touches about 33% into the cutback and throughout"): its share of the way to the water beside the toe rail. It comes
# off the water as he rises out of the turn (the clip, 3.1 s; Nov 7 2026).
BS_DRAG=[(0,0),(.24,0),(.38,1),(.95,1),(1.1,0),(1.6,0)]
# The exit (Nov 7 2026): keys after EXIT_FROM are the re-posed exit; up to it nothing changes.
# (The bake smooths across frames, so the shipped BacksideCutback keeps the previous bake's samples verbatim up to
# 0.8 s and this bake's from 0.867, blended between: the start of the turn is byte-for-byte what the player approved.)
EXIT_FROM,EXIT_TO=.82,.95
def bs_drag(t):
 for a,b in zip(BS_DRAG,BS_DRAG[1:]):
  if t<=b[0]:k=(t-a[0])/(b[0]-a[0]);k=k*k*(3-2*k);return a[1]*(1-k)+b[1]*k
 return 0.
def bs_up(t):
 for a,b in zip(BS_UP,BS_UP[1:]):
  if t<=b[0]:k=(t-a[0])/(b[0]-a[0]);return [round(x*(1-k)+y*k,3) for x,y in zip(a[1],b[1])]
 return BS_UP[-1][1]
# The player's clip (backside cutback.mp4, 1.7-3.4 s) and photo: compact at the top, folding down over his toes
# with the back hand reaching out ahead of the toe rail to the water, laid right out (chest down at the front knee,
# head low out over the rail toward the nose, the back leg driving the tail), then rising out of the bottom
# and standing tall with the arms wide, riding back at the foam.
BS=[(k[0],bs_up(k[0]))+k[1:] for k in [
 # (t, hips, lean, twist, back hand, front hand, back-knee push, poles (backside: his torso's, set each frame), look,
 # curl, deck share: 0 posed off world up, 1 off the deck (folding down along the face))
 # Copied still by still off the player's clip (backside cutback.mp4) as the game frames it from the beach.
 # 1.75 s, climbing: tall, the front arm relaxed down by his side, the back arm already out low toward the face
 (0.00,[-.04,.42,.38,0],[ 10,  0],  0,[ .18,-.40, .18],[-.10,-.44, .06],.3,BACK_POLE,FRONT_POLE,.3, 0,0),
 # 1.85 s: compressing, knees forward and apart, the back arm out low and away on the tail side ready to feel the face
 (0.08,[-.04,.32,.45,0],[ 24,  0],  0,[ .30,-.46, .14],[-.06,-.48, .02],.4,BACK_POLE,FRONT_POLE,.4, 8,0),
 # 1.95-2.05 s: folding, back rounded, head dropping, the back arm reaching down past the toe rail
 (0.15,[-.05,.27,.40,0],[ 42,  0],  0,[ .26,-.44, .20],[-.06,-.48, .02],.4,BACK_POLE,FRONT_POLE,.5,18,0),
 (0.20,[-.05,.26,.38,0],[ 50,  0],  0,[ .14,-.54, .18],[-.06,-.48, .02],.45,BACK_POLE,FRONT_POLE,.6,26,0),
 # 2.15-2.35 s: folding on down over his toes along the face, head down by the toe rail; the back hand on the water
 # from a third of the way round (BS_DRAG)
 (0.26,[-.06,.26,.42,0],[ 62,  0],  0,[ .20,-.50, .20],[-.06,-.48, .02],.5,BACK_POLE,FRONT_POLE,.6,28,.5),
 (0.32,[ .05,.30,.20,0],[ 74,  0],  0,[ .26,-.46, .18],[-.06,-.48, .02],.5,BACK_POLE,FRONT_POLE,.7,25,.5),
 (0.38,[ .06,.36,.14,0],[ 80,  0],  0,[ .30,-.42, .18],[-.06,-.48, .02],.7,BACK_POLE,FRONT_POLE,.7,15,.5),
 # 2.45-2.65 s, laid right out (the photo): chest down over the toe rail close to the face, hips high, the back hand
 # scraping the water, the front arm hanging
 (0.45,[ .06,.39,.12,0],[ 84,  0],  8,[ .30,-.42, .18],[-.06,-.48, .02],0.2,BACK_POLE,FRONT_POLE,.7, 6,.5),
 (0.55,[ .06,.39,.12,0],[ 86,  0], 12,[ .30,-.42, .18],[-.06,-.48, .02],0.15,BACK_POLE,FRONT_POLE,.7, 4,.5),
 # 2.75-2.95 s: still laid over as the board comes round under him, his chest turning with it toward the nose and
 # the curl he is heading for; the hand still on the water
 (0.63,[ .05,.41,.12,0],[ 84,  0], 25,[ .26,-.44, .16],[-.06,-.48, .02],0.15,BACK_POLE,FRONT_POLE,.6, 4,.5),
 (0.70,[ .04,.42,.14,0],[ 82,  0], 40,[ .22,-.46, .14],[-.06,-.48, .02],0.12,BACK_POLE,FRONT_POLE,.55, 4,.5),
 (0.76,[ .03,.43,.16,0],[ 80,  0], 52,[ .18,-.46, .12],[-.06,-.48, .02],0.12,BACK_POLE,FRONT_POLE,.5, 5,.5),
 (0.82,[ .02,.43,.2,0],[ 78,  0], 62,[ .14,-.48, .10],[-.06,-.48, .02],0.1,BACK_POLE,FRONT_POLE,.45, 5,.5),
 # Coming out of it (7 Nov 2026, the player: everything up to here stays as it was, "the first 80% of the BS cutback
 # was perfect"; only the exit changed, where held folded over the nose with the arms hanging "he looks like a gorilla
 # stance"): from laid out at 0.82 he lets go of the turn's centre and gathers in one quick move, compressed and
 # upright with the chest up by 0.95, the front arm leading at chest height and the back arm low and behind, set to
 # redirect into the next bottom turn.
 (0.95,[ .00,.42,.28,.02],[ 12,  0], 60,[ .26,-.42,-.06],[-.25,-.24, .30],.5,BACK_POLE,FRONT_POLE,.35, 0,.2),
 # out of it: gathered, knees bent and chest up, set to redirect into the next bottom turn
 (1.05,[ .00,.42,.36,0  ],[ 14,  0], 50,[ .26,-.42,-.08],[-.24,-.28, .26],.45,BACK_POLE,FRONT_POLE,.25, 0,0),
 (1.18,[ .00,.42,.40,0  ],[ 14,  0], 35,[ .28,-.42,-.08],[-.26,-.30, .22],.45,BACK_POLE,FRONT_POLE,.15, 0,0),
 (1.33,[ .00,.43,.40,0  ],[ 12,  0], 25,[ .30,-.40,-.06],[-.28,-.30, .16],.4,BACK_POLE,FRONT_POLE,0, 0,0),
 (1.60,[ .00,.48,.40,0],[ 12,  0],  0,[ .38,-.10,-.02],[-.42, .02, .08],.3,BACK_POLE,FRONT_POLE,0, 0,0),
]]
BACKSIDE=len(sys.argv)>2 and sys.argv[2]=='bs'
KEYS=BS if BACKSIDE else FS
KEYS=[(k[0],k[1],list(k[2])+[0]*(4-len(k[2])))+tuple(k[3:10])+((k[10] if len(k)>10 else 0),(k[11] if len(k)>11 else 0),(k[12] if len(k)>12 else 0)) for k in KEYS]   # hips' toe offset, look, curl and deck share default to 0
def sample(t):
 for a,b in zip(KEYS,KEYS[1:]):
  if t<=b[0]:
   k=ease((t-a[0])/(b[0]-a[0]));return [np.array(x,float)*(1-k)+np.array(y,float)*k for x,y in zip(a[1:],b[1:])]
 return [np.array(x,float) for x in KEYS[-1][1:]]
def two_bone(root,target,l1,l2,pole,reach=.999):
 d=target-root;dist=min(np.linalg.norm(d),(l1+l2)*reach);dn=d/np.linalg.norm(d)
 a=(l1*l1+dist*dist-l2*l2)/(2*l1*dist);a=max(-1,min(1,a))
 p=pole-dn*np.dot(pole,dn);p=n(p)
 return root+dn*l1*a+p*l1*math.sqrt(1-a*a),root+dn*dist
X,Y,Z=np.array([1.,0,0]),np.array([0,1.,0]),np.array([0,0,1.])
frames=[];hands=[];looks=[];palms=[]
T=int(round(KEYS[-1][0]*FPS))+1
for f in range(T):
 t=f/FPS;U,hip,lean,twist,hb,hf,push,rp,lp,look,curl,deck=sample(t);U=n(fs_up(t) if not BACKSIDE and t<FS_UP[-1][0] else U);push=float(push);look=float(look);curl=math.radians(float(curl));deck=float(deck)
 # His front: toward the toes, square to up, twisted about up toward the nose. With the board stood on its
 # rail at the top, up runs nearly along his toes and that is undefined (it flipped from tail to nose in a
 # frame, the torso and arms with it), so there a frontside rider's toes lean toward facing the wave (into
 # the deck). (Backside keys never come near it.)
 k=float(np.clip((abs(np.dot(Z,U))-.5)/.45,0,1)) if BACKSIDE else 0.;Zf=Z+Y*1.2*k*k*(3-2*k)
 toe=Zf-U*np.dot(Zf,U)
 if not BACKSIDE:
  # Frontside the board stands on its heel rail on top of the face, world up along his toes, so his toes say nothing of
  # which way he faces (they flipped from the tail to the nose in a few frames, the shoulders across the board and the
  # arms flung about): there he faces the wave over the board, square to it, out to sea (across the board, square to
  # up); back onto his toes as the nose comes down the face, all his own by the second part (0.74).
  sea=n(np.cross(X,U));w=U[2]**2/(U[2]**2+U[0]**2+1e-9)*(1-ease(float(np.clip((t-.5)/.24,0,1))))
  toe=sea*w+toe*(1-w)
 toe=n(toe);tw=math.radians(float(twist));F=n(toe*math.cos(tw)+np.cross(U,toe)*math.sin(tw));R=n(np.cross(F,U))
 # Hips: height off the deck, shifted the way up slants across the deck, and (a fourth value) out toward
 # his toes on their own: on a rail he stands upright beside the board, legs reaching to it.
 slant=U-Y*np.dot(U,Y);pel=np.array([hip[0],hip[1],hip[3] if len(hip)>3 else 0])+slant*hip[2];pel[1]=hip[1]
 up=n(U+F*math.tan(math.radians(lean[0]))-R*math.tan(math.radians(lean[1])));fc=n(F-up*np.dot(F,up))
 if deck>0:
  # Backside through the fold and the lay-out (deck share): posed off the deck, not world up. Standing frame (up the
  # deck normal, chest to his toes), twisted toward the nose, then folded forward over the twisted chest: down along
  # the face and close to it, as the player's clip and photo have him (posed off world up on a board stood on its
  # rail, he leant out away from the face toward the beach and his hand could never reach the water).
  def rot(v,axis,a):
   axis=n(axis);return v*math.cos(a)+np.cross(axis,v)*math.sin(a)+axis*np.dot(axis,v)*(1-math.cos(a))
  tw_=math.radians(float(twist));ch=rot(Z,Y,tw_);rt=n(np.cross(ch,Y))  # chest turned toward the nose; his right
  a_=math.radians(float(lean[0]));up_d=rot(Y,rt,-a_);ch_d=rot(ch,rt,-a_)
  if np.dot(up_d,ch)<0:up_d=rot(Y,rt,a_);ch_d=rot(ch,rt,a_)
  up=n(up*(1-deck)+up_d*deck);fc=n(fc*(1-deck)+ch_d*deck);fc=n(fc-up*np.dot(fc,up))
 # His left (up x front).
 side=n(np.cross(up,fc))
 hx=n(np.array([1,0,0])-up*up[0]*.5);lhip,rhip=pel+hx*.10,pel-hx*.10
 # (curl: the upper back rounding forward over his chest and the head dropping with it; 0 a straight spine)
 u2,u3,u4=[n(up*math.cos(curl*a)+fc*math.sin(curl*a)) for a in (.5,1,1.5)]
 sp1,sp2=pel+up*.12,pel+up*.25;sp3=sp2+u2*.13;neck=sp3+u3*.14
 head=neck+u4*.10
 lcol,rcol=neck-u3*.04+side*.06,neck-u3*.04-side*.06;lsh,rsh=neck-u3*.05+side*.19,neck-u3*.05-side*.19
 lank,rank=np.array([ANKLE_X,.08,0]),np.array([-ANKLE_X,.08,0])
 # Knees bent forward over the toes; pushing the tail, the back knee opens out behind.
 # Backside on a board stood on its toe rail "toward the toes" is straight down: the knees then come out from the deck
 # (and the front one up the board) instead of dropping onto it like a kneel (the player, Oct 2026: knees knocking).
 # (By how far the deck faces sideways, which changes smoothly through the carve; the toe-rail factor k snapped the
 # front foot as the board unrolled.)
 side_on=float(np.clip((.75-np.dot(U,Y))/.6,0,1));side_on=side_on*side_on*(3-2*side_on)
 top=float(np.clip((.38-t)/.12,0,1)) if BACKSIDE else 0.
 kout=Y*1.1*side_on*top if BACKSIDE else np.zeros(3)
 # (From the lay-out on, knock-kneed (the player, Oct 2026): the front knee turned in toward the back one; the back knee
 # comes in toward the front through the low back-knee push keyed there.)
 knock=float(np.clip((t-.32)/.12,0,1)) if BACKSIDE else 0.
 lknee,lank=two_bone(lhip,lank,THIGH,SHIN,n(np.array([.15-.4*knock,0,1])+kout+np.array([.3,0,0])*(side_on*top if BACKSIDE else 0)))
 rknee,rank=two_bone(rhip,rank,THIGH,SHIN,n(np.array([.7,0,1])*(1-push)+np.array([-.2,.1,1])*push+kout))
 lfoot,rfoot=lank+np.array([0,-.06,.13]),rank+np.array([0,-.06,.13])
 # Hands placed in his own upright frame, never through the deck.
 if BACKSIDE and deck>0 and t>EXIT_FROM:
  # (backside coming out of it, off the deck: in his torso's frame by the deck share, eased in over the exit, so a hand
  # keyed at chest height stays there as he gathers; up to EXIT_FROM the hands are placed as they always were)
  w=deck*ease(float(np.clip((t-EXIT_FROM)/(EXIT_TO-EXIT_FROM),0,1)))
  Rh,Uh,Fh=n(R*(1-w)-side*w),n(U*(1-w)+up*w),n(F*(1-w)+fc*w)
 else:Rh,Uh,Fh=R,U,F
 hbp=rsh+Rh*hb[0]+Uh*hb[1]+Fh*hb[2];hfp=lsh+Rh*hf[0]+Uh*hf[1]+Fh*hf[2]
 drag=bs_drag(t) if BACKSIDE else 0.
 if drag>0:
  # the nearest water beside the toe rail, under and a little behind his back shoulder (the face runs on in the
  # deck's plane past the rail); out of reach, the arm stops short in the air
  wet=np.array([rsh[0]-.08,-.02,max(.36,rsh[2]+.05)])
  # ...and reaching (the player, Oct 2026: "the back arm should be reaching during the explosive part of the
  # cutback"): long, near straight, the hand trailing back toward the tail and out on the face, at full stretch through
  # the power of the turn, easing in as he comes out
  hgt=rsh[1]+.02;reach=float(np.clip((t-.28)/.08,0,1)*(1-.45*np.clip((t-.62)/.2,0,1)))
  if hgt<.5:
   r=math.sqrt(.52**2-hgt*hgt);dd=n(np.array([-.55,0,.83]))
   far=np.array([rsh[0]+dd[0]*r,-.02,max(.40,rsh[2]+dd[2]*r)]);wet=wet*(1-reach)+far*reach
  hbp=hbp*(1-drag)+wet*drag
 # (Out past the rail a hand may reach below the deck's plane, down to the water; frontside on top of the face, the
 # back hand out in front of him over the toe rail, beyond the deck's plane toward the wave.)
 for hp in (hbp,hfp):
  if abs(hp[2])<.27 and abs(hp[0])<.95:hp[1]=max(hp[1],.06)
 lpole=n(R*lp[0]+U*lp[1]+F*lp[2])
 rpole=n(R*rp[0]+U*rp[1]+F*rp[2])
 if BACKSIDE:
  # Backside the elbows follow his own torso (out from his sides, a little down and back) every frame: poles keyed
  # in the world-up frame swung through the reach as he folded over and flipped the arms.
  lpole=n(side*.8-up*.45-fc*.25);rpole=n(-side*.8-up*.45-fc*.25)
 if BACKSIDE and frames:
  # ...and keep most of last frame's bend: with his torso swinging round as the board turns under him, the pole passed
  # through the line of a reach and an elbow flipped right over in a frame.
  pl,pr=elbow_bend
  lpole=n(pl*.75+lpole*.25);rpole=n(pr*.75+rpole*.25)
 lel,lwr=two_bone(lsh,hfp,UPPER,FORE,lpole,.985)
 rel,rwr=two_bone(rsh,hbp,UPPER,FORE,rpole,.985)
 def bend_of(sh,el,wr):
  ax=n(wr-sh);off=el-sh;b=off-ax*np.dot(off,ax);return n(b) if np.linalg.norm(b)>1e-6 else ax
 elbow_bend=(bend_of(lsh,lel,lwr),bend_of(rsh,rel,rwr))
 J=[pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr]
 frames.append([[round(float(c),4) for c in j] for j in J])
 if BACKSIDE:
  # The back hand (the player, Oct 2026: Andy "preparing his rear arm and hand to feel the face of the wave through the
  # cutback"): open from the top of the turn through the lay-over, palm turned down to the water, fingers along the arm.
  feel=float(np.clip(t/.14,0,1)*np.clip((1.42-t)/.3,0,1));feel=feel*feel*(3-2*feel);hands.append([.25,round(.25+.75*feel,3)])
  pn=n(-U*(1-drag)-Y*drag)  # palm down, into the water on the drag
  # fingers along the forearm, trailing back toward the tail: with the arm hung straight into the water the forearm runs
  # along the palm's normal and on its own flipped the hand round in a frame
  fa=(rwr-rel)/FORE;fing=fa-pn*np.dot(fa,pn)+(-X-pn*np.dot(-X,pn))*.45;fing=n(fing)
  palms.append({'r':{'w':round(feel,3),'dir':[round(float(c),4) for c in fing],'normal':[round(float(c),4) for c in pn]}})
 else:hands.append([.25,.25])
 # SMPL 10/11: the front/back foot (bake.ts "look").
 looks.append([10 if look>=0 else 11,round(abs(look),3)])
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':hands,'look':looks,**({'palms':palms} if BACKSIDE else {}),'source':'key poses: player clips (Oct 2026) '+('backside' if BACKSIDE else 'frontside')+' roundhouse cutback, posed against measured world up'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
