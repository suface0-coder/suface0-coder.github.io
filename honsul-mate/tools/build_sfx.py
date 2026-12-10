#!/usr/bin/env python3
"""짠! 오늘의 혼술 — 효과음 합성 (외부 라이선스 없이 직접 만든 소리).

assets/sfx/clink.mp3 : 유리잔 두 개가 부딪히는 맑은 소리(배음 + 짧은 노이즈 + 잔향)
assets/sfx/pour.mp3  : 술이 잔에 따라지는 소리(거품 + 액체 흐름)
assets/sfx/ice.mp3   : 얼음 부딪히는 톡톡 소리(하이볼/위스키용)

사용법: python3 tools/build_sfx.py
"""
import os
import wave

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'sfx')
SR = 44100


def env(n, attack, decay, sr=SR):
    t = np.arange(n) / sr
    a = np.clip(t / max(attack, 1e-6), 0, 1)
    d = np.exp(-t / max(decay, 1e-6))
    return a * d


def glass_hit(f0, dur=1.1, amp=1.0, bright=1.0):
    """유리잔 한 번 맞은 소리: 비조화 배음 + 초기 노이즈 + 몸통 울림."""
    n = int(SR * dur)
    t = np.arange(n) / SR
    out = np.zeros(n)
    # 유리 고유진동(비조화) — 실제 유리잔 배음비
    ratios = [1.0, 2.31, 4.25, 6.63, 9.38, 12.9]
    amps = [1.0, 0.62, 0.4, 0.24, 0.14, 0.08]
    decays = [0.55, 0.36, 0.24, 0.16, 0.11, 0.08]
    for r, a, d in zip(ratios, amps, decays):
        f = f0 * r * (1 + np.random.uniform(-0.004, 0.004))
        if f > 16000:
            continue
        # 아주 살짝의 비브라토/디튠으로 유리 특유의 '쨍'한 느낌
        ph = 2 * np.pi * f * t
        out += a * np.sin(ph) * env(n, 0.0018, d)
    # 잔 몸통의 낮은 울림
    out += 0.28 * np.sin(2 * np.pi * 420 * t) * env(n, 0.002, 0.09)
    # 부딪히는 순간의 마찰 노이즈
    tn = int(SR * 0.012)
    noise = np.random.uniform(-1, 1, tn)
    noise = np.diff(np.concatenate([[0], noise]))  # 살짝 밝게
    out[:tn] += 0.35 * bright * noise * np.hanning(tn)
    # 하이패스를 살짝 걸어 탁함 제거
    out = np.append(out[0], out[1:] - 0.35 * out[:-1])
    return out * amp


def room_ir(dur=0.75, predelay=0.012):
    """작은 방/포차 느낌의 짧은 잔향 임펄스."""
    n = int(SR * dur)
    t = np.arange(n) / SR
    ir = np.random.randn(n) * np.exp(-t / 0.16)
    ir = np.append(np.zeros(int(SR * predelay)), ir)[:n]
    # 저역 위주로 부드럽게 (원폴 저역통과)
    b = 0.55
    for i in range(1, n):
        ir[i] = (1 - b) * ir[i] + b * ir[i - 1]
    ir /= np.max(np.abs(ir)) + 1e-9
    return ir


def convolve(x, ir):
    n = len(x) + len(ir) - 1
    nfft = 1 << (n - 1).bit_length()
    y = np.fft.irfft(np.fft.rfft(x, nfft) * np.fft.rfft(ir, nfft), nfft)[:n]
    return y


def to_stereo(x, width=0.5, sr=SR):
    """짧은 지연으로 좌우 폭을 만든다 (유리 울림은 넓게 퍼진다)."""
    d = int(sr * 0.004 * width)
    l = x.copy()
    r = np.concatenate([np.zeros(d), x[:len(x) - d]]) * 0.92
    return np.stack([l, r], axis=1)


def normalize(x, peak_db=-1.2, target_rms_db=-17.0):
    x = x / (np.max(np.abs(x)) + 1e-9)
    peak = 10 ** (peak_db / 20)
    x = x * peak
    rms = np.sqrt(np.mean(x ** 2))
    if rms > 0:
        want = 10 ** (target_rms_db / 20)
        if want < rms:
            x = x / rms * want
    x = x / (np.max(np.abs(x)) + 1e-9) * peak
    return x


def make_clink(path):
    # 잔 두 개가 조금 시차를 두고 부딪힌다
    f0a = np.random.uniform(2280, 2380)
    f0b = f0a * np.random.uniform(1.11, 1.19)
    a = glass_hit(f0a, dur=1.15, amp=1.0)
    b = glass_hit(f0b, dur=1.0, amp=0.72)
    n = int(SR * 1.35)
    mix = np.zeros(n)
    mix[:len(a)] += a
    off = int(SR * 0.028)
    mix[off:off + len(b)] += b
    # 아주 짧은 재울림
    off2 = int(SR * 0.16)
    c = glass_hit(f0a * 1.02, dur=0.6, amp=0.12)
    mix[off2:off2 + len(c)] += c
    wet = convolve(mix, room_ir())[:n]
    mix = mix + 0.22 * wet
    stereo = to_stereo(mix, 0.9)
    return write_mp3(stereo, path)


