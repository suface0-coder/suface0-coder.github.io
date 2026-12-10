# 🍻 짠! 오늘의 혼술 (Honsul Mate)

혼자 마셔도 심심하지 않게 — 오늘의 술친구와 **짠!**, 술게임, **혼술집 안내**, 혼술 기록까지 한 화면에 담은 모바일 웹앱입니다.
서버도, AI API도, 빌드도 필요 없는 **순수 정적 HTML/CSS/JS**라서 GitHub Pages에 그대로 올리고, 나중에 Android WebView + AdMob `.aab`로 바로 감쌀 수 있습니다.

- **라이브**: https://suface0-coder.github.io/honsul-mate/
- **소스**: https://github.com/suface0-coder/suface0-coder.github.io/tree/main/honsul-mate
- **v1.4.0**: 기분 칩 8종 + 캐릭터별 3세트(총 72세트) 티키타카, 같은 기분을 다시 눌러도 직전과 다른 대화

| 오늘 한잔 (민수) | 티키타카 대화 | 짠! 반응 |
| --- | --- | --- |
| ![홈](screenshots/home.png) | ![대화](screenshots/talk.png) | ![짠](screenshots/clink.png) |

| 술자리 썰 | 밸런스 게임 | 안주 룰렛 | 내 술기록 |
| --- | --- | --- | --- |
| ![썰](screenshots/story.png) | ![밸런스](screenshots/balance.png) | ![룰렛](screenshots/roulette.png) | ![기록](screenshots/records.png) |

| 혼술집 안내 (v1.2) | 스타일 필터 | 목록 하단 |
| --- | --- | --- |
| ![혼술집](screenshots/bars.png) | ![필터](screenshots/bars-filter.png) | ![하단](screenshots/bars-bottom.png) |

## 주요 기능

| 탭 | 내용 |
| --- | --- |
| **오늘 한잔** | 주종 5종(소주·맥주·하이볼·와인·막걸리) 선택 · 술친구 3명(민수 무료 / 서연·준호 보상형 광고 해제) · **캐릭터 카드(일러스트 + 5초 반응 영상)** · **기분 8종(회사 빡침·적적함·기분 최고·연애 고민·돈·미래 걱정·피곤·번아웃·그냥 이유 없이 한잔·억울·화풀이) × 캐릭터별 3세트 = 72세트 2턴 티키타카 대화** — 같은 기분을 다시 눌러도 최근에 본 세트를 빼고 골라 다른 대화가 나옴 · **오늘의 건배사 4종 / 술자리 썰 4종 / 안주 궁합** · 큰 `짠!` 버튼(**실제 녹음한 유리잔 건배음 + 술 따르는 소리 + 얼음 소리** + 이펙트 + 잔 수 카운트 + 취기별 리액션) · **포차 배경음 토글(🎧, 기본 꺼짐)** · 실시간 알코올 분해 타이머 |
| **술게임** | 혼술 밸런스 22문항(캐릭터별 한줄평 + 선택 비율) · 주종 맞춤 안주 룰렛(주종별 8종, 편의점/배달/집밥 구분) |
| **혼술집 안내** | 실제 확인한 혼술 가능 가게 **25곳** — 지역(마포·홍대·연남 / 강남·선릉 / 종로·을지로 / 광진·성수 / 부산·기타) · 혼술 스타일(🤫 조용한 혼술 / 🍶 이자카야·1인안주 / 🍸 칵테일·위스키바 / 💬 소통형 혼술바) 필터, 가게·지역·역 검색, 카드마다 가까운 역·주소·영업시간·특징·가격, **카카오맵 / 네이버지도** 바로가기 |
| **내 술기록** | 월간 음주 캘린더, 이번 달 잔 수·예상 술값·마신 날·최다 주종, 날짜별 상세, 몸무게 설정, 오늘 기록 지우기 |

- **AdMob 자리**: 하단 고정 50px 배너 자리 + 보상형 광고 데모 모달(5초 카운트 후 하루 해제)
- **저장**: `localStorage` (`honsulMate.v1`) — 계정 없음, 기기 안에만 저장

## 파일 구조

```
index.html              화면 골격 (하단 탭 3개, 광고 자리, 광고 모달)
css/style.css           다크 펍/네온 테마 · 9:16 세로 최적화 · 애니메이션
js/config.js            앱 설정 · 광고 단위 ID · 공유 URL  ← 배포 시 여기만 수정
js/data.js              주종 · 술친구 메타(이미지/영상) · 밸런스 22문항 · 안주 룰렛
js/content.js           대사 데이터 (자동 생성 — content/talk.json 원본에서)
js/bars.js              혼술집 25곳 데이터 (지역·스타일·주소·영업시간·지도 링크)
js/app.js               상태/계산/이벤트 (의존성 0)
assets/buddies/         캐릭터 이미지(webp) · 썸네일 · 반응 영상(mp4, 무음)
assets/sfx/             clink(건배음)·pour(따르는 소리)·ice(얼음)·pop(말풍선) — 실제 녹음 CC0/로열티프리
assets/sfx/LICENSE.txt  효과음 출처·라이선스·가공 내역
content/talk.json       대사 원본 (여기만 고치면 된다)
tools/build_content.py  talk.json → content.js (텍스트만)
tools/build_sfx.py     효과음 원본 내려받아 트림·노멀라이즈
manifest.webmanifest    PWA 설치용 매니페스트
icon.svg, icon-maskable.svg
```

## 대사·효과음 다시 만들기

```bash
python3 tools/build_content.py      # talk.json → js/content.js
python3 tools/build_sfx.py          # 효과음 다시 받아 다듬기 (--force: 전부)
```

