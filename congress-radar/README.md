# 미 의회 주식 레이더 · Congress Stock Radar

미국 상·하원 의원의 주식 매매 공시(STOCK Act Periodic Transaction Reports)를 한·영으로 보여 주는 정적 웹페이지입니다.
GitHub Pages: <https://suface0-coder.github.io/congress-radar/>

## 구성

| 경로 | 내용 |
| --- | --- |
| `index.html` | 페이지 셸 (KR/EN 토글, 필터, 요약 카드, 리스트) |
| `assets/style.css` | 다크 핀테크 테마 스타일 |
| `assets/app.js` | 데이터 로드·필터·정렬·i18n (의존성 없음) |
| `assets/favicon.svg` | 레이더 로고 |
| `data/trades.json` | 실제 API/공개 데이터로 만든 스냅샷 (매일 자동 갱신) |
| `scripts/build_snapshot.py` | 스냅샷 빌더 (Python 표준 라이브러리만 사용) |
| `scripts/github-workflow-update-congress.yml` | 매일 15:10 UTC 자동 갱신용 GitHub Actions 워크플로 **원본** (아래 참고) |

> **자동 갱신**
> · Pickle 예약 작업 `scheduled-actions/📊-의회-주식-레이더-일일-데이터-갱신`이 매일 23:40(필리핀)에 `scripts/build_snapshot.py`를 돌려 `data/trades.json`만 커밋·푸시합니다(등록 필요).
> · GitHub Actions로 돌리려면 `scripts/github-workflow-update-congress.yml` 내용을 GitHub 웹에서 `.github/workflows/update-congress.yml`로 추가하세요. Pickle GitHub 연결 토큰에는 `workflows` 권한이 없어 `.github/workflows/` 파일은 자동 푸시가 거부됩니다.

## 데이터 출처

- **거래 공시**: [Greederboard 공개 데이터](https://greederboard.com/data/) (CC BY 4.0) — `trades.csv`, `scores.csv`, `members.csv`
  - 원본: U.S. House Clerk Financial Disclosure, U.S. Senate eFD
- **주가(거래일 이후 등락률 계산용)**: Yahoo Finance chart API 일별 종가
- Bargo 무료 의회 API(`https://www.bargo.ai/free-apis/congress/v1/trades`)도 직접 호출해 검증했습니다(HTTP 200, 100건, CORS `*`). 다만 키 없는 일일 한도가 30요청/100행(IP당)이라 100건 스냅샷 1회 호출로 그날 한도가 소진(HTTP 429)돼, 정당·의원 정보와 공시 원본 PDF 링크까지 들어 있는 Greederboard를 기본 소스로 씁니다.

## 스냅샷 규칙 (`build_snapshot.py`)

- 최신 공시일 기준 최근 45일(`--window-days`) 공시분만, 완전히 동일한 행은 1건으로 합칩니다.
- 티커 → 섹터 매핑(`ai_semi`, `defense`, `health`, `bigtech`)은 스크립트의 `SECTORS` 표에 있습니다.
- `perfPct`: 거래일(또는 그 직전 거래일) 종가 대비 최신 종가 변동률. 가격이 없으면 `null`.
- `lateDays`: STOCK Act 공시 기한(45일)을 넘긴 일수.
- 오류가 나면 비-0 종료하고 기존 `data/trades.json`을 건드리지 않습니다.

```bash
python3 congress-radar/scripts/build_snapshot.py            # 스냅샷 갱신
python3 congress-radar/scripts/build_snapshot.py --no-prices
```

## 수익화·전환 슬롯 바꾸기 (`assets/app.js` 상단 `CONFIG`)

```js
const CONFIG = {
  DATA_URL: "./data/trades.json",
  PARTNER_URL: "",        // 승인된 제휴 링크(TradingView 등)를 넣으면 이 슬롯이 링크 버튼으로 바뀝니다
  NEWSLETTER_URL: "",     // Beehiiv 등 주간 메일 구독 링크를 넣으면 구독 버튼이 나타납니다
  KR_PROMO_URL: "https://play.google.com/store/apps/details?id=com.jake.mossol", // KR 모드 프로모션 배너(모쏠아재의 이세계)
};
```

- 두 URL이 비어 있으면 각 슬롯은 "곧 오픈 예정 / 광고·제휴 문의(제휴 링크 표시 예정)" 상태로 표시됩니다(가짜 폼·가짜 링크 없음).
- `KR_PROMO_URL`은 한국어 모드에서만 배너가 보입니다.

## 고지

- 투자 권유 아님 / Not investment advice. STOCK Act에 따라 공시는 최대 45일 지연됩니다.
- 공시 데이터는 5 U.S.C. §13107에 따라 뉴스·분석·정보 요약 목적으로만 표시하며 원문 데이터를 재판매하지 않습니다.
