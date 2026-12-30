"""Make music.mp3: an original sitar, tanpura and tabla loop (raga Yaman, teentaal).
Run from the repository root: python3 tools/make_music.py  (needs numpy and ffmpeg)."""
import subprocess
import numpy as np

SR, BEAT, BEATS = 32000, 60 / 84, 96
N = round(BEATS * BEAT * SR)
SA = 138.59  # C#
RATIO = dict(S=1, R=9/8, G=5/4, M=45/32, P=3/2, D=27/16, N=15/8)
rng = np.random.default_rng(7)

ALAP = "S:4 .N:2 R:2 G:5 -:1 M:2 D:2 N:4 D:1 P:3 M:2 G:2 R:2"
A1 = "G:1 R:.5 G:.5 M:1 D:1 N:1 D:.5 P:.5 M:1 G:1 "
A2 = "R:1 G:.5 M:.5 P:1 R:1 S:1 .N:.5 .D:.5 .N:1 R:1"
B = "G:.5 G:.5 M:.5 D:.5 N:1 S':1 R':1 S':.5 N:.5 D:1 P:1 M:.5 D:.5 M:.5 G:.5 R:1 G:1 R:.5 .N:.5 R:.5 G:.5 S:2"
C = "M:1 G:.5 M:.5 D:1 N:1 S':2 N:.5 R':.5 S':1 N:1 R':.5 G':.5 R':1 S':1 N:.5 D:.5 P:.5 M:.5 G:1 R:1"
TIHAI = "-:1 G:.5 R:.5 S:1 -:1 G:.5 R:.5 S:1 -:1 G:.5 R:.5"  # lands on the first S of the loop
MELODY = " ".join([ALAP, A1 + A2, B, C, A1, TIHAI])
THEKA = "dha dhin dhin dha dha dhin dhin dha dha tin tin ta ta dhin dhin dha".split()


def freq(note):
    octave = note.count("'") - note.count(".")
    return SA * 2 * RATIO[note.strip(".'")] * 2 ** octave


def times(seconds):
    return np.arange(int(seconds * SR)) / SR


def add(track, at, sound):
    """Mix a sound in at a time in seconds, wrapping round the end so the loop has no seam."""
    np.add.at(track, (int(at * SR) + np.arange(len(sound))) % N, sound)


def string(f, seconds, formant, decay, glide_from=None, vibrato=0.0):
    """A plucked string whose bright band moves over time: the buzz of a sitar or tanpura bridge."""
    t = times(seconds)
    pitch = np.full_like(t, f)
    if glide_from:  # meend: slide from the last note
        x = np.clip((t - .05) / .2, 0, 1)
        pitch = glide_from * (f / glide_from) ** (x * x * (3 - 2 * x))
    pitch *= 1 + vibrato * np.sin(2 * np.pi * 4.5 * t) * np.clip(t - .7, 0, 1)
    phase = 2 * np.pi * np.cumsum(pitch) / SR
    centre = formant(t)
    out = np.zeros_like(t)
    for k in range(1, int(min(28, .45 * SR / f)) + 1):
        amp = k ** -.8 * np.exp(-t * decay * (1 + .09 * k)) * (1 + 3 * np.exp(-((k - centre) / 2.2) ** 2))
        out += amp * np.sin(k * phase * (1 + 2e-5 * k * k) + rng.uniform(0, 6.28))
    out *= np.clip(t / .004, 0, 1) * np.clip((seconds - t) / .08, 0, 1)
    return out / 8


def drum(partials, decay, seconds=.8, click=.25):
    t = times(seconds)
    out = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * decay * d) for f, a, d in partials)
    out += click * rng.standard_normal(len(t)) * np.exp(-t * 600)
    return out * np.clip(t / .001, 0, 1) * np.clip((seconds - t) / .05, 0, 1)


def bayan():
    t = times(.8)
    pitch = 72 + 38 * (1 - np.exp(-t * 7))  # the heel of the hand bends it upwards
    phase = 2 * np.pi * np.cumsum(pitch) / SR
    out = (np.sin(phase) + .25 * np.sin(2 * phase)) * np.exp(-t * 5)
    out += .15 * np.convolve(rng.standard_normal(len(t)), np.ones(40) / 40, "same") * np.exp(-t * 80)
    return out * np.clip(t / .002, 0, 1) * np.clip((.8 - t) / .05, 0, 1)


def stroke(name):
    s = SA * 2
    if name in ("dha", "ta"):
        high = drum([(s, .25, 2), (2 * s, .7, 1), (3 * s, .8, 1.2), (4.02 * s, .35, 2), (5.05 * s, .2, 3)], 9, click=.35)
    else:
        high = drum([(s, .8, 1), (2 * s, .45, 1.5), (3 * s, .15, 3)], 8, click=.15)
    return high * .5 + (bayan() * .75 if name.startswith("dh") else 0)


sitar, tanpura, tabla = np.zeros(N), np.zeros(N), np.zeros(N)

at, last = 0.0, None
for item in MELODY.split():
    note, beats = item.split(":")
    beats = float(beats)
    if note != "-":
        f, long = freq(note), beats >= 2
        slide = last if last and last != f and (long or rng.random() < .3) else None
        sound = string(f, beats * BEAT + .9, lambda t: 3 + 13 * np.exp(-t * 2.2), 1.1 if long else 1.6,
                       slide, .006 if long else 0)
        add(sitar, at * BEAT + rng.uniform(-.006, .006), sound * rng.uniform(.85, 1))
        last = f
    at += beats
assert at == BEATS, at

for beat in range(BEATS):
    f = SA * [1.5, 2, 2, 1][beat % 4]  # Pa, Sa, Sa, low Sa
    add(tanpura, beat * BEAT, string(f, 3.6, lambda t: 3 + 12 * (1 - np.exp(-t * 1.3)), .8))

add(tabla, 0, stroke("dha"))
for beat in range(32, BEATS):
    add(tabla, beat * BEAT + rng.uniform(-.004, .004), stroke(THEKA[beat % 16]) * rng.uniform(.85, 1))

level = lambda x: x / np.sqrt(np.mean(x[x != 0] ** 2))
mix = [level(sitar) * .11, level(tanpura) * .045, tabla / np.abs(tabla).max() * .38]
left = mix[0] * 1.1 + mix[1] * 1.15 + mix[2] * .85
right = mix[0] * .9 + mix[1] * .85 + mix[2] * 1.1

t = times(2.2)
out = []
for dry in (left, right):
    room = np.convolve(rng.standard_normal(len(t)) * np.exp(-t * 3.2), np.ones(6) / 6, "same")
    room /= np.sqrt(np.sum(room ** 2))
    wet = np.fft.irfft(np.fft.rfft(dry) * np.fft.rfft(room, N), N)  # circular, so echoes wrap too
    out.append(dry + .22 * wet)
audio = np.stack(out, axis=1)
audio *= .84 / np.abs(audio).max()
subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-",
                "-b:a", "96k", "music.mp3"], input=audio.astype("<f4").tobytes(), check=True)
