"""Music, sound effects and the final mix. Everything is synthesized here, so there is nothing to license.
Reads work/voice.wav, work/timeline.json and work/events.json; writes work/mix.wav."""
import json
import numpy as np, soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt
SR = 48000
rng = np.random.default_rng(20)
tl = json.load(open("work/timeline.json")); events = json.load(open("work/events.json"))
N = int((tl["duration"] + 0.6) * SR)
def filt(x, f, kind): return sosfilt(butter(2, f, kind, fs=SR, output="sos"), x)
def tt(d): return np.arange(int(d * SR)) / SR
def put(buf, x, t, g=1.0, pan=0.0):
    i = int(max(0, t) * SR); x = x[: max(0, len(buf) - i)]
    buf[i:i + len(x), 0] += x * g * np.cos((pan + 1) * np.pi / 4) * 1.414
    buf[i:i + len(x), 1] += x * g * np.sin((pan + 1) * np.pi / 4) * 1.414
def fx(kind):
    if kind == "letter":  # a plastic letter pushed into felt
        t = tt(.07); return filt(rng.standard_normal(len(t)), [1200, 4200], "band") * np.exp(-t * 95) * .7 + np.sin(2 * np.pi * 320 * t) * np.exp(-t * 80) * .3
    if kind == "tray":  # a tray on a counter: low knock, short plastic ring
        t = tt(.22); return np.sin(2 * np.pi * 165 * t) * np.exp(-t * 38) * .7 + sum(np.sin(2 * np.pi * f * t) * np.exp(-t * d) * a for f, d, a in [(1130, 45, .18), (1870, 60, .12), (2740, 75, .08)]) + filt(rng.standard_normal(len(t)), [700, 3500], "band") * np.exp(-t * 90) * .5
    if kind == "click":
        t = tt(.06); return filt(rng.standard_normal(len(t)), [1500, 5000], "band") * np.exp(-t * 100) * .8
    if kind == "bell":  # an old school bell: a clapper at 15 beats a second on metal
        t = tt(1.5); hit = (np.sin(2 * np.pi * 15 * t) > .55).astype(float); hit = fftconvolve(hit, np.exp(-tt(.06) * 60))[: len(t)]; hit /= hit.max()
        ring = sum(np.sin(2 * np.pi * f * t + p) * a for f, p, a in [(1240, 0, .5), (1965, 1, .4), (2830, 2, .3), (3790, .5, .2)])
        return ring * hit * np.minimum(1, (1.5 - t) / .35) * np.minimum(1, t / .01)
    raise ValueError(kind)
sfx = np.zeros((N, 2)); lib = {}
for e in events:
    lib.setdefault(e["kind"], fx(e["kind"])); put(sfx, lib[e["kind"]], e["t"], e["gain"] * (.88 + .24 * rng.random()), float(rng.uniform(-.15, .15)))
# Music: a small marimba pattern over a soft bass, four bars that repeat.
B = 60 / 92
def mid(m): return 440 * 2 ** ((m - 69) / 12)
def marimba(m, d=.9):
    t = tt(d); f = mid(m); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 5.5) + .28 * np.sin(2 * np.pi * 3.93 * f * t) * np.exp(-t * 16)) * np.minimum(1, t * 900)
def bass(m, d):
    t = tt(d); f = mid(m); return (np.sin(2 * np.pi * f * t) + .25 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 1.6) * np.minimum(1, t * 120) * np.minimum(1, (d - t) / .08)
CH = [([60, 64, 67, 72], 36), ([57, 60, 64, 69], 45 - 12), ([53, 57, 60, 65], 41 - 12), ([55, 59, 62, 67], 43 - 12)]
PAT = [(0, 0), (.75, 1), (1.5, 2), (2, 3), (2.75, 2), (3.5, 1)]
music = np.zeros((N, 2)); t0, bar = .9, 0
while t0 < tl["duration"] - 1.5:
    notes, low = CH[bar % 4]
    for b, i in PAT: put(music, marimba(notes[i] + 12), t0 + b * B, .12, (i - 1.5) * .25)
    put(music, bass(low + 12, 1.9 * B), t0, .16); put(music, bass(low + 12, 1.4 * B), t0 + 2.5 * B, .1)
    t0 += 4 * B; bar += 1
n = int(1.2 * SR); t = np.arange(n) / SR
ir = np.stack([filt(rng.standard_normal(n) * np.exp(-t * 5), 5000, "low") for _ in range(2)], 1); ir /= np.sqrt((ir ** 2).sum(0))
music += .22 * np.stack([fftconvolve(music[:, c], ir[:, c])[:N] for c in (0, 1)], 1)
music /= np.abs(music).max()
v, vs = sf.read("work/voice.wav"); v = filt(resample_poly(v, SR, vs), 80, "high"); v = np.pad(v, (0, max(0, N - len(v))))[:N]
env = fftconvolve(np.abs(v), np.hanning(int(.35 * SR)) / np.hanning(int(.35 * SR)).sum(), "same"); duck = 1 - .55 * np.clip(env / .05, 0, 1)
fade = np.minimum(1, np.arange(N)[::-1] / (1.4 * SR))
mix = v[:, None] * .95 + music * .105 * (duck * fade)[:, None] + sfx * .34 * (1 - .35 * np.clip(env / .05, 0, 1))[:, None]
mix /= max(1, np.abs(mix).max() / .97)
sf.write("work/mix.wav", mix, SR); print("mix", round(N / SR, 1), "s, peak", round(float(np.abs(mix).max()), 2))
