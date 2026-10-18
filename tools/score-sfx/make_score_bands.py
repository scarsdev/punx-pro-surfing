"""Trick score sounds by points band (user, Oct 2026: "Give me sfx for score 0-5000 5001-9999 10000-20000 20001-49999
50000-99999 100000+", each with variations so they don't repeat). Each band is built from the game's own score palette
(public/audio/actions: the score-popup sparkle, the score-1000-2000 impact, the high-score stab) plus a synthesized
musical hit, and each band is bigger than the last: louder, longer, more notes, more layers. Four takes a band: other
keys, arpeggio shapes, bell or chime timbre and sparkle, so the same band never sounds the same twice running.

  python3 tools/score-sfx/make_score_bands.py            # writes public/audio/actions/score-bands/*.mp3
"""
import os, subprocess
import numpy as np

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ACTIONS = os.path.join(ROOT, 'public/audio/actions')
OUT = os.path.join(ACTIONS, 'score-bands')
# The band's level (RMS over the hit, dBFS): the smallest sits where the old score popup was heard, each band ~1.5-2 dB up.
BANDS = [('0-5000', -22), ('5001-9999', -20.5), ('10000-20000', -19), ('20001-49999', -17.5), ('50000-99999', -15.5), ('100000-plus', -13.5)]
TAKES = 'abcd'


def load(name):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(ACTIONS, name), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)


def save(path, x):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f64le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-q:a', '2', path],
                   input=np.ascontiguousarray(x).tobytes(), check=True)


def semis(n):
    return 2 ** (n / 12)


def repitch(x, ratio):
    """Faster and higher (ratio > 1), or slower and lower."""
    n = int(len(x) / ratio)
    at = np.arange(n) * ratio
    return np.stack([np.interp(at, np.arange(len(x)), x[:, c]) for c in range(2)], 1)


def trim(x, seconds, fade=.08):
    n = min(len(x), int(seconds * SR))
    y = x[:n].copy()
    f = int(fade * SR)
    y[-f:] *= np.linspace(1, 0, f)[:, None]
    return y


def place(buf, x, at, gain=1.0):
    i = int(at * SR)
    n = min(len(x), len(buf) - i)
    if n > 0:
        buf[i:i + n] += x[:n] * gain


BELL = ((1, 1), (2.756, .42), (5.404, .22), (8.933, .1))
CHIME = ((1, 1), (2, .38), (3, .18), (4, .08))


def note(freq, dur=.6, timbre=BELL, tau=.28, pan=0.0, attack=.003):
    n = int(dur * SR)
    t = np.arange(n) / SR
    y = np.zeros((n, 2))
    for ratio, amp in timbre:
        decay = np.exp(-t / (tau / ratio ** .45))
        for c, d in enumerate((.9985, 1.0015)):
            y[:, c] += amp * np.sin(2 * np.pi * freq * ratio * d * t) * decay
    y *= np.minimum(1, t / attack)[:, None]
    y[:, 0] *= 1 - max(0, pan)
    y[:, 1] *= 1 + min(0, pan)
    return y


def lowpass(x, cutoff):
    """One-pole lowpass; `cutoff` (Hz) per sample or a constant."""
    cut = np.broadcast_to(np.asarray(cutoff, float), (len(x),))
    a = 1 - np.exp(-2 * np.pi * cut / SR)
    y = np.zeros_like(x)
    s = np.zeros(2)
    for i in range(len(x)):
        s += a[i] * (x[i] - s)
        y[i] = s
    return y


def saw_chord(freqs, dur=1.2, sweep=(7000, 900), tau=.45):
    n = int(dur * SR)
    t = np.arange(n) / SR
    y = np.zeros((n, 2))
    for f in freqs:
        for c, d in enumerate((.996, 1.004)):
            for h in range(1, int(min(40, 9000 / f)) + 1):
                y[:, c] += np.sin(2 * np.pi * f * d * h * t) / h
    y /= len(freqs) * 2
    cutoff = sweep[1] + (sweep[0] - sweep[1]) * np.exp(-t / .18)
    return lowpass(y, cutoff) * (np.exp(-t / tau) * np.minimum(1, t / .006))[:, None]


