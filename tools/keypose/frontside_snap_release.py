"""Frontside snap to tail release, authored from key poses matched frame by
frame to the player's clip (Oct 2026, ~/Downloads/frontside tailslide
gouge.mp4, 30 fps) and stills. Timed to the game's FrontsideSnapRelease
contract (surf-frontside-snap.ts SNAP_RELEASE_CLIP): the snap and the hang at
the crest 0-0.33 s, the drop as the board comes on round 0.33-0.70 s, the fins
grabbing and driving off 0.70-1.05 s. Authored in the feet frame (x nose, y
deck, z toes); the game mirrors the rig so a frontside rider faces the wave.

The board lies every which way through this move (nose up the wall, along the
crest, nose down, round toward the pocket with his heels up the face), so the
body is posed against world up as the game measures it in the feet frame
(UP below, from __breakwaterDev.state().board.up), not against the deck: in
the clip he stays upright over the board the whole way, and posed off the deck
he lay flat along it, arms out like wings.

  clip time  clip    the rider (regular foot, his back to the camera)
  0.00       0.80 s  climbing the vertical wall, crouched under the board, back
                     arm out to the side
  0.10       0.90 s  throwing the snap: back arm swinging down past his hip
  0.20       0.97 s  the hit, board along the crest: upright over the tail,
                     back arm thrown straight up, front hand down at the board
  0.33       1.13 s  hung at the crest: the same, nose easing down
  0.45       1.23 s  dropping, board near vertical nose down: back arm up and
                     across toward the nose, front hand down the board
  0.53       1.33 s  nose down: folding over the board, back arm coming down
  0.70       1.50 s  the fins grab: deepest, hips and chest forward over the
                     front foot, back leg long, both hands low
  0.85       1.60 s  driving off, still folded down, front arm reaching forward
  1.05       1.70 s  rising, front arm out toward the nose, back arm low behind

  python frontside_snap_release.py out.json          the move (1.05 s)
  python frontside_snap_release.py out.json slide    the drop pose (held; unused by the game now)
  python frontside_snap_release.py out.json reo      the frontside re-entry (0.88 s)
  python frontside_snap_release.py out.json snap     the frontside snap, held (FrontsideSnap, 1.40 s)
  python frontside_snap_release.py out.json drop     the frontside snap's drop off the lip (FrontsideSnapDrop, 0.55 s)
"""
import sys,json,math
import numpy as np
FPS=30
THIGH,SHIN,UPPER,FORE=.44,.43,.29,.27
ANKLE_X=.38
def n(v):v=np.array(v,float);return v/np.linalg.norm(v)
def ease(t):return t*t*(3-2*t)
# time; world up in the feet frame (measured in game, Snapper and J-Bay
# averaged; with the board's deck facing down off the top of the wall early in
# the snap, only part of the way: upright there he folded back onto the deck); pelvis (x weight
# fore/aft, height off the deck, share of up's slant in the deck plane the hips
# follow); torso lean from upright (deg toward his chest, deg toward the nose);
# chest twist about up (deg, + toward the nose); back hand and front hand from
# their shoulders (m: his right, up, his front); back-knee push (0 tucked - 1
# driving the tail).
SNAP=[
 (0.00,[ .70,-.18, .62],[-.02,.45,.12],[25, 0],  0,[ .40, .05, .10],[-.15,-.30, .30],0),
 (0.10,[ .45,-.28, .76],[-.05,.38,.15],[15,10],-10,[ .32,-.22,-.02],[-.30,-.38, .15],.3),
 # the back arm whips up round the outside (straight through the shoulder flipped the elbow)
 (0.15,[ .45, .16, .84],[-.07,.39,.17],[12,10],  5,[ .45, .30, .05],[-.33,-.40, .12],.45),
 (0.20,[-.05, .51, .86],[-.08,.40,.18],[10,10], 20,[-.05, .55, .05],[-.35,-.40, .10],.6),
 (0.33,[-.38, .62, .69],[-.06,.38,.18],[10,15], 25,[-.10, .52, .08],[-.30,-.45, .15],.7),
 (0.43,[-.85, .48, .13],[-.04,.38,.18],[15,20], 30,[-.20, .45, .10],[-.20,-.50, .20],.8),
 (0.50,[-.72, .63,-.28],[ .04,.34,.15],[22,25], 25,[ .20, .25, .10],[-.15,-.50, .25],.75),
 (0.575,[-.41, .70,-.60],[ .10,.31,.12],[28,35], 22,[ .15,-.20, .15],[-.30,-.42, .22],.8),
 (0.65,[-.05, .70,-.71],[ .14,.29,.10],[30,40], 20,[ .10,-.45, .15],[-.40,-.35, .20],.85),
 (0.85,[ .05, .67,-.74],[ .12,.31,.10],[25,35], 15,[ .20,-.40, .05],[-.45,-.15, .20],.6),
 (1.05,[ .05, .98,-.12],[ .06,.40,.08],[15,20], 10,[ .30,-.35,-.05],[-.50, .00, .15],.3),
]
# The drop's pose, held (the old released-tail hold clip; kept so the asset stays complete).
SLIDE=[(0.00,)+SNAP[6][1:],(0.10,)+SNAP[6][1:]]
# The frontside re-entry (no Triangle): the same climb, hit and hang (to 0.33
# s), then no tail release: the board comes round only to straight down the
# face as he drops hard (folded deep to absorb it, arms coming down and
# forward, weight over the front foot), then rising out of it ready for the
# next turn (surf-frontside-snap.ts FRONTSIDE_REO_CLIP, 0.88 s).
# From the hook-up on, the user's reference (Oct 2026: their stills of the frontside re-entry, on their 5202 build,
# which plays the Pro Surfer study's own re-entry there): three key poses read off it planted on our board in a
# fixed-board viewer, joints rounded to 5 cm, our own timing and easing between them and our own ride-out after. At
# the hook-up the board stands vertical and he hangs beside it off the heel-side rail, hips about deck level ~0.7 m
# out, balled up, legs reaching across the deck to the feet (the user: "legs angled with the body lower than the
# feet locations on the tail pad"), front hand up by his head, back arm out toward the tail; through the drop the
# ball comes back over the deck and up. Each a direct key: joint positions in the feet frame (x nose, y off the
# deck, z toes; the feet stay at their stance spots).
def direct(J):
 return {'direct':{k:np.array(v,float) for k,v in J.items()}}
