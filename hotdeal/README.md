# 오늘의 토스 핫딜 모아보기 (`/hotdeal/`)

`https://suface0-coder.github.io/hotdeal/` — X(`@ssdw83`) 토스 핫딜 자동 포스팅과 같은 상품을 모아 보여 주는 페이지입니다.

## 구성
- `index.html` — `deals.json`을 불러와 카드로 렌더링 (수정할 일 거의 없음)
- `deals.json` — 상품 데이터 (매일 09:30·19:30 자동 포스팅 후 여기만 갱신)
- `images/` — 상품 이미지 (600×600 JPEG, 로컬 저장으로 외부 링크 만료/403 방지)

## `deals.json` 필드
| 필드 | 설명 |
|---|---|
| `updated_at` | 페이지 상단 "업데이트" 표시용 ISO 시각 (예: `2026-12-18T20:45:00+08:00`) |
| `deals[]` | 상품 배열. **맨 앞이 먼저 보입니다.** |
| `id` | 상품 고유 slug (GA4 `item_id`용) |
| `name` | 상품명 (카드 제목, GA4 `item_name`) |
| `price` | 할인가 (원, 숫자) |
| `original_price` | 정가 (원, 숫자) |
| `discount` | 할인율 % (숫자, 예: 81) |
| `unit_price` | 단가 표기 문자열 (예: `100g당 109원`) |
| `rating` / `reviews` | 평점 / 리뷰 수 (숫자, 없으면 `null`) |
| `tags` | 짧은 배지 문자열 배열 (예: `["내일도착", "베스트 1위"]`) |
| `image` | `images/` 안의 이미지 경로 (예: `images/tangerine.jpg`) |
| `url` | 토스쇼핑 쉐어링크 숏URL (`https://toss.shopping/_m/...`) |
| `featured` | `true` → 맨 위 "🔥 오늘의 특가" 큰 카드, `false` → 아래 "최근 인기 핫딜" 그리드 |
| `posted_at` | X에 올린 시각 (ISO) |
| `post_url` | X 포스트 URL (기록용) |

## 자동 포스팅 때 갱신 순서
1. 새 상품 1~2개를 `deals` **맨 앞**에 추가하고 `featured: true`로 둡니다.
2. 이전 `featured` 상품은 `featured: false`로 바꿔 아래 그리드로 내립니다.
3. 새 상품 이미지를 600×600 JPEG(품질 84)로 `images/<slug>.jpg`에 저장합니다.
4. 목록이 12개를 넘으면 맨 아래 오래된 상품을 지웁니다.
5. `updated_at`을 현재 시각으로 바꾸고 커밋·푸시합니다 (GitHub Pages 자동 배포 1~2분).
