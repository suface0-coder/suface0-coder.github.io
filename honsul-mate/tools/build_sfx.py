#!/usr/bin/env python3
"""짠! 오늘의 혼술 — 효과음 빌드 (실제 녹음 CC0/로열티프리 소스).

합성음 대신 실제 녹음된 무료 효과음을 내려받아 다듬어 assets/sfx/*.mp3 로 만든다.
  · Mixkit (Envato) — Mixkit Sound Effects Free License (상업적 이용·앱/게임 포함, 출처 표기 불필요)
  · Freesound — Creative Commons 0 (퍼블릭 도메인)

원본 파일은 저장소에 넣지 않는다(각 라이선스의 '원본 재배포 금지' 조건).
이 스크립트가 배포용으로 다듬은 결과물만 assets/sfx/ 에 들어간다.

사용법
  python3 tools/build_sfx.py            # 없는 파일만 만든다
  python3 tools/build_sfx.py --force    # 전부 다시 만든다
필요: ffmpeg / ffprobe
"""
import argparse
import os
import subprocess
import sys
import tempfile
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, 'assets', 'sfx')

MIXKIT = 'https://assets.mixkit.co/active_storage/sfx/%s/%s-preview.mp3'

# key: (파일명, 출처, 원본 URL, 라이선스, 트림 시작, 길이(초), 페이드인, 페이드아웃, 피크 목표(dBFS), 비트레이트, 모노)
TRACKS = {
    'clink': {
        'file': 'clink.mp3',
        'title': 'Wine glass clink',
        'source': 'Mixkit',
        'page': 'https://mixkit.co/free-sound-effects/clink/',
        'url': MIXKIT % ('2936', '2936'),
        'license': 'Mixkit Sound Effects Free License',
        'start': 0.0, 'dur': 0.95, 'fade_in': 0.005, 'fade_out': 0.30, 'peak_db': -1.5, 'bitrate': '96k',
    },
    'pour': {
        'file': 'pour.mp3',
        'title': 'beerpour.wav (j1987)',
        'source': 'Freesound',
        'page': 'https://freesound.org/people/j1987/sounds/123003/',
        'url': 'https://cdn.freesound.org/previews/123/123003_367313-hq.mp3',
        'license': 'CC0 1.0 (Public Domain)',
        'start': 0.10, 'dur': 3.30, 'fade_in': 0.02, 'fade_out': 0.40, 'peak_db': -2.0, 'bitrate': '96k',
    },
    'ice': {
        'file': 'ice.mp3',
        'title': 'Dropping ice into a glass',
        'source': 'Mixkit',
        'page': 'https://mixkit.co/free-sound-effects/ice/',
        'url': MIXKIT % ('2834', '2834'),
        'license': 'Mixkit Sound Effects Free License',
        'start': 0.02, 'dur': 1.70, 'fade_in': 0.005, 'fade_out': 0.30, 'peak_db': -2.0, 'bitrate': '96k',
    },
    'pop': {
        'file': 'pop.mp3',
        'title': 'Bubble pop up alert notification',
        'source': 'Mixkit',
        'page': 'https://mixkit.co/free-sound-effects/pop/',
        'url': MIXKIT % ('2357', '2357'),
        'license': 'Mixkit Sound Effects Free License',
        'start': 0.0, 'dur': 0.26, 'fade_in': 0.003, 'fade_out': 0.07, 'peak_db': -3.0, 'bitrate': '96k',
    },
    'ambience': {
        'file': 'ambience.mp3',
        'title': 'Restaurant crowd talking ambience',
        'source': 'Mixkit',
        'page': 'https://mixkit.co/free-sound-effects/crowd/',
        'url': MIXKIT % ('444', '444'),
        'license': 'Mixkit Sound Effects Free License',
        'start': 0.0, 'dur': 45.0, 'fade_in': 0.02, 'fade_out': 0.02, 'peak_db': -6.0, 'bitrate': '48k',
    },
}


def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True)


def download(url, path):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req) as r, open(path, 'wb') as f:
        f.write(r.read())


def peak_db(path):
    """파일의 최대 피크(dBFS)를 구한다."""
    r = run(['ffmpeg', '-v', 'info', '-i', path, '-af', 'volumedetect', '-f', 'null', '-'])
    for line in r.stderr.splitlines():
        if 'max_volume:' in line:
            return float(line.split('max_volume:')[1].split('dB')[0].strip())
    return 0.0


def build(key, spec, force):
    out = os.path.join(OUT_DIR, spec['file'])
    if os.path.exists(out) and not force:
        print('  skip %s (이미 있음)' % spec['file'])
        return out
    with tempfile.TemporaryDirectory() as tmp:
        src = os.path.join(tmp, 'src.mp3')
        download(spec['url'], src)
        base = os.path.join(tmp, 'trim.wav')
        run(['ffmpeg', '-y', '-v', 'error',
             '-ss', str(spec['start']), '-t', str(spec['dur']), '-i', src,
             '-ac', '1', '-ar', '44100', base])
        gain = spec['peak_db'] - peak_db(base)
        filters = []
        if spec['fade_in']:
            filters.append('afade=t=in:st=0:d=%s' % spec['fade_in'])
        if spec['fade_out']:
            filters.append('afade=t=out:st=%s:d=%s' % (round(spec['dur'] - spec['fade_out'], 3), spec['fade_out']))
        filters.append('volume=%.2fdB' % gain)
        os.makedirs(OUT_DIR, exist_ok=True)
        r = run(['ffmpeg', '-y', '-v', 'error', '-i', base,
                 '-af', ','.join(filters), '-codec:a', 'libmp3lame',
                 '-b:a', spec['bitrate'], '-ac', '1', out])
        if r.returncode != 0:
            print(r.stderr, file=sys.stderr)
            raise SystemExit('ffmpeg 실패: %s' % spec['file'])
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--force', action='store_true')
    ap.parse_args_ = ap.parse_args()
    force = ap.parse_args_.force

    os.makedirs(OUT_DIR, exist_ok=True)
    print('효과음 빌드 → %s' % os.path.relpath(OUT_DIR, ROOT))
    for key, spec in TRACKS.items():
        print('- %s: %s (%s)' % (key, spec['title'], spec['source']))
        out = build(key, spec, force)
        size = os.path.getsize(out) / 1024.0
        print('  → %s  %.1f KB  peak %.1f dBFS' % (spec['file'], size, peak_db(out)))


if __name__ == '__main__':
    main()
