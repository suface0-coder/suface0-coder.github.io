# 투어 · 픽드랍 · 마사지 예약서 템플릿 (`templates/tour-booking/`)

모바일 우선 **예약 · 견적 자동 계산 웹 템플릿**입니다.
서버·비용 0원, 정적 파일 4개(`index.html`, `config.js`, `style.css`, `app.js`)로만 동작하며 GitHub Pages에 그대로 올릴 수 있습니다.

- 라이브 샘플: https://suface0-coder.github.io/templates/tour-booking/
- 샘플 브랜드(가상): **마닐라 원데이 · Manila OneDay**

## 폴더 구성

| 파일 | 역할 | 업체별 수정 |
|---|---|---|
| `config.js` | 업체명·지역·통화/환율·연락 채널·픽업 구역 추가금·상품/가격/옵션·안내 문구 **전부** | ✅ **여기만 수정** |
| `index.html` | 페이지 구조(마크업) | 보통 그대로 |
| `style.css` | 디자인. 맨 위 `:root` 색상 변수로 톤 변경 | 선택(색상) |
| `app.js` | 렌더링·견적 계산·복사/메신저 시트 로직 | 보통 그대로 |

## 새 업체용으로 복제하는 순서 (약 10분)

1. 이 `templates/tour-booking/` 폴더를 통째로 새 폴더로 복사 (예: `templates/cebu-tours/`).
2. `config.js`만 열어 아래 항목을 업체에 맞게 수정.
3. `mode: "demo"` → `"live"` 로 바꾸고, `channels[].href` 를 실제 카카오톡 오픈채팅·WhatsApp·텔레그램·전화 주소로 교체.
4. (선택) `style.css` 맨 위 `:root` 의 `--teal`, `--navy` 색상 변경. `index.html`의 `<title>`·`og:` 메타 문구 교체.
5. 커밋 → 푸시 → GitHub Pages 주소(`https://suface0-coder.github.io/templates/<폴더명>/`) 접속 확인.

## `config.js` 수정 항목

| 섹션 | 내용 |
|---|---|
| `mode` | `"demo"`(샘플 데모: 메신저 링크로 이동하지 않고 안내만 표시) / `"live"`(실서비스) |
| `demoBadge` | 상단 작은 배지 문구 (빈 문자열이면 배지 숨김) |
| `brand` | 업체명(한/영), 로고 글자 2자, 지역, 한/영 슬로건, 소개 배지(highlights 4개) |
| `currency` | 통화 기호(`₱`), 참고 환율(`krwPerUnit`), 원화 표시 여부, 각주 문구 |
| `channels` | 카카오톡·WhatsApp·텔레그램·전화 링크와 표시 이름. `prefill`: `"query"`(WhatsApp `?text=`), `"telegram"`(t.me/share), `"none"` |
| `pickupZones` | 구역별 추가금(0원 가능). `custom: true` 는 "별도 안내" 표시 |
| `paxNote` | 소아 기준 문구 |
| `store` | 마사지 '매장 방문' 안내(매장명·주소·영업시간) |
| `categories[].items[]` | 상품명(한/영), 태그, 설명, 소요시간, 가격(`base`, `perAdult`, `perChild`), `paxMode`(`adultChild` / `guests`), `guests`, `duoDiscount`, `capacity`, `options[]`, 포함/불포함 |
| `notices` | 하단 예약 안내 문구(한/영 배열) |
| `footerNote` | 푸터 안내 문구 |

## 견적 계산 규칙

```
총액 = price.base
     + (paxMode=adultChild) 성인 × perAdult + 소아 × perChild
     + (paxMode=guests)     인원 × perAdult − duoDiscount(인원 ≥ minGuests)
     + Σ 선택한 options[].choices[].delta
     + pickupZones[].surcharge   (픽업 입력칸이 보일 때만)
원화 참고 = 총액 × currency.krwPerUnit  (반올림)
```

- `choice.pickup: false` 인 선택지(예: 마사지 '매장 방문')를 고르면 호텔·구역 입력칸과 구역 추가금이 사라집니다.
- `choice.capacity`(투어 차량) 또는 `item.capacity`(픽드랍)보다 인원이 많으면 "정원 초과" 안내가 표시됩니다.
- 상품 전환 시 이름이 같은 옵션(예: 차량 세단/밴)은 선택을 유지합니다.

## 동작 메모

- 한국어 / English 토글(우측 상단). 선택 언어는 `localStorage`에 저장되며 `?lang=en` 링크로도 진입 가능.
- **예약 내용 복사하기**: 검증(날짜·시간·호텔·이름·연락처) 후 한/영 예약서 텍스트를 클립보드에 복사하고 토스트 표시.
- **카카오톡/메신저로 보내기**: 복사 후 메신저 선택 시트를 엽니다.
  - `mode: "demo"` → 시트에 샘플 안내가 표시되고 채널 버튼은 외부로 이동하지 않습니다(가짜 링크 404 방지).
  - `mode: "live"` → 채널이 실제 링크(`<a>`)로 열리며 WhatsApp은 예약서 본문이 미리 입력됩니다.
- 하단 고정 견적 바: 예상 총액(₱ + 원화 참고) + 복사/보내기 버튼.
- 디버그/테스트용: 브라우저 콘솔에서 `TourBooking.getState()`, `TourBooking.quote()`, `TourBooking.summary()` 확인 가능.