def thump(f0=110, f1=42, dur=.45, tau=.22):
    t = np.arange(int(dur * SR)) / SR
    f = f1 + (f0 - f1) * np.exp(-t / .05)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / tau) * np.minimum(1, t / .002)
    return np.stack([y, y], 1)


def sparkle(rng, count, span, low=2200, high=6000, level=.25):
    y = np.zeros((int((span + .5) * SR), 2))
    for _ in range(count):
        place(y, note(rng.uniform(low, high), .35, BELL, tau=.09, pan=rng.uniform(-.8, .8)), rng.uniform(0, span), level * rng.uniform(.4, 1))
    return y


def reverb(x, decay, mix, rng):
    n = int(decay * 1.6 * SR)
    t = np.arange(n) / SR
    ir = rng.standard_normal((n, 2)) * np.exp(-t / (decay / 6.9))[:, None]
    ir[:int(.012 * SR)] = 0
    ir /= np.sqrt((ir ** 2).sum(0))
    m = len(x) + n
    size = 1 << (m - 1).bit_length()
    wet = np.fft.irfft(np.fft.rfft(np.pad(x, ((0, size - len(x)), (0, 0))), axis=0) * np.fft.rfft(np.pad(ir, ((0, size - n), (0, 0))), axis=0), axis=0)[:m]
    out = np.pad(x, ((0, n), (0, 0))) * (1 - mix) + wet * mix * 1.6
    return out


