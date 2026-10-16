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
# From the tail hooking up at the top back down the face, the user's three stills (Oct 2026), compared against their
# own run on this build from the same Down the line view: posed off the deck, torso angled up toward the tail, balled
# up with BOTH knees bent (the back leg no longer driven straight up to the tail); leaning back away from the board as
# he drops, not hunched over it; the near (front) hand on the back of his head at the hook-up, then raised above it,
# forearm upright, elbow out and down at shoulder height, all the way down; the far hand
# reaching up to the rail by his back foot, toward the tail. Shared by the re-entry (REO) and the snap's drop (DROP).
# (pelvis, lean, twist, back hand, front hand, back-knee push, as SNAP.)
# A hand given as ('board',[x,y,z]) reaches that spot in the feet frame (x nose, y off the deck, z toes): the far hand
# at the toe rail by the front foot through the hook-up. ('lift',[up, tail, side]) is set from his shoulder by the
# key's up, the board's tail square to it, and the side his back faces (heels): the far arm up toward the tail.
HOOK={
 'set':   ([ .18,.32,.00],[15,-15], 20,('board',[-.78, .32, .10]),('board',[-.25, .70, .42]),.35,.8),
 'hooked':([ .20,.32,.00],[15,-15], 20,('board',[-.80, .30, .10]),('board',[-.24, .70, .42]),.3,.85),
 'rising':([-.05,.22,.10],[10,10], 20,('board',[-.48, .28, .25]),[ .04, .36, .04],.3),
 'up':    ([-.03,.23,.10],[ 5,10], 18,('board',[-.52, .36, .22]),[ .03, .38, .05],.3),
 'off':   ([ .00,.25,.10],[ 5,10], 16,('board',[-.50, .38, .20]),[ .02, .35, .06],.3),
 'out':   ([ .06,.27,.10],[10,12], 15,[ .35,-.05, .05],[ .05, .15, .15],.3),
 'ride':  ([ .03,.44,.08],[12,10],  5,[ .35,-.25, .00],[-.40,-.10, .15],.2),
}
def shoulder_frame(U,hip,lean,twist):
 # (The frame loop's own math below, up to the shoulders.)
 Y,Z=np.array([0,1.,0]),np.array([0,0,1.]);U=n(U)
 toe=n(Z-U*np.dot(Z,U));tw=math.radians(twist);F=n(toe*math.cos(tw)+np.cross(U,toe)*math.sin(tw));R=n(np.cross(F,U))
 slant=U-Y*np.dot(U,Y);pel=np.array([hip[0],hip[1],0])+slant*hip[2];pel[1]=hip[1]
 up=n(U+F*math.tan(math.radians(lean[0]))-R*math.tan(math.radians(lean[1])));fc=n(F-up*np.dot(F,up));side=n(np.cross(up,fc))
 neck=pel+up*.52;return neck-up*.05-side*.19,neck-up*.05+side*.19,R,U,F
def hook(t,u,k):
 hip,lean,twist,hb,hf,push,*knee=HOOK[k]
 if isinstance(hf,tuple) and hf[0]=='board':
  _,lsh,R,Uu,F=shoulder_frame(u,hip,lean,twist);d=np.array(hf[1])-lsh;hf=[round(float(np.dot(d,R)),3),round(float(np.dot(d,Uu)),3),round(float(np.dot(d,F)),3)]
 if isinstance(hb,tuple):
  rsh,_,R,Uu,F=shoulder_frame(u,hip,lean,twist);T=n(np.array([-1.,0,0])-Uu*np.dot([-1.,0,0],Uu));O=n(np.cross(Uu,T))
  d=np.array(hb[1])-rsh if hb[0]=='board' else Uu*hb[1][0]+T*hb[1][1]+O*hb[1][2];hb=[round(float(np.dot(d,R)),3),round(float(np.dot(d,Uu)),3),round(float(np.dot(d,F)),3)]
 return (t,u,hip,lean,twist,hb,hf,push)+tuple(knee)
