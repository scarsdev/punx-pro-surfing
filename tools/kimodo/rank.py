import sys,numpy as np
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
import fkmod as sheet
names=sheet.SK.get('names') or sheet.SK.get('joint_names')
ix={n:i for i,n in enumerate(names)}
rows=[]
for d in sorted(Path(sys.argv[1]).glob('*_s*')):
  if not (d/'root_positions.f32').exists():continue
  P=sheet.fk(d)  # (T,J,3) metres, y up
  f=[ix['LeftFoot'],ix['RightFoot']];h=ix['Hips'];hd=ix['Head'];hands=[ix['LeftHand'],ix['RightHand']]
  drift=max(np.max(np.linalg.norm((P[:,j]-P[0,j])[:,[0,2]],axis=1)) for j in f)
  width=np.median(np.linalg.norm((P[:,f[0]]-P[:,f[1]])[:,[0,2]],axis=1))
  stand=P[0,h,1];crouch=stand-P[:,h,1].min()
  arm=max((P[:,k,1]-P[:,hd,1]).max() for k in hands)
  score=crouch*2+min(arm,.5)-drift*3+min(width,.6)*.5
  rows.append((score,d.name,drift,width,crouch,arm))
for r in sorted(rows,reverse=True):print('%-8s score %.2f  feetDrift %.2fm  stance %.2fm  crouch %.2fm  handAboveHead %+.2fm'%(r[1],r[0],r[2],r[3],r[4],r[5]))
