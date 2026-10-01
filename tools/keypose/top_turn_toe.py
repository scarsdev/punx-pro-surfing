"""Toe-rail top turn (the backside top turn) authored from key poses
(docs/references/backside-1..3): high on the face on the toe rail, knees deep
with the hips centred over the feet, the shoulders unwind to lead the turn
down the face, front arm reaching down the line, back arm following across,
eyes over the front shoulder on the landing. (A pose folded out past the toe
rail read as falling off the board in play.) Same capture format as bottom_turn.py; timed to the game's TopTurnToe
contract (surf-v4-animation.ts: 2.0 s, loaded by 0.55, held to 1.08, exit
from 1.45).   Usage: python top_turn_toe.py out.json"""
import sys,json,math
import numpy as np
FPS=30
THIGH,SHIN,UPPER,FORE=.44,.43,.29,.27
ANKLE_X=.38
RAIL=math.radians(40)  # toe rail engaged (the preview's ?rail=40)
WATER_N=np.array([0,math.cos(RAIL),-math.sin(RAIL)])  # world up in the feet frame (toes down)
WATER_H=-.04
LOOK=np.array([2.0,-1.0,2.6])  # eyes over the front shoulder on the landing: ahead and down the face
def n(v):v=np.array(v,float);return v/np.linalg.norm(v)
def ease(t):return t*t*(3-2*t)
def window(t,a,b,c,d):return ease(min(1,max(0,(t-a)/(b-a))))*(1-ease(min(1,max(0,(t-c)/(d-c)))))
flat=lambda v:n(np.array(v,float)-WATER_N*np.dot(v,WATER_N))
# time, pelvis, torso direction, chest facing, back hand, front hand
KEYS=[
 (0.00,[-.04,.80,.02],[ .05,1,.18],[ .1,0,1],[-.55,.95,.15],[.62,.98,.20]),
 # load: sink as the board climbs to the lip, eyes up on the lip, shoulders
 # wound back (front arm low across the body, back arm out behind)
 (0.30,[-.04,.56,.04],[ .08,.92,.30],[-.25,0,1],[-.30,.30,.50],[.35,.55,.40]),
 # backside top turn (references backside-1..3): hips stay centred over the
 # feet, knees deep; the upper body leans into the toe rail only as far as the
 # board does and the shoulders UNWIND to lead the turn down the face
 (0.55,[ .00,.46,.08],[ .30,.76,.48],[ .45,-.15,1],[-.20,.55,.55],[.80,.40,.55]),
 (1.08,[ .02,.46,.08],[ .31,.76,.48],[ .60,-.20,1],[-.05,.55,.60],[.85,.38,.50]),
 # release down the face: rise and unwind
 (1.45,[ .00,.62,.08],[ .20,.85,.40],[ .2,-.2,1],[-.30,.30,.55],[.65,.70,.35]),
 (2.00,[-.03,.78,.04],[ .06,1,.2],[ .1,0,1],[-.55,1.00,.15],[.62,.95,.22]),
]
def sample(t):
 for a,b in zip(KEYS,KEYS[1:]):
  if t<=b[0]:
   k=ease((t-a[0])/(b[0]-a[0]));return [np.array(x)*(1-k)+np.array(y)*k for x,y in zip(a[1:],b[1:])]
 return [np.array(x) for x in KEYS[-1][1:]]
def two_bone(root,target,l1,l2,pole,reach=.999):
 d=target-root;dist=min(np.linalg.norm(d),(l1+l2)*reach);dn=d/np.linalg.norm(d)
 a=(l1*l1+dist*dist-l2*l2)/(2*l1*dist);a=max(-1,min(1,a))
 p=pole-dn*np.dot(pole,dn);p=n(p)
 return root+dn*l1*a+p*l1*math.sqrt(1-a*a),root+dn*dist
frames=[];hands=[]
T=int(KEYS[-1][0]*FPS)+1
for f in range(T):
 t=f/FPS;pel,tor,face,hb,hf=sample(t);up=n(tor);fc=n(face-up*np.dot(face,up))
 side=n(np.cross(up,fc))
 if np.dot(side,n([1,0,.6]))<0:side=-side
 hx=n(np.array([1,0,0])-up*up[0]*.5);lhip,rhip=pel+hx*.10,pel-hx*.10
 sp1,sp2,sp3=pel+up*.12,pel+up*.25,pel+up*.38;neck=pel+up*.52
 g=n(LOOK-neck);th=max(-.6,min(.35,math.atan2(np.dot(g,up),np.dot(g,fc))))
 head=neck+(up*math.cos(th)-fc*math.sin(th))*.10
 lcol,rcol=neck-up*.04+side*.06,neck-up*.04-side*.06;lsh,rsh=neck-up*.05+side*.19,neck-up*.05-side*.19
 lank,rank=np.array([ANKLE_X,.08,0]),np.array([-ANKLE_X,.08,0])
 # Knees deep and knocked in; the back knee drives the tail through.
 lknee,lank=two_bone(lhip,lank,THIGH,SHIN,np.array([.1,0,1]))
 rknee,rank=two_bone(rhip,rank,THIGH,SHIN,np.array([.7,0,1]))
 lfoot,rfoot=lank+np.array([0,-.06,.13]),rank+np.array([0,-.06,.13])
 lpole=-WATER_N*.6+flat([-1,0,0])*.2+flat([0,0,-1])*.2  # one front-elbow direction throughout (no flip)
 rpole=-WATER_N*.7+flat([-1,0,0])*.3  # one back-elbow direction throughout (no flip)
 k=window(t,.3,.55,1.1,1.45)
 if k>0:
  # Front arm leads the turn: long, reaching forward and down toward the
  # bottom of the wave; back arm follows across in front of the chest.
  wr=lsh+n(flat([.75,0,.65])-WATER_N*.45)*(UPPER+FORE)*.93
  hf=np.array(hf)*(1-k)+wr*k
  wr=rsh+n(flat([.55,0,.85])-WATER_N*.15)*(UPPER+FORE)*.72
  hb=np.array(hb)*(1-k)+wr*k
 surface=lambda h:np.array(h)+WATER_N*max(0,WATER_H-np.dot(h,WATER_N))
 hf,hb=surface(hf),surface(hb)
 lel,lwr=two_bone(lsh,np.array(hf),UPPER,FORE,lpole,.985)
 rel,rwr=two_bone(rsh,np.array(hb),UPPER,FORE,rpole,.985)
 J=[pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr]
 frames.append([[round(float(c),4) for c in j] for j in J]);hands.append([round(float(.5*k),3),round(float(.5*k),3)])
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':hands,'source':'key poses: docs/references/backside-1..4, 8 (toe-rail top turn)'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
