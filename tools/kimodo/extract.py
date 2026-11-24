"""Kimodo take -> stance-relative pose track for the surfer's IK pose solver.
Frame per sample: x back->front foot, y up, z toe direction. Pelvis is relative
to the feet midpoint over leg length; hands relative to their shoulder over arm
length; chest = hips->neck unit; shoulders = back->front shoulder unit."""
import sys,json,numpy as np
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent));import fkmod
take,out=Path(sys.argv[1]),sys.argv[2]
ix={n:i for i,n in enumerate(fkmod.SK['names'])};P=fkmod.fk(take);T=len(P)
J=lambda n:P[:,ix[n]]
# Back arm = the one thrown highest (the reference's back arm goes up at the drive).
rise={s:(J(f'{s}Hand')[:,1]-J('Head')[:,1]).max() for s in ('Left','Right')}
B=max(rise,key=rise.get);F='Right' if B=='Left' else 'Left'
peak=int(np.argmax(J(f'{B}Hand')[:,1]-J('Head')[:,1]))
leg=np.mean(np.linalg.norm(J('LeftLeg')-J('LeftShin'),axis=1)+np.linalg.norm(J('LeftShin')-J('LeftFoot'),axis=1))
arm=np.mean(np.linalg.norm(J('LeftArm')-J('LeftForeArm'),axis=1)+np.linalg.norm(J('LeftForeArm')-J('LeftHand'),axis=1))
up=np.array([0,1.,0]);frames=[]
for t in range(T):
  x=J(f'{F}Foot')[t]-J(f'{B}Foot')[t];x[1]=0;x/=np.linalg.norm(x)
  toe=(J(f'{F}ToeBase')[t]-J(f'{F}Foot')[t])+(J(f'{B}ToeBase')[t]-J(f'{B}Foot')[t]);toe[1]=0
  z=toe-x*np.dot(toe,x);z/=np.linalg.norm(z)
  M=np.stack([x,up,z])  # world -> stance
  mid=(J('LeftFoot')[t]+J('RightFoot')[t])/2
  v=lambda a:(M@a).round(4).tolist()
  frames.append(dict(pelvis=v((J('Hips')[t]-mid)/leg),chest=v((J('Neck1')[t]-J('Hips')[t])/np.linalg.norm(J('Neck1')[t]-J('Hips')[t])),
   shoulders=v((J(f'{F}Arm')[t]-J(f'{B}Arm')[t])/np.linalg.norm(J(f'{F}Arm')[t]-J(f'{B}Arm')[t])),
   handF=v((J(f'{F}Hand')[t]-J(f'{F}Arm')[t])/arm),handB=v((J(f'{B}Hand')[t]-J(f'{B}Arm')[t])/arm)))
json.dump(dict(source=take.name,prompt=(take/'prompt.txt').read_text(),fps=30,peak=peak,frames=frames),open(out,'w'))
print(take.name,'frames',T,'peak',peak,'back arm',B,'stance width',round(float(np.median(np.linalg.norm((J('LeftFoot')-J('RightFoot'))[:,[0,2]],axis=1))),2))
