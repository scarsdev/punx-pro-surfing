"""Every STAB trick's key poses to captures for bake.ts.
Usage: python3 tools/stab-tricks/tricks.py [name ...]   (then: node --import tsx tools/stab-tricks/bake.ts)
Each family file holds TRICKS = {clip name: (keys, options)}; options go to pose.capture (smooth, board_track)."""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from pose import capture  # noqa: E402
import airs_cross_circle  # noqa: E402

FAMILIES = [{'AirTrick_' + k: (v, {}) for k, v in airs_cross_circle.TRICKS.items()}]
for module in ['airs_circle_triangle', 'exits', 'face', 'tube', 'moves']:
    if os.path.exists(os.path.join(os.path.dirname(__file__), module + '.py')):
        FAMILIES.append(__import__(module).TRICKS)

if __name__ == '__main__':
    out = os.path.join(os.path.dirname(__file__), '_captures')
    os.makedirs(out, exist_ok=True)
    only = set(sys.argv[1:])
    for family in FAMILIES:
        for name, (keys, options) in family.items():
            if only and name not in only and name.split('_', 1)[1] not in only:
                continue
            cap = capture(name, keys, **options)
            json.dump(cap, open(os.path.join(out, name + '.json'), 'w'))
            print(name, len(cap['joints']), 'frames', 'board track' if 'spin' in cap else '')
