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
  backside (toes on the rail; backside cutback.mp4)
    folds over his toes and lays right over toward the face, chest down over
    the rail, rear hand reaching down behind to the water, front arm back
    toward the curl and head turned to it; rising out of the bottom, front arm
    ahead at the foam; compresses into the rebound, arms up, rises away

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
BS=[
 (0.00,[ .08, .84,-.54],[ .00,.48,.00],[ 10,  0],  0,[ .35,-.15, .00],[-.35,-.15, .10],.2,BACK_POLE,FRONT_POLE),
 (0.35,[-.41, .38,-.83],[ .00,.40,.06],[ 30,  0],-15,[ .15,-.45, .25],[ .35,-.10, .25],.4,BACK_POLE,FRONT_POLE),
 (0.70,[-.40, .81,-.44],[ .02,.32,.10],[ 48,  5],-30,[ .15,-.55, .30],[ .55,-.05, .20],.6,BACK_POLE,FRONT_POLE),
 (0.90,[-.12, .92,-.35],[ .02,.32,.10],[ 45,  5],-30,[ .20,-.55, .25],[ .55, .00, .15],.6,BACK_POLE,FRONT_POLE),
 (1.05,[-.01, .94,-.34],[ .03,.36,.06],[ 30,  5],-15,[ .30,-.45, .10],[ .20, .05, .20],.4,BACK_POLE,FRONT_POLE),
 (1.30,[ .05, .99,-.08],[ .04,.42,.02],[ 12, 10],  5,[ .32,-.30,-.05],[-.50, .05, .15],.3,BACK_POLE,FRONT_POLE),
 (1.50,[ .00, .85,-.52],[ .02,.34,.02],[ 15, 10],  0,[ .35, .10, .00],[-.40, .15, .15],.4,BACK_POLE,FRONT_POLE),
 (1.85,[ .10, .80,-.58],[ .00,.30,.04],[ 20,  5],  0,[ .35, .35,-.05],[-.32, .40, .10],.5,BACK_POLE,FRONT_POLE),
 (2.20,[ .00, .86,-.50],[ .03,.46,.02],[ 12,  5],  5,[ .35,-.20, .00],[-.40,-.10, .10],.2,BACK_POLE,FRONT_POLE),
]
BACKSIDE=len(sys.argv)>2 and sys.argv[2]=='bs'
KEYS=BS if BACKSIDE else FS
KEYS=[(k[0],k[1],list(k[2])+[0]*(4-len(k[2])))+tuple(k[3:10])+((k[10] if len(k)>10 else 0),) for k in KEYS]   # hips' toe offset and look default to 0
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
Y,Z=np.array([0,1.,0]),np.array([0,0,1.])
frames=[];hands=[];looks=[]
T=int(round(KEYS[-1][0]*FPS))+1
for f in range(T):
 t=f/FPS;U,hip,lean,twist,hb,hf,push,rp,lp,look=sample(t);U=n(fs_up(t) if not BACKSIDE and t<FS_UP[-1][0] else U);push=float(push);look=float(look)
 # His front: toward the toes, square to up, twisted about up toward the nose. With the board stood on its
 # rail at the top, up runs nearly along his toes and that is undefined (it flipped from tail to nose in a
 # frame, the torso and arms with it), so there a frontside rider's toes lean toward facing the wave (into
 # the deck). (Backside keys never come near it.)
 k=float(np.clip((abs(np.dot(Z,U))-.5)/.45,0,1)) if KEYS is FS else 0.;Zf=Z-Y*.8*k*k*(3-2*k)
 toe=Zf-U*np.dot(Zf,U)
 if not BACKSIDE:
  # Frontside the board stands on its heel rail on top of the face, world up along his toes, so his toes say nothing of
  # which way he faces (they flipped from the tail to the nose in a few frames, the shoulders across the board and the
  # arms flung about): there he faces the wave over the board, square to it, out to sea (across the board, square to
  # up); back onto his toes as the nose comes down the face, all his own by the second part (0.74).
  sea=n(np.cross([1.,0,0],U));w=U[2]**2/(U[2]**2+U[0]**2+1e-9)*(1-ease(float(np.clip((t-.5)/.24,0,1))))
  toe=sea*w+toe*(1-w)
 toe=n(toe);tw=math.radians(float(twist));F=n(toe*math.cos(tw)+np.cross(U,toe)*math.sin(tw));R=n(np.cross(F,U))
 # Hips: height off the deck, shifted the way up slants across the deck, and (a fourth value) out toward
 # his toes on their own: on a rail he stands upright beside the board, legs reaching to it.
 slant=U-Y*np.dot(U,Y);pel=np.array([hip[0],hip[1],hip[3] if len(hip)>3 else 0])+slant*hip[2];pel[1]=hip[1]
 up=n(U+F*math.tan(math.radians(lean[0]))-R*math.tan(math.radians(lean[1])));fc=n(F-up*np.dot(F,up))
 # His left (up x front).
 side=n(np.cross(up,fc))
 hx=n(np.array([1,0,0])-up*up[0]*.5);lhip,rhip=pel+hx*.10,pel-hx*.10
 sp1,sp2,sp3=pel+up*.12,pel+up*.25,pel+up*.38;neck=pel+up*.52
 head=neck+up*.10
 lcol,rcol=neck-up*.04+side*.06,neck-up*.04-side*.06;lsh,rsh=neck-up*.05+side*.19,neck-up*.05-side*.19
 lank,rank=np.array([ANKLE_X,.08,0]),np.array([-ANKLE_X,.08,0])
 # Knees bent forward over the toes; pushing the tail, the back knee opens out behind.
 lknee,lank=two_bone(lhip,lank,THIGH,SHIN,np.array([.15,0,1]))
 rknee,rank=two_bone(rhip,rank,THIGH,SHIN,n(np.array([.7,0,1])*(1-push)+np.array([-.2,.1,1])*push))
 lfoot,rfoot=lank+np.array([0,-.06,.13]),rank+np.array([0,-.06,.13])
 # Hands placed in his own upright frame, never through the deck.
 hbp=rsh+R*hb[0]+U*hb[1]+F*hb[2];hfp=lsh+R*hf[0]+U*hf[1]+F*hf[2]
 # (Frontside on top of the face, the back hand out in front of him over the toe rail, beyond the deck's plane
 # toward the wave.)
 for hp in (hbp,hfp):
  if BACKSIDE or abs(hp[2])<.27 and abs(hp[0])<.95:hp[1]=max(hp[1],.06)
 lpole=n(R*lp[0]+U*lp[1]+F*lp[2])
 rpole=n(R*rp[0]+U*rp[1]+F*rp[2])
 lel,lwr=two_bone(lsh,hfp,UPPER,FORE,lpole,.985)
 rel,rwr=two_bone(rsh,hbp,UPPER,FORE,rpole,.985)
 J=[pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr]
 frames.append([[round(float(c),4) for c in j] for j in J]);hands.append([.25,.25])
 # SMPL 10/11: the front/back foot (bake.ts "look").
 looks.append([10 if look>=0 else 11,round(abs(look),3)])
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':hands,'look':looks,'source':'key poses: player clips (Oct 2026) '+('backside' if KEYS is BS else 'frontside')+' roundhouse cutback, posed against measured world up'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
