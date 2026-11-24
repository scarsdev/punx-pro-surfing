"""The frontside bottom turn (BottomTurn), STAB's own, posed to the user's reference (Oct 2026: "I want to refine our
bottom turn now... lets try get ours to be like this or even better", their 5202 build's bottom turn, plus a classic pro's turn at
J-Bay: "his hand scraping the wave face with his rear hand/open palm feeling the water").

Each key is the whole body's joints as the reference shows them IN GAME through the same scripted turn (Snapper, the
Down the line camera; the game's own clip sampling, so clip time = 1.3 x the time since the turn began, as the game
plays a bottom turn), rounded, in the feet frame (x toward the nose, y off the deck, z toward the toes), set against our
bake's pelvis offset. What makes it his: the hips stay up over the stringer, the knees bend and press toward the toe
rail (the back knee lower, never down on the deck), and the torso lays out over the toes, not toward the nose, so as
the board rolls onto its rail he's laid over flat above the water (user: "crouching isnt elegant is like an Ogre",
"leaning fwd and on the sea edge"). The back arm bends and reaches out past the toe rail to the water, its hand
skimming the surface, fingers trailing (user: "a reflexive response... they skim their hand and fingers across the face
to minimise friction and feel the rhythm of the surface", "the back arm should be bent to be able to touch the
surface", "tom uses the hand touch as a pivot point to whip the board around"); the front arm stays in close beside
him, its hand low and palm down ("arm closely held beside his body", never out ahead like a sword).

On the game's BottomTurn contract (surf-v4-animation.ts: 2.6 s, held at 1.8 while the turn is held, BottomTurnExit
from 2.05). The baked clip keeps the authored V4 BottomTurn's root track (the board's roll through the turn).

  python bottom_turn_ref.py out.json
"""
import sys,json,math
import numpy as np
FPS=30
def n(v):v=np.array(v,float);return v/np.linalg.norm(v)
def ease(t):return t*t*(3-2*t)
ANKLES={'foot_l':[.38,.08,0],'foot_r':[-.38,.08,0]}
BONES=['pelvis','thigh_l','thigh_r','spine_01','spine_03','neck_01','Head','calf_l','calf_r','upperarm_l','lowerarm_l','hand_l','upperarm_r','lowerarm_r','hand_r']
def key(t,up,*joints):return (t,np.array(up,float),{b:np.array(j,float) for b,j in zip(BONES,joints)})
# Keys: clip time; world up as the board rolls (feet frame, for the hands on the water); then the joints, in order:
# pelvis, hips l/r, spine_01, spine_03, neck, head, knees l/r, shoulders l/r... as BONES (l = front, r = back).
KEYS=[
 key(0.00,[0.01,1.00,-0.00],[-0.07,0.68,-0.03],[0.04,0.70,-0.05],[-0.17,0.70,0.01],[-0.05,0.79,0.02],[-0.00,1.01,0.08],[0.04,1.21,0.10],[0.07,1.29,0.13],[0.28,0.48,0.23],[-0.14,0.35,0.24],[0.20,1.19,-0.04],[0.26,0.96,-0.10],[0.38,0.77,-0.02],[-0.18,1.25,0.16],[-0.36,1.09,0.15],[-0.46,0.93,0.28]),
 key(0.20,[-0.01,1.00,-0.05],[-0.05,0.69,-0.04],[0.06,0.71,-0.06],[-0.15,0.70,0.00],[-0.04,0.80,0.00],[0.02,1.00,0.10],[0.08,1.18,0.19],[0.11,1.26,0.21],[0.28,0.50,0.24],[-0.16,0.36,0.25],[0.26,1.18,0.04],[0.31,0.97,-0.07],[0.45,0.79,-0.01],[-0.12,1.20,0.31],[-0.30,1.04,0.32],[-0.26,0.85,0.45]),
 key(0.40,[-0.01,0.97,-0.26],[-0.04,0.67,-0.03],[0.07,0.70,-0.05],[-0.14,0.68,0.01],[-0.03,0.79,0.02],[0.03,0.96,0.15],[0.10,1.12,0.28],[0.14,1.19,0.29],[0.28,0.50,0.26],[-0.17,0.35,0.28],[0.30,1.13,0.13],[0.36,0.95,-0.02],[0.51,0.77,0.03],[-0.07,1.11,0.42],[-0.24,0.94,0.45],[-0.13,0.76,0.54]),
 key(0.60,[-0.02,0.94,-0.34],[-0.04,0.65,-0.01],[0.07,0.69,-0.03],[-0.14,0.66,0.03],[-0.03,0.77,0.04],[0.03,0.93,0.19],[0.11,1.07,0.34],[0.14,1.14,0.35],[0.29,0.48,0.28],[-0.18,0.33,0.29],[0.31,1.09,0.19],[0.38,0.93,0.03],[0.55,0.76,0.07],[-0.07,1.05,0.48],[-0.23,0.87,0.53],[-0.09,0.70,0.61]),
 key(0.80,[-0.03,0.87,-0.49],[-0.04,0.63,0.01],[0.07,0.67,-0.01],[-0.14,0.64,0.05],[-0.03,0.74,0.07],[0.03,0.89,0.24],[0.10,1.02,0.39],[0.14,1.09,0.40],[0.30,0.47,0.30],[-0.18,0.31,0.31],[0.31,1.05,0.25],[0.41,0.91,0.07],[0.58,0.75,0.12],[-0.07,0.99,0.53],[-0.21,0.81,0.59],[-0.07,0.65,0.68]),
 key(1.00,[-0.02,0.83,-0.56],[-0.04,0.61,0.03],[0.07,0.65,0.02],[-0.14,0.62,0.06],[-0.03,0.72,0.09],[0.03,0.86,0.27],[0.09,0.97,0.43],[0.14,1.04,0.45],[0.31,0.45,0.32],[-0.18,0.29,0.32],[0.30,1.01,0.30],[0.42,0.89,0.12],[0.60,0.73,0.16],[-0.08,0.94,0.57],[-0.21,0.75,0.64],[-0.06,0.61,0.75]),
 key(1.30,[0.06,0.75,-0.66],[-0.04,0.57,0.03],[0.07,0.61,0.03],[-0.15,0.57,0.06],[-0.04,0.67,0.11],[0.00,0.80,0.30],[0.05,0.93,0.46],[0.10,0.99,0.48],[0.32,0.43,0.34],[-0.18,0.25,0.34],[0.27,0.97,0.34],[0.40,0.87,0.16],[0.58,0.72,0.16],[-0.14,0.92,0.58],[-0.31,0.77,0.68],[-0.18,0.66,0.85]),
 key(1.56,[0.04,0.71,-0.70],[-0.04,0.53,0.03],[0.07,0.57,0.03],[-0.15,0.54,0.06],[-0.05,0.63,0.11],[-0.02,0.75,0.30],[0.00,0.90,0.46],[0.03,0.96,0.49],[0.33,0.42,0.36],[-0.18,0.22,0.34],[0.22,0.94,0.36],[0.36,0.86,0.17],[0.54,0.71,0.12],[-0.21,0.91,0.54],[-0.41,0.83,0.65],[-0.33,0.78,0.87]),
 key(1.80,[0.04,0.66,-0.75],[-0.04,0.49,0.02],[0.06,0.52,0.04],[-0.16,0.49,0.05],[-0.05,0.58,0.11],[-0.06,0.70,0.31],[-0.05,0.86,0.44],[-0.04,0.94,0.45],[0.34,0.41,0.37],[-0.18,0.19,0.35],[0.17,0.91,0.37],[0.31,0.84,0.17],[0.49,0.72,0.07],[-0.28,0.89,0.48],[-0.51,0.90,0.55],[-0.47,0.93,0.79]),
 key(2.10,[0.11,0.87,-0.48],[-0.04,0.56,0.02],[0.07,0.59,0.02],[-0.15,0.56,0.05],[-0.05,0.66,0.10],[-0.02,0.81,0.28],[0.01,0.96,0.41],[0.04,1.04,0.43],[0.32,0.44,0.34],[-0.17,0.25,0.33],[0.23,0.99,0.30],[0.36,0.88,0.13],[0.53,0.72,0.11],[-0.20,0.98,0.49],[-0.41,0.88,0.58],[-0.36,0.80,0.79]),
 key(2.20,[0.11,0.92,-0.38],[-0.04,0.58,0.02],[0.07,0.61,0.02],[-0.15,0.58,0.05],[-0.04,0.68,0.10],[-0.01,0.82,0.28],[0.03,0.95,0.44],[0.07,1.03,0.47],[0.32,0.45,0.33],[-0.18,0.26,0.33],[0.25,0.99,0.33],[0.39,0.87,0.16],[0.57,0.71,0.18],[-0.17,0.95,0.54],[-0.35,0.81,0.62],[-0.26,0.69,0.79]),
 key(2.35,[0.11,0.96,-0.24],[-0.04,0.63,0.01],[0.07,0.66,-0.00],[-0.14,0.64,0.05],[-0.03,0.74,0.07],[0.02,0.89,0.24],[0.09,1.01,0.40],[0.13,1.08,0.44],[0.30,0.47,0.30],[-0.18,0.31,0.31],[0.30,1.04,0.28],[0.42,0.89,0.12],[0.58,0.73,0.18],[-0.10,0.99,0.53],[-0.24,0.80,0.58],[-0.11,0.64,0.67]),
 key(2.60,[0.01,1.00,-0.00],[-0.07,0.68,-0.03],[0.04,0.70,-0.05],[-0.17,0.70,0.01],[-0.05,0.79,0.02],[-0.00,1.01,0.08],[0.04,1.21,0.10],[0.07,1.29,0.13],[0.28,0.48,0.23],[-0.14,0.35,0.24],[0.20,1.19,-0.04],[0.26,0.96,-0.10],[0.38,0.77,-0.02],[-0.18,1.25,0.16],[-0.36,1.09,0.15],[-0.46,0.93,0.28]),
]
def sample(t):
 for a,b in zip(KEYS,KEYS[1:]):
  if t<=b[0]:
   k=ease((t-a[0])/(b[0]-a[0]));return a[1]*(1-k)+b[1]*k,{j:a[2][j]*(1-k)+b[2][j]*k for j in BONES}
 return KEYS[-1][1],KEYS[-1][2]
