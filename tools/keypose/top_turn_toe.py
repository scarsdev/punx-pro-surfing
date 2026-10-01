"""Toe-rail top turn (the backside snap / hack) authored from key poses
(docs/references/backside-1..4, 8): high on the face on the toe rail, the
rider folds at the waist with the chest over the toe rail facing down the
face, head down looking at the landing, front arm reaching forward and down
the face, back arm out behind and up for balance, knees deep and the tail
thrown. Same capture format as bottom_turn.py; timed to the game's TopTurnToe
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
LOOK=np.array([-2.0,-1.6,1.6])  # eyes on the landing: down the face (toward the tail with the board vertical), toe side
def n(v):v=np.array(v,float);return v/np.linalg.norm(v)
def ease(t):return t*t*(3-2*t)
def window(t,a,b,c,d):return ease(min(1,max(0,(t-a)/(b-a))))*(1-ease(min(1,max(0,(t-c)/(d-c)))))
flat=lambda v:n(np.array(v,float)-WATER_N*np.dot(v,WATER_N))
# time, pelvis, torso direction, chest facing, back hand, front hand
KEYS=[
 (0.00,[-.04,.80,.02],[ .05,1,.18],[ .1,0,1],[-.55,.95,.15],[.62,.98,.20]),
 # load: sink and wind the shoulders back as the board climbs to the lip
 (0.30,[-.04,.58,.10],[ .15,.85,.45],[-.1,0,1],[-.50,.70,.30],[.50,.75,.35]),
 # snap (backside-4): folded hard over the toe rail, back near flat, head
 # dropping down the face (toward the tail on a vertical board), chest down
 (0.55,[ .02,.48,.10],[-.60,.18,.80],[-.1,-1,.15],[-.6,.9,0],[.8,.3,.5]),
 (1.08,[ .03,.48,.10],[-.61,.18,.80],[-.1,-1,.15],[-.6,.9,0],[.8,.3,.5]),
 # release down the face: rise and unwind
 (1.45,[ .00,.62,.08],[ .20,.85,.40],[ .2,-.2,1],[-.55,.85,.10],[.65,.70,.35]),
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
 lpole=WATER_N*.6+flat([-1,0,0])*.3+flat([0,0,-1])*.3  # one front-elbow direction throughout (no flip)
 rpole=-WATER_N*.7+flat([0,0,1])*.3  # one back-elbow direction throughout (no flip)
 k=window(t,.3,.55,1.1,1.45)
 if k>0:
  # Reference backside-4 (zoomed and turned to our board; the top "hand" in
  # the photo is the front foot): the back arm hangs long out past the head
  # toward the tail and down the face; the front arm is bent, its hand on the
  # toe rail mid-deck between the feet, under the hips.
  wr=rsh+n(flat([-.6,0,.8])*.6-WATER_N*.7)*(UPPER+FORE)*.96
  hb=np.array(hb)*(1-k)+wr*k
  wr=np.array([.05,.08,0])+flat([0,0,1])*.26+WATER_N*.12
  hf=np.array(hf)*(1-k)+wr*k
 surface=lambda h:np.array(h)+WATER_N*max(0,WATER_H-np.dot(h,WATER_N))
 hf,hb=surface(hf),surface(hb)
 lel,lwr=two_bone(lsh,np.array(hf),UPPER,FORE,lpole,.985)
 rel,rwr=two_bone(rsh,np.array(hb),UPPER,FORE,rpole,.985)
 J=[pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr]
 frames.append([[round(float(c),4) for c in j] for j in J]);hands.append([round(float(.5*k),3),round(float(.5*k),3)])
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':hands,'source':'key poses: docs/references/backside-1..4, 8 (toe-rail top turn)'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
