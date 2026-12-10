#!/usr/bin/env python3
"""Synthesise every sound effect used by the game.

All sounds are generated from scratch (oscillators + filtered noise), so they
carry no licensing strings. Re-run after tweaking:

    python3 scripts/generate-sounds.py

Writes 16-bit mono WAV files to assets/sounds/.
"""

import math
import os
import wave

import numpy as np

SR = 22050
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'sounds')
rng = np.random.default_rng(1234)


# ---------------------------------------------------------------------------
# Helpers

def t_axis(seconds):
    return np.arange(int(SR * seconds)) / SR


def noise(seconds):
    return rng.uniform(-1, 1, int(SR * seconds))


def biquad(x, kind, freq, q=0.707):
    """RBJ cookbook biquad. kind: lowpass | highpass | bandpass."""
    w0 = 2 * math.pi * freq / SR
    alpha = math.sin(w0) / (2 * q)
    c = math.cos(w0)
    if kind == 'lowpass':
        b = [(1 - c) / 2, 1 - c, (1 - c) / 2]
    elif kind == 'highpass':
        b = [(1 + c) / 2, -(1 + c), (1 + c) / 2]
    else:  # bandpass, constant peak gain
        b = [alpha, 0, -alpha]
    a = [1 + alpha, -2 * c, 1 - alpha]
    b = [v / a[0] for v in b]
    a = [v / a[0] for v in a]
    y = np.zeros_like(x)
    x1 = x2 = y1 = y2 = 0.0
    for i, xi in enumerate(x):
        yi = b[0] * xi + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2
        x2, x1 = x1, xi
        y2, y1 = y1, yi
        y[i] = yi
    return y


def sweep_filter(x, kind, f_start, f_end, q=0.707, block=256):
    """Biquad whose cutoff glides exponentially (processed in blocks)."""
    y = np.zeros_like(x)
    n = len(x)
    state = [0.0, 0.0, 0.0, 0.0]
    for start in range(0, n, block):
        frac = start / max(1, n - 1)
        f = f_start * (f_end / f_start) ** frac
        w0 = 2 * math.pi * f / SR
        alpha = math.sin(w0) / (2 * q)
        c = math.cos(w0)
        if kind == 'lowpass':
            b = [(1 - c) / 2, 1 - c, (1 - c) / 2]
        else:
            b = [alpha, 0, -alpha]
        a = [1 + alpha, -2 * c, 1 - alpha]
        b = [v / a[0] for v in b]
        a = [v / a[0] for v in a]
        x1, x2, y1, y2 = state
        for i in range(start, min(n, start + block)):
            xi = x[i]
            yi = b[0] * xi + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2
            x2, x1 = x1, xi
            y2, y1 = y1, yi
            y[i] = yi
        state = [x1, x2, y1, y2]
    return y


def env_ad(n, attack, decay_power=3.0):
    """Fast attack, polynomial decay over n samples."""
    a = max(1, int(SR * attack))
    e = np.ones(n)
    e[:a] = np.linspace(0, 1, a)
    e[a:] = (1 - np.linspace(0, 1, n - a)) ** decay_power
    return e


def fade(x, fade_in=0.005, fade_out=0.02):
    x = x.copy()
    i = int(SR * fade_in)
    o = int(SR * fade_out)
    if i:
        x[:i] *= np.linspace(0, 1, i)
    if o:
        x[-o:] *= np.linspace(1, 0, o)
    return x


def make_loopable(x, crossfade=0.08):
    """Crossfade the tail into the head so the loop point is seamless."""
    n = int(SR * crossfade)
    head = x[:n].copy()
    tail = x[-n:].copy()
    ramp = np.linspace(0, 1, n)
    x = x[:-n].copy()
    x[:n] = head * ramp + tail * (1 - ramp)
    return x


def normalize(x, peak=0.9):
    m = np.max(np.abs(x))
    return x if m == 0 else x * (peak / m)


def soft_clip(x, drive=1.5):
    return np.tanh(x * drive) / np.tanh(drive)


def write(name, x, peak=0.9):
    os.makedirs(OUT, exist_ok=True)
    data = (normalize(x, peak) * 32767).astype('<i2')
    path = os.path.join(OUT, f'{name}.wav')
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())
    print(f'{path}: {len(x) / SR:.2f}s')


# ---------------------------------------------------------------------------
# Sounds

