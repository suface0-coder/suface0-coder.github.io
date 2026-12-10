#!/usr/bin/env python3
"""style.css를 따뜻한 포차 크림·앰버 톤으로 바꾸는 1회성 패치.

다크(네온) 팔레트의 하드코딩 색을 크림/앰버 팔레트로 치환한다.
치환 규칙은 (old, new, 최소 등장 횟수) 이며, 한 번 실행하면 끝이다.
"""
import io
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATH = os.path.join(ROOT, 'css', 'style.css')

RULES = [
    # ── 팔레트 변수 ────────────────────────────────────────
    (""":root {
  --bg: #08050d;
  --bg-2: #100a1a;
  --card: rgba(255, 255, 255, 0.045);
  --card-2: rgba(255, 255, 255, 0.075);
  --line: rgba(255, 255, 255, 0.09);
  --line-2: rgba(255, 255, 255, 0.16);
  --txt: #f5effc;
  --dim: #a292b6;
  --dim-2: #7b6b90;
  --neon: #ff3d81;
  --neon-2: #8b5cf6;
  --amber: #ffc247;
  --mint: #3ee6b0;
  --danger: #ff5d6c;
  --radius: 18px;
  --radius-sm: 12px;
  --tap: 44px;
}""",
     """:root {
  --bg: #FAF3E6;
  --bg-2: #F4E9D5;
  --card: #FFFDF8;
  --card-2: #FFF8EA;
  --line: rgba(180, 110, 30, 0.18);
  --line-2: rgba(180, 110, 30, 0.3);
  --txt: #2C1A0E;
  --dim: #7A5B3C;
  --dim-2: #9A7B5A;
  --neon: #D97706;
  --neon-2: #F59E0B;
  --amber: #B45309;
  --mint: #0F8A5F;
  --danger: #B91C1C;
  --radius: 18px;
  --radius-sm: 12px;
  --tap: 44px;
}""", 1),

    # ── 앱 프레임 / 배경 ────────────────────────────────────
    ("html, body {\n  margin: 0;\n  padding: 0;\n  height: 100%;\n  background: #05030a;\n}",
     "html, body {\n  margin: 0;\n  padding: 0;\n  height: 100%;\n  background: #F4E9D5;\n}", 1),
    ("""  background:
    radial-gradient(120% 70% at 50% -10%, #2a0f33 0%, rgba(8, 5, 13, 0) 60%),
    linear-gradient(180deg, #0d0616 0%, #08050d 45%, #06040a 100%);""",
     """  background:
    radial-gradient(120% 70% at 50% -10%, #FBE3B9 0%, rgba(250, 243, 230, 0) 62%),
    linear-gradient(180deg, #FAF3E6 0%, #F7EDDC 48%, #F1E3CC 100%);""", 1),
    ("  background: radial-gradient(circle, rgba(255, 61, 129, 0.55), transparent 70%);",
     "  background: radial-gradient(circle, rgba(245, 158, 11, 0.42), transparent 70%);", 1),
    ("  background: radial-gradient(circle, rgba(139, 92, 246, 0.5), transparent 70%);",
     "  background: radial-gradient(circle, rgba(217, 119, 6, 0.24), transparent 70%);", 1),

    # ── 텍스트 / 브랜드 ────────────────────────────────────
    ("  background: linear-gradient(92deg, #fff 10%, #ffd0e2 55%, #c9a6ff 100%);",
     "  background: linear-gradient(92deg, #2C1A0E 5%, #8A4B10 55%, #B45309 100%);", 1),
    ("  background: linear-gradient(92deg, #fff 5%, #ffd0e2 55%, #c9a6ff 100%);",
     "  background: linear-gradient(92deg, #2C1A0E 5%, #8A4B10 55%, #B45309 100%);", 1),

    # ── 핵심 CTA: 짠! 건배하기 ─────────────────────────────
    ("  background: linear-gradient(135deg, #ff2f74 0%, #d92a8a 45%, #7c3aed 100%);",
     "  background: linear-gradient(135deg, #F59E0B 0%, #E07B12 48%, #B45309 100%);", 1),
    ("    0 18px 40px -18px rgba(255, 47, 116, 0.95),\n    inset 0 1px 0 rgba(255, 255, 255, 0.35);",
     "    0 18px 36px -16px rgba(180, 83, 9, 0.6),\n    inset 0 1px 0 rgba(255, 255, 255, 0.5);", 1),
    ("  background: linear-gradient(100deg, transparent 35%, rgba(255, 255, 255, 0.45) 50%, transparent 65%);",
     "  background: linear-gradient(100deg, transparent 35%, rgba(255, 250, 235, 0.55) 50%, transparent 65%);", 1),
    (".clink-btn:active { transform: scale(0.975); box-shadow: 0 8px 22px -14px rgba(255, 47, 116, 1); }",
     ".clink-btn:active { transform: scale(0.975); box-shadow: 0 8px 22px -14px rgba(180, 83, 9, 0.9); }", 1),
    ("  background: linear-gradient(135deg, rgba(255, 61, 129, 0.9), rgba(139, 92, 246, 0.9));",
     "  background: linear-gradient(135deg, rgba(217, 119, 6, 0.95), rgba(146, 64, 14, 0.95));", 1),
    ("  background: linear-gradient(135deg, #ff2f74, #7c3aed);",
     "  background: linear-gradient(135deg, #F59E0B, #B45309);", 1),
    ("  background: linear-gradient(150deg, #ff2f74, #8b5cf6);",
     "  background: linear-gradient(150deg, #F59E0B, #B45309);", 1),
    ("background: linear-gradient(90deg, #ffc247, #ff3d81);",
     "  background: linear-gradient(90deg, #FCD34D, #D97706);", 1),
    ("  background: linear-gradient(90deg, #3ee6b0, #ffc247 55%, #ff5d6c);",
     "  background: linear-gradient(90deg, #12805C, #D97706 55%, #B91C1C);", 1),
    ("background: linear-gradient(90deg, #ff3d81, #ff7aa8);",
     "  background: linear-gradient(90deg, #D97706, #F3B35B);", 1),

    # ── 어두운 표면(캐릭터 무대 / 말풍선 / 모달) ────────────
    ("  background: #0b0612;\n  isolation: isolate;",
     "  background: #2C1A0E;\n  isolation: isolate;", 1),
    ("  background: linear-gradient(170deg, #1a1026, #120b1c);",
     "  background: linear-gradient(170deg, #FFFDF8, #FBF1DE);", 1),
    ("  border: 1px solid rgba(255, 255, 255, 0.16);\n  background: #120a1c;",
     "  border: 1px solid rgba(180, 110, 30, 0.22);\n  background: #2C1A0E;", 1),
    (".wheel-hub { fill: #0d0716; stroke: rgba(255, 255, 255, 0.2); stroke-width: 1.5; }",
     ".wheel-hub { fill: #FFFDF8; stroke: rgba(180, 110, 30, 0.3); stroke-width: 1.5; }", 1),
    ("  box-shadow: 0 0 0 5px rgba(13, 7, 22, 0.9), 0 10px 26px -10px rgba(255, 61, 129, 0.95);",
     "  box-shadow: 0 0 0 5px #FAF3E6, 0 10px 26px -10px rgba(180, 83, 9, 0.7);", 1),
    ("  filter: drop-shadow(0 16px 30px rgba(0, 0, 0, 0.65));",
     "  filter: drop-shadow(0 14px 26px rgba(120, 90, 60, 0.28));", 1),

    # ── 짠! 이펙트 ─────────────────────────────────────────
    ("  color: #fff;\n  text-shadow: 0 0 18px rgba(255, 194, 71, 0.9), 0 0 42px rgba(255, 61, 129, 0.8);",
     "  color: #7A3E08;\n  text-shadow: 0 0 18px rgba(252, 211, 77, 0.95), 0 2px 26px rgba(255, 255, 255, 0.9);", 1),
    ("  border: 2px solid rgba(255, 226, 150, 0.9);",
     "  border: 2px solid rgba(217, 119, 6, 0.75);", 1),

    # ── 구분선 / 그림자 톤 ─────────────────────────────────
    (".bar-card {\n  position: relative;\n  padding: 13px 13px 11px;\n  border-radius: 16px;\n  background: linear-gradient(158deg, rgba(255, 255, 255, 0.078), rgba(255, 255, 255, 0.028));\n  border: 1px solid var(--line);\n  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.22);\n}",
     ".bar-card {\n  position: relative;\n  padding: 13px 13px 11px;\n  border-radius: 16px;\n  background: linear-gradient(158deg, #FFFDF8, #FDF4E4);\n  border: 1px solid var(--line);\n  box-shadow: 0 10px 22px -16px rgba(120, 90, 60, 0.45);\n}", 1),
    ("  box-shadow: 0 16px 34px -22px rgba(0, 0, 0, 0.9);",
     "  box-shadow: 0 16px 32px -24px rgba(120, 90, 60, 0.55);", 1),
    ("  box-shadow: 0 12px 26px -18px rgba(0, 0, 0, 0.95);",
     "  box-shadow: 0 12px 26px -18px rgba(90, 60, 30, 0.5);", 1),
    ("  box-shadow: 0 30px 60px -30px rgba(0, 0, 0, 1);",
     "  box-shadow: 0 30px 60px -34px rgba(120, 90, 60, 0.55);", 1),
    ("  box-shadow: 0 12px 28px -14px rgba(0, 0, 0, 0.9);",
     "  box-shadow: 0 12px 28px -14px rgba(90, 60, 30, 0.55);", 1),
    ("  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.7);",
     "  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.75);", 1),
    ("  background: rgba(4, 2, 8, 0.78);",
     "  background: rgba(70, 44, 22, 0.5);", 1),
    (".clink-emoji { font-size: 26px; filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.4)); }",
     ".clink-emoji { font-size: 26px; filter: drop-shadow(0 3px 6px rgba(120, 70, 20, 0.35)); }", 1),
    ("  animation: ringOut 0.75s cubic-bezier(0.1, 0.7, 0.3, 1) forwards;",
     "  animation: ringOut 0.75s cubic-bezier(0.1, 0.7, 0.3, 1) forwards;", 1),
    ("  box-shadow: 0 0 10px rgba(255, 217, 138, 0.95);",
     "  box-shadow: 0 0 10px rgba(240, 180, 41, 0.9);", 1),
    ("  background: radial-gradient(circle at 50% 60%, rgba(255, 216, 150, 0.22), transparent 55%);",
     "  background: radial-gradient(circle at 50% 60%, rgba(245, 158, 11, 0.22), transparent 55%);", 1),
    ("  background: radial-gradient(circle at 50% 45%, rgba(255, 226, 170, 0.55), transparent 62%);",
     "  background: radial-gradient(circle at 50% 45%, rgba(255, 226, 170, 0.75), transparent 62%);", 1),

    # ── 차트/계기판 흰색 눈금 ──────────────────────────────
    (".gauge-mark { position: absolute; top: 0; bottom: 0; width: 1px; background: rgba(0, 0, 0, 0.5); }",
     ".gauge-mark { position: absolute; top: 0; bottom: 0; width: 1px; background: rgba(255, 253, 246, 0.75); }", 1),
    (".cal-cell.is-today { box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.45); }",
     ".cal-cell.is-today { box-shadow: inset 0 0 0 1.5px rgba(180, 83, 9, 0.55); }", 1),
    ("  border-top: 1px solid rgba(255, 255, 255, 0.05);",
     "  border-top: 1px solid rgba(180, 110, 30, 0.16);", 1),
    ("  border: 1px dashed rgba(255, 255, 255, 0.13);",
     "  border: 1px dashed rgba(180, 110, 30, 0.24);", 1),
]