REO=SNAP[:4]+[
 (0.33,direct({'pelvis':[.20,-.15,-.70],'thigh_l':[.30,-.05,-.70],'thigh_r':[.10,-.20,-.70],'calf_l':[.35,.30,-.50],'calf_r':[-.10,-.05,-.40],
  'spine_01':[.15,-.05,-.75],'spine_03':[.10,.15,-.85],'neck_01':[.05,.35,-.85],'Head':[.00,.45,-.75],
  'upperarm_l':[.20,.50,-.80],'lowerarm_l':[.45,.65,-.80],'hand_l':[.30,.80,-.70],'upperarm_r':[-.20,.35,-.70],'lowerarm_r':[-.40,.35,-.60],'hand_r':[-.40,.55,-.40]})),
 (0.48,direct({'pelvis':[.30,.00,-.55],'thigh_l':[.40,.05,-.55],'thigh_r':[.20,-.05,-.60],'calf_l':[.50,.45,-.40],'calf_r':[.00,.25,-.35],
  'spine_01':[.30,.10,-.60],'spine_03':[.25,.35,-.60],'neck_01':[.20,.55,-.55],'Head':[.15,.60,-.50],
  'upperarm_l':[.40,.65,-.45],'lowerarm_l':[.60,.75,-.40],'hand_l':[.40,.90,-.25],'upperarm_r':[-.05,.50,-.45],'lowerarm_r':[-.25,.50,-.30],'hand_r':[-.30,.55,-.10]})),
 (0.63,direct({'pelvis':[.50,.30,-.45],'thigh_l':[.65,.30,-.45],'thigh_r':[.40,.30,-.45],'calf_l':[.60,.50,-.05],'calf_r':[.05,.25,-.25],
  'spine_01':[.50,.40,-.45],'spine_03':[.50,.65,-.40],'neck_01':[.45,.80,-.25],'Head':[.40,.85,-.20],
  'upperarm_l':[.65,.85,-.15],'lowerarm_l':[.80,.95,.05],'hand_l':[.60,1.05,.15],'upperarm_r':[.20,.75,-.20],'lowerarm_r':[.00,.75,-.05],'hand_r':[-.15,.75,.10]})),
 (0.88,[-.30, .90, .30],[ .03,.44,.08],[12,10],  5,[ .35,-.25, .00],[-.40,-.10, .15],.2),
]
# The frontside snap (Triangle, one swing: surf-frontside-snap.ts snapPivotHeading, FRONTSIDE_SNAP_CLIP), from the
# user's three stills (Oct 2026: "the surfer should be very compressed at the middle of this snap ... 1st image the
# hit of the lip, 2nd & 3rd images - the power and pivoting of the board back around to 4-5-6 oclock", "both arms
# should be loosely flailing emphasising the gravity and falling and ferocity of the move as the surfers board is
# inverted here"). The same climb and hit (to 0.20 s, the board along the crest); then, as the board is driven on
# round to straight down the face (0.20-0.40 s, timed by its heading in game), down into a deep compression: hips
# dropped low over the tail, chest folded forward over the front knee, the back knee driving the tail out, the back
# arm up high and the front hand down by the rail. From 0.40 s on the game plays it in real time while Triangle
# pushes the tail and on through the drop: still deep, both arms swinging loose (the back arm over and back
# overhead, the front hand forward and out low), easing up a little toward the end. World up measured in game
# (J-Bay, state().board.up) through the held swing.
ONE=SNAP[:4]+[
 (0.30,[-.57, .49, .66],[-.08,.28,.20],[34,16], 30,[ .10, .52,-.12],[-.32,-.46, .30],.85),
 (0.40,[-.67, .74, .03],[-.06,.22,.20],[50,22], 36,[ .22, .50,-.20],[-.30,-.48, .38],1),
 # the arms flung loose: the back arm over toward the nose and back overhead, the front hand forward and out low
 (0.53,[-.65, .75,-.12],[-.05,.21,.20],[52,20], 26,[-.30, .44, .22],[-.05,-.40, .50],1),
 (0.67,[-.60, .76,-.24],[-.05,.22,.20],[48,24], 42,[ .32, .38,-.26],[-.50,-.22, .10],1),
 (0.81,[-.57, .75,-.33],[-.04,.22,.20],[52,22], 28,[-.20, .50, .16],[-.12,-.46, .46],.95),
 (0.96,[-.58, .72,-.38],[-.03,.23,.20],[48,20], 40,[ .28, .40,-.20],[-.46,-.28, .16],.9),
 (1.11,[-.52, .80,-.31],[-.02,.25,.18],[44,20], 30,[-.12, .48, .10],[-.20,-.44, .40],.85),
 (1.26,[-.45, .86,-.26],[ .00,.27,.15],[40,18], 34,[ .18, .42,-.10],[-.36,-.38, .24],.8),
 (1.40,[-.42, .88,-.24],[ .02,.29,.12],[36,18], 28,[ .08, .42,-.02],[-.30,-.42, .28],.7),
]
# The frontside snap's drop, from the let go back down the face (the game plays it crossfaded out of FrontsideSnap,
# timed by surf-frontside-snap.ts FRONTSIDE_SNAP_DROP_CLIP): the frontside re-entry's own keys from its hook-up on
# (REO 0.33-0.88 above, re-timed from 0), which are the user's reference (Oct 2026: their stills of the re-entry on
# their 5202 build, which plays this original clip) "for the latter part of any snap, re-entry, tailblast".
DROP=[(round(k[0]-.33,3),)+tuple(k[1:]) for k in REO if k[0]>=.33-1e-9]
mode=sys.argv[2] if len(sys.argv)>2 else ''
KEYS=SLIDE if mode=='slide' else REO if mode=='reo' else ONE if mode=='snap' else DROP if mode=='drop' else SNAP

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
def build(U,hip,lean,twist,hb,hf,push):
 U=n(U);push=float(push)
 # His front: toward the toes, square to up, twisted about up toward the nose.
 toe=n(Z-U*np.dot(Z,U));tw=math.radians(float(twist));F=n(toe*math.cos(tw)+np.cross(U,toe)*math.sin(tw));R=n(np.cross(F,U))
 # Hips: height off the deck, shifted the way up slants across the deck.
 slant=U-Y*np.dot(U,Y);pel=np.array([hip[0],hip[1],0])+slant*hip[2];pel[1]=hip[1]
 up=n(U+F*math.tan(math.radians(lean[0]))-R*math.tan(math.radians(lean[1])));fc=n(F-up*np.dot(F,up))
 # His left (up x front): no flip test, which broke with him upright along a
 # vertical board (his left then points at the deck, square to any fixed guess).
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
 hbp[1]=max(hbp[1],.06);hfp[1]=max(hfp[1],.06)
 lpole=n(-U*.4-R*.4+F*.5)   # front elbow out and down over the board
 rpole=n(R*.6+U*.2-F*.3)    # back elbow out behind him
 lel,lwr=two_bone(lsh,hfp,UPPER,FORE,lpole,.985)
 rel,rwr=two_bone(rsh,hbp,UPPER,FORE,rpole,.985)
 return [pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr]
