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
# The re-entry's own opening (the player, 3 Nov 2026), up to the hit as the clip comes in (0.14) with the board along
# the crest: his chest square to the wave out to sea, the back arm out straight in front of his chest raised well up
# toward the sky, the front arm relaxed down by his side, the elbow a little bent and the hand just outside his front
# thigh toward the shoulder of the wave, as at the cutback's start (cutback.py); his head down the line at the shoulder
# (surfer-lab's turn gaze). (Was the snap's: back arm flung straight up overhead, the front hand wrapped round inside
# the front leg.) Posed against world up as the game measures it through the re-entry (state().board.up against the
# clip time, J-Bay and Snapper averaged): the board comes up the face, lies along the crest at the hit and swings on
# round past vertical, deck down, toward the hook-up; the snap's own up (measured for the Triangle snap) lags it by up
# to 60 deg there and tipped his arms with it. The last value: facing the wave over the board while it stands on its
# rail (build `sea`).
# (t, world up, hips, lean, chest twist, back-knee push)
REO_OPEN=[k[:3]+(k[3],k[4],[-.02,.34,.41],[-.25,-.45,-.04],k[5],1) for k in [
 (0.000,[ .92, .38, .03],[-.02,.45,.12],[25, 0],0,0),
 (0.100,[ .52, .48, .70],[-.05,.38,.15],[15,10],0,.3),
 (0.122,[ .22, .53, .82],[-.06,.39,.16],[14,10],0,.36),
 (0.143,[-.10, .51, .85],[-.07,.39,.17],[12,10],2,.43),
 (0.163,[-.48, .36, .80],[-.07,.39,.17],[12,10],3,.48),
 (0.176,[-.62, .27, .74],[-.08,.40,.18],[11,10],4,.52),
 (0.191,[-.72, .08, .70],[-.08,.40,.18],[10,10],5,.57),
 (0.200,[-.74,-.05, .66],[-.08,.40,.18],[10,10],5,.6)]]
REO=REO_OPEN+[k+(0,) for k in SNAP[4:6]]+[
 (0.48,[-.70, .58, .42],[ .02,.36,.15],[18,18], 25,[ .25, .05, .10],[-.25,-.40, .20],.6),
 (0.63,[-.55, .72, .42],[ .06,.30,.12],[25,22], 15,[ .30,-.30, .10],[-.30,-.35, .25],.4),
 (0.88,[-.30, .90, .30],[ .03,.44,.08],[12,10],  5,[ .35,-.25, .00],[-.40,-.10, .15],.2),
]
mode=sys.argv[2] if len(sys.argv)>2 else ''
KEYS=SLIDE if mode=='slide' else REO if mode=='reo' else SNAP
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
# The front palm down toward the board (the player, 3 Nov 2026, of the Triangle lip hit's first half: "the front hand's
# palm is twisted so far around that it's beyond possible irl. The front hand should be always facing down toward the
# surfboard"). The rig's forearm keeps the palm square to the elbow's bend, so wherever the arm reached the palm turned
# with the elbow, up off the board or out: the front elbow turns about the line from the shoulder to the wrist until
# the palm lies over the board (the wrist where it was), then the wrist cocks back to lay it toward the deck, at most
# 50 deg back (30 forward). `w` 0-1 eases it in and out.
def palm_down(J,w):
 if w<=0:return J,{}
 sh,el,wr=J[16],J[18],J[20];deck=np.array([np.clip(wr[0],-.95,.95),0,np.clip(wr[2],-.25,.25)])-wr
 N=n(deck) if np.linalg.norm(deck)>.05 else np.array([0,-1.,0])
 A=n(wr-sh);Np=N-A*np.dot(N,A)
 if np.linalg.norm(Np)>.1:
  old=n((el-sh)-A*np.dot(el-sh,A));new=n(np.cross(A,Np));a=math.atan2(np.dot(np.cross(old,new),A),np.dot(old,new))*w
  el,wr=two_bone(sh,wr,UPPER,FORE,old*math.cos(a)+np.cross(A,old)*math.sin(a),.985)
 fore=n(wr-el);Nf=N-fore*np.dot(N,fore)
 N0=n(Nf) if np.linalg.norm(Nf)>.1 else n(np.cross(n((el-sh)-A*np.dot(el-sh,A)),fore))
 e=math.asin(max(-.5,min(.766,np.dot(N,fore))))
 R4=lambda v:[round(float(c),4) for c in v]
 return J[:18]+[el,J[19],wr,J[21]],{'l':{'w':round(float(w),3),'dir':R4(fore*math.cos(e)-N0*math.sin(e)),'normal':R4(N0*math.cos(e)+fore*math.sin(e))}}
# Through the snap to tail release's first half (the Triangle lip hit): the snap, hang and drop to the fins grabbing
# (0.70 s), eased out by the drive off (0.85 s). Not the re-entry: its own arms.
palm_w=lambda t:1-ease(min(1,max(0,(t-.70)/.15))) if mode=='' else 0.
frames=[];hands=[];palms=[]
T=int(round(KEYS[-1][0]*FPS))+1
for f in range(T):
 t=f/FPS;U,hip,lean,twist,hb,hf,push,*sea=sample(t);U=n(U);push=float(push);sea=float(sea[0]) if sea else 0.
 # His front: toward the toes, square to up, twisted about up toward the nose.
 toe=Z-U*np.dot(Z,U)
 if sea>0:
  # ...but with the board stood on its heel rail on top of the face, world up along his toes, they say nothing of which
  # way he faces (his chest flipped from the tail to the deck through the re-entry's hit, the arms flung with it):
  # there (sea) he faces the wave over the board, square to it, as at the cutback's start (cutback.py).
  w=sea*U[2]**2/(U[2]**2+U[0]**2+1e-9);toe=n(np.cross([1.,0,0],U))*w+toe*(1-w)
 toe=n(toe);tw=math.radians(float(twist));F=n(toe*math.cos(tw)+np.cross(U,toe)*math.sin(tw));R=n(np.cross(F,U))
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
 # (Facing the wave over the railed board, the back hand out in front of him past the toe rail, beyond the deck's plane.)
 for hp in (hbp,hfp):
  if sea==0 or abs(hp[2])<.27 and abs(hp[0])<.95:hp[1]=max(hp[1],.06)
 lpole=n(-U*.4-R*.4+F*.5)   # front elbow out and down over the board
 rpole=n(R*.6+U*.2-F*.3)    # back elbow out behind him
 if sea>0:lpole,rpole=n(lpole*(1-sea)+n(-R*.3-U*.1-F*.9)*sea),n(rpole*(1-sea)+n(R*.4-U*.8-F*.2)*sea)  # relaxed: front elbow back, back elbow down
 lel,lwr=two_bone(lsh,hfp,UPPER,FORE,lpole,.985)
 rel,rwr=two_bone(rsh,hbp,UPPER,FORE,rpole,.985)
 J=[pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr]
 J,p=palm_down(J,palm_w(f/FPS));palms.append(p)
 frames.append([[round(float(c),4) for c in j] for j in J]);hands.append([.25,.25])
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':hands,**({'palms':palms} if any(palms) else {}),'source':'key poses: player clip (Oct 2026) frontside snap to tail release, posed against measured world up'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
