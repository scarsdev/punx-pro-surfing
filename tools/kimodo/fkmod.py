"""Forward kinematics for Kimodo raw output (from biblical/pipeline/tools/kimodo_sheet.py)."""

import sys, json, re
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__import__('os').environ.get('KIMODO_DIR','~/dev/biblical/pipeline/tools/kimodo.cpp')).expanduser() / 'scripts'))
from export_glb import SKELETONS
SK = SKELETONS["soma30"]; PAR = SK["parents"]; OFF = np.array(SK["offsets"])



def quat_to_mat(q):
    x, y, z, w = q[..., 0], q[..., 1], q[..., 2], q[..., 3]
    return np.stack([np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], -1),
                     np.stack([2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], -1),
                     np.stack([2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1)], -2)


def fk(d):
    rot = np.fromfile(d / "local_rotations_xyzw.f32", np.float32)
    root = np.fromfile(d / "root_positions.f32", np.float32).reshape(-1, 3)
    T = len(root); J = len(PAR)
    R = quat_to_mat(rot.reshape(T, J, 4))
    G = np.zeros((T, J, 3, 3)); P = np.zeros((T, J, 3))
    for j in range(J):
        if PAR[j] < 0:
            G[:, j] = R[:, j]; P[:, j] = root
        else:
            G[:, j] = G[:, PAR[j]] @ R[:, j]
            P[:, j] = P[:, PAR[j]] + np.einsum("tij,j->ti", G[:, PAR[j]], OFF[j])
    return P


