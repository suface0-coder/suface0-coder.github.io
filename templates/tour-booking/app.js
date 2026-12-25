/* ============================================================================
   예약·견적 자동 계산 웹 템플릿 — 동작 (app.js)
   ----------------------------------------------------------------------------
   · 업체 정보·가격은 모두 config.js 에서 읽어옵니다. 이 파일은 수정하지 않아도 됩니다.
   · 계산 규칙 : 기본요금(base) + 성인단가×인원(또는 인원×1인단가·2인할인)
                 + 선택 옵션(delta) + 픽업 구역 추가금(surcharge)
   ========================================================================== */
(function () {
  "use strict";

  var CFG = window.BOOKING_CONFIG || {};
  var STORAGE_LANG_KEY = "tourBooking.lang";

  /* ── 아이콘 (인라인 SVG, 외부 라이브러리 없음) ─────────────────────── */
  var ICONS = {
    plane: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
    compass: '<circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"/>',
    sparkles: '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>',
    chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    whatsapp: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M9.3 8.8h1.1l.6 1.6-1 1a6.5 6.5 0 0 0 2.7 2.7l1-1 1.6.6v1.1a1.4 1.4 0 0 1-1.6 1.3 9 9 0 0 1-5.7-5.7 1.4 1.4 0 0 1 1.3-1.6Z"/>',
    send: '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>'
  };

  function icon(name) {
    return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.info) + "</svg>";
  }

  /* ── 공통 유틸 ──────────────────────────────────────────────────────── */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pickLang(lang, ko, en) { return lang === "en" ? en : ko; }

  var I18N = {
    ko: {
      docTitle: function (c) { return c.brand.nameKo + " · 공항 픽드랍 · 단독 투어 · 마사지 예약"; },
      sec1: "어떤 서비스를 찾으세요?",
      sec1Sub: "카테고리를 고르고 상품을 선택하세요",
      sec2: "예약 정보",
      sec2Sub: "날짜·인원·픽업 장소를 입력하면 견적이 바로 계산됩니다",
      sec3: "예상 견적",
      sec3Sub: "선택한 내용이 실시간으로 반영됩니다",
      sec4: "예약 안내",
      date: "날짜",
      time: "희망 시간",
      pax: "인원",
      guests: "예약 인원",
      adults: "성인",
      children: "소아",
      hotel: "호텔 · 주소",
      hotelPh: "예: 그랜드 하얏트 마닐라, 로비",
      zone: "지역 (추가금 자동 반영)",
      name: "예약자 이름",
      namePh: "예: 홍길동",
      contact: "연락처 (카톡 ID / 전화 / WhatsApp)",
      contactPh: "예: 카톡 @honggd 또는 +63 917 000 0000",
      request: "요청사항",
      requestPh: "예: PR102 항공편 14:20 도착 · 아기 카시트 1개 필요",
      included: "포함",
      inclShort: "포함",
      excluded: "불포함",
      base: "기본 요금",
      zoneOnRequest: "별도 안내",
      total: "총 예상 금액",
      stickyTotal: "예상 총액",
      copyLong: "예약 내용 복사하기",
      copyShort: "예약서 복사",
      sendLong: "카카오톡/메신저로 보내기",
      sendShort: "카톡·메신저로 보내기",
      copied: "예약서가 복사되었어요. 메신저에 붙여넣어 보내 주세요.",
      copyFail: "복사에 실패했어요. 다시 한 번 눌러 주세요.",
      errDate: "날짜를 선택해 주세요.",
      errTime: "희망 시간을 선택해 주세요.",
      errHotel: "픽업 호텔·주소를 입력해 주세요.",
      errName: "예약자 이름을 입력해 주세요.",
      errContact: "연락처(카톡 ID · 전화번호)를 입력해 주세요.",
      capOk: function (cap, pax) { return "정원 " + cap + "명 · 현재 " + pax + "명"; },
      capOver: function (pax, cap) { return "선택한 인원(" + pax + "명)이 정원(" + cap + "명)을 초과했어요. 더 큰 차량으로 바꿔 주세요."; },
      guestDiscount: function (amt) { return "2인 동시 시술 시 " + amt + " 할인"; },
      storeVisit: "매장 방문 안내",
      sheetTitle: "어디로 보낼까요?",
      sheetSub: "예약서를 복사했어요. 보낼 메신저를 선택하세요.",
      sheetDemo: "샘플 데모 모드예요 — 지금은 실제로 전송되지 않아요. 복사된 예약서를 업체 카카오톡·WhatsApp 대화창에 붙여넣어 보내 주세요.",
      sheetCopyAgain: "예약서 다시 복사",
      sheetClose: "닫기",
      sample: "샘플",
      demoChannel: "샘플 데모에서는 실제로 연결되지 않아요. 복사한 예약서를 업체 채팅방에 붙여넣어 보내 주세요.",
      guestOne: "1인",
      guestMany: function (n) { return n + "인"; }
    },
    en: {
      docTitle: function (c) { return c.brand.nameEn + " · Airport Transfer, Tours & Spa Booking"; },
      sec1: "What would you like to book?",
      sec1Sub: "Pick a category, then choose an item",
      sec2: "Booking details",
      sec2Sub: "Date, guests and pickup — the quote updates in real time",
      sec3: "Estimated quote",
      sec3Sub: "Updates live as you choose",
      sec4: "Good to know",
      date: "Date",
      time: "Preferred time",
      pax: "Guests",
      guests: "Number of guests",
      adults: "Adults",
      children: "Children",
      hotel: "Hotel · address",
      hotelPh: "e.g. Grand Hyatt Manila, lobby",
      zone: "Area (surcharge applied automatically)",
      name: "Your name",
      namePh: "e.g. Minji Kim",
      contact: "Contact (KakaoTalk ID / phone / WhatsApp)",
      contactPh: "e.g. KakaoTalk @minji or +63 917 000 0000",
      request: "Requests",
      requestPh: "e.g. Flight PR102 arriving 14:20 · 1 child seat needed",
      included: "Included",
      inclShort: "incl.",
      excluded: "Not included",
      base: "Base fare",
      zoneOnRequest: "on request",
      total: "Estimated total",
      stickyTotal: "Estimated total",
      copyLong: "Copy booking summary",
      copyShort: "Copy summary",
      sendLong: "Send via KakaoTalk / Messenger",
      sendShort: "Send via messenger",
      copied: "Booking summary copied — paste it into your messenger.",
      copyFail: "Copy failed. Please try again.",
      errDate: "Please choose a date.",
      errTime: "Please choose a preferred time.",
      errHotel: "Please enter your pickup hotel or address.",
      errName: "Please enter your name.",
      errContact: "Please enter a contact (KakaoTalk ID or phone).",
      capOk: function (cap, pax) { return "Seats for " + cap + " · " + pax + " selected"; },
      capOver: function (pax, cap) { return "Your party (" + pax + ") exceeds the capacity (" + cap + "). Please choose a larger vehicle."; },
      guestDiscount: function (amt) { return "Save " + amt + " when booking 2 guests side by side"; },
      storeVisit: "At our spa",
      sheetTitle: "Where would you like to send it?",
      sheetSub: "Your booking summary is copied. Pick a messenger to open the chat.",
      sheetDemo: "Sample demo mode — nothing is sent yet. Paste the copied summary into the business's KakaoTalk or WhatsApp chat.",
      sheetCopyAgain: "Copy again",
      sheetClose: "Close",
      sample: "sample",
      demoChannel: "In the sample demo this link does not open. Paste the copied summary into the business's chat.",
      guestOne: "1 guest",
      guestMany: function (n) { return n + " guests"; }
    }
  };

  function T() { return I18N[state.lang === "en" ? "en" : "ko"]; }

  /* ── 상태 ───────────────────────────────────────────────────────────── */
  var state = {
    lang: "ko",
    categoryId: "",
    itemId: "",
    date: "",
    time: "09:00",
    adults: 2,
    children: 0,
    guests: 1,
    optionSel: {},
    hotel: "",
    zoneId: "",
    name: "",
    contact: "",
    requests: ""
  };

  var el = {};
  var IDS = [
    "demoStrip", "demoBadge", "brandMark", "brandName", "brandSub", "langKoBtn", "langEnBtn",
    "heroArea", "heroTitle", "heroChips",
    "sec1Title", "sec1Sub", "categoryTabs", "itemGrid", "itemDetail",
    "sec2Title", "sec2Sub", "dateInput", "errDateInput", "timeInput", "errTimeInput",
    "lblDate", "lblTime", "paxBlock", "lblPax", "lblPaxNote", "paxAdultChild", "lblAdults",
    "adultsVal", "lblChildren", "childrenVal", "paxGuests", "guestToggle", "guestHint", "capWarn",
    "optionsWrap", "pickupFields", "lblHotel", "hotelInput", "errHotelInput", "lblZone", "zoneSelect",
    "storeNote", "lblName", "nameInput", "errNameInput", "lblContact", "contactInput", "errContactInput",
    "lblRequest", "requestInput",
    "sec4Title", "noticeList",
    "sec3Title", "sec3Sub", "quoteLines", "lblTotal", "qtAmount", "qtKrw", "quoteNote",
    "footerBrand", "footerNote",
    "stickyBar", "stickyLabel", "stickyTotal", "stickyKrw",
    "copyBtn", "copyLblLong", "copyLblShort", "sendBtn", "sendLblLong", "sendLblShort",
    "toast", "sheetBackdrop", "sheet", "sheetTitle", "sheetSub", "sheetDemo", "sheetDemoText",
    "sheetChannels", "sheetCopyAgain", "sheetClose"
  ];

  function cacheEls() {
    IDS.forEach(function (id) { el[id] = document.getElementById(id); });
  }

  /* ── 날짜 · 금액 ────────────────────────────────────────────────────── */
  function isoDate(d) {
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var dd = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + dd;
  }
  function tomorrowISO() {
    var d = new Date();
    d.setDate(d.getDate() + 1);
    return isoDate(d);
  }
  function formatDateLabel(iso, lang) {
    if (!iso) return "";
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!m) return iso;
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    var wd = lang === "ko"
      ? ["일", "월", "화", "수", "목", "금", "토"][d.getDay()]
      : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()];
    return iso + " (" + wd + ")";
  }

  function fmtMoney(n) {
    var cur = CFG.currency;
    var num = Number(n) || 0;
    return (num < 0 ? "-" : "") + cur.symbol + Math.round(Math.abs(num)).toLocaleString("en-US");
  }
  function krwText(krw, lang) {
    if (krw === null || krw === undefined) return "";
    return lang === "ko"
      ? "약 " + krw.toLocaleString("en-US") + "원"
      : "≈ ₩" + krw.toLocaleString("en-US");
  }

  /* ── config 조회 ────────────────────────────────────────────────────── */
  function findCategory(cfg, id) {
    var cats = cfg.categories || [];
    for (var i = 0; i < cats.length; i++) if (cats[i].id === id) return cats[i];
    return cats[0];
  }
  function findItem(cat, id) {
    var items = (cat && cat.items) || [];
    for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i];
    return items[0];
  }
  function currentCat() { return findCategory(CFG, state.categoryId); }
  function currentItem() { return findItem(currentCat(), state.itemId); }

  function defaultOptionSel(item) {
    var sel = {};
    (item.options || []).forEach(function (opt) {
      if (opt.choices && opt.choices.length) sel[opt.id] = opt.choices[0].id;
    });
    return sel;
  }
  /* 같은 상품군 안에서 상품을 바꿀 때, 이전에 고른 옵션이 새 상품에도 있으면 그대로 유지 */
  function carryOptionSel(item, prev) {
    var sel = {};
    (item.options || []).forEach(function (opt) {
      var choices = opt.choices || [];
      var keep = null;
      if (prev && prev[opt.id]) {
        for (var i = 0; i < choices.length; i++) if (choices[i].id === prev[opt.id]) keep = choices[i].id;
      }
      sel[opt.id] = keep || (choices[0] && choices[0].id);
    });
    return sel;
  }
  function selectedChoices(item, optionSel) {
    return (item.options || []).map(function (opt) {
      var choices = opt.choices || [];
      var picked = null;
      for (var i = 0; i < choices.length; i++) if (choices[i].id === optionSel[opt.id]) picked = choices[i];
      return { opt: opt, choice: picked || choices[0] || { ko: "", en: "", delta: 0 } };
    });
  }
  function pickupRequired(item, sel) {
    var r = item.pickup !== false;
    (sel || []).forEach(function (x) { if (typeof x.choice.pickup === "boolean") r = x.choice.pickup; });
    return r;
  }
  function capacityOf(item, sel) {
    var cap = typeof item.capacity === "number" ? item.capacity : null;
    (sel || []).forEach(function (x) { if (typeof x.choice.capacity === "number") cap = x.choice.capacity; });
    return cap;
  }
  function defaultTimeFor(item) { return item.paxMode === "guests" ? "14:00" : "09:00"; }
  function guestOptions(item) {
    return (item.guests && item.guests.length) ? item.guests : [1, 2];
  }
  function guestLabel(n, lang) {
    var L = I18N[lang === "en" ? "en" : "ko"];
    return n === 1 ? L.guestOne : L.guestMany(n);
  }

  /* ── 견적 계산 (핵심 로직) ──────────────────────────────────────────── */
  function computeQuote(cfg, st) {
    var lang = st.lang === "en" ? "en" : "ko";
    var L = I18N[lang];
    var cur = cfg.currency;
    var cat = findCategory(cfg, st.categoryId);
    var item = findItem(cat, st.itemId);
    var P = item.price || { base: 0, perAdult: 0, perChild: 0 };
    var lines = [];

    /* 1) 기본 요금 (픽드랍 차량 요금 등) */
    if ((P.base || 0) > 0) {
      lines.push({ kind: "base", label: L.base, amount: P.base, plus: false });
    }

    /* 2) 인원 요금 */
    if (item.paxMode === "guests") {
      var g = st.guests || 1;
      if ((P.perAdult || 0) > 0) {
        var glabel = lang === "ko"
          ? item.ko + " × " + g + "인"
          : item.en + " × " + g + " guest" + (g > 1 ? "s" : "");
        lines.push({ kind: "pax", label: glabel, amount: P.perAdult * g, plus: false });
      }
      var dd = item.duoDiscount;
      if (dd && g >= (dd.minGuests || 2) && (dd.amount || 0) > 0) {
        lines.push({ kind: "discount", label: pickLang(lang, dd.ko, dd.en), amount: -dd.amount, plus: false });
      }
    } else {
      if ((P.perAdult || 0) > 0 && st.adults > 0) {
        lines.push({
          kind: "pax",
          label: lang === "ko"
            ? L.adults + " " + st.adults + "명 × " + fmtMoney(P.perAdult)
            : st.adults + " adult" + (st.adults > 1 ? "s" : "") + " × " + fmtMoney(P.perAdult),
          amount: P.perAdult * st.adults,
          plus: false
        });
      }
      if ((P.perChild || 0) > 0 && st.children > 0) {
        lines.push({
          kind: "pax",
          label: lang === "ko"
            ? L.children + " " + st.children + "명 × " + fmtMoney(P.perChild)
            : st.children + " child" + (st.children > 1 ? "ren" : "") + " × " + fmtMoney(P.perChild),
          amount: P.perChild * st.children,
          plus: false
        });
      }
    }

    /* 3) 선택 옵션 (차량·방향·이용 방식 …) */
    var sel = selectedChoices(item, st.optionSel || {});
    sel.forEach(function (x) {
      lines.push({
        kind: "option",
        label: pickLang(lang, x.opt.ko, x.opt.en) + " · " + pickLang(lang, x.choice.ko, x.choice.en),
        amount: x.choice.delta || 0,
        plus: true
      });
    });

    /* 4) 픽업 구역 추가금 */
    var pickup = pickupRequired(item, sel);
    var zone = null;
    if (pickup && cfg.pickupZones && cfg.pickupZones.length) {
      zone = null;
      for (var i = 0; i < cfg.pickupZones.length; i++) if (cfg.pickupZones[i].id === st.zoneId) zone = cfg.pickupZones[i];
      if (!zone) zone = cfg.pickupZones[0];
      lines.push({
        kind: "zone",
        label: lang === "ko" ? "픽업 지역 · " + zone.ko : "Pickup area · " + zone.en,
        amount: zone.custom ? 0 : (zone.surcharge || 0),
        plus: true,
        note: zone.custom ? L.zoneOnRequest : null
      });
    }

    var total = 0;
    lines.forEach(function (l) { total += (l.amount || 0); });

    var krw = (cur.showKrw && cur.code !== "KRW") ? Math.round(total * cur.krwPerUnit) : null;
    var cap = capacityOf(item, sel);
    var paxCount = item.paxMode === "guests" ? (st.guests || 1) : ((st.adults || 0) + (st.children || 0));

    return {
      lang: lang, cat: cat, item: item, lines: lines, total: total, krw: krw,
      pickup: pickup, zone: zone, sel: sel, cap: cap, paxCount: paxCount,
      overCapacity: cap !== null && paxCount > cap
    };
  }

  /* 한 줄 금액 표기: +₱1,200 / -₱100 / 포함 / 별도 안내 */
  function lineValue(l, lang) {
    var L = I18N[lang === "en" ? "en" : "ko"];
    if (l.amount > 0) return (l.plus ? "+" : "") + fmtMoney(l.amount);
    if (l.amount < 0) return fmtMoney(l.amount);
    return l.note || L.inclShort;
  }

  /* ── 예약서 텍스트 (복사 / 메신저 전송용) ───────────────────────────── */
  function buildSummaryText(cfg, st, q) {
    q = q || computeQuote(cfg, st);
    var lang = st.lang === "en" ? "en" : "ko";
    var ko = lang === "ko";
    var item = q.item;
    var other = ko ? item.en : item.ko;
    var cur = cfg.currency;
    var out = [];

    out.push(ko ? "[" + cfg.brand.nameKo + "] 예약 요청서" : "[" + cfg.brand.nameEn + "] Booking Request");
    out.push("━━━━━━━━━━━━━━━━━━━━");

    var dur = ko ? item.durationKo : item.durationEn;
    var nameTxt = item[lang] + (other ? " (" + other + ")" : "");
    if (dur && nameTxt.indexOf(dur) === -1) nameTxt += " · " + dur;
    out.push("▸ " + (ko ? "상품" : "Service") + ": " + nameTxt);

    var dateTxt = st.date ? (formatDateLabel(st.date, lang) + " " + (st.time || "")).trim() : "";
    out.push("▸ " + (ko ? "날짜" : "Date") + ": " + dateTxt);

    var paxTxt;
    if (item.paxMode === "guests") {
      var g = st.guests || 1;
      if (ko) paxTxt = g + "인" + (g >= 2 && item.duoDiscount ? " (동시 시술)" : "");
      else paxTxt = g + " guest" + (g > 1 ? "s" : "") + (g >= 2 && item.duoDiscount ? " (side by side)" : "");
    } else {
      var parts = [];
      if (st.adults > 0) parts.push(ko ? "성인 " + st.adults + "명" : st.adults + " adult" + (st.adults > 1 ? "s" : ""));
      if (st.children > 0) parts.push(ko ? "소아 " + st.children + "명" : st.children + " child" + (st.children > 1 ? "ren" : ""));
      paxTxt = parts.join(" · ");
      if (st.children > 0) paxTxt += ko ? " (총 " + (st.adults + st.children) + "명)" : " (total " + (st.adults + st.children) + ")";
    }
    out.push("▸ " + (ko ? "인원" : "Guests") + ": " + paxTxt);

    q.sel.forEach(function (x) {
      out.push("▸ " + pickLang(lang, x.opt.ko, x.opt.en) + ": " + pickLang(lang, x.choice.ko, x.choice.en));
    });

    if (q.pickup && q.zone) {
      var hotel = (st.hotel || "").trim();
      out.push("▸ " + (ko ? "픽업" : "Pickup") + ": " + pickLang(lang, q.zone.ko, q.zone.en) + (hotel ? " · " + hotel : ""));
    } else {
      var sc = null;
      q.sel.forEach(function (x) { if (x.choice.storeNote) sc = x; });
      if (sc && cfg.store) {
        out.push("▸ " + (ko ? "매장" : "Location") + ": " + pickLang(lang, cfg.store.nameKo, cfg.store.nameEn) + " · " + pickLang(lang, cfg.store.addressKo, cfg.store.addressEn));
      }
    }

    var req = (st.requests || "").trim();
    out.push("▸ " + (ko ? "요청사항" : "Requests") + ": " + (req || (ko ? "없음" : "None")));

    out.push("");
    out.push(ko ? "[요금 내역]" : "[Price breakdown]");
    q.lines.forEach(function (l) {
      out.push("· " + l.label + ": " + lineValue(l, lang));
    });

    out.push("━━━━━━━━━━━━━━━━━━━━");
    var totalLine = ko ? "총 예상 금액: " + fmtMoney(q.total) : "Estimated total: " + fmtMoney(q.total);
    if (q.krw !== null && q.krw !== undefined) totalLine += ko ? " (약 " + q.krw.toLocaleString("en-US") + "원)" : " (≈ ₩" + q.krw.toLocaleString("en-US") + ")";
    out.push(totalLine);
    if (q.krw !== null && q.krw !== undefined) {
      out.push(ko ? "※ 참고 환율 1 " + cur.code + " = " + cur.krwPerUnit + " KRW" : "※ Reference rate: " + cur.code + " 1 = " + cur.krwPerUnit + " KRW");
    }
    out.push("");
    out.push("▸ " + (ko ? "예약자" : "Name") + ": " + (st.name || "").trim());
    out.push("▸ " + (ko ? "연락처" : "Contact") + ": " + (st.contact || "").trim());

    return out.join("\n");
  }

  /* ── 렌더링 : 헤더 · 히어로 ─────────────────────────────────────────── */
  function renderHeader() {
    var lang = state.lang, B = CFG.brand;
    el.brandMark.textContent = B.mark || (B.nameEn || "M").slice(0, 2).toUpperCase();
    el.brandName.textContent = pickLang(lang, B.nameKo, B.nameEn);
    el.brandSub.textContent = pickLang(lang, B.nameEn, B.nameKo);
    el.langKoBtn.classList.toggle("is-active", lang === "ko");
    el.langEnBtn.classList.toggle("is-active", lang === "en");
    el.langKoBtn.setAttribute("aria-pressed", String(lang === "ko"));
    el.langEnBtn.setAttribute("aria-pressed", String(lang === "en"));
    document.documentElement.lang = lang;
    document.title = T().docTitle(CFG);

    var badge = (CFG.demoBadge && CFG.demoBadge[lang === "en" ? "en" : "ko"]) || "";
    el.demoStrip.hidden = !badge;
    el.demoBadge.textContent = badge;
  }

  function renderHero() {
    var B = CFG.brand, lang = state.lang;
    el.heroArea.textContent = pickLang(lang, B.areaKo, B.areaEn);
    el.heroTitle.textContent = pickLang(lang, B.sloganKo, B.sloganEn);
    el.heroChips.innerHTML = (B.highlights || []).map(function (h) {
      return '<li class="hero-chip">' + icon("check") + "<span>" + esc(pickLang(lang, h.ko, h.en)) + "</span></li>";
    }).join("");
  }

  function renderSectionHeads() {
    var L = T();
    el.sec1Title.textContent = L.sec1;
    el.sec1Sub.textContent = L.sec1Sub;
    el.sec2Title.textContent = L.sec2;
    el.sec2Sub.textContent = L.sec2Sub;
    el.sec3Title.textContent = L.sec3;
    el.sec3Sub.textContent = L.sec3Sub;
    el.sec4Title.textContent = L.sec4;
  }

  /* ── 렌더링 : 카테고리 · 상품 ───────────────────────────────────────── */
  function renderTabs() {
    var lang = state.lang;
    el.categoryTabs.style.setProperty("--cols", String(Math.max(1, (CFG.categories || []).length)));
    el.categoryTabs.innerHTML = (CFG.categories || []).map(function (c) {
      var active = c.id === state.categoryId;
      return '<button type="button" role="tab" aria-selected="' + active + '" class="tab' + (active ? " is-active" : "") + '" data-cat="' + esc(c.id) + '">' +
        '<span class="tab-ico">' + icon(c.icon || "compass") + "</span>" +
        '<span class="tab-label">' + esc(pickLang(lang, c.ko, c.en)) + "</span>" +
        "</button>";
    }).join("");
  }

  function renderItems() {
    var cat = currentCat(), lang = state.lang, cur = CFG.currency;
    el.itemGrid.dataset.count = String((cat.items || []).length);
    el.itemGrid.innerHTML = (cat.items || []).map(function (item) {
      var active = item.id === state.itemId;
      var P = item.price || {};
      var lead = (P.perAdult || 0) > 0 ? P.perAdult : (P.base || 0);
      var hasRange = ((P.perChild || 0) > 0 && P.perChild !== P.perAdult) ||
        (item.options || []).some(function (o) {
          return (o.choices || []).some(function (c) { return (c.delta || 0) > 0; });
        });
      var unit = lang === "ko" ? (item.unitKo || "") : (item.unitEn || "");
      var alt = lang === "ko" ? item.en : item.ko;
      var tag = lang === "ko" ? item.tagKo : item.tagEn;
      var desc = lang === "ko" ? item.descKo : item.descEn;
      var dur = lang === "ko" ? item.durationKo : item.durationEn;

      return '<button type="button" class="item-card' + (active ? " is-active" : "") + '" aria-pressed="' + active + '" data-item="' + esc(item.id) + '">' +
        '<span class="item-check" aria-hidden="true">' + icon("check") + "</span>" +
        (tag ? '<span class="item-tag">' + esc(tag) + "</span>" : "") +
        '<span class="item-name">' + esc(item[lang]) + "</span>" +
        (alt ? '<span class="item-alt">' + esc(alt) + "</span>" : "") +
        '<span class="item-desc">' + esc(desc || "") + "</span>" +
        '<span class="item-foot">' +
          '<span class="item-price">' + esc(cur.symbol) + Number(lead || 0).toLocaleString("en-US") +
            (hasRange ? '<span class="tilde">~</span>' : "") +
            (unit ? '<span class="item-unit">' + esc(" / " + unit) + "</span>" : "") +
          "</span>" +
          (dur ? '<span class="item-dur">' + icon("clock") + esc(dur) + "</span>" : "") +
        "</span>" +
      "</button>";
    }).join("");
  }

  function renderDetail() {
    var item = currentItem(), lang = state.lang, T_ = T();
    var inc = (lang === "ko" ? item.includesKo : item.includesEn) || [];
    var exc = (lang === "ko" ? item.excludesKo : item.excludesEn) || [];
    var dur = lang === "ko" ? item.durationKo : item.durationEn;

    el.itemDetail.innerHTML =
      '<div class="detail-head">' +
        '<span class="detail-title">' + esc(item[lang]) + "</span>" +
        (dur ? '<span class="detail-dur">' + icon("clock") + esc(dur) + "</span>" : "") +
      "</div>" +
      '<div class="detail-cols">' +
        '<div class="detail-col"><h4>' + icon("check") + esc(T_.included) + "</h4><ul>" +
          inc.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") +
        "</ul></div>" +
        '<div class="detail-col is-exc"><h4>' + icon("x") + esc(T_.excluded) + "</h4><ul>" +
          exc.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") +
        "</ul></div>" +
      "</div>";
  }

  /* ── 렌더링 : 폼 ────────────────────────────────────────────────────── */
  function renderPaxValues() {
    el.adultsVal.textContent = String(state.adults);
    el.childrenVal.textContent = String(state.children);
    function setDisabled(step, dir, disabled) {
      var b = el.paxBlock.querySelector('[data-step="' + step + '"][data-dir="' + dir + '"]');
      if (b) b.disabled = disabled;
    }
    setDisabled("adults", "-1", state.adults <= 1);
    setDisabled("adults", "1", state.adults >= 20);
    setDisabled("children", "-1", state.children <= 0);
    setDisabled("children", "1", state.children >= 10);
  }

  function renderGuestToggle() {
    var item = currentItem(), lang = state.lang;
    var opts = guestOptions(item);
    if (opts.indexOf(state.guests) === -1) state.guests = opts[0];
    el.guestToggle.innerHTML = opts.map(function (n) {
      var active = n === state.guests;
      return '<button type="button" role="radio" aria-checked="' + active + '" class="guest-btn' + (active ? " is-active" : "") + '" data-guests="' + n + '">' + esc(guestLabel(n, lang)) + "</button>";
    }).join("");
    var dd = item.duoDiscount;
    el.guestHint.hidden = !dd;
    el.guestHint.textContent = dd ? T().guestDiscount(fmtMoney(dd.amount)) : "";
  }

  function renderOptions() {
    var item = currentItem(), lang = state.lang;
    el.optionsWrap.innerHTML = (item.options || []).map(function (opt) {
      var cur = state.optionSel[opt.id];
      var lblId = "optlbl-" + opt.id;
      return '<div class="opt-group">' +
        '<p class="opt-label" id="' + esc(lblId) + '">' + esc(pickLang(lang, opt.ko, opt.en)) + "</p>" +
        '<div class="opt-pills" role="radiogroup" aria-labelledby="' + esc(lblId) + '">' +
        (opt.choices || []).map(function (ch) {
          var active = ch.id === cur;
          return '<button type="button" role="radio" aria-checked="' + active + '" class="opt-pill' + (active ? " is-active" : "") + '" data-opt="' + esc(opt.id) + '" data-choice="' + esc(ch.id) + '">' + esc(pickLang(lang, ch.ko, ch.en)) + "</button>";
        }).join("") +
        "</div></div>";
    }).join("");
  }

  function renderZoneSelect() {
    var lang = state.lang, zones = CFG.pickupZones || [];
    el.zoneSelect.innerHTML = zones.map(function (z) {
      var extra = (!z.custom && (z.surcharge || 0) > 0) ? " (+" + CFG.currency.symbol + Number(z.surcharge).toLocaleString("en-US") + ")" : "";
      return '<option value="' + esc(z.id) + '">' + esc(pickLang(lang, z.ko, z.en) + extra) + "</option>";
    }).join("");
    var exists = false;
    zones.forEach(function (z) { if (z.id === state.zoneId) exists = true; });
    if (exists) {
      el.zoneSelect.value = state.zoneId;
    } else if (zones.length) {
      state.zoneId = zones[0].id;
      el.zoneSelect.value = state.zoneId;
    }
  }

  function renderFormStatic() {
    var L = T(), lang = state.lang, item = currentItem();

    el.lblDate.textContent = L.date;
    el.lblTime.textContent = L.time;
    el.lblHotel.textContent = L.hotel;
    el.lblZone.textContent = L.zone;
    el.lblName.textContent = L.name;
    el.lblContact.textContent = L.contact;
    el.lblRequest.textContent = L.request;

    el.hotelInput.placeholder = L.hotelPh;
    el.nameInput.placeholder = L.namePh;
    el.contactInput.placeholder = L.contactPh;
    el.requestInput.placeholder = L.requestPh;

    var isGuests = item.paxMode === "guests";
    el.paxAdultChild.hidden = isGuests;
    el.paxGuests.hidden = !isGuests;
    el.lblPax.textContent = isGuests ? L.guests : L.pax;
    el.lblPaxNote.textContent = isGuests ? "" : pickLang(lang, CFG.paxNote ? CFG.paxNote.ko : "", CFG.paxNote ? CFG.paxNote.en : "");
    el.lblAdults.textContent = L.adults;
    el.lblChildren.textContent = L.children;

    renderPaxValues();
    if (isGuests) renderGuestToggle();
  }

  /* ── 렌더링 : 견적 · 하단 바 · 안내 ─────────────────────────────────── */
  function renderQuote(q) {
    var lang = state.lang, L = T();
    el.quoteLines.innerHTML = q.lines.map(function (l) {
      var val = lineValue(l, lang);
      var valCls = l.amount === 0 ? " q-note" : "";
      var rowCls = l.amount < 0 ? " is-discount" : "";
      return '<div class="q-line' + rowCls + '"><span class="q-label">' + esc(l.label) + '</span><span class="q-val' + valCls + '">' + esc(val) + "</span></div>";
    }).join("");

    el.qtAmount.textContent = fmtMoney(q.total);
    el.qtKrw.textContent = krwText(q.krw, lang);
    el.qtKrw.hidden = !el.qtKrw.textContent;
    el.lblTotal.textContent = L.total;
    el.quoteNote.textContent = pickLang(lang, CFG.currency.krwNoteKo, CFG.currency.krwNoteEn) || "";
  }

  function renderSticky(q) {
    var L = T(), lang = state.lang;
    el.stickyLabel.textContent = L.stickyTotal;
    el.stickyTotal.textContent = fmtMoney(q.total);
    el.stickyKrw.textContent = krwText(q.krw, lang);
    el.stickyKrw.hidden = !el.stickyKrw.textContent;
    el.copyLblLong.textContent = L.copyLong;
    el.copyLblShort.textContent = L.copyShort;
    el.sendLblLong.textContent = L.sendLong;
    el.sendLblShort.textContent = L.sendShort;
    el.copyBtn.setAttribute("aria-label", L.copyLong);
    el.sendBtn.setAttribute("aria-label", L.sendLong);
  }

  function renderCapWarn(q) {
    var L = T();
    if (q.cap === null || q.cap === undefined) {
      el.capWarn.hidden = true;
      return;
    }
    el.capWarn.hidden = false;
    if (q.overCapacity) {
      el.capWarn.className = "cap-warn is-over";
      el.capWarn.textContent = L.capOver(q.paxCount, q.cap);
    } else {
      el.capWarn.className = "cap-warn";
      el.capWarn.textContent = L.capOk(q.cap, q.paxCount);
    }
  }

  function renderPickupVisibility(q) {
    el.pickupFields.hidden = !q.pickup;
    if (!q.pickup) clearFieldError("hotelInput");

    var storeChoice = null;
    q.sel.forEach(function (x) { if (x.choice.storeNote) storeChoice = x; });
    if (!q.pickup && storeChoice && CFG.store) {
      var s = CFG.store, lang = state.lang;
      el.storeNote.innerHTML = "<b>" + esc(T().storeVisit) + "</b> · " +
        esc(pickLang(lang, s.nameKo, s.nameEn)) + " · " +
        esc(pickLang(lang, s.addressKo, s.addressEn)) + " · " +
        esc(pickLang(lang, s.hoursKo, s.hoursEn));
      el.storeNote.hidden = false;
    } else {
      el.storeNote.hidden = true;
    }
  }

  function renderNotices() {
    var lang = state.lang;
    var list = (CFG.notices && CFG.notices[lang === "en" ? "en" : "ko"]) || [];
    el.noticeList.innerHTML = list.map(function (n) {
      return "<li>" + icon("info") + "<span>" + esc(n) + "</span></li>";
    }).join("");
  }

  function renderFooter() {
    var lang = state.lang, B = CFG.brand;
    el.footerBrand.textContent = B.nameKo + " · " + B.nameEn;
    el.footerNote.textContent = (CFG.footerNote && pickLang(lang, CFG.footerNote.ko, CFG.footerNote.en)) || "";
  }

  function renderDynamic() {
    var q = computeQuote(CFG, state);
    renderQuote(q);
    renderSticky(q);
    renderCapWarn(q);
    renderPickupVisibility(q);
    return q;
  }

  function renderAll() {
    renderHeader();
    renderHero();
    renderSectionHeads();
    renderTabs();
    renderItems();
    renderDetail();
    renderFormStatic();
    renderOptions();
    renderZoneSelect();
    renderDynamic();
    renderNotices();
    renderFooter();
    syncBarHeight();
  }

  /* ── 토스트 · 필드 오류 ─────────────────────────────────────────────── */
  var toastTimer = null;
  function toast(msg) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove("show"); }, 3200);
  }

  function errIdFor(id) { return "err" + id.charAt(0).toUpperCase() + id.slice(1); }
  function setFieldError(id, msg) {
    var input = document.getElementById(id);
    var p = document.getElementById(errIdFor(id));
    if (input) input.classList.add("invalid");
    if (p) { p.textContent = msg; p.hidden = false; }
  }
  function clearFieldError(id) {
    var input = document.getElementById(id);
    var p = document.getElementById(errIdFor(id));
    if (input) input.classList.remove("invalid");
    if (p) { p.hidden = true; p.textContent = ""; }
  }
  function clearAllErrors() {
    ["dateInput", "timeInput", "hotelInput", "nameInput", "contactInput"].forEach(clearFieldError);
  }

  function validate() {
    clearAllErrors();
    var q = computeQuote(CFG, state);
    var L = T();
    var errs = [];
    if (!state.date) errs.push({ id: "dateInput", msg: L.errDate });
    if (!state.time) errs.push({ id: "timeInput", msg: L.errTime });
    if (q.pickup && !String(state.hotel || "").trim()) errs.push({ id: "hotelInput", msg: L.errHotel });
    if (!String(state.name || "").trim()) errs.push({ id: "nameInput", msg: L.errName });
    if (!String(state.contact || "").trim()) errs.push({ id: "contactInput", msg: L.errContact });

    if (errs.length) {
      errs.forEach(function (e) { setFieldError(e.id, e.msg); });
      var first = document.getElementById(errs[0].id);
      if (first) {
        first.focus({ preventScroll: true });
        first.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      toast(errs[0].msg);
      return false;
    }
    return true;
  }

  /* ── 클립보드 복사 ──────────────────────────────────────────────────── */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      ta.style.left = "0";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  var lastSummaryText = "";

  function handleCopy() {
    if (!validate()) return Promise.resolve(false);
    lastSummaryText = buildSummaryText(CFG, state, computeQuote(CFG, state));
    return copyText(lastSummaryText).then(function (ok) {
      toast(ok ? T().copied : T().copyFail);
      return ok;
    });
  }

  function handleSend() {
    if (!validate()) return Promise.resolve(false);
    lastSummaryText = buildSummaryText(CFG, state, computeQuote(CFG, state));
    return copyText(lastSummaryText).then(function (ok) {
      if (!ok) toast(T().copyFail);
      openSheet();
      return ok;
    });
  }

  /* ── 메신저 시트 ────────────────────────────────────────────────────── */
  function channelHref(ch, text) {
    var href = String(ch.href || "");
    var t = encodeURIComponent(text);
    if (ch.prefill === "query") return href + (href.indexOf("?") >= 0 ? "&" : "?") + "text=" + t;
    if (ch.prefill === "telegram") return "https://t.me/share/url?text=" + t;
    return href;
  }

  function renderSheet() {
    var lang = state.lang, L = T();
    var demoMode = CFG.mode === "demo";
    el.sheetTitle.textContent = L.sheetTitle;
    el.sheetSub.textContent = L.sheetSub;
    el.sheetDemo.hidden = !demoMode;
    el.sheetDemoText.textContent = L.sheetDemo;
    el.sheetDemo.classList.remove("pulse");
    el.sheetCopyAgain.textContent = L.sheetCopyAgain;
    el.sheetClose.textContent = L.sheetClose;

    var text = lastSummaryText || buildSummaryText(CFG, state, computeQuote(CFG, state));

    el.sheetChannels.innerHTML = (CFG.channels || []).map(function (ch) {
      var isDemo = demoMode || !ch.href;
      var label = pickLang(lang, ch.labelKo, ch.labelEn);
      var handle = pickLang(lang, ch.handleKo, ch.handleEn);
      var inner =
        '<span class="channel-ico">' + icon(ch.icon || "chat") + "</span>" +
        '<span class="channel-body">' +
          '<span class="channel-name">' + esc(label) + (isDemo ? '<span class="pill-sample">' + esc(L.sample) + "</span>" : "") + "</span>" +
          '<span class="channel-sub">' + esc(handle || "") + "</span>" +
        "</span>" +
        '<span class="channel-arrow">' + icon("chevron") + "</span>";
      if (isDemo) {
        return '<button type="button" class="channel" data-demo-channel="' + esc(ch.id) + '">' + inner + "</button>";
      }
      var href = channelHref(ch, text);
      var external = /^https?:/i.test(href);
      return '<a class="channel" href="' + esc(href) + '"' + (external ? ' target="_blank" rel="noopener noreferrer"' : "") + ">" + inner + "</a>";
    }).join("");
  }

  function openSheet() {
    renderSheet();
    el.sheetBackdrop.hidden = false;
    document.body.classList.add("sheet-open");
    el.sheetClose.focus({ preventScroll: true });
  }
  function closeSheet() {
    el.sheetBackdrop.hidden = true;
    document.body.classList.remove("sheet-open");
  }
  function showDemoChannelFeedback() {
    el.sheetDemo.classList.remove("pulse");
    void el.sheetDemo.offsetWidth;
    el.sheetDemo.classList.add("pulse");
    toast(T().demoChannel);
  }

  /* ── 상태 변경 핸들러 ───────────────────────────────────────────────── */
  function setLang(lang) {
    if (lang !== "ko" && lang !== "en") return;
    state.lang = lang;
    try { localStorage.setItem(STORAGE_LANG_KEY, lang); } catch (e) { /* ignore */ }
    try {
      if (location.search && location.search.indexOf("lang=") >= 0) {
        var url = new URL(location.href);
        url.searchParams.set("lang", lang);
        history.replaceState(null, "", url.toString());
      }
    } catch (e) { /* ignore */ }
    renderAll();
  }

  function selectCategory(id) {
    var found = null;
    (CFG.categories || []).forEach(function (c) { if (c.id === id) found = c; });
    if (!found || state.categoryId === id) return;
    var prevItem = currentItem();
    state.categoryId = id;
    var next = found.items[0];
    state.itemId = next.id;
    state.optionSel = defaultOptionSel(next);
    var gopts = guestOptions(next);
    if (next.paxMode === "guests" && gopts.indexOf(state.guests) === -1) state.guests = gopts[0];

    if (!state.time || state.time === defaultTimeFor(prevItem) || state.time === "09:00" || state.time === "14:00") {
      state.time = defaultTimeFor(next);
      if (el.timeInput) el.timeInput.value = state.time;
    }
    renderAll();
  }

  function selectItem(id) {
    var cat = currentCat(), item = null;
    (cat.items || []).forEach(function (i) { if (i.id === id) item = i; });
    if (!item || item.id === state.itemId) return;
    state.itemId = item.id;
    state.optionSel = carryOptionSel(item, state.optionSel);
    var gopts = guestOptions(item);
    if (item.paxMode === "guests" && gopts.indexOf(state.guests) === -1) state.guests = gopts[0];
    renderAll();
  }

  function changeCount(key, dir) {
    if (key === "adults") state.adults = Math.min(20, Math.max(1, state.adults + dir));
    if (key === "children") state.children = Math.min(10, Math.max(0, state.children + dir));
    renderPaxValues();
    renderDynamic();
  }

  function syncBarHeight() {
    if (!el.stickyBar) return;
    var h = Math.ceil(el.stickyBar.getBoundingClientRect().height);
    document.documentElement.style.setProperty("--bar-h", h + "px");
  }

  /* ── 이벤트 ─────────────────────────────────────────────────────────── */
  function bindEvents() {
    var langBtns = document.querySelectorAll(".lang-btn");
    for (var i = 0; i < langBtns.length; i++) {
      langBtns[i].addEventListener("click", function () { setLang(this.getAttribute("data-lang")); });
    }

    el.categoryTabs.addEventListener("click", function (e) {
      var t = e.target.closest("[data-cat]");
      if (t) selectCategory(t.getAttribute("data-cat"));
    });

    el.itemGrid.addEventListener("click", function (e) {
      var t = e.target.closest("[data-item]");
      if (t) selectItem(t.getAttribute("data-item"));
    });

    el.paxBlock.addEventListener("click", function (e) {
      var t = e.target.closest("[data-step]");
      if (!t || t.disabled) return;
      changeCount(t.getAttribute("data-step"), parseInt(t.getAttribute("data-dir"), 10) || 0);
    });

    el.guestToggle.addEventListener("click", function (e) {
      var t = e.target.closest("[data-guests]");
      if (!t) return;
      state.guests = parseInt(t.getAttribute("data-guests"), 10) || 1;
      renderGuestToggle();
      renderDynamic();
    });

    el.optionsWrap.addEventListener("click", function (e) {
      var t = e.target.closest("[data-opt]");
      if (!t) return;
      state.optionSel[t.getAttribute("data-opt")] = t.getAttribute("data-choice");
      renderOptions();
      renderDynamic();
    });

    el.zoneSelect.addEventListener("change", function () {
      state.zoneId = el.zoneSelect.value;
      renderDynamic();
    });

    el.hotelInput.addEventListener("input", function () { state.hotel = el.hotelInput.value; clearFieldError("hotelInput"); });
    el.nameInput.addEventListener("input", function () { state.name = el.nameInput.value; clearFieldError("nameInput"); });
    el.contactInput.addEventListener("input", function () { state.contact = el.contactInput.value; clearFieldError("contactInput"); });
    el.requestInput.addEventListener("input", function () { state.requests = el.requestInput.value; });
    el.dateInput.addEventListener("input", function () { state.date = el.dateInput.value; clearFieldError("dateInput"); });
    el.timeInput.addEventListener("input", function () { state.time = el.timeInput.value; clearFieldError("timeInput"); });

    el.copyBtn.addEventListener("click", function () { handleCopy(); });
    el.sendBtn.addEventListener("click", function () { handleSend(); });

    el.sheetBackdrop.addEventListener("click", function (e) {
      if (e.target === el.sheetBackdrop) closeSheet();
    });
    el.sheetClose.addEventListener("click", closeSheet);
    el.sheetCopyAgain.addEventListener("click", function () { handleCopy(); });
    el.sheetChannels.addEventListener("click", function (e) {
      var t = e.target.closest("[data-demo-channel]");
      if (t) { e.preventDefault(); showDemoChannelFeedback(); }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !el.sheetBackdrop.hidden) closeSheet();
    });

    if (window.ResizeObserver) {
      try { new ResizeObserver(syncBarHeight).observe(el.stickyBar); } catch (e) { /* ignore */ }
    }
    window.addEventListener("resize", syncBarHeight);
  }

  /* ── 초기화 ─────────────────────────────────────────────────────────── */
  function initialLang() {
    try {
      var q = new URLSearchParams(location.search).get("lang");
      if (q === "en" || q === "ko") return q;
      var s = localStorage.getItem(STORAGE_LANG_KEY);
      if (s === "en" || s === "ko") return s;
    } catch (e) { /* ignore */ }
    return "ko";
  }

  function boot() {
    state.lang = initialLang();
    var cat = CFG.categories[0];
    var item = cat.items[0];
    state.categoryId = cat.id;
    state.itemId = item.id;
    state.optionSel = defaultOptionSel(item);
    state.zoneId = (CFG.pickupZones && CFG.pickupZones.length) ? CFG.pickupZones[0].id : "";
    state.date = tomorrowISO();
    state.time = defaultTimeFor(item);

    el.dateInput.min = isoDate(new Date());
    el.dateInput.value = state.date;
    el.timeInput.value = state.time;
  }

  function init() {
    cacheEls();
    if (!CFG || !CFG.brand || !CFG.categories || !CFG.categories.length) {
      var main = document.querySelector("main");
      if (main) {
        main.innerHTML = '<p style="max-width:560px;margin:48px auto;padding:0 20px;text-align:center;font-weight:600">config.js 설정을 불러오지 못했어요. 파일 경로(config.js)를 확인해 주세요.</p>';
      }
      return;
    }
    boot();
    bindEvents();
    renderAll();
    syncBarHeight();
  }

  /* 테스트·디버그용 공개 API (페이지 동작에는 영향 없음) */
  window.TourBooking = {
    cfg: CFG,
    getState: function () { return JSON.parse(JSON.stringify(state)); },
    quote: function (st) { return computeQuote(CFG, st || state); },
    summary: function (st) { var s = st || state; return buildSummaryText(CFG, s, computeQuote(CFG, s)); },
    setLang: setLang,
    selectCategory: selectCategory,
    selectItem: selectItem
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