def engine_loop():
    """V8-ish idle-to-cruise rumble; pitched up in-game with playbackRate."""
    secs = 1.08
    t = t_axis(secs)
    base = 50.0  # firing frequency
    x = np.zeros_like(t)
    for h, amp in [(1, 1.0), (2, 0.65), (3, 0.4), (4, 0.3), (6, 0.18), (8, 0.1)]:
        x += amp * np.sin(2 * math.pi * base * h * t + h * 0.7)
    # Uneven firing pulses give the burble.
    pulses = 0.55 + 0.45 * np.abs(np.sin(math.pi * base * 0.5 * t)) ** 3
    x *= pulses
    rumble = biquad(noise(secs), 'lowpass', 260) * 1.4
    x = soft_clip(x * 0.5 + rumble * 0.5, 2.2)
    x = biquad(x, 'lowpass', 1400)
    return make_loopable(x, 0.08)


def siren_loop():
    """Two-tone European siren (hi-lo), two full cycles."""
    secs = 2.0
    t = t_axis(secs)
    freq = np.where((t % 1.0) < 0.5, 660.0, 495.0)
    # Smooth the tone changes slightly.
    kernel = np.ones(120) / 120
    freq = np.convolve(freq, kernel, mode='same')
    phase = 2 * math.pi * np.cumsum(freq) / SR
    x = np.sin(phase) + 0.45 * np.sin(2 * phase) + 0.25 * np.sin(3 * phase) + 0.12 * np.sin(5 * phase)
    x = soft_clip(x * 0.6, 1.8)
    x = biquad(x, 'lowpass', 3200)
    return make_loopable(x, 0.03)


def crash():
    secs = 0.9
    t = t_axis(secs)
    n = len(t)
    thump = np.sin(2 * math.pi * (70 - 30 * t) * t) * env_ad(n, 0.002, 5) * 1.4
    crunch = biquad(noise(secs), 'lowpass', 2600) * env_ad(n, 0.001, 4) * 1.2
    metal = np.zeros(n)
    for f, d in [(523, 6), (811, 7), (1187, 8), (1630, 9), (2290, 10)]:
        metal += np.sin(2 * math.pi * f * t + f) * np.exp(-t * d) * 0.22
    glass = biquad(noise(secs), 'highpass', 5000) * np.exp(-t * 7) * 0.35
    # Little debris rattles.
    for k in range(6):
        start = int(SR * (0.08 + 0.09 * k + rng.uniform(0, 0.04)))
        length = int(SR * 0.03)
        if start + length < n:
            hit = biquad(noise(0.03), 'bandpass', rng.uniform(1500, 4000), 3) * np.exp(-np.arange(length) / SR * 120)
            metal[start:start + length] += hit * 0.6 * (1 - k / 7)
    x = soft_clip(thump + crunch + metal + glass, 1.6)
    return fade(x, 0.0005, 0.05)


def skid():
    secs = 0.85
    t = t_axis(secs)
    n = len(t)
    squeal_f = 1750 + 120 * np.sin(2 * math.pi * 13 * t) + 200 * (1 - t / secs)
    phase = 2 * math.pi * np.cumsum(squeal_f) / SR
    squeal = (np.sin(phase) + 0.3 * np.sin(2 * phase)) * 0.5
    hiss = biquad(noise(secs), 'bandpass', 2400, 1.2) * 1.6
    shape = np.minimum(1, t / 0.04) * (1 - t / secs) ** 0.8
    x = (squeal * (0.6 + 0.4 * np.sin(2 * math.pi * 23 * t) ** 2) + hiss) * shape
    return fade(soft_clip(x, 1.4), 0.002, 0.08)


def jump():
    secs = 0.45
    t = t_axis(secs)
    n = len(t)
    whoosh = sweep_filter(noise(secs), 'bandpass', 400, 2600, q=1.6) * 1.8
    shape = np.sin(math.pi * np.minimum(1, t / secs)) ** 1.5
    f = 180 + 520 * (t / secs) ** 1.4
    boing = np.sin(2 * math.pi * np.cumsum(f) / SR) * np.exp(-t * 7) * 0.35
    return fade((whoosh + boing) * shape, 0.003, 0.03)


def swish():
    secs = 0.2
    t = t_axis(secs)
    x = sweep_filter(noise(secs), 'bandpass', 2200, 800, q=1.4) * np.sin(math.pi * t / secs) ** 2
    return fade(x * 1.6, 0.002, 0.02)


