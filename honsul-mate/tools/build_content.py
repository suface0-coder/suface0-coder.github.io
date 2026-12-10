#!/usr/bin/env python3
"""짠! 오늘의 혼술 — 콘텐츠 빌드.

content/talk.json (원본 대사) 하나에서 js/content.js 를 만든다.
v1.3.0부터 AI TTS 음성은 쓰지 않는다(어색한 합성 목소리 제거).
대사는 말풍선 텍스트로만 나가고, 소리는 assets/sfx 의 실제 녹음 효과음이 맡는다.

사용법
  python3 tools/build_content.py
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'content', 'talk.json')
OUT_JS = os.path.join(ROOT, 'js', 'content.js')


def main():
    with open(SRC, encoding='utf-8') as f:
        data = json.load(f)

    lines = 0
    for b in data['buddies'].values():
        lines += len(b.get('greet', [])) + len(b.get('idle', [])) + len(b.get('clink', []))
        for ml in (b.get('mood') or {}).values():
            lines += len(ml) if isinstance(ml, list) else 1
        for sets in (b.get('talk') or {}).values():
            if isinstance(sets, dict):
                sets = [sets]
            for talk in sets:
                lines += len(talk.get('turns', [])) + 1
                for t in talk.get('turns', []):
                    lines += len(t.get('choices', []))
        cards = b.get('cards') or {}
        lines += len(cards.get('toast', [])) + len(cards.get('story', [])) + len(cards.get('anju') or {})

    with open(OUT_JS, 'w', encoding='utf-8') as f:
        f.write('/* 자동 생성 파일 — content/talk.json을 고치고 tools/build_content.py를 실행하세요. */\n')
        f.write('window.APP_CONTENT = ' + json.dumps(data['buddies'], ensure_ascii=False, indent=2) + ';\n')
    print('content.js: %d buddies, %d lines' % (len(data['buddies']), lines))


if __name__ == '__main__':
    main()
