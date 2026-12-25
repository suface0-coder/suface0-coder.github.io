/* ============================================================================
   예약·견적 자동 계산 웹 템플릿 — 설정 파일 (config.js)
   ----------------------------------------------------------------------------
   ▶ 이 파일 하나만 고치면 우리 업체 전용 예약 페이지가 완성됩니다.
      1) brand        업체명 · 지역 · 한/영 슬로건 · 소개 배지
      2) currency     통화 기호 · 원화 환산 참고 환율
      3) channels     카카오톡 · 텔레그램 · WhatsApp · 전화 연결 주소
      4) pickupZones  픽업 구역별 추가금
      5) categories   카테고리 → 상품 (가격 · 옵션 · 포함/불포함)
      6) notices      하단 예약 안내 문구
   ▶ index.html / style.css / app.js 는 건드리지 않아도 됩니다.
   ▶ 색상·로고를 바꾸고 싶으면 style.css 맨 위의 :root 변수만 수정하세요.
   ========================================================================== */

window.BOOKING_CONFIG = {

  /* ── 0) 데모 / 실서비스 모드 ───────────────────────────────────────────
     "demo" : 샘플 데모. 메신저 버튼이 외부 링크로 이동하지 않고 데모 안내만 띄웁니다.
     "live" : 실제 영업용. 아래 channels 의 href 로 실제 이동합니다.            */
  mode: "demo",

  /* 상단에 작게 표시되는 배지 문구. (빈 문자열로 두면 배지가 사라집니다) */
  demoBadge: {
    ko: "샘플 데모 · 업체별 맞춤 세팅 가능",
    en: "Sample demo · customizable for your business"
  },

  /* ── 1) 업체 정보 ────────────────────────────────────────────────────── */
  brand: {
    nameKo: "마닐라 원데이",
    nameEn: "Manila OneDay",
    mark: "M1",                                    // 로고 원 안에 들어가는 짧은 글자 (2자)
    areaKo: "필리핀 마닐라 · 마카티 · BGC · 파사이",
    areaEn: "Manila · Makati · BGC · Pasay, Philippines",
    sloganKo: "공항 픽드랍부터 단독 투어, 스파까지 한 번에 예약하세요",
    sloganEn: "Airport transfers, private tours and spa — all in one booking",
    highlights: [
      { ko: "공항 피켓 미팅", en: "Airport meet & greet" },
      { ko: "전담 기사 · 전용 차량", en: "Private car & driver" },
      { ko: "호텔 픽업", en: "Hotel pickup" },
      { ko: "한국어 · 영어 응대", en: "Korean & English support" }
    ]
  },

  /* ── 2) 통화 · 환율 ─────────────────────────────────────────────────── */
  currency: {
    code: "PHP",
    symbol: "₱",
    krwPerUnit: 24.5,            // 참고 환율: 1 PHP = 24.5 KRW (자유롭게 수정)
    showKrw: true,               // 금액 옆에 원화 참고 금액 표시
    krwNoteKo: "표시 금액은 예상 견적이며, 원화는 참고 환율(1 PHP = 24.5 KRW)로 환산한 금액입니다. 실제 결제 금액은 상담 후 확정됩니다.",
    krwNoteEn: "Amounts are estimates. KRW figures use a reference rate (₱1 = 24.5 KRW); the final price is confirmed after consultation."
  },

  /* ── 3) 연락 채널 ─────────────────────────────────────────────────────
     '카카오톡/메신저로 보내기'를 누르면 이 목록이 순서대로 표시됩니다.
     · href    : 실제 주소 (live 모드에서 이동)
     · prefill : "none"     → href 그대로 열기
                 "query"    → href?text=예약서  (WhatsApp 등)
                 "telegram" → https://t.me/share/url?text=예약서
     · icon    : "chat" | "whatsapp" | "send" | "phone"
     ※ 샘플의 번호·주소는 가짜입니다. live 로 바꾸기 전에 반드시 실제 값으로 교체하세요. */
  channels: [
    {
      id: "kakao", icon: "chat",
      labelKo: "카카오톡 오픈채팅", labelEn: "KakaoTalk Open Chat",
      handleKo: "@manilaoneday (샘플)", handleEn: "@manilaoneday (sample)",
      href: "https://open.kakao.com/o/ManilaOneDaySample", prefill: "none"
    },
    {
      id: "whatsapp", icon: "whatsapp",
      labelKo: "WhatsApp", labelEn: "WhatsApp",
      handleKo: "+63 917 000 0000 (샘플)", handleEn: "+63 917 000 0000 (sample)",
      href: "https://wa.me/639170000000", prefill: "query"
    },
    {
      id: "telegram", icon: "send",
      labelKo: "텔레그램", labelEn: "Telegram",
      handleKo: "@manilaoneday (샘플)", handleEn: "@manilaoneday (sample)",
      href: "https://t.me/manilaoneday_sample", prefill: "none"
    },
    {
      id: "phone", icon: "phone",
      labelKo: "전화 상담", labelEn: "Call us",
      handleKo: "+63 917 000 0000 (샘플)", handleEn: "+63 917 000 0000 (sample)",
      href: "tel:+639170000000", prefill: "none"
    }
  ],

  /* ── 4) 픽업 구역별 추가금 ──────────────────────────────────────────────
     surcharge 는 상품 금액에 자동으로 더해집니다. (currency 기준 금액)
     custom: true → 금액 대신 '별도 안내'로 표시                              */
  pickupZones: [
    { id: "makati",  ko: "마카티 (Makati)",              en: "Makati",                  surcharge: 0 },
    { id: "bgc",     ko: "BGC · 타기그",                 en: "BGC · Taguig",            surcharge: 0 },
    { id: "moa",     ko: "MOA · 파사이",                 en: "MOA · Pasay",             surcharge: 200 },
    { id: "ortigas", ko: "오르티가스 · 만달루용",         en: "Ortigas · Mandaluyong",   surcharge: 300 },
    { id: "qc",      ko: "퀘존 시티",                    en: "Quezon City",             surcharge: 500 },
    { id: "alabang", ko: "알라방 · 문틴루파",             en: "Alabang · Muntinlupa",    surcharge: 800 },
    { id: "other",   ko: "기타 지역 (추가금 별도 안내)", en: "Other area (on request)", surcharge: 0, custom: true }
  ],

  /* 소아 기준 (투어 상품의 인원 입력 아래에 표시) */
  paxNote: {
    ko: "소아 = 만 3–10세",
    en: "Child = age 3–10"
  },

  /* 마사지 '매장 방문' 선택 시 안내되는 매장 정보 (storeNote: true 인 선택지에서 표시) */
  store: {
    nameKo: "마닐라 원데이 스파 · 마카티점",
    nameEn: "Manila OneDay Spa · Makati",
    addressKo: "123 Ayala Ave, Makati City (샘플 주소)",
    addressEn: "123 Ayala Ave, Makati City (sample address)",
    hoursKo: "매일 10:00 – 24:00",
    hoursEn: "Daily 10:00 – 24:00"
  },

  /* ── 5) 카테고리 → 상품 목록 ──────────────────────────────────────────
     [상품 작성 규칙]
     · ko / en          : 상품명 (한국어 / English)
     · tagKo / tagEn    : 카드 위쪽 짧은 태그 (최대 인원, 특징 등)
     · unitKo / unitEn  : 카드 단가 옆에 붙는 단위 (예: "1인", "차량")
     · descKo / descEn  : 상품 설명 한두 줄
     · durationKo/En    : 소요 시간
     · price.base       : 한 번만 붙는 기본 요금 (픽드랍 차량 요금 등)
     · price.perAdult   : 성인 1인당 요금   · price.perChild : 소아 1인당 요금
     · paxMode          : "adultChild" (성인·소아 스테퍼) 또는 "guests" (1인/2인 토글)
     · guests           : paxMode "guests" 일 때 고를 수 있는 인원 목록
     · duoDiscount      : { minGuests: 2, amount: 100 } → 인원이 minGuests 이상이면 amount 할인
     · capacity         : 차량 정원(명). 초과하면 안내 문구 표시
     · options[]        : 선택지 그룹. choices[].delta 가 총액에 더해짐
                          choice.pickup   = true/false → 픽업 입력칸·구역 추가금 표시 여부
                          choice.capacity = 차량 선택지의 정원
                          choice.storeNote= true → '매장 방문' 안내 표시
     · includesKo/En, excludesKo/En : 포함 / 불포함 목록
     · icon             : 탭 아이콘 ("plane" | "compass" | "sparkles")
     ──────────────────────────────────────────────────────────────────── */
  categories: [
    /* ══════════ 1. 공항 픽드랍 ══════════ */
    {
      id: "transfer",
      icon: "plane",
      ko: "공항 픽드랍",
      en: "Airport Transfer",
      items: [
        {
          id: "naia-sedan",
          ko: "NAIA ↔ 마카티/BGC · 세단",
          en: "NAIA ↔ Makati/BGC · Sedan",
          tagKo: "최대 3인 · 수하물 3개",
          tagEn: "Up to 3 pax · 3 bags",
          unitKo: "차량",
          unitEn: "vehicle",
          descKo: "나이아 공항과 마카티·BGC 호텔을 오가는 전용 세단. 도착 시 이름 피켓을 든 기사가 마중 나갑니다.",
          descEn: "Private sedan between NAIA airport and Makati/BGC hotels. Your driver meets you with a name sign on arrival.",
          durationKo: "약 45–60분",
          durationEn: "45–60 min",
          price: { base: 1800, perAdult: 0, perChild: 0 },
          paxMode: "adultChild",
          capacity: 3,
          options: [
            {
              id: "direction", ko: "방향", en: "Direction",
              choices: [
                { id: "pickup",  ko: "공항 → 호텔 (도착 픽업)", en: "Airport → Hotel (arrival)", delta: 0 },
                { id: "dropoff", ko: "호텔 → 공항 (출발 샌딩)", en: "Hotel → Airport (departure)", delta: 0 }
              ]
            }
          ],
          includesKo: ["기사 피켓 미팅", "공항 대기 60분 무료", "주유·통행료 포함", "24시간 픽업 가능"],
          includesEn: ["Name-sign meet & greet", "60 min free airport waiting", "Fuel & tolls included", "Available 24 hours"],
          excludesKo: ["대기 60분 초과 시 시간당 ₱300", "아동 카시트 (요청 시 ₱200)"],
          excludesEn: ["₱300/hr after 60 min waiting", "Child seat (₱200 on request)"]
        },
        {
          id: "naia-van",
          ko: "NAIA ↔ 마카티/BGC · 밴",
          en: "NAIA ↔ Makati/BGC · Van",
          tagKo: "최대 7인 · 수하물 7개",
          tagEn: "Up to 7 pax · 7 bags",
          unitKo: "차량",
          unitEn: "vehicle",
          descKo: "가족·그룹 여행에 알맞은 넉넉한 밴. 공항과 마카티·BGC 호텔을 오가는 전용 차량입니다.",
          descEn: "Roomy private van for families and groups between NAIA airport and Makati/BGC hotels.",
          durationKo: "약 45–60분",
          durationEn: "45–60 min",
          price: { base: 2800, perAdult: 0, perChild: 0 },
          paxMode: "adultChild",
          capacity: 7,
          options: [
            {
              id: "direction", ko: "방향", en: "Direction",
              choices: [
                { id: "pickup",  ko: "공항 → 호텔 (도착 픽업)", en: "Airport → Hotel (arrival)", delta: 0 },
                { id: "dropoff", ko: "호텔 → 공항 (출발 샌딩)", en: "Hotel → Airport (departure)", delta: 0 }
              ]
            }
          ],
          includesKo: ["기사 피켓 미팅", "공항 대기 60분 무료", "주유·통행료 포함", "수하물 7개까지"],
          includesEn: ["Name-sign meet & greet", "60 min free airport waiting", "Fuel & tolls included", "Luggage for up to 7"],
          excludesKo: ["대기 60분 초과 시 시간당 ₱300", "아동 카시트 (요청 시 ₱200)"],
          excludesEn: ["₱300/hr after 60 min waiting", "Child seat (₱200 on request)"]
        },
        {
          id: "clark-van",
          ko: "클락 공항 ↔ 마닐라 · 밴",
          en: "Clark Airport ↔ Manila · Van",
          tagKo: "최대 7인 · 장거리",
          tagEn: "Up to 7 pax · Long distance",
          unitKo: "차량",
          unitEn: "vehicle",
          descKo: "클락 국제공항(KNL)과 마닐라 시내 호텔을 잇는 장거리 전용 밴. 편도 기준 요금입니다.",
          descEn: "Long-distance private van between Clark International Airport (KNL) and Metro Manila hotels. One-way fare.",
          durationKo: "약 2–2.5시간",
          durationEn: "2–2.5 hrs",
          price: { base: 5500, perAdult: 0, perChild: 0 },
          paxMode: "adultChild",
          capacity: 7,
          options: [
            {
              id: "direction", ko: "방향", en: "Direction",
              choices: [
                { id: "pickup",  ko: "공항 → 호텔 (도착 픽업)", en: "Airport → Hotel (arrival)", delta: 0 },
                { id: "dropoff", ko: "호텔 → 공항 (출발 샌딩)", en: "Hotel → Airport (departure)", delta: 0 }
              ]
            }
          ],
          includesKo: ["기사 피켓 미팅", "공항 대기 90분 무료", "주유·통행료 포함"],
          includesEn: ["Name-sign meet & greet", "90 min free airport waiting", "Fuel & tolls included"],
          excludesKo: ["대기 90분 초과 시 시간당 ₱500", "아동 카시트 (요청 시 ₱200)"],
          excludesEn: ["₱500/hr after 90 min waiting", "Child seat (₱200 on request)"]
        }
      ]
    },

    /* ══════════ 2. 단독 투어 ══════════ */
    {
      id: "tour",
      icon: "compass",
      ko: "단독 투어",
      en: "Private Tours",
      items: [
        {
          id: "tagaytay",
          ko: "따가이따이 당일 투어",
          en: "Tagaytay Day Tour",
          tagKo: "호텔 픽업 · 전용 차량",
          tagEn: "Hotel pickup · Private car",
          unitKo: "1인",
          unitEn: "person",
          descKo: "타알 화산 전망대와 스카이라인, 카페 거리를 전용 차량으로 여유롭게. 기사가 호텔까지 픽업합니다.",
          descEn: "Taal Volcano viewpoints, Skyline and cafés at your own pace — with private hotel pickup.",
          durationKo: "약 10시간",
          durationEn: "About 10 hrs",
          price: { base: 0, perAdult: 2500, perChild: 1500 },
          paxMode: "adultChild",
          options: [
            {
              id: "vehicle", ko: "차량", en: "Vehicle",
              choices: [
                { id: "sedan", ko: "세단 (최대 3인)", en: "Sedan (up to 3)", delta: 0, capacity: 3 },
                { id: "van",   ko: "밴 (최대 7인)",   en: "Van (up to 7)",   delta: 1200, capacity: 7 }
              ]
            }
          ],
          includesKo: ["왕복 전용 차량", "전담 기사", "주유·통행료"],
          includesEn: ["Round-trip private car", "Dedicated driver", "Fuel & tolls"],
          excludesKo: ["식사·입장료", "가이드 (요청 시 별도)"],
          excludesEn: ["Meals & entrance fees", "Tour guide (on request)"]
        },
        {
          id: "pagsanjan",
          ko: "팍상한 폭포 투어",
          en: "Pagsanjan Falls Tour",
          tagKo: "호텔 픽업 · 보트 포함",
          tagEn: "Hotel pickup · Boat included",
          unitKo: "1인",
          unitEn: "person",
          descKo: "라구나 계곡을 배를 타고 올라 폭포 아래를 지나는 코스. 왕복 차량과 보트 탑승이 포함됩니다.",
          descEn: "Boat ride up the Laguna river gorge to Pagsanjan Falls, with round-trip car and boat included.",
          durationKo: "약 9–10시간",
          durationEn: "About 9–10 hrs",
          price: { base: 0, perAdult: 3200, perChild: 2000 },
          paxMode: "adultChild",
          options: [
            {
              id: "vehicle", ko: "차량", en: "Vehicle",
              choices: [
                { id: "sedan", ko: "세단 (최대 3인)", en: "Sedan (up to 3)", delta: 0, capacity: 3 },
                { id: "van",   ko: "밴 (최대 7인)",   en: "Van (up to 7)",   delta: 1200, capacity: 7 }
              ]
            }
          ],
          includesKo: ["왕복 전용 차량", "전담 기사", "보트 투어 탑승권"],
          includesEn: ["Round-trip private car", "Dedicated driver", "Boat ride ticket"],
          excludesKo: ["점심·식사", "기사·보트 팁"],
          excludesEn: ["Meals", "Driver & boatman tips"]
        },
        {
          id: "batangas",
          ko: "바탕가스 호핑투어",
          en: "Batangas Island Hopping",
          tagKo: "새벽 출발 · 호핑 보트",
          tagEn: "Early start · Island hopping",
          unitKo: "1인",
          unitEn: "person",
          descKo: "바탕가스 해변으로 떠나는 섬 호핑. 호핑 보트와 스노클링 장비가 포함된 당일 코스입니다.",
          descEn: "Day trip to Batangas beaches: island-hopping boat and snorkeling gear included.",
          durationKo: "약 12시간 (새벽 출발)",
          durationEn: "About 12 hrs (early start)",
          price: { base: 0, perAdult: 3800, perChild: 2400 },
          paxMode: "adultChild",
          options: [
            {
              id: "vehicle", ko: "차량", en: "Vehicle",
              choices: [
                { id: "sedan", ko: "세단 (최대 3인)", en: "Sedan (up to 3)", delta: 0, capacity: 3 },
                { id: "van",   ko: "밴 (최대 7인)",   en: "Van (up to 7)",   delta: 1500, capacity: 7 }
              ]
            }
          ],
          includesKo: ["왕복 전용 차량", "전담 기사", "호핑 보트·스노클링 장비"],
          includesEn: ["Round-trip private car", "Dedicated driver", "Hopping boat & snorkeling gear"],
          excludesKo: ["환경세·입장료", "점심", "기사 팁"],
          excludesEn: ["Environmental fees & entrance", "Lunch", "Driver tips"]
        }
      ]
    },

    /* ══════════ 3. 마사지·스파 ══════════ */
    {
      id: "spa",
      icon: "sparkles",
      ko: "마사지·스파",
      en: "Massage & Spa",
      items: [
        {
          id: "oil-90",
          ko: "아로마 오일 마사지 · 90분",
          en: "Aroma Oil Massage · 90 min",
          tagKo: "1–2인 · 매장/호텔",
          tagEn: "1–2 guests · Spa or hotel",
          unitKo: "1인",
          unitEn: "person",
          descKo: "따뜻한 아로마 오일로 전신을 풀어 주는 릴랙스 마사지. 매장 방문 또는 호텔 출장 모두 가능합니다.",
          descEn: "Full-body relaxation massage with warm aromatherapy oil. Visit our spa or book a hotel visit.",
          durationKo: "90분",
          durationEn: "90 min",
          price: { base: 0, perAdult: 900, perChild: 0 },
          paxMode: "guests",
          guests: [1, 2],
          duoDiscount: { minGuests: 2, amount: 100, ko: "2인 동시 시술 할인", en: "Duo booking discount" },
          options: [
            {
              id: "place", ko: "이용 방식", en: "Service type",
              choices: [
                { id: "store", ko: "매장 방문", en: "At our spa",   delta: 0,   pickup: false, storeNote: true },
                { id: "hotel", ko: "호텔 출장", en: "Hotel visit", delta: 300, pickup: true }
              ]
            }
          ],
          includesKo: ["아로마 오일 전신 마사지", "샤워실 · 수건 · 가운", "생수 · 허브차"],
          includesEn: ["Full-body aroma oil massage", "Shower, towels & robe", "Water & herbal tea"],
          excludesKo: ["치료사 팁", "호텔 출장 시 주차비"],
          excludesEn: ["Therapist tip", "Parking fee at hotel visit"]
        },
        {
          id: "oil-120",
          ko: "아로마 오일 마사지 · 120분",
          en: "Aroma Oil Massage · 120 min",
          tagKo: "1–2인 · 매장/호텔",
          tagEn: "1–2 guests · Spa or hotel",
          unitKo: "1인",
          unitEn: "person",
          descKo: "여유 있게 두 시간. 아로마 오일로 목·어깨·다리까지 집중 케어하는 코스입니다.",
          descEn: "Two unhurried hours of aroma oil massage with extra focus on neck, shoulders and legs.",
          durationKo: "120분",
          durationEn: "120 min",
          price: { base: 0, perAdult: 1200, perChild: 0 },
          paxMode: "guests",
          guests: [1, 2],
          duoDiscount: { minGuests: 2, amount: 150, ko: "2인 동시 시술 할인", en: "Duo booking discount" },
          options: [
            {
              id: "place", ko: "이용 방식", en: "Service type",
              choices: [
                { id: "store", ko: "매장 방문", en: "At our spa",   delta: 0,   pickup: false, storeNote: true },
                { id: "hotel", ko: "호텔 출장", en: "Hotel visit", delta: 300, pickup: true }
              ]
            }
          ],
          includesKo: ["아로마 오일 전신 마사지", "샤워실 · 수건 · 가운", "생수 · 허브차"],
          includesEn: ["Full-body aroma oil massage", "Shower, towels & robe", "Water & herbal tea"],
          excludesKo: ["치료사 팁", "호텔 출장 시 주차비"],
          excludesEn: ["Therapist tip", "Parking fee at hotel visit"]
        },
        {
          id: "stone-90",
          ko: "핫스톤 마사지 · 90분",
          en: "Hot Stone Massage · 90 min",
          tagKo: "1–2인 · 매장/호텔",
          tagEn: "1–2 guests · Spa or hotel",
          unitKo: "1인",
          unitEn: "person",
          descKo: "뜨거운 현무암 스톤으로 뭉친 근육을 풀어 주는 딥 릴랙스 마사지입니다.",
          descEn: "Deep relaxation with heated basalt stones melting away muscle tension.",
          durationKo: "90분",
          durationEn: "90 min",
          price: { base: 0, perAdult: 1300, perChild: 0 },
          paxMode: "guests",
          guests: [1, 2],
          duoDiscount: { minGuests: 2, amount: 150, ko: "2인 동시 시술 할인", en: "Duo booking discount" },
          options: [
            {
              id: "place", ko: "이용 방식", en: "Service type",
              choices: [
                { id: "store", ko: "매장 방문", en: "At our spa",   delta: 0,   pickup: false, storeNote: true },
                { id: "hotel", ko: "호텔 출장", en: "Hotel visit", delta: 300, pickup: true }
              ]
            }
          ],
          includesKo: ["핫스톤 전신 마사지", "아로마 오일", "샤워실 · 수건 · 가운"],
          includesEn: ["Hot stone full-body massage", "Aromatherapy oil", "Shower, towels & robe"],
          excludesKo: ["치료사 팁", "호텔 출장 시 주차비"],
          excludesEn: ["Therapist tip", "Parking fee at hotel visit"]
        },
        {
          id: "stone-120",
          ko: "핫스톤 마사지 · 120분",
          en: "Hot Stone Massage · 120 min",
          tagKo: "1–2인 · 매장/호텔",
          tagEn: "1–2 guests · Spa or hotel",
          unitKo: "1인",
          unitEn: "person",
          descKo: "핫스톤과 아로마 오일을 함께 — 두 시간 동안 지친 몸을 집중적으로 풀어 드립니다.",
          descEn: "Two hours of hot stone therapy and aromatherapy oil for a full reset.",
          durationKo: "120분",
          durationEn: "120 min",
          price: { base: 0, perAdult: 1600, perChild: 0 },
          paxMode: "guests",
          guests: [1, 2],
          duoDiscount: { minGuests: 2, amount: 200, ko: "2인 동시 시술 할인", en: "Duo booking discount" },
          options: [
            {
              id: "place", ko: "이용 방식", en: "Service type",
              choices: [
                { id: "store", ko: "매장 방문", en: "At our spa",   delta: 0,   pickup: false, storeNote: true },
                { id: "hotel", ko: "호텔 출장", en: "Hotel visit", delta: 300, pickup: true }
              ]
            }
          ],
          includesKo: ["핫스톤 전신 마사지", "아로마 오일", "샤워실 · 수건 · 가운"],
          includesEn: ["Hot stone full-body massage", "Aromatherapy oil", "Shower, towels & robe"],
          excludesKo: ["치료사 팁", "호텔 출장 시 주차비"],
          excludesEn: ["Therapist tip", "Parking fee at hotel visit"]
        }
      ]
    }
  ],

  /* ── 6) 하단 안내 문구 ───────────────────────────────────────────────── */
  notices: {
    ko: [
      "예약 요청 후 담당자가 카카오톡·WhatsApp으로 확인한 뒤 확정 가능 여부를 안내드립니다. (영업시간 기준 1시간 이내 · 샘플)",
      "표시 금액은 예상 견적이며, 실제 금액은 인원·옵션·현장 상황에 따라 달라질 수 있습니다.",
      "결제는 서비스 이용 시 현장 결제(현금 또는 카드) 기준입니다. (샘플 문구)",
      "픽업 24시간 전까지 무료 변경·취소가 가능하며, 당일 취소 시 요금의 50%가 발생할 수 있습니다. (샘플 문구)",
      "우천 시 투어 일정은 안전을 위해 사전 협의 후 조정될 수 있습니다."
    ],
    en: [
      "After your request, our staff will confirm availability via KakaoTalk or WhatsApp (within 1 hour during business hours · sample).",
      "Amounts shown are estimates; the final price may vary with headcount, options and on-site conditions.",
      "Payment is made on-site at the time of service (cash or card). (Sample text)",
      "Free changes or cancellations up to 24 hours before pickup; same-day cancellations may incur 50%. (Sample text)",
      "Tours may be rescheduled after consultation for safety in case of bad weather."
    ]
  },

  footerNote: {
    ko: "본 페이지는 샘플 데모입니다. 업체명·가격·연락처·안내 문구는 config.js에서 자유롭게 바꿀 수 있습니다.",
    en: "This page is a sample demo. Business name, prices, contacts and notices can be edited in config.js."
  }
};