def start_rev():
    secs = 1.1
    t = t_axis(secs)
    n = len(t)
    f = 45 + 150 * np.sin(math.pi * np.minimum(1, t / 0.75) / 2) ** 2
    f[t > 0.75] = 195 - 60 * (t[t > 0.75] - 0.75) / 0.35
    phase = 2 * math.pi * np.cumsum(f) / SR
    x = sum(a * np.sin(h * phase) for h, a in [(1, 1), (2, 0.6), (3, 0.35), (4, 0.25)])
    x = soft_clip(x * 0.7 + biquad(noise(secs), 'lowpass', 500) * 0.4, 2.4)
    x = biquad(x, 'lowpass', 1800)
    return fade(x * np.minimum(1, t / 0.05), 0.003, 0.15)


def game_over():
    """Short siren whoop followed by three descending 'busted' notes."""
    whoop_t = t_axis(0.45)
    f = 400 + 500 * np.sin(math.pi * whoop_t / 0.45)
    whoop = np.sin(2 * math.pi * np.cumsum(f) / SR) * np.sin(math.pi * whoop_t / 0.45) * 0.5
    notes = []
    for freq, dur in [(392, 0.22), (330, 0.22), (262, 0.55)]:
        tt = t_axis(dur)
        sq = np.sign(np.sin(2 * math.pi * freq * tt)) * 0.35 + np.sin(2 * math.pi * freq * tt) * 0.5
        notes.append(biquad(sq, 'lowpass', 2200) * env_ad(len(tt), 0.005, 1.6))
    x = np.concatenate([whoop, np.zeros(int(SR * 0.05))] + notes)
    return fade(x, 0.003, 0.08)


def click():
    secs = 0.09
    t = t_axis(secs)
    x = np.sin(2 * math.pi * 1300 * t) * np.exp(-t * 60) + np.sin(2 * math.pi * 2600 * t) * np.exp(-t * 90) * 0.4
    return fade(x, 0.0005, 0.01)