# Lower to the water than the reference (user: "Our surfer isnt crouched enough as the back arm should be bent to be
# able to touch the surface"): from mid-turn the shoulders lay further out over the toe rail and the hips sink a
# little, so the back hand, its elbow still bent, reaches the surface and skims it through the rest of the turn
# (m, along world down: clip time, back hand, its elbow, the shoulders and head, the hips).
REACH=[(0,0,0,0,0),(.2,.03,.02,.01,0),(.4,.14,.10,.06,.02),(.6,.18,.13,.08,.03),(.8,.16,.12,.08,.04),(1.04,.14,.11,.07,.04),
 (1.3,.11,.09,.06,.04),(1.56,.08,.07,.05,.04),(1.8,.06,.05,.04,.04),(2.1,.05,.04,.03,.02),(2.2,.02,.02,.01,.01),(2.35,0,0,0,0),(2.6,0,0,0,0)]
def reach(t):
 for a,b in zip(REACH,REACH[1:]):
  if t<=b[0]:k=(t-a[0])/(b[0]-a[0]);return [x*(1-k)+y*k for x,y in zip(a[1:],b[1:])]
 return [0,0,0,0]
def two_bone(root,target,l1,l2,pole):
 d=target-root;dist=min(np.linalg.norm(d),(l1+l2)*.985);dn=d/np.linalg.norm(d)
 a=max(-1.,min(1.,(l1*l1+dist*dist-l2*l2)/(2*l1*dist)));p=n(pole-dn*np.dot(pole,dn))
 return root+dn*l1*a+p*l1*math.sqrt(1-a*a),root+dn*dist
