# 오늘의 쿠팡 핫딜 모아보기 (`/hotdeal/`)

`https://suface0-coder.github.io/hotdeal/` — 쿠팡파트너스 베스트 상품과 할인율 높은 특가를 모아 카테고리별로 보여 주는 페이지입니다. (2026-12-30 토스쇼핑에서 쿠팡파트너스로 교체, 상품 230개)

## 구성
- `index.html` — `deals.json`을 불러와 카드 그리드로 렌더링 (수정할 일 거의 없음)
  - 기본 탭: `🔥 오늘의 특가` / 탭: 전체 · 🏠 자취백과 · 🍜 식품·간식 · ☕ 생수·음료 · 🥗 건강·영양 · 🧻 생활용품 · 🧹 청소용품 · 🍳 주방용품 · 💄 뷰티 · 🔌 가전 · 🍼 유아 · 🐾 반려동물 · 👟 패션잡화 · ✏️ 문구·사무
  - 상품명 검색(전체 대상) · 정렬(추천순 / 할인율순 / 리뷰 많은순 / 낮은 가격순)
  - GA4 `G-HR1LLXSVXK`, 상품 클릭 `coupang_click` / `select_content` (`content_type: "coupang_hotdeal"`)
- `deals.json` — 상품 데이터. 베스트 기본 상품은 유지하고, 특가(`featured: true`)만 매일 교체합니다.
- `images/` — 예전 토스 시절 로컬 이미지 (현재 페이지는 쿠팡 CDN 상품 사진 URL을 직접 사용)

## `deals.json` 필드
| 필드 | 설명 |
|---|---|
| `updated_at` | 상단 "업데이트" 표시용 ISO 시각 |
| `disclosure` | 수수료 고지 문구 |
| `category_labels` | 카테고리 키 → 탭 표시 이름 |
| `deals[]` | 상품 배열. **맨 앞이 먼저 보입니다.** |
| `id` | 쿠팡파트너스 링크 코드 (GA4 `item_id`) |
| `name` | 상품명 |
| `category` | `jachwi` / `food` / `drink` / `health` / `living` / `cleaning` / `kitchen` / `beauty` / `appliance` / `baby` / `pet` / `fashion` / `stationery` 중 하나 (새 카테고리는 `index.html` 탭·CATS에도 추가) |
| `featured` | `true` → 첫 화면 "🔥 오늘의 특가"에 노출 |
| `price` / `original_price` | 할인가 / 정가(할인율로 역산, 없으면 `null`) |
| `discount` | 할인율 % (없으면 `null`) |
| `unit_price` / `rating` / `reviews` | 단가·평점·리뷰 수 (없으면 `null`) |
| `tags` | 배지 배열 (`베스트 N위` = 카테고리 내 수집 순서) |
| `image` | 쿠팡 상품 사진 URL |
| `url` | 쿠팡파트너스 제휴 링크 (`https://link.coupang.com/a/...`) |

## 특가 매일 업데이트 순서
1. 쿠팡파트너스에서 그날 할인율 높은 특가 상품의 제휴 링크·사진·가격·할인율을 확인합니다. (가격 추측 금지, 화면 표시값만)
2. 새 특가를 `deals` 앞쪽에 `featured: true`로 넣고, 지난 특가는 `featured: false`로 내립니다. 베스트 기본 상품은 건드리지 않습니다.
3. `updated_at`을 현재 시각으로 바꾸고 커밋·푸시하면 GitHub Pages가 1~2분 안에 자동 배포합니다.
4. 수수료 고지 문구(쿠팡 파트너스 활동의 일환…)를 유지합니다.
