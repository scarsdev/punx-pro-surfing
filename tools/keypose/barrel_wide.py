"""Backside barrel, wide: a looping hold inside the tube authored from key poses
(docs/references/backside-10.png; a goofy rider, compare MIRRORED). Wide, low
crouch facing out of the tube toward the channel: front knee high, back knee
dropped, chest leaning out over the front knee, head up looking out; both arms
spread wide and low for balance, elbows soft: the trailing arm out toward the
tail with the hand skimming just above the face on the heel side, the front
arm out toward the nose with the hand over the toe rail at knee height. Same
capture format as bottom_turn_heel.py; a 2.4 s loop (73 frames, first ==
last) with small living motion (breathing, a slight weight shift, the arms
balancing a few cm).
Usage: python barrel_wide.py out.json"""
import sys,json,math
import numpy as np
FPS=30
THIGH,SHIN,UPPER,FORE=.44,.43,.29,.27
ANKLE_X=.38
DUR=2.4
RAIL=math.radians(20)  # heel rail set in the face (the preview's ?rail=-20)
WATER_N=np.array([0,math.cos(RAIL),math.sin(RAIL)])  # world up in the feet frame (heels down)
WATER_H=-.04
LOOK=np.array([2.2,2.4,3.6])  # the eyes: up and out of the tube to the channel (the camera in the references)  # the eyes: out of the tube, to the channel ahead
def n(v):v=np.array(v,float);return v/np.linalg.norm(v)
def two_bone(root,target,l1,l2,pole,reach=.999):
 d=target-root;dist=min(np.linalg.norm(d),(l1+l2)*reach);dn=d/np.linalg.norm(d)
 a=(l1*l1+dist*dist-l2*l2)/(2*l1*dist);a=max(-1,min(1,a))
 p=pole-dn*np.dot(pole,dn);p=n(p)
 return root+dn*l1*a+p*l1*math.sqrt(1-a*a),root+dn*dist
flat=lambda v:n(np.array(v,float)-WATER_N*np.dot(v,WATER_N))
# The held pose: pelvis, torso direction (hips->neck), chest facing, hip yaw (rad, + opens the hips to the nose)
PEL=np.array([-.08,.48,-.08]);TOR=[.40,.60,.70];FACE=[.45,-.30,1];HIPYAW=.15
CURVE=.24  # spine curl (rounded back)
LKNEE=np.array([.18,.55,.34]);RKNEE=np.array([.00,.24,-.20])  # knee targets (poles): front knee high over the toes, back knee dropped low
FRONT=(1,-.05,.40);BACK=(1,-.70,1.25)  # arm directions: (along the board, out to toes/heels, down)
frames=[];hands=[]
T=int(round(DUR*FPS))+1
for f in range(T):
 t=f/FPS;w=2*math.pi*t/DUR  # one cycle per loop (first frame == last frame)
 breath=math.sin(2*w)            # two breaths per loop
 sway=math.sin(w)                # one slow weight shift fore/aft
 pel=PEL+np.array([.015*sway,.008*breath,0])
 up=n(np.array(TOR)+np.array([.02*sway,0,.015*breath]));fc=n(np.array(FACE)-up*np.dot(FACE,up))
 side=n(np.cross(up,fc))
 if np.dot(side,n([1,0,.6]))<0:side=-side
 hx=n(np.array([math.cos(HIPYAW),0,-math.sin(HIPYAW)])-up*up[0]*.5);lhip,rhip=pel+hx*.10,pel-hx*.10
 # Rounded back: the lower spine more upright, the upper spine curled forward over the knees.
 lo,hi=n(up-fc*CURVE),n(up+fc*CURVE)
 sp1=pel+lo*.12;sp2=sp1+lo*.13;sp3=sp2+up*.13;neck=sp3+hi*.14
 up=hi;fc=n(fc-up*np.dot(fc,up));side=n(np.cross(up,fc))
 if np.dot(side,n([1,0,.6]))<0:side=-side
 g=n(LOOK-neck);th=max(-.3,min(.85,math.atan2(np.dot(g,up),np.dot(g,fc))))
 head=neck+(up*math.cos(th)-fc*math.sin(th))*.10
 lcol,rcol=neck-up*.04+side*.06,neck-up*.04-side*.06;lsh,rsh=neck-up*.05+side*.19,neck-up*.05-side*.19
 lsh,rsh=lsh+WATER_N*.04,rsh+WATER_N*.04  # shoulders up around the ears (braced, head low between them)
 lank,rank=np.array([ANKLE_X,.08,0]),np.array([-ANKLE_X,.08,0])
 # Front knee high and forward over the toes; back knee dropped in low toward the front foot.
 lknee,lank=two_bone(lhip,lank,THIGH,SHIN,LKNEE-(lhip+lank)/2)
 rknee,rank=two_bone(rhip,rank,THIGH,SHIN,RKNEE-(rhip+rank)/2)
 lfoot,rfoot=lank+np.array([0,-.06,.13]),rank+np.array([0,-.06,.13])
 # Arms spread wide and low for balance, elbows soft and pointing back/up.
 # Front arm: out toward the nose and a little toward the toes, hand at knee
 # height over the toe rail ahead of the front foot.
 hf=lsh+n(flat([1,0,0])*FRONT[0]+flat([0,0,1])*FRONT[1]-WATER_N*FRONT[2])*(UPPER+FORE)*.985
 # Trailing arm: out toward the tail and a little out over the toe side, hand
 # low, skimming just above the face.
 hb=rsh+n(flat([-1,0,0])*BACK[0]-flat([0,0,1])*BACK[1]-WATER_N*BACK[2])*(UPPER+FORE)*.985
 bal=math.sin(w+.8)  # the arms balance against the weight shift
 hf=hf+WATER_N*.025*bal+flat([1,0,0])*.01*breath;hb=hb-WATER_N*.025*bal-flat([1,0,0])*.01*breath
 lpole=-flat([1,0,0])*.5+WATER_N*.3-flat([0,0,1])*.4;rpole=flat([1,0,0])*.3+WATER_N*.4-flat([0,0,1])*.6
 surface=lambda h:np.array(h)+WATER_N*max(0,WATER_H-np.dot(h,WATER_N))
 hf,hb=surface(hf),surface(hb)
 hb=hb+WATER_N*max(0,WATER_H+.10-np.dot(hb,WATER_N))  # the trailing hand skims ~10 cm above the face, never in it
 lel,lwr=two_bone(lsh,np.array(hf),UPPER,FORE,lpole,.985)
 rel,rwr=two_bone(rsh,np.array(hb),UPPER,FORE,rpole,.985)
 J=[pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr]
 frames.append([[round(float(c),4) for c in j] for j in J]);hands.append([.55,.55])  # hands open, fingers spread for balance
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':hands,'source':'key poses: docs/references/backside-10 (barrel, wide low crouch, arms out), mirrored to regular'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
