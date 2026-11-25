"""The commentator's praise lines, deeper (user, Nov 25 2026: "all need modifying the pitch deeper"). Each of the 16
supplied lines (tools/score-sfx/pass-originals, as first supplied) is dropped SEMITONES, voice and all, at its own length
and level, then its three alternate takes are made again from the deeper line.

  python3 tools/score-sfx/deepen_passes.py
"""
import os
from make_variations import AUDIO, PASSES, VOICE, pitch, take

SEMITONES = -3
HERE = os.path.dirname(os.path.abspath(__file__))

if __name__ == '__main__':
    for n in PASSES:
        name = f'tutorial-pass-{n:02d}'
        line = os.path.join(AUDIO, name + '.mp3')
        take(os.path.join(HERE, 'pass-originals', name + '.mp3'), pitch(SEMITONES, 22050), line)
        for t, chain in VOICE.items():
            take(line, chain, os.path.join(AUDIO, 'tutorial-pass-variants', f'{name}-{t}.mp3'))