- **AI 목소리(TTS)는 v1.3.0에서 걷어냈습니다.** 어색한 합성 음성 대신, 말풍선이 뜰 때 짧은 팝 소리만 나고
  대화는 타이핑 애니메이션과 읽을 시간으로 진행됩니다. 대사·티키타카·5초 캐릭터 영상은 그대로입니다.
  (이전 버전의 `assets/voice/*.mp3` 156개, 약 4.3MB는 저장소에서 삭제했습니다.)
- 효과음은 실제 녹음된 무료 음원입니다 — Mixkit(상업적 이용·앱/게임 허용, 출처 표기 불필요)과
  Freesound CC0. 파일별 출처와 라이선스는 [`assets/sfx/LICENSE.txt`](assets/sfx/LICENSE.txt)에 정리했습니다.
- `tools/build_sfx.py`가 원본 배포 URL에서 내려받아 트림·페이드·노멀라이즈 후 `assets/sfx/*.mp3`로 인코딩합니다.
  원본 파일은 라이선스 조건상 저장소에 넣지 않습니다. (ffmpeg 필요)
- talk.json의 `talk[기분]`은 **시나리오 세트의 배열**입니다(캐릭터·기분당 3세트, 총 72세트).
  세트마다 `turns`(2턴 × 선택지 2개)와 `end`를 가지며, `mood[기분]`은 도입 한마디의 배열(여러 개면 랜덤)입니다.
  앱은 `(캐릭터, 기분)`별로 최근에 본 세트 인덱스를 기억해(`recentTalks`) 같은 기분을 다시 눌러도 직전과 겹치지 않게 고릅니다.
- talk.json의 `voices` 항목은 이제 쓰지 않습니다.

## 로컬에서 보기

```bash
cd honsul-mate
python3 -m http.server 8080
# 브라우저에서 http://localhost:8080
```

## 배포 위치

현재는 계정 Pages 저장소(`suface0-coder.github.io`)의 `honsul-mate/` 폴더에서 서비스됩니다.
별도 저장소(`honsul-mate`)로 옮기려면 폴더를 그대로 새 저장소 루트에 복사하고 Pages를 켜면 되며, 주소는 동일하게 `https://suface0-coder.github.io/honsul-mate/` 입니다.

> `file://`로 열어도 대부분 동작하지만, 모바일 화면 확인은 개발자도구의 기기 모드(iPhone 12/13/14, 390×844)를 권장합니다.

## GitHub Pages 배포

이 폴더를 그대로 `suface0-coder.github.io` 저장소의 `honsul-mate/` 에 두고 `main` 브랜치에 푸시하면 GitHub Pages가 자동으로 다시 빌드합니다. (별도 저장소로 옮길 경우 Settings → Pages → Source: `main` / `/ (root)`)

## Android WebView + AdMob 패키징 메모

1. Android Studio에서 **Empty Views Activity** 프로젝트 생성, 패키지명 예: `com.suface0.honsulmate`.
2. `app/src/main/assets/` 에 이 폴더의 정적 파일을 그대로 복사.
3. `MainActivity`에서 WebView 로드:

```kotlin
val web = findViewById<WebView>(R.id.web)
web.settings.javaScriptEnabled = true
web.settings.domStorageEnabled = true   // localStorage 유지에 필요
web.loadUrl("file:///android_asset/index.html")
```

4. **배너**: 하단 광고 자리(`.ad-banner`)는 HTML로 표시만 하고, 실제 배너는 네이티브 `AdView`를 WebView 아래에 두는 방식이 가장 안정적입니다.
5. **보상형**: 앱에 JS 브리지를 등록하고 `showRewarded(targetId)`를 구현합니다. 광고 시청 완료 시 `webView.evaluateJavascript("onRewardedAdComplete('$targetId')", null)`을 호출하면 `js/app.js`가 캐릭터를 하루 해제합니다.

```kotlin
web.addJavascriptInterface(object {
    @JavascriptInterface fun showRewarded(targetId: String) { /* AdMob 로드 후 표시 */ }
}, "AndroidAd")
```

6. `js/config.js`의 `ad.bannerUnit`, `ad.rewardedUnit`을 AdMob 콘솔에서 발급받은 실제 ID로 교체합니다.
7. `manifest.webmanifest`의 `start_url`/`scope`는 WebView 패키징 시 사용되지 않으니 그대로 두어도 됩니다.

## 알코올 분해 계산 방식

- 알코올량(g) = 음주량(ml) × 도수(%) ÷ 100 × 0.789
- 혈중알코올농도(%) Widmark 근사: `알코올(g) / (체중(g) × 0.7) × 100`
- 시간당 0.0145%씩 감소한다고 가정해 잔마다 남은 농도를 합산, 0이 되는 시각을 계산합니다.
- 개인차(체질·간 기능·음식·수분)가 매우 큰 **추정치**이며, 의학적 판단이나 운전 가능 여부의 근거가 아닙니다.

## 주의

- 만 19세 미만은 이용할 수 없습니다. 과음은 건강에 해롭습니다.
- 밸런스 게임의 선택 비율은 서버가 없어 **재미용 예시 수치**입니다(같은 문항은 항상 같은 값).
- 혼술집 정보는 2026년 11~12월 공개 정보(네이버 플레이스·지도·매거진·방문 후기)로 정리했으며, 영업시간·휴무는 바뀔 수 있습니다. 카드의 지도 버튼으로 방문 전 확인하세요.
- 기록은 기기 브라우저에만 저장되며, 앱/브라우저 데이터를 지우면 함께 사라집니다.