def finish(x, rms_db, tail=.06):
    # Cut the tail where it falls 48 dB under the peak (faded out), set the band's level over the hit itself (where it is
    # within 30 dB of its peak), then a soft limit on the peaks.
    level = np.abs(x).max(1)
    last = np.nonzero(level > level.max() * 10 ** (-48 / 20))[0][-1]
    x = x[:last + int(tail * SR)].copy()
    f = min(len(x) // 3, int(.25 * SR))
    x[-f:] *= np.linspace(1, 0, f)[:, None] ** 2
    hit = np.abs(x).max(1) > np.abs(x).max() * 10 ** (-30 / 20)
    x = x * (10 ** (rms_db / 20) / np.sqrt((x[hit] ** 2).mean()))
    ceiling = .8
    return np.where(np.abs(x) > ceiling * .7, np.sign(x) * (ceiling * .7 + ceiling * .3 * np.tanh((np.abs(x) - ceiling * .7) / (ceiling * .3))), x)


def arpeggio(buf, root, steps, at, gap, timbre, level, tau=.3, rng=None):
    for k, s in enumerate(steps):
        pan = (-.35, .35)[k % 2] * (.5 if rng is None else rng.uniform(.3, 1))
        place(buf, note(root * semis(s), .7, timbre, tau=tau, pan=pan), at + k * gap, level * (1 - .04 * k))


def band(index, take):
    rng = np.random.default_rng(1000 * index + take)
    popup, impact, high = load('score-popup.mp3'), load('score-1000-2000.mp3'), load('high-score.mp3')
    shift = (0, 1, -1, 2)[take]
    timbre = (BELL, CHIME)[take % 2]
    up, updown, skip, rise = (0, 4, 7, 12), (0, 7, 4, 12), (0, 7, 12, 16), (0, 4, 7, 11, 12)
    buf = np.zeros((int(4.5 * SR), 2))
    if index == 0:  # 0-5000: the sparkle and one bell
        root = (1046.5, 1174.7, 1318.5, 1568.0)[take]
        place(buf, trim(repitch(popup, semis(shift)), .75), 0, .55)
        place(buf, note(root, .6, timbre, tau=.22), .01, .5)
        return finish(buf, BANDS[0][1])
    if index == 1:  # 5001-9999: the impact and a rising fifth
        root = (880.0, 987.8, 1046.5, 1174.7)[take]
        place(buf, trim(repitch(impact, semis(shift)), .9), 0, .7)
        arpeggio(buf, root, (0, 7) if take % 2 == 0 else (0, 5), .02, .075, timbre, .5)
        return finish(buf, BANDS[1][1])
    if index == 2:  # 10000-20000: impact, sparkle and a triad
        root = (784.0, 880.0, 932.3, 1046.5)[take]
        place(buf, trim(repitch(impact, semis(shift)), 1.0), 0, .65)
        place(buf, trim(repitch(popup, semis(shift + 3)), .9), .05, .35)
        arpeggio(buf, root, (up[:3], updown[:3], (0, 4, 7), (0, 7, 12))[take], .02, .062, timbre, .5, rng=rng)
        for s in (0, 4, 7, 12):
            place(buf, note(root * 2 * semis(s), .9, CHIME, tau=.35), .22, .12)
        return finish(reverb(buf[:int(1.6 * SR)], .7, .18, rng), BANDS[2][1])
    if index == 3:  # 20001-49999: the high-score stab, a thump and four notes to the octave
        root = (698.5, 784.0, 880.0, 1046.5)[take]
        place(buf, trim(repitch(high, semis(shift)), 1.4), 0, .6)
        place(buf, thump(120, 48, .45), 0, .55)
        arpeggio(buf, root, (up, updown, skip, (0, 4, 12, 7))[take], .03, .055, timbre, .48, rng=rng)
        place(buf, sparkle(rng, 10, .7), .2, 1)
        return finish(reverb(buf[:int(2.0 * SR)], .9, .22, rng), BANDS[3][1])
    if index == 4:  # 50000-99999: a chord stab and a run up two octaves over the impact
        root = (293.7, 329.6, 349.2, 392.0)[take]
        place(buf, thump(110, 42, .55, .28), 0, .7)
        place(buf, trim(repitch(impact, semis(shift - 2)), 1.0), 0, .5)
        place(buf, saw_chord([root, root * semis(4), root * semis(7), root * semis(14)], 1.4), 0, .55)
        run = (rise + tuple(12 + s for s in rise[1:]), (0, 7, 4, 12, 7, 16, 12, 19, 24), (0, 4, 7, 12, 16, 19, 24, 28), (0, 2, 4, 7, 9, 12, 14, 16, 19, 24))[take]
        arpeggio(buf, root * 4, run, .06, .045, timbre, .42, tau=.25, rng=rng)
        place(buf, trim(repitch(high, semis(shift)), 1.6), .12, .4)
        place(buf, sparkle(rng, 16, 1.0), .3, 1)
        return finish(reverb(buf[:int(2.6 * SR)], 1.1, .28, rng), BANDS[4][1])
    # 100000+: a boom, a big chord, a three-octave cascade and a shower of sparkle, in a long tail
    root = (261.6, 293.7, 311.1, 349.2)[take]
    place(buf, thump(95, 34, .8, .4), 0, .9)
    place(buf, trim(repitch(impact, semis(shift - 4)), 1.2), 0, .6)
    place(buf, saw_chord([root / 2, root, root * semis(7), root * 2, root * 2 * semis(4), root * 3], 2.0, (9000, 700), .7), 0, .6)
    for s in (0, 4, 7, 12, 16):
        place(buf, note(root * 4 * semis(s), 1.6, CHIME, tau=.6), .02, .14)
    cascade = [s + 12 * o for o in range(3) for s in ((0, 4, 7, 11), (0, 7, 4, 12), (0, 4, 7, 9), (0, 5, 7, 12))[take]]
    arpeggio(buf, root * 4, cascade, .1, .038, timbre, .36, tau=.22, rng=rng)
    place(buf, trim(repitch(high, semis(shift)), 1.7), .18, .45)
    place(buf, trim(repitch(popup, semis(shift + 5)), 1.0), .5, .3)
    place(buf, sparkle(rng, 40, 1.6, 2500, 7500, .22), .4, 1)
    return finish(reverb(buf[:int(3.4 * SR)], 1.6, .34, rng), BANDS[5][1])


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for i, (name, _) in enumerate(BANDS):
        for k, take in enumerate(TAKES):
            path = os.path.join(OUT, f'{name}-{take}.mp3')
            save(path, band(i, k))
            print(path)
