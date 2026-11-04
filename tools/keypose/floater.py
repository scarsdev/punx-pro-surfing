"""Frontside and backside floaters, authored from key poses matched to the player's clip (Oct 2026,
~/Downloads/floater example.mp4: a backside floater on a right) and, on the lip, to the player's style photo
and notes (8 Oct 2026): sat deep and compact over the board, the rear arm extended out to sea with the elbow
bent toward the direction of travel, the front arm relaxed beside his body, eyes ahead down the line (the
game's gaze overlay aims the head; the chest turns a little toward the nose). Backside is the same pose in his
own frame (the player: "near mirror the frontside but in reverse"): he faces the beach, and the rear arm still
comes forward out of his chest, square to it, never back behind him (a shoulder can't). Timed to the game's floater contract
(surf-floater.ts FLOATER_CLIP): up over the crest onto the roof 0-0.3 s, along the roof 0.3-1.4 s, down with
the lip 1.4-2.2 s, the landing absorbed 2.2-2.7 s. Authored in the feet frame (x nose, y deck, z toes); the
game mirrors the rig so a frontside rider faces the wave. On the roof and on the way down the board is flat
under him (world up is the deck's); only the climb on is tilted, nose up the face on its rail.

  clip   clip(s)  the rider
  0.00   4.6      climbing the face at the section, compressed, arms low
  0.30   4.8-5.0  over the crest onto the roof: board flat, going into his floater style
  0.55-1.40       along the roof in the style of the photos (frontside or backside, above)
  1.65   6.4      down with the lip: the arms held, the legs extending under him
  1.95   6.6-6.8  falling with it, legs long reaching for the water, the arms opening for the landing
  2.20   7.0      touchdown: still long, the knees starting to give
  2.32            absorbed, briefly (user, 4 Nov 2026: he "usually is extending during the fall and compressing
                  upon the landing briefly"; it sat squatty all the way down and folded deep on the water)
  2.70   7.8      rising, riding away

  python floater.py out.json fs
  python floater.py out.json bs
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
# follow); torso lean from upright (deg toward his chest, deg toward the nose;
# negative: back toward his heels / the tail); chest twist about up (deg, +
# toward the nose); back hand and front hand from their shoulders (m: his
# right, up, his front); back-knee push (0 tucked - 1 driving the tail).
def keys(rail):
 # time; world up in the feet frame; pelvis (x fore/aft, height off the deck, share of up's slant it follows);
 # torso lean (deg toward his chest, deg toward the nose); chest twist (deg); back hand and front hand from their
 # shoulders (m: his right, up, his front); back-knee push; the back elbow's pole (his right, up, his front),
 # kept off the reach so the arm never flips through. (rail: + toes down the face frontside, - backside.)
 climb=[
 (0.00,[ .30, .85, .40*rail],[ .00,.40,.30],[ 18,  8], -5,[ .30,-.25, .05],[-.30,-.05, .30],.45,[.15,.30,-.35],[-1.0,-.30,-.35]),
 (0.18,[ .18, .93, .30*rail],[ .02,.38,.30],[ 15,  5],  0,[ .45, .00, .00],[-.40, .10, .25],.40,[.15,.30,-.35],[-1.0,-.30,-.35]),
 ]
 # On the lip: sat deep and compact, torso upright and a touch back toward the tail, chest turned a little toward
 # the nose. The rear arm forward out of his chest, square to it (frontside that is out to sea; backside, facing
 # the beach, it is still in front of him, never back behind him): the upper arm raised forward,
 # the elbow up at about his chin (forward, not out to the side: raised sideways the shoulder shrugs up into the
 # neck), bent round so the forearm points the way he is travelling and the hand is in front of his face; seen
 # from the beach behind him that is the photo's elbow up beside his head. Set by the bones' own directions
 # (reachArm). The front arm hanging relaxed by his side, the hand just outside the leg, its elbow back.
 def reachArm(upper,fore):
  # (his right, up, his front) of the upper arm and forearm -> the hand from the shoulder, and the elbow's pole.
  a=n(upper);b=n(fore);hand=a*UPPER+b*FORE
  return [round(float(c),3) for c in hand],[round(float(c),3) for c in a]
 hold=reachArm([.30,.55,.78],[-.85,.15,.40]);breathe=reachArm([.30,.58,.76],[-.84,.18,.42]);drop=reachArm([.35,.45,.80],[-.75,.05,.50])
 relaxed=[-.30,.00,-1.0];side=[-1.0,-.30,-.35]
 lip=[
 (0.30,[ .02,1.00, .02*rail],[ .00,.36,.00],[  6, -2],  4,[ .22, .12, .22],[-.22,-.22, .20],.25,[.40,.50,-.10],side),
 (0.55,[ .03,1.00, .00],[-.03,.30,.00],[  6, -5],  5,hold[0],[-.10,-.46, .03],.15,hold[1],relaxed),
 (1.05,[ .02,1.00, .00],[-.02,.31,.00],[  8, -4],  6,breathe[0],[-.09,-.47, .03],.15,breathe[1],relaxed),
 (1.40,[ .04,1.00, .00],[-.02,.31,.00],[  7, -5],  5,hold[0],[-.10,-.46, .03],.15,hold[1],relaxed),
 (1.65,[ .10, .99, .00],[ .00,.50,.00],[  4, -2],  8,drop[0],[-.14,-.40, .08],.15,drop[1],relaxed),
 (1.95,[ .10, .99, .00],[ .00,.62,.00],[  5,  0],  4,[ .25, .10, .20],[-.35,-.05, .20],.15,[.10,1.0,.30],side),
 ]
 landing=[
 # (the arms swing down and forward to the landing, each on its own side: across, the elbow flipped through)
 (2.08,[ .04,1.00, .00],[ .01,.64,.00],[  8,  4],  0,[ .40, .10, .05],[-.45, .12, .22],.25,[.15,.30,.80],[-1.0,-.30,-.35]),
 (2.20,[ .00,1.00, .00],[ .02,.57,.00],[ 16,  6],  0,[ .34,-.12, .10],[-.36,-.10, .26],.35,[.15,.30,.80],[-1.0,-.30,-.35]),
 (2.32,[ .00,1.00, .00],[ .02,.44,.00],[ 26,  8],  0,[ .30,-.22, .14],[-.35,-.20, .30],.45,[.15,.30,.80],[-1.0,-.30,-.35]),
 (2.50,[ .00,1.00, .00],[ .01,.52,.00],[ 20,  6],  0,[ .32,-.15, .10],[-.35,-.12, .25],.40,[.15,.30,.80],[-1.0,-.30,-.35]),
 (2.70,[ .00,1.00, .00],[ .00,.60,.00],[ 12,  4],  0,[ .35,-.08, .00],[-.35, .02, .15],.30,[.15,.30,.80],[-1.0,-.30,-.35]),
 ]
 return climb+lip+landing
RAIL=-1 if len(sys.argv)>2 and sys.argv[2]=='bs' else 1
KEYS=keys(RAIL)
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
 t=f/FPS;U,hip,lean,twist,hb,hf,push,rp,lp=sample(t);U=n(U);push=float(push)
 # His front: toward the toes, square to up, twisted about up toward the nose.
 toe=n(Z-U*np.dot(Z,U));tw=math.radians(float(twist));F=n(toe*math.cos(tw)+np.cross(U,toe)*math.sin(tw));R=n(np.cross(F,U))
 # Hips: height off the deck, shifted the way up slants across the deck.
 slant=U-Y*np.dot(U,Y);pel=np.array([hip[0],hip[1],0])+slant*hip[2];pel[1]=hip[1]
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
 hbp[1]=max(hbp[1],.06);hfp[1]=max(hfp[1],.06)
 # The elbows' poles are keyed (his right, up, his front), never along a reach: a pole along the arm flips the
 # elbow through.
 lpole=n(R*lp[0]+U*lp[1]+F*lp[2])
 rpole=n(R*rp[0]+U*rp[1]+F*rp[2])
 lel,lwr=two_bone(lsh,hfp,UPPER,FORE,lpole,.985)
 rel,rwr=two_bone(rsh,hbp,UPPER,FORE,rpole,.985)
 J=[pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr]
 frames.append([[round(float(c),4) for c in j] for j in J]);hands.append([.25,.25])
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':hands,'source':'key poses: player clip (Oct 2026) '+('backside' if len(sys.argv)>2 and sys.argv[2]=='bs' else 'frontside')+' floater, posed against world up (flat on the roof and on the way down)'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