# From the hit on, posed to the user's reference (Oct 2026): on the ksps-experiments build the re-entry still ran the
# snap's path, and these poses showed folded deep over the board, both arms up through the hook-up, the thrown-up arm
# coming across his face over his head while the other goes out low, then out wide as he drops. The re-entry's own
# swing since c705211 comes round faster and steeper (world up measured in game, J-Bay), and on it the old poses hung
# him off the board stretched out; posed fully against its measured up he stood tall and stiff. So: world up halfway
# between the measured and the old poses' own, and crouched and folded deeper, the front arm out low to the side.
REO=SNAP[:2]+[
 (0.15,[ .11, .39, .92],[-.07,.36,.17],[16,10], 10,[ .10, .35, .05],[-.10, .25, .15],.5),
 (0.20,[-.41, .43, .81],[-.08,.36,.18],[16,12], 20,[ .10, .35, .05],[-.10, .25, .15],.65),
]+[hook(t,u,k) for t,u,k in (
 (0.27,[-.75, .66, .08],'set'),(0.33,[-.75, .66, .08],'hooked'),(0.43,[-.66, .74, .12],'rising'),
 (0.48,[-.60, .79, .12],'up'),(0.55,[-.52, .85, .10],'off'),(0.63,[-.40, .91, .10],'out'),(0.88,[-.20, .98, .05],'ride'))]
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
# The frontside snap's drop, from the tail hooking up at the top back down the face (the game plays it from the let
# go, crossfaded out of FrontsideSnap): the re-entry's body and arms from its hook-up on (REO 0.33-0.88 above, the
# user's reference, Oct 2026: "the front arm should go across the face animating gravity as thats the way the arm
# falls", for "the latter part of any snap, re-entry, tailblast"), world up halfway between the snap's drop as
# measured (J-Bay) and the old poses' own, as the re-entry's.
DROP=[hook(t,u,k) for t,u,k in (
 (0.00,[-.75, .66, .08],'hooked'),(0.10,[-.66, .74, .12],'rising'),(0.15,[-.60, .79, .12],'up'),
 (0.22,[-.52, .85, .10],'off'),(0.30,[-.40, .91, .10],'out'),(0.55,[-.20, .98, .05],'ride'))]
mode=sys.argv[2] if len(sys.argv)>2 else ''
KEYS=SLIDE if mode=='slide' else REO if mode=='reo' else ONE if mode=='snap' else DROP if mode=='drop' else SNAP
# (Every key gets the optional ninth value, the back knee out off the deck, 0 when not given.)
KEYS=[tuple(k)+(0,)*(9-len(k)) for k in KEYS]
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
frames=[];hands=[]
T=int(round(KEYS[-1][0]*FPS))+1
for f in range(T):
 t=f/FPS;U,hip,lean,twist,hb,hf,push,kneeOut=sample(t);U=n(U);push=float(push);kneeOut=float(kneeOut)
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
 rknee,rank=two_bone(rhip,rank,THIGH,SHIN,n(n(np.array([.7,0,1])*(1-push)+np.array([-.2,.1,1])*push)*(1-kneeOut)+np.array([-.3,1,.25])*kneeOut))
 lfoot,rfoot=lank+np.array([0,-.06,.13]),rank+np.array([0,-.06,.13])
 # Hands placed in his own upright frame, never through the deck.
 hbp=rsh+R*hb[0]+U*hb[1]+F*hb[2];hfp=lsh+R*hf[0]+U*hf[1]+F*hf[2]
 hbp[1]=max(hbp[1],.06);hfp[1]=max(hfp[1],.06)
 # Front elbow out and down over the board; with the hand up by his head, out to his side instead (posed down and
 # forward there, the arm wrapped round behind his neck: user, Oct 2026, "physical body doesnt bend that way").
 hi=max(0.,min(1.,(float(hf[1])-.05)/.12));lpole=n(n(-U*.4-R*.4+F*.5)*(1-hi)+n(-R*.7-U*.45+F*.2)*hi)
 rpole=n(R*.6+U*.2-F*.3)    # back elbow out behind him
 lel,lwr=two_bone(lsh,hfp,UPPER,FORE,lpole,.985)
 rel,rwr=two_bone(rsh,hbp,UPPER,FORE,rpole,.985)
 J=[pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr]
 frames.append([[round(float(c),4) for c in j] for j in J]);hands.append([.25,.25])
# The re-entry and the snap's drop: from the hook-up he looks down at the front of his board and the face below (the
# user's reference), his face turned toward the front foot (SMPL joint 10), easing off as he rides away.
LOOK={'reo':[(0.15,0),(0.27,.8),(0.55,.8),(0.88,.3)],'drop':[(0.00,.8),(0.22,.8),(0.55,.3)]}.get(mode)
def look_w(t):
 for (a,wa),(b,wb) in zip(LOOK,LOOK[1:]):
  if t<=b:return wa+(wb-wa)*ease(max(0,min(1,(t-a)/(b-a))))
 return LOOK[-1][1] if t>LOOK[0][0] else LOOK[0][1]
extra={'look':[[10,round(look_w(f/FPS),3)] for f in range(T)]} if LOOK else {}
json.dump({**extra,'fps':FPS,'frames':T,'joints':frames,'openHands':hands,'source':'key poses: player clip (Oct 2026) frontside snap to tail release, posed against measured world up'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
