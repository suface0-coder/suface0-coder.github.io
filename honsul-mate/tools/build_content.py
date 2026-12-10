#!/usr/bin/env python3
"""짠! 오늘의 혼술 — 콘텐츠/음성 빌드.

content/talk.json (원본 대사) 하나에서 두 가지를 만든다.
  1) js/content.js  — 앱이 읽는 대사 데이터 (window.APP_CONTENT)
  2) assets/voice/*.mp3 + js/voice-map.js — 캐릭터별 TTS 음성과 그 색인

edge-tts(마이크로소프트 신경망 음성)를 빌드 시점에 한 번만 돌려 정적 mp3로
넣기 때문에 앱 실행 중에는 유료 API도, 서버도 필요 없다. (유지비 0원)

사용법
  python3 tools/build_content.py             # 없는 음성만 새로 만든다
  python3 tools/build_content.py --force     # 전부 다시 만든다
  python3 tools/build_content.py --text-only # 음성 없이 content.js만
"""
import argparse
import asyncio
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'content', 'talk.json')
OUT_JS = os.path.join(ROOT, 'js', 'content.js')
VOICE_MAP_JS = os.path.join(ROOT, 'js', 'voice-map.js')
VOICE_DIR = os.path.join(ROOT, 'assets', 'voice')


def collect(buddy_id, buddy, voice_cfg, out):
    """(key, text, voice_cfg) 목록을 만든다. key는 앱이 부르는 이름."""
    def add(key, text):
        text = (text or '').strip()
        if text:
            out.append((key, text, voice_cfg))

    for i, t in enumerate(buddy.get('greet', [])):
        add('greet-%s-%d' % (buddy_id, i), t)
    for i, t in enumerate(buddy.get('idle', [])):
        add('idle-%s-%d' % (buddy_id, i), t)
    for i, t in enumerate(buddy.get('clink', [])):
        add('clink-%s-%d' % (buddy_id, i), t)
    for mood, t in (buddy.get('mood') or {}).items():
        add('mood-%s-%s' % (buddy_id, mood), t)
    for mood, talk in (buddy.get('talk') or {}).items():
        for ti, turn in enumerate(talk.get('turns', []), start=1):
            add('t%d-%s-%s' % (ti, buddy_id, mood), turn.get('prompt'))
            for ci, ch in enumerate(turn.get('choices', [])):
                add('t%d%s-%s-%s' % (ti, 'abc'[ci], buddy_id, mood), ch.get('reply'))
        add('end-%s-%s' % (buddy_id, mood), talk.get('end'))
    cards = buddy.get('cards') or {}
    for i, c in enumerate(cards.get('toast', [])):
        add('toast-%s-%d' % (buddy_id, i), c.get('text'))
    for i, c in enumerate(cards.get('story', [])):
        add('story-%s-%d' % (buddy_id, i), c.get('text'))
    for drink, t in (cards.get('anju') or {}).items():
        add('anju-%s-%s' % (buddy_id, drink), t)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--force', action='store_true')
    ap.add_argument('--text-only', action='store_true')
    args = ap.parse_args()

    with open(SRC, encoding='utf-8') as f:
        data = json.load(f)

    lines = []
    for bid, b in data['buddies'].items():
        collect(bid, b, data['voices'][bid], lines)

    # 1) content.js
    with open(OUT_JS, 'w', encoding='utf-8') as f:
        f.write('/* 자동 생성 파일 — content/talk.json을 고치고 tools/build_content.py를 실행하세요. */\n')
        f.write('window.APP_CONTENT = ' + json.dumps(data['buddies'], ensure_ascii=False, indent=2) + ';\n')
    print('content.js: %d buddies, %d lines' % (len(data['buddies']), len(lines)))

    if args.text_only:
        return

    os.makedirs(VOICE_DIR, exist_ok=True)
    vmap = {}
    todo = []
    for key, text, cfg in lines:
        rel = 'assets/voice/%s.mp3' % key
        vmap[key] = rel
        path = os.path.join(ROOT, rel)
        if args.force or not os.path.exists(path) or os.path.getsize(path) < 800:
            todo.append((key, text, cfg))

    with open(VOICE_MAP_JS, 'w', encoding='utf-8') as f:
        f.write('/* 자동 생성 파일 — tools/build_content.py */\n')
        f.write('window.VOICE_MAP = ')
        f.write(json.dumps(vmap, ensure_ascii=False, separators=(',', ':')))
        f.write(';\n')

    print('voice: %d lines, %d to synthesize' % (len(lines), len(todo)))
    if not todo:
        return

    try:
        import edge_tts
    except ImportError:
        print('edge-tts가 없습니다. pip3 install edge-tts 후 다시 실행하세요.', file=sys.stderr)
        sys.exit(2)

    def postprocess(path):
        """TTS가 문장 사이에 넣는 긴 침묵을 잘라 대화 호흡을 빠르게 한다."""
        tmp = path + '.trim.mp3'
        af = ("silenceremove=start_periods=1:start_duration=0.03:start_threshold=-45dB:"
              "stop_periods=-1:stop_duration=0.4:stop_threshold=-45dB:stop_silence=0.08,"
              "afade=t=in:st=0:d=0.012,areverse,afade=t=in:st=0:d=0.04,areverse")
        rc = os.system('ffmpeg -y -v error -i "%s" -af "%s" -codec:a libmp3lame -b:a 48k "%s"'
                       % (path, af, tmp))
        if rc == 0 and os.path.exists(tmp) and os.path.getsize(tmp) > 600:
            os.replace(tmp, path)
        elif os.path.exists(tmp):
            os.remove(tmp)

    async def synth(key, text, cfg, path, sem):
        async with sem:
            for attempt in range(3):
                try:
                    c = edge_tts.Communicate(
                        text, cfg['voice'],
                        rate=cfg.get('rate', '+0%'),
                        pitch=cfg.get('pitch', '+0Hz'),
                        volume=cfg.get('volume', '+0%'),
                    )
                    await c.save(path)
                    if os.path.getsize(path) > 800:
                        postprocess(path)
                        return True
                except Exception as e:  # noqa: BLE001
                    print('  retry %s (%s)' % (key, e), file=sys.stderr)
                    await asyncio.sleep(1.5 * (attempt + 1))
            return False

    async def run():
        sem = asyncio.Semaphore(4)
        ok = 0
        for i in range(0, len(todo), 24):
            chunk = todo[i:i + 24]
            res = await asyncio.gather(*[synth(k, t, c, os.path.join(ROOT, 'assets/voice/%s.mp3' % k), sem)
                                         for k, t, c in chunk])
            ok += sum(1 for r in res if r)
            print('  ... %d / %d' % (ok, len(todo)))
        return ok

    done = asyncio.run(run())
    print('synthesized %d / %d' % (done, len(todo)))


if __name__ == '__main__':
    main()
