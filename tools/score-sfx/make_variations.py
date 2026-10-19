"""Alternate takes of sounds that play often (user, Oct 2026: "add variations for the new high score sound and for all
tutorial pass sfx"). Three more takes of each tutorial pass praise line (a stadium PA, a beach PA horn, a touch higher)
and of the High Score jingle (up a tone, down a tone, a half step up in a big hall), each matched in level to its source
and never time-stretched, so a line still lands where it did.

  python3 tools/score-sfx/make_variations.py
"""
import os, re, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
AUDIO = os.path.join(ROOT, 'public/audio')
# The supplied praise lines (pass 09 was never supplied).
PASSES = [1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17]


def pitch(semitones, rate):
    r = 2 ** (semitones / 12)
    return f'asetrate={rate * r:.0f},aresample={rate},atempo={1 / r:.6f}'


VOICE = {
    'b': 'highpass=f=120,lowpass=f=7500,aecho=0.8:0.5:60|130|210|330:0.32|0.22|0.15|0.1',  # stadium PA
    'c': 'highpass=f=450,lowpass=f=3800,equalizer=f=1800:t=q:w=1:g=5,acompressor=threshold=0.1:ratio=4,aecho=0.8:0.3:90:0.18',  # beach PA horn
    'd': f'{pitch(.8, 22050)},equalizer=f=3000:t=q:w=1.2:g=2',  # a touch higher
}
JINGLE = {
    'b': f'{pitch(2, 22050)},treble=g=3:f=5000',
    'c': f'{pitch(-2, 22050)},bass=g=3:f=150',
    'd': f'{pitch(1, 22050)},aecho=0.8:0.5:70|150|260|400:0.3|0.22|0.15|0.1',
}


def rms(path):
    err = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'astats=metadata=0', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.findall(r'RMS level dB: (-?[\d.]+)', err)[-1])


def take(src, chain, out):
    tmp = out + '.tmp.wav'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-af', chain, tmp], check=True)
    gain = rms(src) - rms(tmp)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', f'volume={gain:.2f}dB,alimiter=limit=0.84:level=0:attack=2:release=40',
                    '-c:a', 'libmp3lame', '-q:a', '2', out], check=True)
    os.remove(tmp)
    print(out)


if __name__ == '__main__':
    out = os.path.join(AUDIO, 'tutorial-pass-variants')
    os.makedirs(out, exist_ok=True)
    for n in PASSES:
        for t, chain in VOICE.items():
            take(os.path.join(AUDIO, f'tutorial-pass-{n:02d}.mp3'), chain, os.path.join(out, f'tutorial-pass-{n:02d}-{t}.mp3'))
    out = os.path.join(AUDIO, 'actions/new-high-score')
    os.makedirs(out, exist_ok=True)
    for t, chain in JINGLE.items():
        take(os.path.join(AUDIO, 'actions/high-score.mp3'), chain, os.path.join(out, f'high-score-{t}.mp3'))
