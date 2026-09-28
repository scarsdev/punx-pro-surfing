"""Convert a GVHMR motion.npz (from the Breakwater capture notebook) into JSON
that the TypeScript retargeter reads. Keeps global (gravity-aligned, y-up) joints."""
import json, sys
import numpy as np
src, dest = sys.argv[1], sys.argv[2]
d = np.load(src)
fps = 30.0
t = d['time_seconds']
if len(t) > 1:
    fps = float(round(1.0 / float(np.median(np.diff(t))), 3))
json.dump({'fps': fps, 'frames': int(d['global_joints'].shape[0]),
           'joints': np.round(d['global_joints'].astype(float), 5).tolist(),
           'rest': np.round(d['rest_joints'].astype(float), 5).tolist()}, open(dest, 'w'))
print(dest, d['global_joints'].shape, 'fps', fps)