def music_loop():
    """16-bar synthwave chase loop in A minor at 140 BPM (about 27 s)."""
    bpm = 140
    beat = 60 / bpm
    step = beat / 4  # 16th note
    bars = 16
    loop_len = int(SR * beat * 4 * bars)
    # Render two loops back to back so echoes and pad tails wrap around, then keep the second.
    total = loop_len * 2
    mix = {k: np.zeros(total) for k in ('drums', 'bass', 'pad', 'lead')}

    def midi(n):
        return 440.0 * 2 ** ((n - 69) / 12)

    # Am | F | C | G | Am | F | C | E  (root midi notes and chord tones)
    prog = [
        (45, [57, 60, 64]),
        (41, [57, 60, 65]),
        (48, [55, 60, 64]),
        (43, [55, 59, 62]),
        (45, [57, 60, 64]),
        (41, [57, 60, 65]),
        (48, [55, 60, 64]),
        (40, [56, 59, 64]),
    ]

    def add(track, start_s, sig):
        i = int(start_s * SR)
        for rep in (0, loop_len):
            a = i + rep
            if a >= total:
                continue
            seg = sig[: total - a]
            mix[track][a:a + len(seg)] += seg

    def saw(freq, n, detune=0.0):
        t = np.arange(n) / SR
        return 2 * ((t * freq * (1 + detune)) % 1) - 1

    # --- drums -----------------------------------------------------------
    kick_n = int(SR * 0.3)
    kt = np.arange(kick_n) / SR
    kick = np.sin(2 * math.pi * np.cumsum(45 + 90 * np.exp(-kt * 30)) / SR) * np.exp(-kt * 9)
    kick += np.exp(-kt * 300) * 0.4  # click
    snare_n = int(SR * 0.22)
    st = np.arange(snare_n) / SR
    snare = biquad(noise(0.22), 'bandpass', 1900, 0.9) * np.exp(-st * 18) * 2.2
    snare += np.sin(2 * math.pi * 185 * st) * np.exp(-st * 25) * 0.6
    hat_n = int(SR * 0.05)
    ht = np.arange(hat_n) / SR
    hat = biquad(noise(0.05), 'highpass', 7000) * np.exp(-ht * 90)
    open_hat = biquad(noise(0.18), 'highpass', 6500) * np.exp(-np.arange(int(SR * 0.18)) / SR * 22)

    kick_times = []
    for b in range(bars):
        for q in range(4):
            t0 = (b * 4 + q) * beat
            add('drums', t0, kick * 1.0)
            kick_times.append(t0)
            if q in (1, 3):
                add('drums', t0, snare * 0.55)
            for s16 in range(4):
                ts = t0 + s16 * step
                if s16 == 2:
                    add('drums', ts, open_hat * 0.22)
                else:
                    add('drums', ts, hat * (0.28 if s16 % 2 else 0.18))
        # Snare fill at the end of every 4th bar.
        if b % 4 == 3:
            for k in range(4):
                add('drums', (b * 4 + 3) * beat + k * step, snare * (0.3 + 0.1 * k))

    # Sidechain envelope: duck everything melodic on each kick.
    duck = np.ones(total)
    dn = int(SR * beat * 0.9)
    shape = 1 - 0.65 * np.exp(-np.arange(dn) / SR * 9)
    for t0 in kick_times:
        for rep in (0, loop_len):
            a = int(t0 * SR) + rep
            if a < total:
                seg = shape[: total - a]
                duck[a:a + len(seg)] = np.minimum(duck[a:a + len(seg)], seg)

    # --- bass: 16th-note octave pulse --------------------------------------
    note_n = int(SR * step * 0.9)
    env = np.minimum(1, np.arange(note_n) / (SR * 0.004)) * np.exp(-np.arange(note_n) / SR * 14)
    for b in range(bars):
        root = prog[b % 8][0]
        for s16 in range(16):
            n = root + (12 if s16 % 4 == 2 else 0)
            f = midi(n)
            sig = (saw(f, note_n) + saw(f, note_n, 0.006)) * 0.5 * env
            add('bass', (b * 4 * 4 + s16) * step, sig)
    mix['bass'] = biquad(mix['bass'], 'lowpass', 520, 1.1)

    # --- pad: detuned saw chords, one per bar ------------------------------
    bar_s = beat * 4
    pad_n = int(SR * bar_s * 1.15)
    pt = np.arange(pad_n) / SR
    penv = np.minimum(1, pt / 0.25) * np.clip((bar_s * 1.15 - pt) / 0.3, 0, 1)
    for b in range(bars):
        tones = prog[b % 8][1]
        sig = np.zeros(pad_n)
        for n in tones:
            f = midi(n)
            sig += saw(f, pad_n, -0.004) + saw(f, pad_n, 0.004)
        add('pad', b * bar_s, sig * penv * 0.18)
    mix['pad'] = biquad(mix['pad'], 'lowpass', 1500, 0.8)

    # --- lead arpeggio (second half only) with a dotted-8th echo -----------
    arp_n = int(SR * step * 0.8)
    at = np.arange(arp_n) / SR
    aenv = np.minimum(1, at / 0.003) * np.exp(-at * 16)
    pattern = [0, 1, 2, 1, 0, 2, 1, 2]
    for b in range(8, bars):
        tones = prog[b % 8][1]
        for s16 in range(16):
            n = tones[pattern[s16 % 8]] + 12 + (12 if s16 in (6, 14) else 0)
            f = midi(n)
            t_n = np.arange(arp_n) / SR
            sq = np.sign(np.sin(2 * math.pi * f * t_n)) * 0.5 + np.sin(2 * math.pi * f * t_n) * 0.5
            add('lead', (b * 16 + s16) * step, sq * aenv * 0.22)
    lead = biquad(mix['lead'], 'lowpass', 3000)
    delay = int(SR * step * 3)
    echo = np.zeros(total)
    for k, g in enumerate([0.45, 0.25, 0.12]):
        d = delay * (k + 1)
        echo[d:] += lead[:-d] * g
    mix['lead'] = lead + echo

    out = mix['drums'] * 0.9 + (mix['bass'] * 0.9 + mix['pad'] * 0.75 + mix['lead'] * 0.8) * duck
    out = soft_clip(out * 0.8, 1.3)
    return out[loop_len:]


# --- Power-ups, brake and level-up (generated after the music so earlier sounds stay identical).

def tone(freq, secs, bright=0.3):
    t = t_axis(secs)
    ph = 2 * math.pi * freq * t
    return np.sin(ph) + bright * np.sin(2 * ph) + bright * 0.5 * np.sin(3 * ph)


