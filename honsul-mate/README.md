# 🍻 짠! 오늘의 혼술 (Honsul Mate)

혼자 마셔도 심심하지 않게 — 오늘의 술친구와 **짠!**, 술게임, 혼술 기록까지 한 화면에 담은 모바일 웹앱입니다.
서버도, AI API도, 빌드도 필요 없는 **순수 정적 HTML/CSS/JS**라서 GitHub Pages에 그대로 올리고, 나중에 Android WebView + AdMob `.aab`로 바로 감쌀 수 있습니다.

- **라이브**: https://suface0-coder.github.io/honsul-mate/
- **소스**: https://github.com/suface0-coder/suface0-coder.github.io/tree/main/honsul-mate

| 오늘 한잔 | 밸런스 게임 | 안주 룰렛 | 내 술기록 |
| --- | --- | --- | --- |
| ![홈](screenshots/home.png) | ![밸런스](screenshots/balance.png) | ![룰렛](screenshots/roulette.png) | ![기록](screenshots/records.png) |

## 주요 기능

| 탭 | 내용 |
| --- | --- |
| **오늘 한잔** | 주종 5종(소주·맥주·하이볼·와인·막걸리) 선택 · 술친구 3명(민수 무료 / 서연·준호 보상형 광고 해제) · 기분 칩 4종 반응 대사 · 큰 `짠!` 버튼(Web Audio 잔 부딪히는 효과음 + 이펙트 + 잔 수 카운트 + 취기별 리액션) · 실시간 알코올 분해 타이머(혈중알코올농도 추정 + 해제 예정 시각 + 남은 시간) |
| **술게임** | 혼술 밸런스 22문항(캐릭터별 한줄평 + 선택 비율) · 주종 맞춤 안주 룰렛(주종별 8종, 편의점/배달/집밥 구분) |
| **내 술기록** | 월간 음주 캘린더, 이번 달 잔 수·예상 술값·마신 날·최다 주종, 날짜별 상세, 몸무게 설정, 오늘 기록 지우기 |

- **AdMob 자리**: 하단 고정 50px 배너 자리 + 보상형 광고 데모 모달(5초 카운트 후 하루 해제)
- **저장**: `localStorage` (`honsulMate.v1`) — 계정 없음, 기기 안에만 저장

## 파일 구조

```
index.html              화면 골격 (하단 탭 3개, 광고 자리, 광고 모달)
css/style.css           다크 펍/네온 테마 · 9:16 세로 최적화 · 애니메이션
js/config.js            앱 설정 · 광고 단위 ID · 공유 URL  ← 배포 시 여기만 수정
js/data.js              캐릭터 대사 · 밸런스 22문항 · 안주 룰렛 목록
js/app.js               상태/계산/이벤트 (의존성 0)
manifest.webmanifest    PWA 설치용 매니페스트
icon.svg, icon-maskable.svg
```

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
- 기록은 기기 브라우저에만 저장되며, 앱/브라우저 데이터를 지우면 함께 사라집니다.
