"""Backside barrel, standing tall: a looping hold inside a big tube authored
from key poses (docs/references/backside-9.png; a regular rider, compare
UNMIRRORED, the camera ahead down the line). Upright and relaxed, slight
knee bend, hips and chest opened toward the nose (facing down the line out of
the tube), arms hanging loose low by the sides with the hands a little out from
the thighs, head up and level looking out ahead. Same capture format as
bottom_turn_heel.py; a 2.4 s loop (73 frames, first == last) with small living
motion (breathing, a slight weight shift, the loose arms swaying a few cm).
Usage: python barrel_tall.py out.json"""
import sys,json,math
import numpy as np
FPS=30
THIGH,SHIN,UPPER,FORE=.44,.43,.29,.27
ANKLE_X=.38
DUR=2.4
RAIL=math.radians(15)  # heel rail set in the face (the preview's ?rail=-15)
WATER_N=np.array([0,math.cos(RAIL),math.sin(RAIL)])  # world up in the feet frame (heels down)
WATER_H=-.04
# The wave wall: steep on the heel side (-z). The hands stay low by the thighs,
# well clear of it; WALL_Z bounds them anyway (never behind the heel rail).
WALL_Z=-.30
LOOK=np.array([7.0,2.0,1.0])  # the eyes: out of the tube ahead (the camera down the line)
def n(v):v=np.array(v,float);return v/np.linalg.norm(v)
def two_bone(root,target,l1,l2,pole,reach=.999):
 d=target-root;dist=min(np.linalg.norm(d),(l1+l2)*reach);dn=d/np.linalg.norm(d)
 a=(l1*l1+dist*dist-l2*l2)/(2*l1*dist);a=max(-1,min(1,a))
 p=pole-dn*np.dot(pole,dn);p=n(p)
 return root+dn*l1*a+p*l1*math.sqrt(1-a*a),root+dn*dist
flat=lambda v:n(np.array(v,float)-WATER_N*np.dot(v,WATER_N))
# The held pose: pelvis, torso direction (hips->neck), chest facing, hip yaw (rad, + opens the hips to the nose)
PEL=np.array([.00,.83,.02]);TOR=[.02,1,.42];FACE=[1,0,.22];HIPYAW=.95
LKNEE=np.array([.30,.55,.40]);RKNEE=np.array([-.10,.55,.45])  # knee targets (poles): both soft, back knee a touch in
frames=[];hands=[]
T=int(round(DUR*FPS))+1
for f in range(T):
 t=f/FPS;w=2*math.pi*t/DUR  # one cycle per loop (first frame == last frame)
 breath=math.sin(2*w)            # two breaths per loop
 sway=math.sin(w)                # one slow weight shift fore/aft
 pel=PEL+np.array([.012*sway,.006*breath-.004*abs(sway),0])
 up=n(np.array(TOR)+np.array([.015*sway,0,.012*breath]));fc=n(np.array(FACE)-up*np.dot(FACE,up))
 side=n(np.cross(up,fc))
 if np.dot(side,n([1,0,-1]))<0:side=-side  # front shoulder toward the nose / heel side as the chest opens
 hx=n(np.array([math.cos(HIPYAW),0,-math.sin(HIPYAW)])-up*up[0]*.5);lhip,rhip=pel+hx*.10,pel-hx*.10
 sp1,sp2,sp3=pel+up*.12,pel+up*.25,pel+up*.38;neck=pel+up*.52
 g=n(LOOK-neck);th=max(-.3,min(.35,math.atan2(np.dot(g,up),np.dot(g,fc))))
 head=neck+(up*math.cos(th)-fc*math.sin(th))*.10
 lcol,rcol=neck-up*.04+side*.06,neck-up*.04-side*.06;lsh,rsh=neck-up*.05+side*.19,neck-up*.05-side*.19
 rsh=rsh+up*.012*breath;lsh=lsh+up*.012*breath  # shoulders rise a little with each breath
 lank,rank=np.array([ANKLE_X,.08,0]),np.array([-ANKLE_X,.08,0])
 lknee,lank=two_bone(lhip,lank,THIGH,SHIN,LKNEE-(lhip+lank)/2)
 rknee,rank=two_bone(rhip,rank,THIGH,SHIN,RKNEE-(rhip+rank)/2)
 lfoot,rfoot=lank+np.array([0,-.06,.13]),rank+np.array([0,-.06,.13])
 # Arms loose, hanging low by the sides: each hand at the upper thigh a little
 # out from the leg and slightly in front of it, elbows soft (pointing back and out).
 down=-WATER_N
 hf=lsh+n(down+side*.13+fc*.10)*(UPPER+FORE)*.95
 hb=rsh+n(down-side*.10+fc*.20)*(UPPER+FORE)*.95
 hf=hf+fc*.025*math.sin(w+.6);hb=hb+fc*.025*math.sin(w+.6)  # the loose arms sway a little with the weight shift
 lpole=-fc*.9+side*.25;rpole=-fc*.9-side*.25
 surface=lambda h:np.array(h)+WATER_N*max(0,WATER_H-np.dot(h,WATER_N))
 clear=lambda h:np.array([h[0],h[1],max(h[2],WALL_Z)])
 hf,hb=clear(surface(hf)),clear(surface(hb))
 lel,lwr=two_bone(lsh,np.array(hf),UPPER,FORE,lpole,.985)
 rel,rwr=two_bone(rsh,np.array(hb),UPPER,FORE,rpole,.985)
 J=[pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr]
 frames.append([[round(float(c),4) for c in j] for j in J]);hands.append([.45,.45])  # hands relaxed, half open
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':hands,'source':'key poses: docs/references/backside-9 (standing tall in a big barrel), regular'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
