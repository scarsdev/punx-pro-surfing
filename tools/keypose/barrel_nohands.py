"""Backside barrel, no-hands pigdog: a looping hold inside the tube authored from key poses (the user's reference,
Oct 2026: Eimeo Czermak at Teahupo'o, YouTube Ep4bpIsVMhA, 12-16 s). Instead of the pigdog's deep crouch with the
rear hand on the outside rail, he rides semi-crouched with no hand on the board: knees bent, hips over the feet,
torso near upright with a slight lean out over the toes, chest squared out to the channel, both hands tucked in
together at the chest (elbows down by the ribs), head turned down the tube toward the exit. The board sits on its
heel rail in the face. Same capture format as barrel_wide.py; a 2.4 s loop (73 frames, first == last) with small
living motion (breathing, the knees soaking up the tube's turbulence, the hands drifting a few cm).
Usage: python barrel_nohands.py out.json"""
import sys,json,math
import numpy as np
FPS=30
THIGH,SHIN,UPPER,FORE=.44,.43,.29,.27
ANKLE_X=.38
DUR=2.4
RAIL=math.radians(15)  # heel rail set in the face
WATER_N=np.array([0,math.cos(RAIL),math.sin(RAIL)])  # world up in the feet frame (heels down)
LOOK=np.array([2.6,1.3,1.4])  # the eyes: down the tube toward the exit ahead of the nose, a little out to the channel
def n(v):v=np.array(v,float);return v/np.linalg.norm(v)
def two_bone(root,target,l1,l2,pole,reach=.999):
 d=target-root;dist=min(np.linalg.norm(d),(l1+l2)*reach);dn=d/np.linalg.norm(d)
 a=(l1*l1+dist*dist-l2*l2)/(2*l1*dist);a=max(-1,min(1,a))
 p=pole-dn*np.dot(pole,dn);p=n(p)
 return root+dn*l1*a+p*l1*math.sqrt(1-a*a),root+dn*dist
# The held pose: pelvis, torso direction (hips->neck), chest facing, hip yaw (rad, + opens the hips to the nose)
PEL=np.array([.0,.6,-.05]);TOR=[.10,.95,.26];FACE=[.30,-.08,1];HIPYAW=.12
CURVE=.07  # a little rounding through the upper back
LKNEE=np.array([.22,.5,.62]);RKNEE=np.array([.18,.32,.55])  # knee poles: both forward over the toes, the back knee in toward the front
frames=[];hands=[]
T=int(round(DUR*FPS))+1
for f in range(T):
 t=f/FPS;w=2*math.pi*t/DUR  # one cycle per loop (first frame == last frame)
 breath=math.sin(2*w)            # two breaths per loop
 sway=math.sin(w)                # one slow weight shift fore/aft
 soak=math.sin(3*w+.4)           # the knees soaking up the chop, three small dips a loop
 pel=PEL+np.array([.012*sway,.006*breath-.018*soak,0])
 up=n(np.array(TOR)+np.array([.015*sway,0,.012*breath]));fc=n(np.array(FACE)-up*np.dot(FACE,up))
 side=n(np.cross(up,fc))
 if np.dot(side,n([1,0,.6]))<0:side=-side
 hx=n(np.array([math.cos(HIPYAW),0,-math.sin(HIPYAW)])-up*up[0]*.5);lhip,rhip=pel+hx*.10,pel-hx*.10
 lo,hi=n(up-fc*CURVE),n(up+fc*CURVE)
 sp1=pel+lo*.12;sp2=sp1+lo*.13;sp3=sp2+up*.13;neck=sp3+hi*.14
 up=hi;fc=n(fc-up*np.dot(fc,up));side=n(np.cross(up,fc))
 if np.dot(side,n([1,0,.6]))<0:side=-side
 g=n(LOOK-neck);th=max(-.3,min(.85,math.atan2(np.dot(g,up),np.dot(g,fc))))
 head=neck+(up*math.cos(th)-fc*math.sin(th))*.10
 lcol,rcol=neck-up*.04+side*.06,neck-up*.04-side*.06;lsh,rsh=neck-up*.05+side*.19,neck-up*.05-side*.19
 lank,rank=np.array([ANKLE_X,.08,0]),np.array([-ANKLE_X,.08,0])
 lknee,lank=two_bone(lhip,lank,THIGH,SHIN,LKNEE-(lhip+lank)/2)
 rknee,rank=two_bone(rhip,rank,THIGH,SHIN,RKNEE-(rhip+rank)/2)
 lfoot,rfoot=lank+np.array([0,-.06,.13]),rank+np.array([0,-.06,.13])
 # Both hands tucked in together at the chest, a little toward the nose: fists by the sternum, elbows down by the ribs.
 chest=neck-up*.17+fc*.2
 drift=np.array([.01*math.sin(w+.8),.012*breath,.008*sway])
 hf=chest+side*.05+up*.02+drift;hb=chest-side*.04-up*.02+drift
 lpole=-up*.7+side*.45-fc*.1;rpole=-up*.7-side*.45-fc*.1
 lel,lwr=two_bone(lsh,np.array(hf),UPPER,FORE,lpole,.985)
 rel,rwr=two_bone(rsh,np.array(hb),UPPER,FORE,rpole,.985)
 J=[pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr]
 frames.append([[round(float(c),4) for c in j] for j in J]);hands.append([.1,.1])  # loose fists
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':hands,'source':"key poses: no-hands pigdog (Eimeo Czermak, Teahupo'o; the user's reference)"},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
