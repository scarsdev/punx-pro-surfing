"""Kimodo take -> tools/mocap capture JSON (22 SMPL-order joints, y-up metres, 30 fps),
so tools/mocap/bake.ts retargets it onto the game rig like a video capture.
Usage: python to_capture.py <take-dir> <out.json>"""
import sys,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent));import fkmod
take,out=Path(sys.argv[1]),sys.argv[2]
ix={n:i for i,n in enumerate(fkmod.SK['names'])}
ORDER=['Hips','LeftLeg','RightLeg','Spine1','LeftShin','RightShin','Spine2','LeftFoot','RightFoot','Chest','LeftToeBase','RightToeBase',
       'Neck1','LeftShoulder','RightShoulder','Head','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand']
P=fkmod.fk(take)
json.dump({'fps':30,'frames':len(P),'joints':[[[round(float(c),4) for c in P[t,ix[n]]] for n in ORDER] for t in range(len(P))],
 'source':f'NVIDIA Kimodo take {take.name}: {(take/"prompt.txt").read_text()}'},open(out,'w'))
print(out,len(P),'frames')