def pickup():
    """Bright rising three-note chime."""
    parts = []
    for freq in (988, 1319, 1976):
        parts.append(tone(freq, 0.09, 0.25) * env_ad(int(SR * 0.09), 0.002, 1.2))
    tail = tone(1976, 0.25, 0.2) * env_ad(int(SR * 0.25), 0.002, 2.5) * 0.6
    return fade(np.concatenate(parts + [tail]) * 0.6, 0.001, 0.03)


def nitro():
    """Turbo whoosh with a rising roar."""
    secs = 1.0
    t = t_axis(secs)
    whoosh = sweep_filter(noise(secs), 'bandpass', 300, 3500, q=1.2) * 1.6
    f = 70 + 160 * (t / secs) ** 0.7
    phase = 2 * math.pi * np.cumsum(f) / SR
    roar = sum(a * np.sin(h * phase) for h, a in [(1, 1), (2, 0.7), (3, 0.4)])
    roar = biquad(soft_clip(roar * 0.8, 2.5), 'lowpass', 1600) * 0.7
    shape = np.minimum(1, t / 0.04) * (1 - t / secs) ** 1.2
    return fade((whoosh + roar) * shape, 0.002, 0.08)


def shield_up():
    """Shimmering upward sweep."""
    secs = 0.6
    t = t_axis(secs)
    f = 500 + 900 * (t / secs) ** 0.6
    phase = 2 * math.pi * np.cumsum(f) / SR
    x = np.sin(phase) * (0.6 + 0.4 * np.sin(2 * math.pi * 18 * t)) + 0.35 * np.sin(1.5 * phase)
    return fade(x * np.sin(math.pi * t / secs) ** 0.8 * 0.7, 0.003, 0.05)


def shield_break():
    """Glassy burst: bright noise plus detuned bells."""
    secs = 0.7
    t = t_axis(secs)
    burst = biquad(noise(secs), 'highpass', 2500) * np.exp(-t * 14) * 1.2
    bells = sum(np.sin(2 * math.pi * f * t) * np.exp(-t * d) for f, d in [(1760, 6), (2349, 8), (3136, 10)])
    thump = np.sin(2 * math.pi * 90 * t) * np.exp(-t * 18)
    return fade(burst + bells * 0.35 + thump * 0.8, 0.001, 0.05)


def level_up():
    """Short four-note fanfare."""
    parts = []
    for freq, dur in [(523, 0.1), (659, 0.1), (784, 0.1), (1047, 0.38)]:
        tt = t_axis(dur)
        sq = np.sign(np.sin(2 * math.pi * freq * tt)) * 0.3 + np.sin(2 * math.pi * freq * tt) * 0.6
        parts.append(biquad(sq, 'lowpass', 3000) * env_ad(len(tt), 0.004, 1.3))
    return fade(np.concatenate(parts), 0.002, 0.06)


def brake():
    """Short low tyre squeal."""
    secs = 0.45
    t = t_axis(secs)
    f = 900 - 250 * t / secs
    phase = 2 * math.pi * np.cumsum(f) / SR
    squeal = (np.sin(phase) + 0.25 * np.sin(2 * phase)) * 0.45
    hiss = biquad(noise(secs), 'bandpass', 1800, 1.4) * 1.2
    shape = np.minimum(1, t / 0.03) * (1 - t / secs) ** 1.2
    return fade(soft_clip((squeal + hiss) * shape, 1.3), 0.002, 0.05)



def coin():
    """Classic two-tone coin ding."""
    a = tone(1568, 0.06, 0.15) * env_ad(int(SR * 0.06), 0.001, 1.0)
    b = tone(2093, 0.22, 0.15) * env_ad(int(SR * 0.22), 0.001, 2.2)
    return fade(np.concatenate([a, b]) * 0.6, 0.001, 0.02)


if __name__ == '__main__':
    write('engine', engine_loop(), 0.85)
    write('siren', siren_loop(), 0.8)
    write('crash', crash(), 0.95)
    write('skid', skid(), 0.85)
    write('jump', jump(), 0.8)
    write('swish', swish(), 0.7)
    write('start', start_rev(), 0.85)
    write('gameover', game_over(), 0.85)
    write('click', click(), 0.7)
    write('music', music_loop(), 0.8)
    write('pickup', pickup(), 0.7)
    write('nitro', nitro(), 0.85)
    write('shield', shield_up(), 0.7)
    write('shieldbreak', shield_break(), 0.85)
    write('levelup', level_up(), 0.75)
    write('brake', brake(), 0.75)
    write('coin', coin(), 0.6)
