"""Frontside and backside floaters, authored from key poses matched to the player's clip (Oct 2026,
~/Downloads/floater example.mp4: a backside floater on a right) and, on the lip, to the player's two style
photos (8 Oct 2026). Frontside: a deep compact squat, board flat, chest square to the wave, the back hand on top
of his head (elbow high) and the front hand down past the front knee to the rail. Backside: folded over a deeply
bent front knee toward the nose, head down to the landing, the back leg long on the tail, the back arm thrown
straight up and the front hand down to the nose rail. Frontside (player, 8 Oct): the back elbow out toward
the ocean (the way he faces), not up in the air; eyes ahead down the line, not out to sea (the game's gaze
overlay aims the head; the chest turns a little toward the nose). Timed to the game's floater contract
(surf-floater.ts FLOATER_CLIP): up over the crest onto the roof 0-0.3 s, along the roof 0.3-1.4 s, down with
the lip 1.4-2.2 s, the landing absorbed 2.2-2.7 s. Authored in the feet frame (x nose, y deck, z toes); the
game mirrors the rig so a frontside rider faces the wave. On the roof and on the way down the board is flat
under him (world up is the deck's); only the climb on is tilted, nose up the face on its rail.

  clip   clip(s)  the rider
  0.00   4.6      climbing the face at the section, compressed, arms low
  0.30   4.8-5.0  over the crest onto the roof: board flat, going into his floater style
  0.55-1.40       along the roof in the style of the photos (frontside or backside, above)
  1.65   6.4      down with the lip: the style held, legs a little longer
  1.95   6.6-6.8  falling with it, the arms opening for the landing
  2.20   7.0      touchdown: folding deep over his knees
  2.45   7.2-7.6  absorbed, deepest, arms forward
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
 # shoulders (m: his right, up, his front); back-knee push. (rail: + toes down the face frontside, - backside.)
 climb=[
 (0.00,[ .30, .85, .40*rail],[ .00,.40,.30],[ 18,  8], -5,[ .30,-.25, .05],[-.30,-.05, .30],.45),
 (0.18,[ .18, .93, .30*rail],[ .02,.38,.30],[ 15,  5],  0,[ .45, .00, .00],[-.40, .10, .25],.40),
 ]
 if rail>0:
  # Frontside (photo 1): sat deep and compact over the board, torso upright and square to the wave, a touch back
  # toward the tail; back hand on top of his head, elbow up and out; front hand down past the front knee.
  lip=[
  (0.30,[ .02,1.00, .02],[ .00,.36,.00],[  6, -2],  0,[ .38, .18,-.06],[-.22,-.20, .24],.25),
  (0.55,[ .03,1.00, .00],[-.03,.30,.00],[  6, -5],  8,[-.12, .30,-.06],[-.27,-.40, .22],.15),
  (1.05,[ .02,1.00, .00],[-.02,.31,.00],[  8, -4], 10,[-.13, .31,-.05],[-.25,-.42, .24],.15),
  (1.40,[ .04,1.00, .00],[-.02,.31,.00],[  7, -5],  8,[-.12, .30,-.06],[-.27,-.40, .22],.15),
  (1.65,[ .10, .99, .00],[ .00,.40,.00],[  4, -2],  8,[-.10, .29,-.04],[-.28,-.28, .22],.15),
  (1.95,[ .10, .99, .00],[ .00,.46,.00],[  6,  0],  4,[ .32, .10,-.05],[-.40, .05, .20],.20),
  ]
 else:
  # Backside (photo 2): folded forward over a deeply bent front knee toward the nose, head down to the landing,
  # back leg long on the tail; back arm thrown straight up, front hand down to the nose rail.
  lip=[
  (0.30,[ .02,1.00,-.02],[ .04,.42,.00],[ 15, 15],  8,[ .40, .28,-.08],[-.24,-.30, .16],.60),
  (0.55,[ .03,1.00, .00],[ .12,.36,.00],[ 30, 40], 15,[ .26, .48,-.14],[-.24,-.48, .16],.90),
  (1.05,[ .02,1.00, .00],[ .13,.35,.00],[ 32, 42], 15,[ .28, .47,-.16],[-.26,-.49, .17],.95),
  (1.40,[ .04,1.00, .00],[ .12,.36,.00],[ 30, 40], 15,[ .26, .48,-.14],[-.24,-.48, .16],.90),
  (1.65,[ .10, .99, .00],[ .08,.44,.00],[ 22, 26], 10,[ .30, .44,-.12],[-.30,-.32, .18],.70),
  (1.95,[ .10, .99, .00],[ .02,.50,.00],[ 12, 10],  5,[ .40, .30,-.05],[-.42, .00, .18],.40),
  ]
 landing=[
 # (the arms swing down and forward to the landing, each on its own side: across, the elbow flipped through)
 (2.08,[ .04,1.00, .00],[ .01,.44,.00],[ 15,  6],  0,[ .40, .10, .05],[-.45, .12, .22],.30),
 (2.20,[ .00,1.00, .00],[ .02,.30,.00],[ 35, 12],  0,[ .32,-.25, .12],[-.35,-.25, .30],.50),
 (2.45,[ .00,1.00, .00],[ .02,.28,.00],[ 38, 10],  0,[ .30,-.28, .15],[-.35,-.25, .32],.55),
 (2.70,[ .00,1.00, .00],[ .00,.42,.00],[ 18,  5],  0,[ .35,-.10, .00],[-.35, .00, .15],.35),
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
 t=f/FPS;U,hip,lean,twist,hb,hf,push=sample(t);U=n(U);push=float(push)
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
 # Elbows out to their own side and a little back, never along a reach (a pole along the arm flips the elbow
 # through: the front hand down past the knee, the back arm thrown up). Raised (a hand on his head, an arm
 # thrown up) the back elbow lifts: backside up and out, frontside out toward the ocean he faces.
 lift=min(1,max(0,(float(hb[1])-.1)/.2))
 lpole=n(-R-F*.35-U*.3)
 # (Frontside the elbow swings once, from behind him on the climb over the top to the front as he gets onto the
 # lip, and stays toward the ocean through the drop and landing: swung back as the hand comes off his head
 # it passes along the reach, straight up, and flips.)
 fore=ease(min(1,max(0,(t-.12)/.43)))
 rpole=n(R*.15+F*(-.35+1.15*fore)+U*.3) if RAIL>0 else n(R-F*.35+U*(.2+.5*lift))
 lel,lwr=two_bone(lsh,hfp,UPPER,FORE,lpole,.985)
 rel,rwr=two_bone(rsh,hbp,UPPER,FORE,rpole,.985)
 J=[pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr]
 frames.append([[round(float(c),4) for c in j] for j in J]);hands.append([.25,.25])
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':hands,'source':'key poses: player clip (Oct 2026) '+('backside' if len(sys.argv)>2 and sys.argv[2]=='bs' else 'frontside')+' floater, posed against world up (flat on the roof and on the way down)'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