def smooth_random(n, hop=200, lo=0.25, hi=1.0):
    """느릿하게 흔들리는 포락선(난류 느낌)."""
    k = max(2, n // hop)
    pts = np.random.uniform(lo, hi, k)
    xp = np.linspace(0, n - 1, k)
    env = np.interp(np.arange(n), xp, pts)
    # 한 번 더 부드럽게
    kernel = np.ones(hop) / hop
    return np.convolve(env, kernel, mode='same')


def make_pour(path):
    """술이 따라지는 소리 — 대역 여과된 흐름 + 거품 + '글렁' + 잔에 닿는 마무리."""
    from scipy import signal as sg

    dur = 1.9
    n = int(SR * dur)
    t = np.arange(n) / SR
    noise = np.random.randn(n)

    # 1) 액체 흐름: 350~3200Hz 대역 + 700Hz 부근 공명
    b, a = sg.butter(2, [350 / (SR / 2), 3400 / (SR / 2)], btype='band')
    flow = sg.lfilter(b, a, noise)
    bb, ba = sg.iirpeak(760 / (SR / 2), Q=2.2)
    body = sg.lfilter(bb, ba, noise * 0.5)
    flow = flow + 0.35 * body
    flow /= np.max(np.abs(flow)) + 1e-9

    # 2) 흐름의 세기 변화(난류)
    flow *= smooth_random(n, hop=int(SR * 0.06), lo=0.35, hi=1.0)

    # 3) 거품: 불규칙한 짧은 공명
    bubbles = np.zeros(n)
    pos = int(SR * 0.05)
    while pos < n - 2000:
        L = int(SR * np.random.uniform(0.008, 0.022))
        f = np.random.uniform(800, 2400)
        tt = np.arange(L) / SR
        bubbles[pos:pos + L] += (0.4 + 0.6 * np.random.rand()) * np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.005)
        pos += int(SR * np.random.uniform(0.03, 0.11))
    bubbles = sg.lfilter(*sg.butter(1, 3000 / (SR / 2), btype='low'), bubbles) * 0.28

    # 4) '글렁' — 병에서 잔으로 넘어갈 때의 낮은 맥동
    glugs = np.zeros(n)
    pos = int(SR * 0.18)
    while pos < n - int(SR * 0.12):
        L = int(SR * np.random.uniform(0.05, 0.09))
        f0 = np.random.uniform(150, 210)
        f1 = f0 * np.random.uniform(1.25, 1.6)
        tt = np.arange(L) / SR
        f = np.linspace(f0, f1, L)
        glugs[pos:pos + L] += np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.035) * np.random.uniform(0.4, 0.8)
        pos += int(SR * np.random.uniform(0.18, 0.32))
    glugs *= 0.5

    # 5) 시작의 물줄기 부딪힘 + 잔에 닿는 마무리
    hit = np.zeros(n)
    L = int(SR * 0.06)
    tt = np.arange(L) / SR
    hit[:L] = np.random.randn(L) * np.exp(-tt / 0.012) * 0.5
    hit[:L] = sg.lfilter(*sg.butter(2, 900 / (SR / 2), btype='high'), hit[:L])
    endL = int(SR * 0.06)
    tt2 = np.arange(endL) / SR
    hit[n - endL:] += 0.22 * np.sin(2 * np.pi * 520 * tt2) * np.exp(-tt2 / 0.018)

    fade = np.clip(t / 0.05, 0, 1) * np.clip((dur - t) / 0.45, 0, 1)
    mix = (flow * 0.95 + bubbles + glugs + hit) * fade
    mix += 0.10 * convolve(mix, room_ir(0.5))[:n]
    stereo = to_stereo(mix, 0.7)
    return write_mp3(stereo, path)


def make_ice(path):
    n = int(SR * 0.7)
    mix = np.zeros(n)
    for i in range(5):
        f = np.random.uniform(2600, 5200)
        L = int(SR * 0.09)
        tt = np.arange(L) / SR
        s = np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.012) * np.random.uniform(0.3, 1.0)
        s += np.random.randn(L) * np.exp(-tt / 0.004) * 0.4
        off = int(SR * (0.01 + i * np.random.uniform(0.035, 0.07)))
        if off + L < n:
            mix[off:off + L] += s
    mix = mix + 0.15 * convolve(mix, room_ir(0.4))[:n]
    stereo = to_stereo(mix, 0.8)
    return write_mp3(stereo, path)


def write_mp3(stereo, path):
    x = normalize(stereo, peak_db=-1.5, target_rms_db=-16.0)
    pcm = np.clip(x, -1, 1)
    pcm16 = (pcm * 32767).astype('<i2')
    tmp = path.replace('.mp3', '.wav')
    with wave.open(tmp, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm16.tobytes())
    os.system('ffmpeg -y -loglevel error -i "%s" -codec:a libmp3lame -b:a 128k "%s"' % (tmp, path))
    os.remove(tmp)
    return path


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, fn in (('clink', make_clink), ('pour', make_pour), ('ice', make_ice)):
        p = fn(os.path.join(OUT, name + '.mp3'))
        print(p, os.path.getsize(p), 'bytes')