def direct_joints(D):
 lank,rank=np.array([ANKLE_X,.08,0]),np.array([-ANKLE_X,.08,0])
 neck=D['neck_01'];head=neck+n(D['Head']-neck)*.10
 lcol,rcol=neck+(D['upperarm_l']-neck)*.3,neck+(D['upperarm_r']-neck)*.3
 return [D['pelvis'],D['thigh_l'],D['thigh_r'],D['spine_01'],D['calf_l'],D['calf_r'],(D['spine_01']+D['spine_03'])/2,lank,rank,D['spine_03'],
  lank+np.array([0,-.06,.13]),rank+np.array([0,-.06,.13]),neck,lcol,rcol,head,D['upperarm_l'],D['upperarm_r'],D['lowerarm_l'],D['lowerarm_r'],D['hand_l'],D['hand_r']]
isdirect=lambda k:isinstance(k[1],dict)
keyjoints=lambda k:direct_joints(k[1]['direct']) if isdirect(k) else build(*k[1:])
def frame(t):
 for a,b in zip(KEYS,KEYS[1:]):
  if t<=b[0]:
   if not isdirect(a) and not isdirect(b):return build(*sample(t))
   k=ease((t-a[0])/(b[0]-a[0]));return [x*(1-k)+y*k for x,y in zip(keyjoints(a),keyjoints(b))]
 return keyjoints(KEYS[-1])
frames=[];hands=[]
T=int(round(KEYS[-1][0]*FPS))+1
for f in range(T):
 J=frame(f/FPS)
 frames.append([[round(float(c),4) for c in j] for j in J]);hands.append([.25,.25])
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':hands,'source':'key poses: player clip (Oct 2026) frontside snap to tail release, posed against measured world up'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