GLOBAL = [
    # 다크 팔레트 → 포차 팔레트 (색 문자열)
    ('#f5effc', '#2C1A0E'),
    ('#a292b6', '#7A5B3C'),
    ('#7b6b90', '#9A7B5A'),
    ('#ff3d81', '#D97706'),
    ('#8b5cf6', '#A16207'),
    ('#ffc247', '#B45309'),
    ('#3ee6b0', '#0F8A5F'),
    ('#ff5d6c', '#B91C1C'),
    ('rgba(255, 61, 129', 'rgba(217, 119, 6'),
    ('rgba(255, 122, 170', 'rgba(180, 110, 30'),
    ('rgba(255, 140, 180', 'rgba(180, 110, 30'),
    ('rgba(139, 92, 246', 'rgba(161, 98, 7'),
    ('rgba(180, 139, 255', 'rgba(180, 110, 30'),
    ('rgba(62, 230, 176', 'rgba(15, 138, 95'),
    ('rgba(255, 93, 108', 'rgba(185, 28, 28'),
    ('rgba(8, 5, 13', 'rgba(44, 26, 14'),
    ('rgba(5, 3, 10', 'rgba(44, 26, 14'),
    ('rgba(10, 6, 16', 'rgba(44, 26, 14'),
    ('rgba(4, 2, 8', 'rgba(44, 26, 14'),
    ('rgba(30, 18, 44', 'rgba(44, 26, 14'),
    ('rgba(13, 7, 22', 'rgba(255, 253, 246'),
    ('#f0e8fa', '#3A2413'),
    ('#f6efff', '#3A2413'),
    ('#ece3f6', '#3A2413'),
    ('#efe6fb', '#3A2413'),
    ('#ecdfee', '#4A3220'),
    ('#ded3ec', '#6B4A2A'),
    ('#cfc2e0', '#6B4A2A'),
    ('#cbb9e4', '#6B4A2A'),
    ('#d3c6e3', '#4A3220'),
    ('#e6dcef', '#2C1A0E'),
    ('#e6d9f5', '#4A3220'),
    ('#ffb6cf', '#B45309'),
    ('#ff85ae', '#D97706'),
    ('rgba(255, 194, 71', 'rgba(217, 119, 6'),
    ('#ffd0e2', '#A16207'),
    ('#c9a6ff', '#92400E'),
    ('#ffd9e7', '#8A5A18'),
    ('#ffe3ef', '#7A4A12'),
    ('#ffc9dc', '#B45309'),
    ('#ffd3e4', '#B45309'),
    ('#ffdca5', '#B45309'),
    ('#ffd7a1', '#D97706'),
    ('#ffd98a', '#F0B429'),
    ('#ffe0ec', '#FDE3B0'),
    ('#ff9aa6', '#B91C1C'),
    ('#ff9f6b', '#C2410C'),
    ('#ffdb96', '#A16207'),
    ('#9df3d6', '#0F8A5F'),
    ('#d3bffd', '#6D28D9'),
    ('#ffb3cb', '#C2410C'),
    ('#ff8fa8', '#C0392B'),
    ('#8fc4ff', '#2F6FA8'),
    ('#5f5273', '#A08A6E'),
    ('#5d5170', '#A08A6E'),
    ('#6d5e82', '#A08A6E'),
    ('#7a6b8e', '#A08A6E'),
    ('#9a8bad', '#A08A6E'),
    # 표면: 어두운 반투명 → 크림 카드
    ('rgba(255, 255, 255, 0.055)', 'rgba(255, 253, 246, 0.92)'),
    ('rgba(255, 255, 255, 0.075)', 'rgba(255, 253, 246, 0.72)'),
    ('rgba(255, 255, 255, 0.078)', 'rgba(255, 253, 246, 0.72)'),
    ('rgba(255, 255, 255, 0.085)', 'rgba(255, 253, 246, 0.72)'),
    ('rgba(255, 255, 255, 0.09)', 'rgba(180, 110, 30, 0.14)'),
    ('rgba(255, 255, 255, 0.08)', 'rgba(180, 110, 30, 0.12)'),
    ('rgba(255, 255, 255, 0.07)', 'rgba(255, 253, 246, 0.5)'),
    ('rgba(255, 255, 255, 0.06)', 'rgba(180, 110, 30, 0.1)'),
    ('rgba(255, 255, 255, 0.05)', 'rgba(180, 110, 30, 0.1)'),
    ('rgba(255, 255, 255, 0.04)', 'rgba(180, 110, 30, 0.08)'),
    ('rgba(255, 255, 255, 0.035)', 'rgba(255, 253, 246, 0.45)'),
    ('rgba(255, 255, 255, 0.03)', 'rgba(255, 253, 246, 0.5)'),
    ('rgba(255, 255, 255, 0.025)', 'rgba(255, 253, 246, 0.5)'),
    ('rgba(255, 255, 255, 0.02)', 'rgba(255, 253, 246, 0.35)'),
    ('rgba(255, 255, 255, 0.45)', 'rgba(180, 110, 30, 0.45)'),
    ('rgba(255, 255, 255, 0.24)', 'rgba(180, 110, 30, 0.26)'),
    ('rgba(255, 255, 255, 0.2)', 'rgba(180, 110, 30, 0.24)'),
    ('rgba(255, 255, 255, 0.18)', 'rgba(180, 110, 30, 0.22)'),
    ('rgba(255, 255, 255, 0.16)', 'rgba(180, 110, 30, 0.2)'),
    ('rgba(255, 255, 255, 0.13)', 'rgba(180, 110, 30, 0.16)'),
    ('rgba(255, 255, 255, 0.12)', 'rgba(180, 110, 30, 0.16)'),
]


def main():
    with io.open(PATH, encoding='utf-8') as f:
        src = f.read()
    text = src
    for old, new, least in RULES:
        n = text.count(old)
        if n < least:
            print('MISS(%d/%d): %r' % (n, least, old[:60]))
            sys.exit(1)
        text = text.replace(old, new)
    for old, new in GLOBAL:
        text = text.replace(old, new)

    # 마무리: 남은 다크 배경/흰 텍스트 손보기
    text = text.replace("   다크 펍 / 네온 감성 · 세로형(9:16) 모바일 우선",
                        "   따뜻한 포차 크림·앰버 톤 · 세로형(9:16) 모바일 우선")

    with io.open(PATH, 'w', encoding='utf-8') as f:
        f.write(text)
    print('patched: %d chars -> %d chars' % (len(src), len(text)))


if __name__ == '__main__':
    main()
