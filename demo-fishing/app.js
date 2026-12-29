/* ==========================================================================
   해오름호 예약 시스템 — 선상낚시 좌석 예약 데모 (Wishket #160318)
   Pure static JS · no backend · no external API · sample data only
   ========================================================================== */
(function () {
  'use strict';

  /* ----------------------------------------------------------------------
     Constants & seed data
     ---------------------------------------------------------------------- */
  var SEAT_SIZE = 44;

  // Seat centre coordinates on the 440 x 522 top-down hull SVG.
  // Bow 1–4 · Port 5–8 · Starboard 9–12 · Stern 13–16
  var SEATS = [
    { n: 1, x: 142, y: 118 }, { n: 2, x: 194, y: 118 }, { n: 3, x: 246, y: 118 }, { n: 4, x: 298, y: 118 },
    { n: 5, x: 118, y: 186 }, { n: 6, x: 118, y: 242 }, { n: 7, x: 118, y: 298 }, { n: 8, x: 118, y: 354 },
    { n: 9, x: 322, y: 186 }, { n: 10, x: 322, y: 242 }, { n: 11, x: 322, y: 298 }, { n: 12, x: 322, y: 354 },
    { n: 13, x: 142, y: 426 }, { n: 14, x: 194, y: 426 }, { n: 15, x: 246, y: 426 }, { n: 16, x: 298, y: 426 }
  ];

  var OTHER_NAMES = ['김민수', '이지연', '최현우', '박서연', '정우성', '한지민'];
  var URGENT_THRESHOLD = 4; // remaining <= 4 → 마감 임박

  var state = {
    view: 'customer',
    tripId: 't0109',
    selected: new Set(),
    receiptId: null,
    draft: { name: '', phone: '', memo: '' },
    formErrors: {},
    adminFilter: 'all',
    trips: [
      {
        id: 't0109', code: '0109', md: '1/9', wd: '토', wdLong: '토요일', dateLabel: '1/9 (토)',
        title: '우럭·광어 종일', depart: '05:30', arrive: '15:30',
        timeShort: '05:30–15:30', timeFull: '05:30 출항 · 15:30 입항',
        duration: '종일 10시간', price: 95000, capacity: 16, weather: 'ok', counter: 3
      },
      {
        id: 't0110', code: '0110', md: '1/10', wd: '일', wdLong: '일요일', dateLabel: '1/10 (일)',
        title: '참돔 타이라바', depart: '06:00', arrive: '15:00',
        timeShort: '06:00–15:00', timeFull: '06:00 출항 · 15:00 입항',
        duration: '9시간', price: 120000, capacity: 16, weather: 'check', counter: 3
      },
      {
        id: 't0113', code: '0113', md: '1/13', wd: '수', wdLong: '수요일', dateLabel: '1/13 (수)',
        title: '야간 갈치', depart: '18:30', arrive: '익일 03:30',
        timeShort: '18:30–익일 03:30', timeFull: '18:30 출항 · 익일 03:30 입항',
        duration: '야간 9시간', price: 85000, capacity: 16, weather: 'ok', counter: 6
      }
    ],
    bookings: [
      /* 1/9 우럭·광어 종일 */
      { id: 'HR-0109-01', tripId: 't0109', seq: 1, name: '김도현', phone: '010-2841-7730', seats: [1, 2], status: 'confirmed', memo: '아버지와 함께 · 우럭 채비', createdAt: '12/28 19:42', source: 'customer' },
      { id: 'HR-0109-02', tripId: 't0109', seq: 2, name: '이승우', phone: '010-3917-2048', seats: [9, 10], status: 'confirmed', memo: '', createdAt: '12/29 08:15', source: 'customer' },
      { id: 'HR-0109-03', tripId: 't0109', seq: 3, name: '박정호', phone: '010-5502-6614', seats: [5, 6], status: 'pending', memo: '초보 2명 · 대여 장비 필요', createdAt: '12/29 21:07', source: 'customer' },

      /* 1/10 참돔 타이라바 — 기상 확인중 */
      { id: 'HR-0110-01', tripId: 't0110', seq: 1, name: '최유진', phone: '010-7724-1180', seats: [3, 4], status: 'confirmed', memo: '', createdAt: '12/28 11:20', source: 'customer' },
      { id: 'HR-0110-02', tripId: 't0110', seq: 2, name: '정재훈', phone: '010-4106-9253', seats: [11], status: 'confirmed', memo: '타이라바 로드 지참', createdAt: '12/28 16:05', source: 'customer' },
      { id: 'HR-0110-03', tripId: 't0110', seq: 3, name: '한소영', phone: '010-2389-4471', seats: [15], status: 'pending', memo: '여성 1인 · 구명조끼 문의', createdAt: '12/29 20:31', source: 'customer' },

      /* 1/13 야간 갈치 — 마감 임박 */
      { id: 'HR-0113-01', tripId: 't0113', seq: 1, name: '강민철', phone: '010-9012-3348', seats: [1, 2, 3, 4], status: 'confirmed', memo: '4인 일행 · 채비 일체 지참', createdAt: '12/27 14:10', source: 'customer' },
      { id: 'HR-0113-02', tripId: 't0113', seq: 2, name: '오세훈', phone: '010-6621-0875', seats: [9, 10], status: 'confirmed', memo: '', createdAt: '12/27 18:53', source: 'customer' },
      { id: 'HR-0113-03', tripId: 't0113', seq: 3, name: '윤하늘', phone: '010-3357-7102', seats: [11, 12], status: 'confirmed', memo: '', createdAt: '12/28 09:27', source: 'customer' },
      { id: 'HR-0113-04', tripId: 't0113', seq: 4, name: '서지훈', phone: '010-8110-4536', seats: [5], status: 'confirmed', memo: '', createdAt: '12/28 15:44', source: 'customer' },
      { id: 'HR-0113-05', tripId: 't0113', seq: 5, name: '문태호', phone: '010-1946-8031', seats: [6], status: 'confirmed', memo: '', createdAt: '12/28 21:02', source: 'customer' },
      { id: 'HR-0113-06', tripId: 't0113', seq: 6, name: '배성민', phone: '010-7433-5529', seats: [7, 8], status: 'pending', memo: '2인 · 집어등 추가 문의', createdAt: '12/29 22:18', source: 'customer' }
    ]
  };

  /* ----------------------------------------------------------------------
     Helpers
     ---------------------------------------------------------------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function numFmt(n) { return Number(n).toLocaleString('ko-KR'); }
  function won(n) { return numFmt(n) + '원'; }
  function icon(name, cls) {
    return '<svg class="' + (cls || 'ic') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function nowStamp() {
    var d = new Date();
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function formatPhone(value) {
    var d = String(value).replace(/\D/g, '').slice(0, 11);
    if (d.length < 4) return d;
    if (d.length < 8) return d.slice(0, 3) + '-' + d.slice(3, 7);
    return d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7);
  }
  function seatsText(seats) {
    return seats.slice().sort(function (a, b) { return a - b; }).join('·');
  }

  /* ----------------------------------------------------------------------
     Data derivations
     ---------------------------------------------------------------------- */
  function getTrip(id) {
    var tid = id || state.tripId;
    for (var i = 0; i < state.trips.length; i++) if (state.trips[i].id === tid) return state.trips[i];
    return state.trips[0];
  }
  function tripBookings(tripId) {
    return state.bookings.filter(function (b) { return b.tripId === tripId; });
  }
  // seat number -> { status: 'pending' | 'confirmed', booking }
  function seatLedger(tripId) {
    var map = new Map();
    state.bookings.forEach(function (b) {
      if (b.tripId !== tripId) return;
      if (b.status !== 'pending' && b.status !== 'confirmed') return;
      b.seats.forEach(function (s) { map.set(s, { status: b.status, booking: b }); });
    });
    return map;
  }
  function tripStats(trip) {
    var list = tripBookings(trip.id);
    var confirmedSeats = 0, pendingSeats = 0, confirmedCount = 0, pendingCount = 0, confAmount = 0, pendAmount = 0;
    list.forEach(function (b) {
      var n = b.seats.length;
      if (b.status === 'confirmed') { confirmedSeats += n; confirmedCount++; confAmount += n * trip.price; }
      else if (b.status === 'pending') { pendingSeats += n; pendingCount++; pendAmount += n * trip.price; }
    });
    var occupied = confirmedSeats + pendingSeats;
    return {
      confirmedSeats: confirmedSeats, pendingSeats: pendingSeats,
      confirmedCount: confirmedCount, pendingCount: pendingCount,
      confAmount: confAmount, pendAmount: pendAmount,
      occupied: occupied, remaining: Math.max(0, trip.capacity - occupied),
      expected: confAmount + pendAmount
    };
  }
  function tripBadge(trip, stats) {
    var st = stats || tripStats(trip);
    if (trip.weather === 'hold') return { tone: 'hold', label: '결항 예고', icon: 'cloud-lightning' };
    if (st.remaining <= 0) return { tone: 'full', label: '예약 마감', icon: 'ban' };
    if (trip.weather === 'check') return { tone: 'check', label: '기상 확인중', icon: 'cloud' };
    if (st.remaining <= URGENT_THRESHOLD) return { tone: 'urgent', label: '마감 임박', icon: 'triangle-alert' };
    return { tone: 'ok', label: '출조 예정', icon: 'check' };
  }
  function badgeHtml(trip, stats) {
    var b = tripBadge(trip, stats);
    return '<span class="badge badge--' + b.tone + '">' + icon(b.icon) + b.label + '</span>';
  }
  function statusChip(status) {
    var map = {
      pending: { cls: 'pending', label: '승인 대기', ic: 'clock' },
      confirmed: { cls: 'confirmed', label: '예약 확정', ic: 'check' },
      rejected: { cls: 'closed', label: '반려됨', ic: 'x' },
      cancelled: { cls: 'closed', label: '취소됨', ic: 'ban' }
    };
    var m = map[status] || map.pending;
    return '<span class="status-chip status-chip--' + m.cls + '">' + icon(m.ic) + m.label + '</span>';
  }

  /* ----------------------------------------------------------------------
     SVG seat map
     ---------------------------------------------------------------------- */
  function buildBoatSvg(trip, opts) {
    opts = opts || {};
    var admin = !!opts.admin;
    var ledger = seatLedger(trip.id);
    var closed = trip.weather === 'hold';
    var gradId = admin ? 'deckGradAdmin' : 'deckGradCustomer';

    var seatsMarkup = SEATS.map(function (s) {
      var cls = 'available', stateText = '예약 가능', isSel = false;
      var entry = ledger.get(s.n);
      if (entry) {
        cls = entry.status;
        stateText = entry.status === 'pending' ? '승인 대기' : '예약 확정';
      }
      if (!admin && trip.id === state.tripId && state.selected.has(s.n) && cls === 'available') {
        cls = 'selected'; stateText = '선택됨'; isSel = true;
      }
      var focusable = !admin && (cls === 'available' || cls === 'selected') && !closed;
      var x = s.x - SEAT_SIZE / 2, y = s.y - SEAT_SIZE / 2;
      var roleAttr = admin ? 'role="img"' : 'role="button"';
      var tabAttr = admin ? '' : ' tabindex="' + (focusable ? 0 : -1) + '"';
      var pressAttr = admin ? '' : ' aria-pressed="' + isSel + '"';
      var disAttr = (!admin && !focusable) ? ' aria-disabled="true"' : '';
      return '<g class="seat seat--' + cls + '" data-seat="' + s.n + '" ' + roleAttr + tabAttr + pressAttr + disAttr +
        ' aria-label="' + s.n + '번 좌석, ' + stateText + '" transform="translate(' + x + ' ' + y + ')">' +
        '<rect width="' + SEAT_SIZE + '" height="' + SEAT_SIZE + '" rx="12"/>' +
        '<text x="' + SEAT_SIZE / 2 + '" y="' + SEAT_SIZE / 2 + '">' + s.n + '</text></g>';
    }).join('');

    return '' +
      '<svg class="boat-svg' + (closed ? ' is-closed' : '') + '" viewBox="0 0 440 522" ' +
      (admin ? 'role="img" aria-label="해오름호 좌석 배치도, 확정 ' + Object.keys(ledger).length + '"' : 'role="group" aria-label="해오름호 좌석 배치도, 전체 16석"') + '>' +
        '<defs>' +
          '<linearGradient id="' + gradId + '" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0" stop-color="#F8FBFD"/><stop offset="1" stop-color="#ECF4FA"/>' +
          '</linearGradient>' +
        '</defs>' +
        '<text class="boat-label" x="220" y="17">선수 · BOW</text>' +
        '<text class="boat-label" x="220" y="510">선미 · STERN</text>' +
        '<text class="boat-label" transform="rotate(-90 21 274)" x="21" y="274">좌현 · PORT</text>' +
        '<text class="boat-label" transform="rotate(90 419 274)" x="419" y="274">우현 · STBD</text>' +
        '<path class="hull-outer" d="M220 34 C280 44 356 84 368 158 L374 404 Q374 478 316 482 L124 482 Q66 478 66 404 L72 158 C84 84 160 44 220 34 Z"/>' +
        '<path class="hull-deck" d="M220 40 C276 50 350 87 362 161 L368 404 Q368 470 314 474 L126 474 Q72 470 72 404 L78 161 C90 87 164 50 220 40 Z" fill="url(#' + gradId + ')"/>' +
        '<circle class="bow-light" cx="220" cy="70" r="4.5"/>' +
        '<rect class="boat-part" x="172" y="168" width="96" height="112" rx="16"/>' +
        '<g class="helm" transform="translate(220 200)">' +
          '<circle r="12"/><circle r="4"/>' +
          '<path d="M0 -12 V-4 M10.39 6 L3.46 2 M-10.39 6 L-3.46 2"/>' +
        '</g>' +
        '<text class="boat-part-title" x="220" y="246">조타실</text>' +
        '<rect class="boat-part" x="182" y="296" width="76" height="48" rx="12"/>' +
        '<text class="boat-part-title" x="220" y="324">어창</text>' +
        seatsMarkup +
      '</svg>';
  }

  /* ----------------------------------------------------------------------
     Render — view & header
     ---------------------------------------------------------------------- */
  function applyView() {
    var isAdmin = state.view === 'admin';
    $('#viewCustomer').hidden = isAdmin;
    $('#viewAdmin').hidden = !isAdmin;
    var tc = $('#tabCustomer'), ta = $('#tabAdmin');
    tc.classList.toggle('is-active', !isAdmin);
    tc.setAttribute('aria-selected', String(!isAdmin));
    ta.classList.toggle('is-active', isAdmin);
    ta.setAttribute('aria-selected', String(isAdmin));
  }

  function renderNavBadge() {
    var n = state.bookings.filter(function (b) { return b.status === 'pending'; }).length;
    var badge = $('#navPendingBadge');
    badge.hidden = n === 0;
    badge.textContent = String(n);
  }

  /* ----------------------------------------------------------------------
     Render — customer
     ---------------------------------------------------------------------- */
  function renderTripList() {
    var html = state.trips.map(function (t) {
      var st = tripStats(t);
      var active = t.id === state.tripId;
      var badge = tripBadge(t, st);
      var pct = Math.round((st.occupied / t.capacity) * 100);
      var fillTone = badge.tone === 'hold' ? 'tone-hold' : badge.tone === 'full' ? 'tone-full' : badge.tone === 'urgent' ? 'tone-urgent' : '';
      return '<button type="button" class="trip-card' + (active ? ' is-active' : '') + '" role="option" aria-selected="' + active + '" ' +
        'data-action="trip" data-trip-id="' + t.id + '" ' +
        'aria-label="' + esc(t.dateLabel + ' ' + t.title + ', ' + badge.label + ', 잔여 ' + st.remaining + '석, 1인 ' + won(t.price)) + '">' +
          '<div class="tc-top">' +
            '<span class="tc-date"><b class="num">' + t.md + '</b><em>' + t.wd + '</em></span>' +
            '<span class="tc-title">' + t.title + '</span>' +
            '<span class="badge badge--' + badge.tone + '">' + icon(badge.icon) + badge.label + '</span>' +
          '</div>' +
          '<div class="tc-meta">' + icon('clock') +
            '<span>' + t.timeShort + '</span><span class="sep">·</span>' +
            '<span>' + t.duration + '</span><span class="sep">·</span>' +
            '<span>잔여 <strong class="num">' + st.remaining + '석</strong></span>' +
          '</div>' +
          '<div class="tc-foot">' +
            '<span class="tc-price num">' + numFmt(t.price) + '원<span>/인</span></span>' +
            '<span class="tc-fill" aria-hidden="true"><i class="' + fillTone + '" style="width:' + pct + '%"></i></span>' +
          '</div>' +
        '</button>';
    }).join('');
    $('#tripList').innerHTML = html;
  }

  function renderCustomerMeta() {
    var trip = getTrip();
    var st = tripStats(trip);
    $('#seatTripChip').textContent = trip.dateLabel + ' ' + trip.title;

    var pill = $('#selectionPill');
    var n = state.selected.size;
    pill.textContent = n ? '선택 ' + n + '석' : '선택 0석';
    pill.classList.toggle('has-selection', n > 0);

    var notice = $('#weatherNotice');
    if (trip.weather === 'check') {
      notice.hidden = false;
      notice.className = 'notice';
      notice.innerHTML = icon('cloud') + '<div><strong>기상 확인중</strong><p>기상 특보를 확인하고 있습니다. 출조 여부는 출항 전날 18:00에 확정되며, 결항 시 예약금은 전액 환불됩니다.</p></div>';
    } else if (trip.weather === 'hold') {
      notice.hidden = false;
      notice.className = 'notice notice--hold';
      notice.innerHTML = icon('cloud-lightning') + '<div><strong>기상 악화 · 결항 예고</strong><p>이번 출조는 기상 악화로 결항이 예고되었습니다. 신규 예약이 중단되며, 기존 예약자에게는 별도 안내가 발송됩니다.</p></div>';
    } else if (st.remaining <= 0) {
      notice.hidden = false;
      notice.className = 'notice notice--full';
      notice.innerHTML = icon('ban') + '<div><strong>예약이 마감되었습니다</strong><p>남은 좌석이 없습니다. 다른 출조 일정을 선택해 주세요.</p></div>';
    } else {
      notice.hidden = true;
      notice.innerHTML = '';
    }
  }

  function renderCustomerBoat() {
    var trip = getTrip();
    $('#customerBoat').innerHTML = buildBoatSvg(trip, { admin: false });
  }

  function bookingFormHtml(trip, st) {
    var sel = Array.from(state.selected).sort(function (a, b) { return a - b; });
    var count = sel.length;
    var total = count * trip.price;
    var d = state.draft, e = state.formErrors || {};
    var hold = trip.weather === 'hold';
    var full = st.remaining <= 0;
    var blocked = hold || full;

    var chips = count
      ? sel.map(function (n) { return '<span class="seat-chip num">' + n + '</span>'; }).join('')
      : '<span class="chips-empty">좌석 지도에서 자리를 선택하세요</span>';

    var submitInner;
    if (blocked) submitInner = icon('ban') + (hold ? '결항 예고 · 예약 중단' : '예약 마감');
    else if (count === 0) submitInner = '좌석을 먼저 선택하세요';
    else submitInner = icon('check') + '예약 신청하기 · <span class="num">' + won(total) + '</span>';

    var alertHtml = '';
    if (hold) alertHtml = '<div class="form-alert">' + icon('triangle-alert') + '<span>기상 악화 결항 예고로 신규 예약이 중단되었습니다.</span></div>';
    else if (full) alertHtml = '<div class="form-alert">' + icon('triangle-alert') + '<span>남은 좌석이 없어 예약을 받을 수 없습니다. 다른 일정을 선택해 주세요.</span></div>';

    return '' +
      '<div class="selected-box">' +
        '<div class="sb-left">' +
          '<span class="sb-label">선택 좌석</span>' +
          '<div class="seat-chips">' + chips + '</div>' +
        '</div>' +
        (count ? '<button type="button" class="sb-clear" data-action="clear-selection">모두 해제</button>' : '') +
      '</div>' +
      '<div class="trip-line">' +
        '<span>' + icon('calendar-days') + trip.dateLabel + ' ' + trip.title + ' · ' + trip.depart + ' 출항</span>' +
        '<span>1인 <strong class="num">' + won(trip.price) + '</strong></span>' +
      '</div>' +
      '<form id="bookingForm" novalidate autocomplete="off">' +
        '<div class="field-row">' +
          '<div class="field">' +
            '<label for="fName">예약자명</label>' +
            '<input id="fName" name="name" type="text" class="input' + (e.name ? ' is-invalid' : '') + '" placeholder="홍길동" maxlength="20" value="' + esc(d.name) + '" aria-invalid="' + (e.name ? 'true' : 'false') + '"' + (e.name ? ' aria-describedby="errName"' : '') + ' />' +
            (e.name ? '<p class="field-err" id="errName">' + icon('circle-alert') + esc(e.name) + '</p>' : '') +
          '</div>' +
          '<div class="field">' +
            '<label for="fPhone">연락처</label>' +
            '<input id="fPhone" name="phone" type="tel" inputmode="numeric" class="input num' + (e.phone ? ' is-invalid' : '') + '" placeholder="010-0000-0000" maxlength="13" value="' + esc(d.phone) + '" aria-invalid="' + (e.phone ? 'true' : 'false') + '"' + (e.phone ? ' aria-describedby="errPhone"' : '') + ' />' +
            (e.phone ? '<p class="field-err" id="errPhone">' + icon('circle-alert') + esc(e.phone) + '</p>' : '') +
          '</div>' +
        '</div>' +
        '<div class="field-row">' +
          '<div class="field">' +
            '<label for="fCount">인원 <span class="opt">좌석 자동 연동</span></label>' +
            '<input id="fCount" class="input num" type="text" readonly tabindex="-1" value="' + count + '명" />' +
          '</div>' +
          '<div class="field">' +
            '<label for="fPrice">1인 요금</label>' +
            '<input id="fPrice" class="input num" type="text" readonly tabindex="-1" value="' + won(trip.price) + '" />' +
          '</div>' +
        '</div>' +
        '<div class="field">' +
          '<label for="fMemo">메모 <span class="opt">선택</span> <span class="memo-count num" id="memoCount">' + d.memo.length + ' / 80</span></label>' +
          '<textarea id="fMemo" class="input" rows="2" maxlength="80" placeholder="초보자 동반, 장비 대여 필요 등">' + esc(d.memo) + '</textarea>' +
        '</div>' +
        (e.seats ? '<p class="field-err" id="errSeats">' + icon('circle-alert') + esc(e.seats) + '</p>' : '') +
        '<div class="fare-box' + (count ? '' : ' is-empty') + '">' +
          '<div class="fare-left">' +
            '<small>' + (count ? won(trip.price) + ' × ' + count + '명' : '요금 합계') + '</small>' +
            '<span class="fare-note">현장 결제 기준 · 데모에서는 실제 결제가 이뤄지지 않습니다</span>' +
          '</div>' +
          '<div class="fare-total">' + (count ? won(total) : '0원') + '</div>' +
        '</div>' +
        alertHtml +
        '<div class="form-actions">' +
          '<button type="submit" class="btn btn-primary btn-block" id="submitBtn"' + (count === 0 || blocked ? ' disabled' : '') + '>' + submitInner + '</button>' +
        '</div>' +
        '<p class="form-foot">' + icon('lock') + '<span>신청 즉시 좌석이 ‘승인 대기’로 잠기며, 선장 승인 후 ‘예약 확정’으로 바뀝니다. 취소·환불은 출항 전까지 선장 화면에서 처리됩니다.</span></p>' +
      '</form>';
  }

  function receiptHtml(bk, trip) {
    var info = {
      pending: { icon: 'clock', cls: 'rc-icon--pending', title: '예약 신청이 접수되었습니다', sub: '선장이 승인하면 좌석이 ‘예약 확정’으로 바뀝니다. 아래 버튼으로 선장 화면에서 바로 승인해 볼 수 있습니다.' },
      confirmed: { icon: 'circle-check', cls: '', title: '예약이 확정되었습니다', sub: '선장이 예약을 승인했습니다. 출항 30분 전까지 선착장에 도착해 주세요.' },
      rejected: { icon: 'circle-x', cls: 'rc-icon--closed', title: '선장이 예약을 반려했습니다', sub: '해당 좌석은 다시 ‘예약 가능’으로 풀렸습니다. 내용을 바꿔 다시 신청할 수 있습니다.' },
      cancelled: { icon: 'ban', cls: 'rc-icon--closed', title: '예약이 취소되었습니다', sub: '확정된 예약이 취소되어 좌석이 다시 ‘예약 가능’으로 풀렸습니다.' }
    }[bk.status] || {};

    var closed = bk.status === 'rejected' || bk.status === 'cancelled';
    var actions = '';
    if (!closed) {
      actions += '<button type="button" class="btn ' + (bk.status === 'pending' ? 'btn-primary' : 'btn-ghost') + '" data-action="go-admin">' + icon('ship-wheel') + '선장 화면에서 ' + (bk.status === 'pending' ? '승인' : '내역') + ' 확인하기</button>';
      actions += '<button type="button" class="btn btn-ghost" data-action="new-booking">' + icon('rotate-ccw') + '다른 예약 계속하기</button>';
    } else {
      actions += '<button type="button" class="btn btn-primary" data-action="new-booking">' + icon('rotate-ccw') + '다시 예약하기</button>';
    }

    return '' +
      '<div class="receipt">' +
        '<div class="rc-hero">' +
          '<div class="rc-icon ' + info.cls + '">' + icon(info.icon) + '</div>' +
          '<h3>' + info.title + '</h3>' +
          '<p>' + info.sub + '</p>' +
          '<div class="rc-status">' + statusChip(bk.status) + '</div>' +
        '</div>' +
        '<dl class="rc-list">' +
          '<div><dt>예약번호</dt><dd class="num">' + bk.id + '</dd></div>' +
          '<div><dt>출조 일정</dt><dd>' + trip.dateLabel + ' ' + trip.title + '</dd></div>' +
          '<div><dt>예약자</dt><dd>' + esc(bk.name) + ' · ' + bk.seats.length + '명</dd></div>' +
          '<div><dt>좌석</dt><dd class="num">' + seatsText(bk.seats) + '번</dd></div>' +
          '<div><dt>금액</dt><dd class="num">' + won(bk.seats.length * trip.price) + ' <span class="opt">(현장 결제)</span></dd></div>' +
        '</dl>' +
        '<div class="receipt-actions">' + actions + '</div>' +
        '<p class="rc-hint">' + (bk.status === 'pending' ? '좌석은 5분간 임시 잠금 상태로 유지되며, 선장이 반려하면 즉시 다른 손님이 예약할 수 있습니다.' : '모든 데이터는 데모용 샘플입니다.') + '</p>' +
      '</div>';
  }

  function renderBookingCard() {
    var body = $('#bookingBody');
    var trip = getTrip();
    var st = tripStats(trip);

    if (state.receiptId) {
      var bk = null;
      for (var i = 0; i < state.bookings.length; i++) if (state.bookings[i].id === state.receiptId) bk = state.bookings[i];
      if (bk) { body.innerHTML = receiptHtml(bk, trip); return; }
      state.receiptId = null;
    }
    body.innerHTML = bookingFormHtml(trip, st);
  }

  /* ----------------------------------------------------------------------
     Render — admin
     ---------------------------------------------------------------------- */
  function renderAdminTabs() {
    var el = $('#adminTripTabs');
    el.innerHTML = state.trips.map(function (t) {
      var st = tripStats(t);
      var active = t.id === state.tripId;
      return '<button type="button" class="admin-trip-tab' + (active ? ' is-active' : '') + '" role="tab" aria-selected="' + active + '" ' +
        'data-action="admin-trip" data-trip-id="' + t.id + '">' +
          '<span class="att-date num">' + t.md + ' <em>' + t.wd + '</em></span>' +
          '<span class="att-name">' + t.title + '</span>' +
          (st.pendingCount ? '<span class="att-pending num" title="승인 대기 ' + st.pendingCount + '건">' + st.pendingCount + '</span>' : '') +
        '</button>';
    }).join('');
  }

  function renderAdminToolbar() {
    var trip = getTrip();
    var st = tripStats(trip);
    var badge = tripBadge(trip, st);

    $('#adminTripInfo').innerHTML = '' +
      '<div class="at-date"><b class="num">' + trip.md + '</b><em>' + trip.wdLong + '</em></div>' +
      '<div class="at-main">' +
        '<div class="at-title">' + trip.title + ' <span class="badge badge--' + badge.tone + '">' + icon(badge.icon) + badge.label + '</span></div>' +
        '<div class="at-meta">' + icon('clock') +
          '<span>' + trip.timeFull + '</span><span class="sep">·</span>' +
          '<span>' + trip.duration + '</span><span class="sep">·</span>' +
          '<span>1인 <strong class="num">' + won(trip.price) + '</strong></span><span class="sep">·</span>' +
          '<span>정원 <strong class="num">' + trip.capacity + '석</strong></span>' +
        '</div>' +
      '</div>';

    var opts = [
      { key: 'ok', label: '출조 확정', ic: 'circle-check' },
      { key: 'check', label: '기상 확인중', ic: 'cloud' },
      { key: 'hold', label: '기상 악화 결항 예고', ic: 'cloud-lightning' }
    ];
    $('#statusToggle').innerHTML = opts.map(function (o) {
      var active = trip.weather === o.key;
      return '<button type="button" class="seg-btn' + (active ? ' is-active' : '') + '" data-action="weather" data-weather="' + o.key + '" aria-pressed="' + active + '">' +
        icon(o.ic) + o.label + '</button>';
    }).join('');
  }

  function renderAdminNotice() {
    var n = $('#adminWeatherNotice');
    var trip = getTrip();
    var st = tripStats(trip);
    if (trip.weather === 'check') {
      n.hidden = false;
      n.className = 'notice';
      n.innerHTML = icon('cloud') + '<div><strong>기상 확인중 상태입니다</strong><p>손님 화면에 ‘기상 확인중’ 배지가 표시되며 예약은 계속 받을 수 있습니다. 출조 여부를 확인한 뒤 ‘출조 확정’ 또는 ‘기상 악화 결항 예고’로 변경하세요.</p></div>';
    } else if (trip.weather === 'hold') {
      n.hidden = false;
      n.className = 'notice notice--hold';
      n.innerHTML = icon('cloud-lightning') + '<div><strong>기상 악화 · 결항 예고 상태입니다</strong><p>손님 화면의 신규 예약이 차단됩니다. ' +
        (st.confirmedCount ? '확정된 예약 <strong>' + st.confirmedCount + '건(' + st.confirmedSeats + '명)</strong>에 대한 결항 안내가 필요합니다.' : '현재 확정된 예약은 없습니다.') +
        '</p></div>';
    } else {
      n.hidden = true;
      n.innerHTML = '';
    }
  }

  function renderKpis() {
    var trip = getTrip();
    var st = tripStats(trip);
    var kpis = [
      { label: '출조 정원', ic: 'users', tone: 'navy', value: trip.capacity + '<span class="unit">석</span>', valueCls: '', sub: '잔여 ' + st.remaining + '석 · ' + trip.depart + ' 출항' },
      { label: '확정', ic: 'circle-check', tone: 'teal', value: st.confirmedSeats + '<span class="unit">석</span>', valueCls: 'is-teal', sub: st.confirmedCount + '건 · ' + won(st.confAmount) },
      { label: '승인 대기', ic: 'clock', tone: 'amber', value: st.pendingSeats + '<span class="unit">석</span>', valueCls: st.pendingCount ? 'is-pending' : '', sub: st.pendingCount ? st.pendingCount + '건 · 승인 필요' : '대기 중인 예약 없음' },
      { label: '예상 매출', ic: 'wallet', tone: 'blue', value: won(st.expected), valueCls: '', sub: '확정 ' + numFmt(st.confAmount) + ' + 대기 ' + numFmt(st.pendAmount) }
    ];
    $('#kpiGrid').innerHTML = kpis.map(function (k) {
      return '<div class="kpi">' +
        '<div class="kpi-top"><span class="kpi-label">' + k.label + '</span><span class="kpi-ic kpi-ic--' + k.tone + '">' + icon(k.ic) + '</span></div>' +
        '<div class="kpi-value num ' + k.valueCls + '">' + k.value + '</div>' +
        '<div class="kpi-sub num">' + k.sub + '</div>' +
      '</div>';
    }).join('');
  }

  function bookingRowHtml(b, trip) {
    var closed = b.status === 'rejected' || b.status === 'cancelled';
    var seatCls = b.status === 'pending' ? 'pending' : b.status === 'confirmed' ? 'confirmed' : 'closed';
    var seatChips = b.seats.slice().sort(function (a, c) { return a - c; }).map(function (n) {
      return '<span class="seat-mini seat-mini--' + seatCls + '">' + n + '</span>';
    }).join('');

    var memoHtml = b.memo
      ? '<div class="bt-memo" title="' + esc(b.memo) + '">' + icon('message-square') + '<span>' + esc(b.memo) + '</span></div>'
      : '';

    var actions = '';
    if (b.status === 'pending') {
      actions = '<button type="button" class="btn btn-xs btn-approve" data-action="approve" data-id="' + b.id + '">' + icon('check', 'ic-xs') + '승인</button>' +
        '<button type="button" class="btn btn-xs btn-reject" data-action="reject" data-id="' + b.id + '">' + icon('x', 'ic-xs') + '반려</button>';
    } else if (b.status === 'confirmed') {
      actions = '<button type="button" class="btn btn-xs btn-cancel" data-action="cancel" data-id="' + b.id + '">' + icon('ban', 'ic-xs') + '취소</button>';
    } else {
      actions = '<span class="act-none">처리 완료</span>';
    }

    return '<tr class="' + (closed ? 'row--closed' : 'row--' + b.status) + '" data-booking="' + b.id + '">' +
      '<td class="c-name">' +
        '<div class="bt-name">' + esc(b.name) + '</div>' +
        '<div class="bt-phone num">' + esc(b.phone) + '</div>' +
        '<div class="bt-meta"><span class="bt-id num">' + b.id + '</span>' + (b.source === 'sim' ? '<span class="bt-src">동시 접속</span>' : '') + '</div>' +
        memoHtml +
      '</td>' +
      '<td class="c-seats">' +
        '<div class="seat-chips-sm">' + seatChips + '</div>' +
        '<div class="bt-seatcount num">' + b.seats.length + '석</div>' +
      '</td>' +
      '<td class="c-amount ta-r"><div class="bt-amount">' + won(b.seats.length * trip.price) + '</div></td>' +
      '<td class="c-time">' + esc(b.createdAt) + '</td>' +
      '<td class="c-status">' + statusChip(b.status) + '</td>' +
      '<td class="c-actions"><div class="act-btns">' + actions + '</div></td>' +
    '</tr>';
  }

  function renderBookingTable() {
    var trip = getTrip();
    var all = tripBookings(trip.id);
    var counts = {
      all: all.length,
      pending: all.filter(function (b) { return b.status === 'pending'; }).length,
      confirmed: all.filter(function (b) { return b.status === 'confirmed'; }).length,
      closed: all.filter(function (b) { return b.status === 'rejected' || b.status === 'cancelled'; }).length
    };
    var filters = [
      { key: 'all', label: '전체' },
      { key: 'pending', label: '승인 대기' },
      { key: 'confirmed', label: '확정' },
      { key: 'closed', label: '반려·취소' }
    ];
    $('#bookingFilters').innerHTML = filters.map(function (f) {
      var active = state.adminFilter === f.key;
      return '<button type="button" class="filter-chip' + (active ? ' is-active' : '') + '" data-action="filter" data-filter="' + f.key + '" aria-pressed="' + active + '">' +
        f.label + ' <b>' + counts[f.key] + '</b></button>';
    }).join('');

    var prio = { pending: 0, confirmed: 1, rejected: 2, cancelled: 2 };
    var rows = all.slice().sort(function (a, b) {
      return (prio[a.status] - prio[b.status]) || (a.seq - b.seq);
    });
    if (state.adminFilter === 'pending') rows = rows.filter(function (b) { return b.status === 'pending'; });
    else if (state.adminFilter === 'confirmed') rows = rows.filter(function (b) { return b.status === 'confirmed'; });
    else if (state.adminFilter === 'closed') rows = rows.filter(function (b) { return b.status === 'rejected' || b.status === 'cancelled'; });

    var wrap = $('#tableWrap'), empty = $('#bookingEmpty'), tbody = $('#bookingTbody');
    if (!rows.length) {
      wrap.hidden = true;
      empty.hidden = false;
      var filterLabel = { all: '전체', pending: '승인 대기', confirmed: '확정', closed: '반려·취소' }[state.adminFilter] || '';
      empty.innerHTML = '<div class="es-ic">' + icon('inbox') + '</div><strong>표시할 예약이 없습니다</strong><span>‘' + trip.dateLabel + '’ 일정에 ' + filterLabel + ' 상태의 예약이 없습니다.</span>';
    } else {
      wrap.hidden = false;
      empty.hidden = true;
      tbody.innerHTML = rows.map(function (b) { return bookingRowHtml(b, trip); }).join('');
    }
  }

  function renderAdminBoat() {
    var trip = getTrip();
    var st = tripStats(trip);
    $('#adminBoat').innerHTML = buildBoatSvg(trip, { admin: true });
    $('#adminSeatSummary').textContent = '확정 ' + st.confirmedSeats + ' · 대기 ' + st.pendingSeats + ' · 가능 ' + st.remaining;
  }

  /* ----------------------------------------------------------------------
     Master render
     ---------------------------------------------------------------------- */
  function renderAll() {
    applyView();
    renderNavBadge();
    renderTripList();
    renderCustomerMeta();
    renderCustomerBoat();
    renderBookingCard();
    renderAdminTabs();
    renderAdminToolbar();
    renderAdminNotice();
    renderKpis();
    renderBookingTable();
    renderAdminBoat();
  }

  /* ----------------------------------------------------------------------
     Toasts
     ---------------------------------------------------------------------- */
  function showToast(message, tone) {
    tone = tone || 'success';
    var stack = $('#toastStack');
    if (!stack) return;
    while (stack.children.length >= 3) stack.removeChild(stack.firstChild);
    var el = document.createElement('div');
    el.className = 'toast toast--' + tone;
    el.setAttribute('role', 'status');
    var ic = { success: 'circle-check', info: 'info', warn: 'triangle-alert', danger: 'circle-x' }[tone] || 'info';
    el.innerHTML = icon(ic) + '<span>' + esc(message) + '</span>';
    stack.appendChild(el);
    setTimeout(function () {
      el.classList.add('is-out');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 280);
    }, 3800);
  }

  /* ----------------------------------------------------------------------
     Actions
     ---------------------------------------------------------------------- */
  function setView(view) {
    if (view !== 'customer' && view !== 'admin') return;
    if (state.view === view) return;
    state.view = view;
    renderAll();
    try { history.replaceState(null, '', '#' + view); } catch (err) { /* file:// or sandbox */ }
    window.scrollTo(0, 0);
  }

  function selectTrip(id) {
    if (!id || state.tripId === id) return;
    if (!state.trips.some(function (t) { return t.id === id; })) return;
    state.tripId = id;
    state.selected.clear();
    state.receiptId = null;
    state.formErrors = {};
    renderAll();
  }

  function clearFieldError(field) {
    if (!state.formErrors || !state.formErrors[field]) return;
    delete state.formErrors[field];
    var input = field === 'name' ? $('#fName') : field === 'phone' ? $('#fPhone') : null;
    if (!input) return;
    input.classList.remove('is-invalid');
    input.setAttribute('aria-invalid', 'false');
    input.removeAttribute('aria-describedby');
    var err = input.parentNode.querySelector('.field-err');
    if (err) err.parentNode.removeChild(err);
  }

  function handleSeatClick(seatNo, viaKeyboard) {
    var trip = getTrip();
    var ledger = seatLedger(trip.id);
    var entry = ledger.get(seatNo);

    if (entry) {
      if (entry.status === 'pending') showToast(seatNo + '번 좌석은 다른 손님이 신청해 ‘승인 대기’로 잠긴 좌석입니다.', 'info');
      else showToast(seatNo + '번 좌석은 이미 예약이 확정된 좌석입니다.', 'info');
      return;
    }
    if (trip.weather === 'hold') {
      showToast('기상 악화로 결항이 예고되어 신규 예약을 받을 수 없습니다.', 'warn');
      return;
    }
    if (state.receiptId) {
      state.receiptId = null;
      state.formErrors = {};
    }
    if (state.selected.has(seatNo)) state.selected.delete(seatNo);
    else state.selected.add(seatNo);
    if (state.formErrors && state.formErrors.seats) delete state.formErrors.seats;

    renderAll();

    if (viaKeyboard) {
      var again = document.querySelector('#customerBoat .seat[data-seat="' + seatNo + '"]');
      if (again && again.getAttribute('tabindex') === '0') again.focus();
    }
  }

  function handleSubmit() {
    var trip = getTrip();
    var errs = {};
    var name = (state.draft.name || '').trim();
    var digits = (state.draft.phone || '').replace(/\D/g, '');

    if (name.length < 2) errs.name = '예약자명을 2자 이상 입력해 주세요.';
    if (digits.length < 9 || digits.length > 11) errs.phone = '연락처를 정확히 입력해 주세요. (예: 010-1234-5678)';
    if (state.selected.size === 0) errs.seats = '좌석을 1개 이상 선택해 주세요.';

    if (trip.weather === 'hold') {
      showToast('기상 악화 결항 예고로 예약이 중단되었습니다.', 'warn');
      return;
    }

    state.formErrors = errs;
    if (Object.keys(errs).length) {
      renderAll();
      var first = errs.name ? '#fName' : errs.seats ? null : '#fPhone';
      if (first) { var f = $(first); if (f) f.focus(); }
      return;
    }

    // Re-check the seat ledger right before booking (concurrency simulation)
    var ledger = seatLedger(trip.id);
    var taken = Array.from(state.selected).filter(function (n) { return ledger.has(n); });
    if (taken.length) {
      taken.forEach(function (n) { state.selected.delete(n); });
      renderAll();
      showToast('방금 다른 손님이 ' + taken.sort(function (a, c) { return a - c; }).join(', ') + '번 좌석을 선점했습니다. 좌석을 다시 선택해 주세요.', 'warn');
      return;
    }

    var seats = Array.from(state.selected).sort(function (a, b) { return a - b; });
    var booking = createBooking({
      tripId: trip.id,
      name: name,
      phone: state.draft.phone,
      seats: seats,
      memo: (state.draft.memo || '').trim(),
      status: 'pending',
      source: 'customer'
    });
    state.bookings.push(booking);
    state.receiptId = booking.id;
    state.selected.clear();
    state.draft = { name: '', phone: '', memo: '' };
    state.formErrors = {};
    renderAll();
    showToast('예약 신청 완료 · ' + seats.join(', ') + '번 좌석이 ‘승인 대기’로 잠겼습니다. 선장 화면에서 승인해 보세요.', 'success');
  }

  function createBooking(data) {
    var trip = getTrip(data.tripId);
    trip.counter = (trip.counter || 0) + 1;
    var id = 'HR-' + trip.code + '-' + String(trip.counter).padStart(2, '0');
    return Object.assign({ id: id, seq: trip.counter, createdAt: nowStamp() }, data);
  }

  function setBookingStatus(id, status) {
    var b = null;
    for (var i = 0; i < state.bookings.length; i++) if (state.bookings[i].id === id) b = state.bookings[i];
    if (!b) return;
    var prev = b.status;
    if (status === 'confirmed' && prev !== 'pending') return;
    if (status === 'rejected' && prev !== 'pending') return;
    if (status === 'cancelled' && prev !== 'confirmed') return;

    b.status = status;
    renderAll();
    var seats = seatsText(b.seats);
    if (status === 'confirmed') showToast(b.name + '님 예약 승인 · ' + seats + '번 좌석이 ‘예약 확정’으로 변경되었습니다.', 'success');
    else if (status === 'rejected') showToast(b.name + '님 예약 반려 · ' + seats + '번 좌석이 ‘예약 가능’으로 풀렸습니다.', 'warn');
    else if (status === 'cancelled') showToast(b.name + '님 확정 취소 · ' + seats + '번 좌석이 ‘예약 가능’으로 풀렸습니다.', 'info');
  }

  function setWeather(weather) {
    var trip = getTrip();
    if (trip.weather === weather) return;
    trip.weather = weather;
    if (weather === 'hold') state.selected.clear();
    renderAll();
    if (weather === 'ok') showToast(trip.dateLabel + ' 일정을 ‘출조 확정’으로 변경했습니다.', 'success');
    else if (weather === 'check') showToast(trip.dateLabel + ' 일정을 ‘기상 확인중’으로 변경했습니다.', 'info');
    else showToast('‘기상 악화 결항 예고’로 변경 · 손님 화면의 신규 예약이 차단됩니다.', 'warn');
  }

  function simulateOther() {
    var trip = getTrip();
    if (trip.weather === 'hold') {
      showToast('기상 악화 결항 예고 상태에서는 신규 예약을 받을 수 없습니다.', 'warn');
      return;
    }
    var ledger = seatLedger(trip.id);
    var free = SEATS.map(function (s) { return s.n; }).filter(function (n) {
      return !ledger.has(n) && !state.selected.has(n);
    });
    if (!free.length) {
      showToast(ledger.size >= trip.capacity ? '남은 좌석이 없어 다른 손님이 예약할 수 없습니다.' : '선택 중인 좌석 외에는 빈 좌석이 없습니다. 선택을 해제한 뒤 다시 시도해 보세요.', 'info');
      return;
    }
    var seatN = free[Math.floor(Math.random() * free.length)];
    var name = OTHER_NAMES[Math.floor(Math.random() * OTHER_NAMES.length)];
    var phone = '010-' + (1000 + Math.floor(Math.random() * 9000)) + '-' + (1000 + Math.floor(Math.random() * 9000));
    var bk = createBooking({
      tripId: trip.id,
      name: name,
      phone: phone,
      seats: [seatN],
      memo: '동시 접속 손님 시뮬레이션',
      status: 'pending',
      source: 'sim'
    });
    state.bookings.push(bk);
    if (state.receiptId) { state.receiptId = null; }
    renderAll();
    showToast('다른 손님(' + name + ')이 ' + seatN + '번 좌석을 신청해 ‘승인 대기’로 잠겼습니다. 이제 선택할 수 없습니다.', 'info');
  }

  /* ----------------------------------------------------------------------
     Events
     ---------------------------------------------------------------------- */
  document.addEventListener('click', function (e) {
    var target = e.target;
    if (target && target.closest) {
      var seatNode = target.closest('#customerBoat .seat');
      if (seatNode) {
        handleSeatClick(Number(seatNode.getAttribute('data-seat')), false);
        return;
      }
    }
    var btn = target && target.closest ? target.closest('[data-action]') : null;
    if (!btn) return;
    var action = btn.getAttribute('data-action');

    if (action === 'view') {
      setView(btn.getAttribute('data-view'));
    } else if (action === 'trip' || action === 'admin-trip') {
      selectTrip(btn.getAttribute('data-trip-id'));
    } else if (action === 'weather') {
      setWeather(btn.getAttribute('data-weather'));
    } else if (action === 'filter') {
      state.adminFilter = btn.getAttribute('data-filter');
      renderBookingTable();
    } else if (action === 'approve') {
      setBookingStatus(btn.getAttribute('data-id'), 'confirmed');
    } else if (action === 'reject') {
      setBookingStatus(btn.getAttribute('data-id'), 'rejected');
    } else if (action === 'cancel') {
      setBookingStatus(btn.getAttribute('data-id'), 'cancelled');
    } else if (action === 'clear-selection') {
      state.selected.clear();
      if (state.formErrors) delete state.formErrors.seats;
      renderAll();
    } else if (action === 'go-admin') {
      setView('admin');
    } else if (action === 'new-booking') {
      state.receiptId = null;
      state.formErrors = {};
      renderAll();
      var nameInput = $('#fName');
      if (nameInput) nameInput.focus();
    } else if (action === 'sim-other') {
      simulateOther();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
    var t = e.target;
    if (!t || !t.closest) return;
    var seatNode = t.closest('#customerBoat .seat');
    if (seatNode) {
      e.preventDefault();
      handleSeatClick(Number(seatNode.getAttribute('data-seat')), true);
    }
  });

  document.addEventListener('submit', function (e) {
    if (e.target && e.target.id === 'bookingForm') {
      e.preventDefault();
      handleSubmit();
    }
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (!t || !t.id) return;
    if (t.id === 'fName') {
      state.draft.name = t.value;
      clearFieldError('name');
    } else if (t.id === 'fPhone') {
      var formatted = formatPhone(t.value);
      if (t.value !== formatted) t.value = formatted;
      state.draft.phone = formatted;
      clearFieldError('phone');
    } else if (t.id === 'fMemo') {
      state.draft.memo = t.value;
      var c = $('#memoCount');
      if (c) c.textContent = t.value.length + ' / 80';
    }
  });

  /* ----------------------------------------------------------------------
     Init
     ---------------------------------------------------------------------- */
  function init() {
    var h = (window.location.hash || '').replace('#', '');
    if (h === 'admin' || h === 'customer') state.view = h;
    renderAll();
  }

  init();
})();
