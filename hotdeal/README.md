# 오늘의 토스 핫딜 모아보기 (`/hotdeal/`)

`https://suface0-coder.github.io/hotdeal/` — X(`@ssdw83`) 토스 핫딜 자동 포스팅과 같은 상품을 100종 이상 모아 카테고리별로 보여 주는 페이지입니다.

## 구성
- `index.html` — `deals.json`을 불러와 카드 그리드로 렌더링 (수정할 일 거의 없음)
  - 기본 탭: `🔥 오늘의 특가` / 탭: 전체 · 🍜 식품·간식 · 🥗 건강·영양 · ☕ 음료·커피 · 🧻 생활·세제 · 💄 뷰티·헤어 · 🏠 주방·생활용품
  - 상품명 검색(전체 대상) · 정렬(추천순 / 할인율순 / 리뷰 많은순 / 낮은 가격순)
  - GA4 `G-HR1LLXSVXK`, 상품 클릭 `select_content` (`content_type: "toss_hotdeal"`, `link_url`, `item_name`, `item_id`, `item_category`)
- `deals.json` — 상품 데이터 (매일 09:30·19:30 자동 포스팅 후 여기만 갱신)
- `images/` — 상품 이미지 (`<tacaItemId>.jpg`, 500×500 JPEG, 로컬 저장으로 외부 링크 만료/403 방지)

## `deals.json` 필드
| 필드 | 설명 |
|---|---|
| `updated_at` | 상단 "업데이트" 표시용 ISO 시각 (예: `2026-12-18T21:45:00+09:00`) |
| `deals[]` | 상품 배열. **맨 앞이 먼저 보입니다.** |
| `id` | 토스 상품 ID (`tacaItemId`, GA4 `item_id`, 이미지 파일명) |
| `name` | 상품명 (카드 제목, GA4 `item_name`) |
| `category` | `food` / `health` / `drink` / `living` / `beauty` / `home` 중 하나 |
| `featured` | `true` → 첫 화면 기본 탭 "🔥 오늘의 특가"에 노출 |
| `price` / `original_price` | 할인가 / 정가 (원, 숫자) |
| `discount` | 할인율 % (숫자) |
| `unit_price` | 단가 표기 문자열 (예: `100g당 109원`, `개당 2,475원`). 없으면 `null` |
| `rating` / `reviews` | 평점 / 리뷰 수 (숫자, 없으면 `null`) |
| `tags` | 짧은 배지 배열 (현재 `베스트 N위`만 사용) |
| `image` | `images/<id>.jpg` |
| `url` | 토스쇼핑 쉐어링크 숏URL (`https://toss.shopping/_m/...`) |

## 자동 포스팅 때 갱신 순서
1. 새 상품의 쉐어링크를 `sharelink.toss.im`에서 발급(`https://toss.shopping/_m/...`)하고, 상품 이미지를 받아 `images/<tacaItemId>.jpg`(500×500 JPEG)로 저장합니다.
2. 새 상품 1~2개를 `deals` **맨 앞**에 넣고 `featured: true`로 둡니다. 이전 `featured` 상품은 `featured: false`로 바꿉니다(카테고리·가격 정보는 유지).
3. 가격·할인율·평점·리뷰는 `rankingbox.kr/toss/<tacaItemId>`에서 확인한 12월 18일 기준 값을 넣습니다(토스 웹 상품 페이지는 가격을 앱 전용으로 숨김).
4. `updated_at`을 현재 시각으로 바꾸고 커밋·푸시하면 GitHub Pages가 1~2분 안에 자동 배포합니다.
5. 카테고리별 상품 수(15~25개)가 유지되도록 새 상품은 해당 카테고리에 넣고, 오래된 상품은 같은 카테고리에서 밀려나게 정리합니다.