def lowered(t,up,D):
 hand,elbow,chest,hips=reach(t);dn=-n(up);D=dict(D)
 for b in ('hand_r',):D[b]=D[b]+dn*hand
 D['lowerarm_r']=D['lowerarm_r']+dn*elbow
 for b in ('spine_03','neck_01','Head','upperarm_l','upperarm_r','lowerarm_l','hand_l'):D[b]=D[b]+dn*chest
 for b in ('pelvis','thigh_l','thigh_r','spine_01','calf_l','calf_r'):D[b]=D[b]+dn*hips*(1 if b!='spine_01' else 1)
 # The front arm in close beside him, never out ahead along the board (user: "front arm from the elbow sticking out like
 # a sword - relax it down like the tom reference", "arm closely held beside his body"): its hand low just over the
 # front knee, palm down, the elbow bent in toward his hips.
 tuck=ease(max(0.,min(1.,(t-.1)/.25)))*(1-ease(max(0.,min(1.,(t-2.3)/.25))))
 if tuck>0:
  sh=D['upperarm_l'];target=D['calf_l']+n(up)*.14+np.array([.06,0,-.04])
  el,hd=two_bone(sh,target,.28,.27,n(D['pelvis']-sh+np.array([0,0,-.5])))
  D['lowerarm_l']=D['lowerarm_l']*(1-tuck)+el*tuck;D['hand_l']=D['hand_l']*(1-tuck)+hd*tuck
 # Head up, eyes ahead along his line, as the reference's: laid out flat over the water, his neck lifts the head rather than
 # leaving it hanging face-down to the water (as far as a neck goes: about 50 deg up from the torso's line).
 tor=D['neck_01']-D['pelvis'];lay=math.degrees(math.acos(max(-1,min(1,np.dot(n(tor),n(up))))))
 lift=max(0.,min(1.,(lay-25)/40))*1.25;hd=D['Head']-D['neck_01'];D['Head']=D['neck_01']+n(n(hd)+n(up)*lift)*np.linalg.norm(hd)
 return D
def joints(D):
 # (As frontside_snap_release.py's direct keys: the ankles at the stance's spots, which the game plants on the pad.)
 lank,rank=np.array(ANKLES['foot_l'],float),np.array(ANKLES['foot_r'],float)
 neck=D['neck_01'];head=neck+n(D['Head']-neck)*.10
 lcol,rcol=neck+(D['upperarm_l']-neck)*.3,neck+(D['upperarm_r']-neck)*.3
 return [D['pelvis'],D['thigh_l'],D['thigh_r'],D['spine_01'],D['calf_l'],D['calf_r'],(D['spine_01']+D['spine_03'])/2,lank,rank,D['spine_03'],
  lank+np.array([0,-.06,.13]),rank+np.array([0,-.06,.13]),neck,lcol,rcol,head,D['upperarm_l'],D['upperarm_r'],D['lowerarm_l'],D['lowerarm_r'],D['hand_l'],D['hand_r']]
T=int(round(KEYS[-1][0]*FPS))+1
R4=lambda v:[round(float(c),4) for c in v]
frames,palms,hands=[],[],[]
def ramp(t,a,b,c,d):return ease(max(0.,min(1.,(t-a)/(b-a))))*(1-ease(max(0.,min(1.,(t-c)/(d-c)))))
for f in range(T):
 t=f/FPS;up,D=sample(t);frames.append([R4(j) for j in joints(lowered(t,up,D))])
 down=n(-up)
 # The back hand skimming the water: palm to it, fingers trailing back toward the tail and out, their tips just in it.
 trail=np.array([-.85,0,.3]);trail=n(trail-down*np.dot(trail,down));fingers=n(trail+down*.35);palm=n(down-trail*.35)
 # The front hand low beside him, palm down to the water, fingers easing forward.
 ahead=np.array([.9,0,.15]);ahead=n(ahead-down*np.dot(ahead,down));ffing=n(ahead+down*.4);fpalm=n(down-ahead*.4)
 skim=ramp(t,.35,.6,2.1,2.35);low=ramp(t,.15,.4,2.2,2.45)
 palms.append({'r':{'w':round(skim,3),'dir':R4(fingers),'normal':R4(palm)},'l':{'w':round(low*.8,3),'dir':R4(ffing),'normal':R4(fpalm)}})
 hands.append([round(.25+.2*low,3),round(.25+.45*skim,3)])
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':hands,'palms':palms,'source':'direct keys: the user\'s bottom turn reference as the game shows it (Oct 2026), the back hand skimming the water'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
