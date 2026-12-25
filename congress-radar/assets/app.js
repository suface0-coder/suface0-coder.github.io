/* ==========================================================================
   Congress Stock Radar — app.js (vanilla, no dependencies)
   ========================================================================== */
"use strict";

/* --------------------------------------------------------------------------
   CONFIG — 바꿀 수 있는 값만 모아 둔 곳
   · PARTNER_URL   : 승인된 제휴 링크(예: TradingView 제휴)가 생기면 넣으세요.
   · NEWSLETTER_URL: Beehiiv 등 무료 주간 메일 구독 링크가 생기면 넣으세요.
   비워 두면 해당 슬롯은 "준비 중 / 광고·제휴 문의" 상태로 표시됩니다.
   -------------------------------------------------------------------------- */
const CONFIG = {
  DATA_URL: "./data/trades.json",
  PARTNER_URL: "https://www.tradingview.com/?aff_id=1178176",
  NEWSLETTER_URL: "",
  KR_PROMO_URL: "https://play.google.com/store/apps/details?id=com.jake.mossol",
};

/* --------------------------------------------------------------------------
   i18n
   -------------------------------------------------------------------------- */
const I18N = {
  kr: {
    docTitle: "미 의회 주식 레이더 · Congress Stock Radar",
    brand: "의회 주식 레이더",
    brandSub: "미 상·하원 의원 주식 공시 트래커",
    langAria: "언어 선택",

    heroTitle: '미 의회 의원들의 주식 매매를 <span class="grad">한눈에</span>',
    heroDesc:
      "STOCK Act에 따라 공개된 미국 상·하원 의원의 주식 매매 공시를 모았습니다. 거래 유형·금액·정당·섹터로 걸러 보고, 각 거래의 공시 원본까지 바로 확인하세요.",
    pillNotAdvice: "⚠ 투자 권유 아님",
    pillLag: "STOCK Act 최대 45일 공시 지연",

    srcCredit:
      '<strong>데이터 출처</strong> <a href="https://greederboard.com/data/" target="_blank" rel="noopener">Greederboard 공개 데이터 (CC BY 4.0)</a> <span class="sep">·</span> 원본 공시 <a href="https://disclosures-clerk.house.gov/FinancialDisclosure" target="_blank" rel="noopener">U.S. House Clerk</a> <span class="sep">·</span> <a href="https://efdsearch.senate.gov/search/" target="_blank" rel="noopener">Senate eFD</a> <span class="sep">·</span> 주가 Yahoo Finance',
    srcLatest: "최근 공시 {date}",
    srcSnapshot: "스냅샷 {date}",

    statTradesLabel: "추적 중인 매매",
    statTradesSub: "최근 {days}일 공시 · 의원 {members}명",
    statLatestLabel: "최근 공시일",
    statDaysAgo: "{n}일 전",
    statToday: "오늘",
    statBuySellLabel: "매수 vs 매도",
    statBuySellExcluded: "교환 {n}건 제외",
    statTopLabel: "최다 거래 티커 TOP 5",

    fType: "거래 유형",
    fAmount: "금액 구간",
    fParty: "정당",
    fSector: "테마·섹터",
    all: "전체",
    typeBuy: "매수",
    typeSell: "매도",
    amount100k: "$100K+ · 큰손",
    amount50k: "$50K+",
    partyD: "민주당 (D)",
    partyR: "공화당 (R)",
    sector_ai_semi: "AI·반도체",
    sector_defense: "방산",
    sector_health: "바이오·헬스케어",
    sector_bigtech: "빅테크",
    searchPlaceholder: "티커 · 의원 이름 · 종목명 검색",
    searchAria: "티커, 의원 이름, 종목명 검색",
    filtersAria: "매매 필터",

    resultCount: "조건에 맞는 <strong>{total}건</strong> 중 {shown}건 표시",
    sortLabel: "정렬",
    sortFiled: "공시일 최신순",
    sortTraded: "거래일 최신순",
    sortAmount: "금액 큰 순",
    sortPerf: "등락률 높은 순",
    reset: "필터 초기화",
    loadMore: "더 보기 · {n}건 남음",

    groupCount: "1건 공시 · {n}거래",
    groupTopTickers: "대표 티커",
    groupBuys: "매수",
    groupSells: "매도",
    groupExchanges: "교환",
    groupExpand: "펼치기",
    groupCollapse: "접기",

    colMember: "의원",
    colAsset: "종목",
    colTrade: "거래",
    colDates: "거래일 → 공시일",
    colPerf: "이후 등락 · 원본",

    chamber_house: "하원",
    chamber_senate: "상원",
    badgeParty_D: "민주",
    badgeParty_R: "공화",
    badgeParty_other: "기타",
    type_purchase: "매수",
    type_sale: "매도",
    type_sale_partial: "부분매도",
    type_exchange: "교환",
    owner_self: "본인",
    owner_sp: "배우자",
    owner_dc: "자녀",
    owner_jt: "공동",
    assetGovt: "국채",
    assetMuni: "지방채",
    assetOther: "기타",

    labelTraded: "거래일",
    labelFiled: "공시일",
    lagTitle: "거래일로부터 {n}일 뒤 공시",
    lateBadge: "45일 초과 지연",
    lateTitle: "STOCK Act 공시 기한(45일)을 넘겨 공시된 거래입니다.",
    perfSince: "거래일 이후",
    noPerfTitle: "가격 데이터 없음 (거래일 종가 없음)",
    srcLink: "공시 원본 ↗",

    emptyTitle: "조건에 맞는 매매가 없습니다",
    emptySub: "필터를 바꾸거나 초기화해 보세요.",
    loading: "데이터 불러오는 중…",
    loadErrTitle: "데이터를 불러오지 못했습니다",

    sideNewsTitle: "주간 의회 매매 요약",
    sideNewsBadgeSoon: "곧 오픈 예정",
    sideNewsBadgeLive: "구독 가능",
    sideNewsDesc:
      "매주 주목할 만한 의원 매매를 골라 이메일로 정리해 보내드릴 예정입니다. 구독 폼은 아직 준비 중입니다.",
    sideNewsBtnSoon: "구독 오픈 준비 중",
    sideNewsBtn: "구독하기",

    sidePartnerTitle: "광고 · 제휴 문의",
    sidePartnerDesc:
      "이 자리는 제휴 링크(차트·증권 서비스 등)가 승인되면 교체되는 슬롯입니다. 지금은 일반 안내 링크만 표시합니다.",
    sidePartnerTitleLive: "제휴 추천 · TradingView",
    sidePartnerDescLive:
      "TradingView 파트너 링크입니다. 차트·시장 분석 도구를 확인해 보세요. 이 링크를 통해 가입하면 운영자가 수수료를 받을 수 있습니다.",
    sidePartnerBtnSoon: "제휴 링크 표시 예정",
    sidePartnerBtn: "바로 가기",
    sidePartnerGuide: "일반 투자자 보호 안내 (investor.gov)",

    sideSourcesTitle: "공식 원문 · 출처",
    sideSrcHouse: "U.S. 하원 Clerk 공시",
    sideSrcSenate: "U.S. 상원 eFD",
    sideSrcGreeder: "Greederboard 공개 데이터",
    sideSrcNote:
      "각 카드의 '공시 원본' 링크는 의원이 실제로 제출한 공시 문서(PDF·eFD)로 연결됩니다.",

    promoTag: "프로모션",
    promoTitle: "모쏠아재의 이세계: 인생 2회차 회귀 재테크",
    promoDesc: "빚더미에서 시작해 주식·재테크로 인생 2회차를 사는 회귀 시뮬레이션 게임",
    promoBtn: "Google Play에서 보기",

    legalTitle: "고지 및 출처",
    legal: [
      "<strong>투자 권유 아님</strong> — 이 페이지는 공개된 의회 공시를 정리한 뉴스·참고 자료이며, 투자 자문이나 매매 추천이 아닙니다. 투자 판단과 그 결과는 본인에게 있습니다.",
      "<strong>STOCK Act 공시 시차</strong> — 의원은 매매 후 최대 45일 안에 공시할 수 있습니다. 따라서 이 목록은 실시간 매매가 아니라 최근 몇 주 사이에 공개된 공시입니다.",
      "<strong>5 U.S.C. §13107</strong> — 공시 정보는 뉴스·분석 및 정보 요약 목적으로만 제공하며, 공시 원문 데이터를 재판매하거나 상업적으로 재배포하지 않습니다.",
      "<strong>금액은 구간</strong> — 표시된 금액은 의원이 신고한 범위(구간)이며 실제 체결 금액이 아닙니다.",
      "<strong>등락률</strong> — '거래일 이후' 수치는 거래일 종가 대비 최신 종가의 변동률(Yahoo Finance 일별 종가, 배당·수수료 미반영)로 참고용입니다.",
      "<strong>데이터 출처</strong> — 거래: Greederboard 공개 데이터(CC BY 4.0) · 원본: U.S. House Clerk Financial Disclosure, U.S. Senate eFD. 일부 행은 원문 파싱 결과이므로 정확한 내용은 각 카드의 공시 원본에서 확인하세요.",
    ],
    footerMeta: "스냅샷 {gen} · 최신 공시일 {latest} · 가격 기준일 {price}",
  },

  en: {
    docTitle: "Congress Stock Radar · U.S. Lawmaker Trade Tracker",
    brand: "Congress Stock Radar",
    brandSub: "U.S. House & Senate trade disclosures",
    langAria: "Language",

    heroTitle: 'U.S. lawmakers\' stock trades <span class="grad">at a glance</span>',
    heroDesc:
      "Stock trades disclosed by members of the U.S. House and Senate under the STOCK Act. Filter by trade type, size, party and sector, and open the original filing for every trade.",
    pillNotAdvice: "⚠ Not investment advice",
    pillLag: "Up to 45-day disclosure lag (STOCK Act)",

    srcCredit:
      '<strong>Data source</strong> <a href="https://greederboard.com/data/" target="_blank" rel="noopener">Greederboard open data (CC BY 4.0)</a> <span class="sep">·</span> original filings <a href="https://disclosures-clerk.house.gov/FinancialDisclosure" target="_blank" rel="noopener">U.S. House Clerk</a> <span class="sep">·</span> <a href="https://efdsearch.senate.gov/search/" target="_blank" rel="noopener">Senate eFD</a> <span class="sep">·</span> prices Yahoo Finance',
    srcLatest: "Latest filing {date}",
    srcSnapshot: "snapshot {date}",

    statTradesLabel: "Trades tracked",
    statTradesSub: "Last {days} days of filings · {members} members",
    statLatestLabel: "Latest disclosure",
    statDaysAgo: "{n}d ago",
    statToday: "today",
    statBuySellLabel: "Buys vs sells",
    statBuySellExcluded: "{n} exchanges excluded",
    statTopLabel: "Most-traded tickers · Top 5",

    fType: "Trade type",
    fAmount: "Amount",
    fParty: "Party",
    fSector: "Theme / sector",
    all: "All",
    typeBuy: "Buy",
    typeSell: "Sell",
    amount100k: "$100K+ · big money",
    amount50k: "$50K+",
    partyD: "Democrat (D)",
    partyR: "Republican (R)",
    sector_ai_semi: "AI & Semis",
    sector_defense: "Defense",
    sector_health: "Biotech & Health",
    sector_bigtech: "Big Tech",
    searchPlaceholder: "Search ticker, member, or company",
    searchAria: "Search by ticker, member, or company name",
    filtersAria: "Trade filters",

    resultCount: "Showing {shown} of <strong>{total}</strong> matching trades",
    sortLabel: "Sort",
    sortFiled: "Newest filing",
    sortTraded: "Newest trade",
    sortAmount: "Largest amount",
    sortPerf: "Best performance",
    reset: "Reset filters",
    loadMore: "Show more · {n} left",

    groupCount: "{n} trades in 1 filing",
    groupTopTickers: "Top tickers",
    groupBuys: "Buys",
    groupSells: "Sells",
    groupExchanges: "Exchanges",
    groupExpand: "Expand",
    groupCollapse: "Collapse",

    colMember: "Member",
    colAsset: "Stock",
    colTrade: "Trade",
    colDates: "Traded → Filed",
    colPerf: "Since trade",
    colFiling: "Filing",

    chamber_house: "House",
    chamber_senate: "Senate",
    badgeParty_D: "Dem",
    badgeParty_R: "Rep",
    badgeParty_other: "Other",
    type_purchase: "Buy",
    type_sale: "Sell",
    type_sale_partial: "Partial sale",
    type_exchange: "Exchange",
    owner_self: "Self",
    owner_sp: "Spouse",
    owner_dc: "Child",
    owner_jt: "Joint",
    assetGovt: "Govt",
    assetMuni: "Muni",
    assetOther: "Other",

    labelTraded: "Traded",
    labelFiled: "Filed",
    lagTitle: "Filed {n} days after the trade",
    lateBadge: ">45d late",
    lateTitle: "Filed after the 45-day STOCK Act deadline.",
    perfSince: "since trade",
    noPerfTitle: "No price data (no close on the trade date)",
    srcLink: "Source filing ↗",

    emptyTitle: "No trades match your filters",
    emptySub: "Try a different filter or reset them.",
    loading: "Loading data…",
    loadErrTitle: "Couldn't load the data",

    sideNewsTitle: "Weekly Congress trade digest",
    sideNewsBadgeSoon: "Coming soon",
    sideNewsBadgeLive: "Open",
    sideNewsDesc:
      "A weekly email rounding up the notable trades from Congress. The sign-up form is on its way.",
    sideNewsBtnSoon: "Sign-up coming soon",
    sideNewsBtn: "Subscribe",

    sidePartnerTitle: "Advertising & partnerships",
    sidePartnerDesc:
      "This slot will host a partner link (charting or brokerage tools) once approved. For now it only shows a general guide.",
    sidePartnerTitleLive: "Partner · TradingView",
    sidePartnerDescLive:
      "TradingView partner link — explore charts and market analysis tools. We may earn a commission if you sign up through this link.",
    sidePartnerBtnSoon: "Partner link coming soon",
    sidePartnerBtn: "Visit",
    sidePartnerGuide: "Investor protection guide (investor.gov)",

    sideSourcesTitle: "Official sources",
    sideSrcHouse: "U.S. House Clerk disclosures",
    sideSrcSenate: "U.S. Senate eFD",
    sideSrcGreeder: "Greederboard open data",
    sideSrcNote:
      "The “Source filing” link on each card opens the document the member actually filed (PDF / eFD).",

    promoTag: "Promo",
    promoTitle: "모쏠아재의 이세계: 인생 2회차 회귀 재테크",
    promoDesc: "A second-life regression sim about rebuilding through stocks and personal finance (Korean).",
    promoBtn: "Get it on Google Play",

    legalTitle: "Disclosures & sources",
    legal: [
      "<strong>Not investment advice</strong> — this page organizes public congressional disclosures as news and reference material. It is not investment, legal or tax advice, nor a recommendation to buy or sell any security.",
      "<strong>STOCK Act lag</strong> — members may disclose a trade up to 45 days after it happens. Treat this list as recent disclosures, not real-time trading.",
      "<strong>5 U.S.C. §13107</strong> — the disclosure data is presented for news, analysis and informational summary only. The raw filing data is not resold or commercially redistributed.",
      "<strong>Amounts are ranges</strong> — each amount is the band the member reported, not the exact transaction value.",
      "<strong>Performance</strong> — “since trade” is the change from the trade-date close to the latest close (Yahoo Finance daily closes; excludes dividends and fees), for reference only.",
      "<strong>Sources</strong> — trades: Greederboard open data (CC BY 4.0) · originals: U.S. House Clerk Financial Disclosure, U.S. Senate eFD. Some rows come from parsed filings; verify details in the linked original filing.",
    ],
    footerMeta: "Snapshot {gen} · latest disclosure {latest} · prices as of {price}",
  },
};

/* --------------------------------------------------------------------------
   State + helpers
   -------------------------------------------------------------------------- */
const PAGE_SIZE = 30;
const GROUP_MIN = 3; /* 같은 의원 + 같은 공시(신고서 URL, 없으면 공시일)로 이만큼 이상이면 1개로 접는다 */
const GROUP_CHUNK = 50; /* 펼친 묶음 안에서 한 번에 보여 주는 거래 수 ("더 보기" 단위) */
const GROUP_TOP = 5; /* 요약 카드에 보여 주는 대표 티커 수 */
const state = {
  lang: "kr",
  type: "all",
  amount: "all",
  party: "all",
  sector: "all",
  query: "",
  sort: "filed",
  visible: PAGE_SIZE,
  expanded: new Set(), /* 펼쳐 둔 공시 묶음 key */
  groupLimits: new Map(), /* key -> 지금까지 펼쳐서 DOM에 올린 거래 수 */
};
let DATA = null;
let VIEW = { rows: [], units: [] };

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (s) =>
  String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function t(key, vars) {
  const dict = I18N[state.lang] || I18N.kr;
  let s = key in dict ? dict[key] : key in I18N.kr ? I18N.kr[key] : key;
  if (typeof s !== "string") return s;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : ""));
  return s;
}

function daysAgo(dateStr) {
  if (!dateStr) return null;
  const parts = dateStr.slice(0, 10).split("-").map(Number);
  if (parts.length !== 3) return null;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.round((today - d) / 86400000));
}

function initialsOf(name) {
  const clean = String(name || "").replace(/[.,]/g, " ").trim();
  const parts = clean.split(/\s+/).filter((w) => !/^(jr|sr|ii|iii|iv|v|mr|ms|mrs|dr|hon)$/i.test(w));
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function stateLabel(tr) {
  const st = (tr.state || "").toUpperCase();
  if (!st) return "";
  if (tr.chamber === "house" && tr.district && tr.district !== "0") {
    return `${st}-${String(tr.district).padStart(2, "0")}`;
  }
  return st;
}

function assetTypeLabel(code) {
  const c = String(code || "").toUpperCase();
  if (c === "GS") return t("assetGovt");
  if (c === "MUNICIPAL SECURITY" || c === "MUNI") return t("assetMuni");
  if (!c || c === "ST" || c === "STOCK" || c === "CS" || c === "OP" || c === "OT") return t("assetOther");
  return t("assetOther");
}

/* --------------------------------------------------------------------------
   Static i18n pass
   -------------------------------------------------------------------------- */
function applyI18n() {
  document.documentElement.lang = state.lang === "en" ? "en" : "ko";
  document.title = t("docTitle");
  $$("[data-i18n]").forEach((el) => {
    el.textContent = t(el.getAttribute("data-i18n"));
  });
  $$("[data-i18n-html]").forEach((el) => {
    el.innerHTML = t(el.getAttribute("data-i18n-html"));
  });
  $$("[data-i18n-placeholder]").forEach((el) => {
    el.setAttribute("placeholder", t(el.getAttribute("data-i18n-placeholder")));
  });
  $$("[data-i18n-aria]").forEach((el) => {
    el.setAttribute("aria-label", t(el.getAttribute("data-i18n-aria")));
  });
  $$(".lang-toggle [data-lang]").forEach((b) => {
    b.setAttribute("aria-pressed", b.getAttribute("data-lang") === state.lang ? "true" : "false");
  });
}

/* --------------------------------------------------------------------------
   Render: source bar / stats / promo / side / footer
   -------------------------------------------------------------------------- */
function renderSourceBar() {
  const meta = DATA.meta;
  const snap = (meta.generatedAt || "").slice(0, 10);
  $("#sourceBar").innerHTML =
    `<span class="dot" aria-hidden="true"></span><span>${t("srcCredit")}</span>` +
    `<span class="right"><span class="live" aria-hidden="true"></span>${esc(
      t("srcLatest", { date: meta.latestDisclosure })
    )} · ${esc(t("srcSnapshot", { date: snap }))}</span>`;
}

function topTickers(n = 5) {
  const counts = new Map();
  for (const tr of DATA.trades) {
    if (!tr.ticker) continue;
    counts.set(tr.ticker, (counts.get(tr.ticker) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n);
}

function renderStats() {
  const m = DATA.meta;
  const ago = daysAgo(m.latestDisclosure);
  const agoText = ago === 0 ? t("statToday") : t("statDaysAgo", { n: ago });
  const totalBS = Math.max(1, m.buyCount + m.sellCount);
  const buyW = ((m.buyCount / totalBS) * 100).toFixed(1);
  const tops = topTickers(5)
    .map(
      ([tk, n]) =>
        `<button type="button" class="top-ticker" data-ticker="${esc(tk)}" aria-label="${esc(tk)} ${n}">${esc(tk)}<small>×${n}</small></button>`
    )
    .join("");
  $("#stats").innerHTML = `
    <div class="stat">
      <div class="stat-label">${esc(t("statTradesLabel"))}</div>
      <div class="stat-value">${Number(m.count).toLocaleString()}</div>
      <div class="stat-sub">${esc(t("statTradesSub", { days: m.windowDays, members: m.members }))}</div>
    </div>
    <div class="stat">
      <div class="stat-label">${esc(t("statLatestLabel"))}</div>
      <div class="stat-value">${esc(m.latestDisclosure)}</div>
      <div class="stat-sub">${esc(agoText)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">${esc(t("statBuySellLabel"))}</div>
      <div class="stat-value"><span class="stat-buy">${m.buyCount}</span><span class="vs">vs</span><span class="stat-sell">${m.sellCount}</span></div>
      <div class="split-bar" aria-hidden="true"><span class="b" style="width:${buyW}%"></span><span class="s" style="flex:1"></span></div>
      <div class="stat-sub">${esc(t("statBuySellExcluded", { n: m.exchangeCount }))}</div>
    </div>
    <div class="stat">
      <div class="stat-label">${esc(t("statTopLabel"))}</div>
      <div class="top-tickers">${tops}</div>
    </div>`;
}

function renderPromo() {
  const el = $("#promo");
  if (state.lang !== "kr" || !CONFIG.KR_PROMO_URL) {
    el.innerHTML = "";
    return;
  }
  el.innerHTML = `
    <a class="promo" href="${esc(CONFIG.KR_PROMO_URL)}" target="_blank" rel="noopener">
      <span class="promo-icon" aria-hidden="true">🕹️</span>
      <span class="promo-body">
        <span class="promo-tag">${esc(t("promoTag"))}</span>
        <span class="promo-title" style="display:block">${esc(t("promoTitle"))}</span>
        <span class="promo-desc" style="display:block">${esc(t("promoDesc"))}</span>
      </span>
      <span class="promo-btn">${esc(t("promoBtn"))} ↗</span>
    </a>`;
}

function renderSide() {
  const newsUrl = CONFIG.NEWSLETTER_URL;
  const partnerUrl = CONFIG.PARTNER_URL;
  $("#side").innerHTML = `
    <section class="panel side-card">
      <h3>${esc(t("sideNewsTitle"))} <span class="badge-soon ${newsUrl ? "on" : ""}">${esc(
        newsUrl ? t("sideNewsBadgeLive") : t("sideNewsBadgeSoon")
      )}</span></h3>
      <p>${esc(t("sideNewsDesc"))}</p>
      ${
        newsUrl
          ? `<a class="side-btn" href="${esc(newsUrl)}" target="_blank" rel="noopener">${esc(t("sideNewsBtn"))}</a>`
          : `<span class="side-btn disabled" aria-disabled="true">${esc(t("sideNewsBtnSoon"))}</span>`
      }
    </section>
    <section class="panel side-card">
      <h3>${esc(t(partnerUrl ? "sidePartnerTitleLive" : "sidePartnerTitle"))}</h3>
      <p>${esc(t(partnerUrl ? "sidePartnerDescLive" : "sidePartnerDesc"))}</p>
      ${
        partnerUrl
          ? `<a class="side-btn" href="${esc(partnerUrl)}" target="_blank" rel="noopener">${esc(t("sidePartnerBtn"))}</a>`
          : `<span class="side-btn disabled" aria-disabled="true">${esc(t("sidePartnerBtnSoon"))}</span>`
      }
      <p class="side-note"><a href="https://www.investor.gov/introduction-investing" target="_blank" rel="noopener">${esc(
        t("sidePartnerGuide")
      )} ↗</a></p>
    </section>
    <section class="panel side-card">
      <h3>${esc(t("sideSourcesTitle"))}</h3>
      <a class="side-link" href="https://disclosures-clerk.house.gov/FinancialDisclosure" target="_blank" rel="noopener">${esc(
        t("sideSrcHouse")
      )} <span>PDF ↗</span></a>
      <a class="side-link" href="https://efdsearch.senate.gov/search/" target="_blank" rel="noopener">${esc(
        t("sideSrcSenate")
      )} <span>↗</span></a>
      <a class="side-link" href="https://greederboard.com/data/" target="_blank" rel="noopener">${esc(
        t("sideSrcGreeder")
      )} <span>CC BY 4.0 ↗</span></a>
      <p class="side-note">${esc(t("sideSrcNote"))}</p>
    </section>`;
}

function renderFooter() {
  const m = DATA.meta;
  const gen = (m.generatedAt || "").replace("T", " ").slice(0, 16) + " UTC";
  const legal = t("legal");
  $("#footer").innerHTML = `
    <h2>${esc(t("legalTitle"))}</h2>
    <ul>${(Array.isArray(legal) ? legal : []).map((x) => `<li>${x}</li>`).join("")}</ul>
    <div class="footer-meta">
      <span>${esc(t("footerMeta", { gen, latest: m.latestDisclosure, price: m.latestPriceDate || "—" }))}</span>
      <span>Data: <a href="https://greederboard.com/data/" target="_blank" rel="noopener">Greederboard</a> (CC BY 4.0)</span>
    </div>`;
}

/* --------------------------------------------------------------------------
   Filtering / sorting / list
   -------------------------------------------------------------------------- */
function getRows() {
  const q = state.query.trim().toLowerCase();
  let rows = DATA.trades.filter((tr) => {
    if (state.type === "buy" && tr.type !== "purchase") return false;
    if (state.type === "sell" && !(tr.type === "sale" || tr.type === "sale_partial")) return false;
    if (state.amount === "100k" && (tr.amountMin || 0) < 100000) return false;
    if (state.amount === "50k" && (tr.amountMin || 0) < 50000) return false;
    if (state.party !== "all" && tr.party !== state.party) return false;
    if (state.sector !== "all" && tr.sector !== state.sector) return false;
    if (q) {
      const hay = `${tr.ticker} ${tr.member} ${tr.asset}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const byStr = (a, b) => (a < b ? 1 : a > b ? -1 : 0);
  if (state.sort === "filed") {
    rows = rows.slice().sort((a, b) => byStr(a.filed, b.filed) || byStr(a.traded, b.traded) || b.amountMax - a.amountMax);
  } else if (state.sort === "traded") {
    rows = rows.slice().sort((a, b) => byStr(a.traded, b.traded) || byStr(a.filed, b.filed) || b.amountMax - a.amountMax);
  } else if (state.sort === "amount") {
    rows = rows.slice().sort((a, b) => b.amountMax - a.amountMax || b.amountMin - a.amountMin || byStr(a.filed, b.filed));
  } else if (state.sort === "perf") {
    rows = rows.slice().sort((a, b) => {
      const pa = a.perfPct == null ? -Infinity : a.perfPct;
      const pb = b.perfPct == null ? -Infinity : b.perfPct;
      return pb - pa || byStr(a.filed, b.filed);
    });
  }
  return rows;
}

function badgeClass(type) {
  if (type === "purchase") return "buy";
  if (type === "sale") return "sell";
  if (type === "sale_partial") return "partial";
  return "exchange";
}

function cardHTML(tr) {
  const isBuy = tr.type === "purchase";
  const partyKey = tr.party === "D" || tr.party === "R" ? tr.party : "X";
  const partyShort = tr.party === "D" ? t("badgeParty_D") : tr.party === "R" ? t("badgeParty_R") : t("badgeParty_other");
  const chamber = t("chamber_" + tr.chamber) || tr.chamber;
  const loc = [chamber, stateLabel(tr)].filter(Boolean).join(" · ");
  const initials = initialsOf(tr.member);
  const chip = tr.ticker || assetTypeLabel(tr.assetType);
  const typeLabel = t("type_" + tr.type) || tr.type;
  const ownerKey = "owner_" + (tr.owner || "");
  const ownerLabel = tr.owner && ("owner_" + tr.owner) in (I18N.kr) ? t(ownerKey) : "";
  const amount = esc(String(tr.amount || "").replace(" - ", " – "));
  const sectorHtml = tr.sector
    ? `<span class="sector-tag s-${esc(tr.sector)}">${esc(t("sector_" + tr.sector))}</span>`
    : "";
  const lagHtml =
    tr.lagDays == null
      ? ""
      : `<span class="lag" title="${esc(t("lagTitle", { n: tr.lagDays }))}">D+${tr.lagDays}</span>`;
  const lateHtml = tr.lateDays > 0
    ? `<span class="late" title="${esc(t("lateTitle"))}">${esc(t("lateBadge"))}</span>`
    : "";
  let perfHtml;
  if (tr.perfPct == null) {
    perfHtml = `<span class="perf none" title="${esc(t("noPerfTitle"))}">—</span>`;
  } else {
    const v = Math.abs(tr.perfPct) < 0.05 ? 0 : tr.perfPct;
    const pcls = v > 0 ? "up" : v < 0 ? "down" : "none";
    perfHtml = `<span class="perf ${pcls}">${v > 0 ? "+" : ""}${Number(v).toFixed(1)}%</span>`;
  }
  const srcHref = tr.url ? esc(tr.url) : "#";

  return `
  <article class="trade ${isBuy ? "is-buy" : "is-sell"}" data-id="${esc(tr.id)}">
    <div class="c-member">
      <span class="avatar p-${partyKey}" aria-hidden="true">${esc(initials)}</span>
      <div class="m-text">
        <div class="m-name">${esc(tr.member)}</div>
        <div class="m-meta"><span class="party p-${partyKey}">${esc(partyShort)}</span><span>${esc(loc)}</span></div>
      </div>
    </div>
    <div class="c-asset">
      <div class="a-top"><span class="ticker ${tr.ticker ? "" : "muted"}">${esc(chip)}</span>${sectorHtml}</div>
      <div class="a-name">${esc(tr.asset)}</div>
    </div>
    <div class="c-trade">
      <span class="badge ${badgeClass(tr.type)}">${esc(typeLabel)}</span>
      <div class="amount${String(tr.amount || "").length <= 21 ? " nowrap" : ""}">${amount}</div>
      ${ownerLabel ? `<div class="owner">${esc(ownerLabel)}</div>` : ""}
    </div>
    <div class="c-dates">
      <div class="d-line"><span class="d-k">${esc(t("labelTraded"))}</span><span class="d-v">${esc(tr.traded || "—")}</span></div>
      <div class="d-line"><span class="d-k">${esc(t("labelFiled"))}</span><span class="d-v">${esc(tr.filed || "—")}</span>${lagHtml}</div>
      ${lateHtml}
    </div>
    <div class="c-perf">
      ${perfHtml}
      <div class="perf-sub">${esc(t("perfSince"))}</div>
      <a class="src-link" href="${srcHref}" target="_blank" rel="noopener noreferrer">${esc(t("srcLink"))}</a>
    </div>
  </article>`;
}

/* --------------------------------------------------------------------------
   다량 공시 묶기 (같은 의원 + 같은 신고서 = 1개 요약 카드, 기본 접힘)
   -------------------------------------------------------------------------- */
function fmtNum(n) {
  return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/* 같은 의원 + 같은 신고서(sourceUrl). 신고서 URL이 없으면 같은 공시일(filed)로 묶는다. */
function filingKey(tr) {
  const doc = String(tr.url || "").trim() || `filed:${tr.filed || ""}`;
  return `${tr.bioguide || tr.member || ""}||${doc}`;
}

/* 필터·정렬된 거래 rows를 화면 단위(units)로 묶는다.
   - 같은 공시로 GROUP_MIN건 이상이면 group 1개(접힘), 아니면 개별 trade
   - 단위 순서는 각 단위 첫 거래의 정렬 순서를 그대로 따른다. */
function buildUnits(rows) {
  const counts = new Map();
  for (const tr of rows) {
    const k = filingKey(tr);
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  const grouped = new Map();
  for (const tr of rows) {
    const k = filingKey(tr);
    if ((counts.get(k) || 0) < GROUP_MIN) continue;
    if (!grouped.has(k)) grouped.set(k, []);
    grouped.get(k).push(tr);
  }
  const units = [];
  const emitted = new Set();
  for (const tr of rows) {
    const k = filingKey(tr);
    if (grouped.has(k)) {
      if (emitted.has(k)) continue;
      emitted.add(k);
      units.push({ group: true, key: k, trades: grouped.get(k) });
    } else {
      units.push({ group: false, key: k, trade: tr });
    }
  }
  units.forEach((u, i) => {
    u.idx = i;
  });
  return units;
}

function summarizeGroup(rows) {
  let buys = 0;
  let sells = 0;
  let exchanges = 0;
  const tickers = new Map();
  let tradedMin = "";
  let tradedMax = "";
  let filed = "";
  let url = "";
  for (const tr of rows) {
    if (tr.type === "purchase") buys++;
    else if (tr.type === "sale" || tr.type === "sale_partial") sells++;
    else exchanges++;
    if (tr.ticker) tickers.set(tr.ticker, (tickers.get(tr.ticker) || 0) + 1);
    if (tr.traded) {
      if (!tradedMin || tr.traded < tradedMin) tradedMin = tr.traded;
      if (!tradedMax || tr.traded > tradedMax) tradedMax = tr.traded;
    }
    if (tr.filed && tr.filed > filed) filed = tr.filed;
    if (!url && tr.url && tr.url.trim()) url = tr.url.trim();
  }
  const top = Array.from(tickers.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, GROUP_TOP);
  return { count: rows.length, buys, sells, exchanges, top, tradedMin, tradedMax, filed, url };
}

function groupToggleInner(expanded) {
  return (
    `<span class="gt-label">${esc(t(expanded ? "groupCollapse" : "groupExpand"))}</span>` +
    `<span class="gt-chev" aria-hidden="true">▾</span>`
  );
}

function groupCardHTML(u) {
  const s = summarizeGroup(u.trades);
  const first = u.trades[0];
  const partyKey = first.party === "D" || first.party === "R" ? first.party : "X";
  const partyShort = first.party === "D" ? t("badgeParty_D") : first.party === "R" ? t("badgeParty_R") : t("badgeParty_other");
  const chamber = t("chamber_" + first.chamber) || first.chamber;
  const loc = [chamber, stateLabel(first)].filter(Boolean).join(" · ");
  const initials = initialsOf(first.member);
  const expanded = state.expanded.has(u.key);
  const sideClass = s.buys >= s.sells ? "is-buy" : "is-sell";
  const tradedText =
    s.tradedMin && s.tradedMax
      ? s.tradedMin === s.tradedMax
        ? s.tradedMin
        : `${s.tradedMin} → ${s.tradedMax}`
      : "—";
  const topHtml = s.top.length
    ? `<div class="group-tickers"><span class="gt-cap">${esc(t("groupTopTickers"))}</span>${s.top
        .map(([tk, n]) => `<span class="ticker g-tk">${esc(tk)}<small>×${fmtNum(n)}</small></span>`)
        .join("")}</div>`
    : "";
  const bsHtml =
    `<span class="bs buy">${esc(t("groupBuys"))} <b>${fmtNum(s.buys)}</b></span>` +
    `<span class="bs sell">${esc(t("groupSells"))} <b>${fmtNum(s.sells)}</b></span>` +
    (s.exchanges ? `<span class="bs exch">${esc(t("groupExchanges"))} <b>${fmtNum(s.exchanges)}</b></span>` : "");
  const toggleAttrs = expanded ? ` aria-expanded="true" aria-controls="gbody-${u.idx}"` : ` aria-expanded="false"`;
  const srcHtml = s.url
    ? `<a class="src-link" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(t("srcLink"))}</a>`
    : "";

  return `
  <article class="trade group-card ${sideClass}${expanded ? " is-open" : ""}" data-group-key="${esc(u.key)}">
    <div class="c-member">
      <span class="avatar p-${partyKey}" aria-hidden="true">${esc(initials)}</span>
      <div class="m-text">
        <div class="m-name">${esc(first.member)}</div>
        <div class="m-meta"><span class="party p-${partyKey}">${esc(partyShort)}</span><span>${esc(loc)}</span></div>
      </div>
    </div>
    <div class="c-asset">
      <div class="a-top"><span class="group-count">${esc(t("groupCount", { n: fmtNum(s.count) }))}</span></div>
      ${topHtml}
    </div>
    <div class="c-trade">
      <div class="group-bs">${bsHtml}</div>
    </div>
    <div class="c-dates">
      <div class="d-line"><span class="d-k">${esc(t("labelTraded"))}</span><span class="d-v">${esc(tradedText)}</span></div>
      <div class="d-line"><span class="d-k">${esc(t("labelFiled"))}</span><span class="d-v">${esc(s.filed || "—")}</span></div>
    </div>
    <div class="c-perf">
      <button type="button" class="group-toggle" data-group-toggle${toggleAttrs}>${groupToggleInner(expanded)}</button>
      ${srcHtml}
    </div>
  </article>`;
}

function groupBodyHTML(u, limit) {
  const rows = u.trades;
  const shown = Math.min(limit || GROUP_CHUNK, rows.length);
  const left = rows.length - shown;
  return (
    `<div class="group-body" id="gbody-${u.idx}">` +
    rows.slice(0, shown).map(cardHTML).join("") +
    (left > 0
      ? `<button type="button" class="load-more group-more" data-group-more="${esc(u.key)}">${esc(
          t("loadMore", { n: fmtNum(left) })
        )}</button>`
      : "") +
    `</div>`
  );
}

function groupWrapHTML(u) {
  const expanded = state.expanded.has(u.key);
  const limit = state.groupLimits.get(u.key) || GROUP_CHUNK;
  return (
    `<div class="group-wrap" data-key="${esc(u.key)}" data-idx="${u.idx}">` +
    groupCardHTML(u) +
    (expanded ? groupBodyHTML(u, limit) : "") +
    `</div>`
  );
}

function resetGroupState() {
  state.expanded.clear();
  state.groupLimits.clear();
}

function updateGroupToggle(wrap, expanded) {
  const btn = wrap.querySelector("[data-group-toggle]");
  if (btn) {
    btn.setAttribute("aria-expanded", expanded ? "true" : "false");
    btn.innerHTML = groupToggleInner(expanded);
    if (expanded) btn.setAttribute("aria-controls", "gbody-" + wrap.getAttribute("data-idx"));
    else btn.removeAttribute("aria-controls");
  }
  const card = wrap.querySelector(".group-card");
  if (card) card.classList.toggle("is-open", expanded);
}

function toggleGroup(wrap) {
  const key = wrap.getAttribute("data-key");
  const unit = VIEW.units.find((u) => u.group && u.key === key);
  if (!unit) return;
  const body = wrap.querySelector(".group-body");
  if (body) {
    state.expanded.delete(key);
    body.remove();
    updateGroupToggle(wrap, false);
    return;
  }
  state.expanded.add(key);
  if (!state.groupLimits.has(key)) state.groupLimits.set(key, GROUP_CHUNK);
  wrap.insertAdjacentHTML("beforeend", groupBodyHTML(unit, state.groupLimits.get(key)));
  updateGroupToggle(wrap, true);
}

function loadMoreGroup(btn) {
  const key = btn.getAttribute("data-group-more");
  const unit = VIEW.units.find((u) => u.group && u.key === key);
  const body = btn.closest(".group-body");
  if (!unit || !body) return;
  const prev = Math.min(state.groupLimits.get(key) || GROUP_CHUNK, unit.trades.length);
  const next = Math.min(prev + GROUP_CHUNK, unit.trades.length);
  btn.insertAdjacentHTML("beforebegin", unit.trades.slice(prev, next).map(cardHTML).join(""));
  state.groupLimits.set(key, next);
  const left = unit.trades.length - next;
  if (left > 0) btn.textContent = t("loadMore", { n: fmtNum(left) });
  else btn.remove();
}

function renderList() {
  if (!DATA) return;
  const rows = getRows();
  const units = buildUnits(rows);
  VIEW = { rows, units };
  const shownUnits = units.slice(0, state.visible);
  /* shown = 지금 목록에 올라온 단위들이 담고 있는 거래 수(접힌 공시 묶음은 묶음 전체 건수) */
  const shown = shownUnits.reduce((n, u) => n + (u.group ? u.trades.length : 1), 0);
  $("#resultCount").innerHTML = t("resultCount", { total: fmtNum(rows.length), shown: fmtNum(shown) });
  $("#list").innerHTML = shownUnits.map((u) => (u.group ? groupWrapHTML(u) : cardHTML(u.trade))).join("");
  $("#empty").hidden = rows.length !== 0;
  const btn = $("#loadMore");
  const left = rows.length - shown;
  if (left > 0) {
    btn.hidden = false;
    btn.textContent = t("loadMore", { n: fmtNum(left) });
  } else {
    btn.hidden = true;
    btn.textContent = "";
  }
}

function syncChipUI() {
  $$("#filters .chips").forEach((group) => {
    const g = group.getAttribute("data-group");
    $$(".chip", group).forEach((chip) => {
      chip.setAttribute("aria-pressed", chip.getAttribute("data-value") === state[g] ? "true" : "false");
    });
  });
}

function renderAll() {
  if (!DATA) return;
  applyI18n();
  syncChipUI();
  renderSourceBar();
  renderStats();
  renderPromo();
  renderSide();
  renderFooter();
  renderList();
}

/* --------------------------------------------------------------------------
   Events
   -------------------------------------------------------------------------- */
function scrollToList() {
  const y = $("#filters").getBoundingClientRect().top + window.scrollY - 70;
  window.scrollTo({ top: y, behavior: "smooth" });
}

function setLanguage(lang) {
  state.lang = lang === "en" ? "en" : "kr";
  try {
    localStorage.setItem("congressRadarLang", state.lang);
  } catch (e) { /* private mode */ }
  if (DATA) renderAll();
  else applyI18n();
}

function bindEvents() {
  $$(".lang-toggle [data-lang]").forEach((b) => {
    b.addEventListener("click", () => {
      const lang = b.getAttribute("data-lang");
      setLanguage(lang);
      if (window.gtag) window.gtag("event", "lang_switch", { language: lang });
    });
  });

  /* GA4: TradingView 제휴 링크 클릭 기록 (화면에는 영향 없음) */
  document.addEventListener(
    "click",
    (e) => {
      const el = e.target && e.target.closest ? e.target.closest('a[href*="tradingview.com"]') : null;
      if (!el || !window.gtag) return;
      window.gtag("event", "tradingview_click", {
        link_url: el.href,
        link_text: (el.textContent || "").trim().slice(0, 60),
        page_location: location.href,
      });
    },
    true
  );

  $("#filters").addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    const group = chip.closest(".chips").getAttribute("data-group");
    state[group] = chip.getAttribute("data-value");
    state.visible = PAGE_SIZE;
    resetGroupState();
    syncChipUI();
    renderList();
  });

  let searchTimer = null;
  $("#searchInput").addEventListener("input", (e) => {
    const v = e.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.query = v;
      state.visible = PAGE_SIZE;
      resetGroupState();
      renderList();
    }, 90);
  });

  $("#sort").addEventListener("change", (e) => {
    state.sort = e.target.value;
    state.visible = PAGE_SIZE;
    resetGroupState();
    renderList();
  });

  $("#resetBtn").addEventListener("click", () => {
    state.type = "all";
    state.amount = "all";
    state.party = "all";
    state.sector = "all";
    state.query = "";
    state.visible = PAGE_SIZE;
    resetGroupState();
    $("#searchInput").value = "";
    syncChipUI();
    renderList();
  });

  $("#loadMore").addEventListener("click", () => {
    state.visible += PAGE_SIZE;
    renderList();
  });

  /* 공시 묶음 카드: 펼치기/접기 · 펼친 안에서 "더 보기" */
  $("#list").addEventListener("click", (e) => {
    const more = e.target.closest("[data-group-more]");
    if (more) {
      loadMoreGroup(more);
      return;
    }
    const wrap = e.target.closest(".group-wrap");
    if (!wrap) return;
    if (e.target.closest("a")) return; /* 공시 원본 링크는 그대로 열기 */
    if (e.target.closest(".group-body")) return; /* 펼친 개별 거래 카드는 클릭해도 그대로 */
    toggleGroup(wrap);
  });

  $("#stats").addEventListener("click", (e) => {
    const btn = e.target.closest(".top-ticker");
    if (!btn) return;
    const ticker = btn.getAttribute("data-ticker");
    state.query = ticker;
    $("#searchInput").value = ticker;
    state.visible = PAGE_SIZE;
    resetGroupState();
    renderList();
    scrollToList();
  });
}

/* --------------------------------------------------------------------------
   Boot
   -------------------------------------------------------------------------- */
/* 초기 언어: 사용자가 직접 고른 값(localStorage)이 있으면 그것을 우선,
   없으면 브라우저 선호 언어가 ko로 시작할 때만 한국어, 그 외는 영어. */
function detectInitialLang() {
  let saved = null;
  try {
    saved = localStorage.getItem("congressRadarLang");
  } catch (e) { /* ignore */ }
  if (saved === "kr" || saved === "en") return saved;

  const prefs = (Array.isArray(navigator.languages) && navigator.languages.length
    ? navigator.languages
    : [navigator.language || ""]
  ).filter(Boolean);
  const primary = String(prefs[0] || "").toLowerCase();
  return primary.startsWith("ko") ? "kr" : "en";
}

function boot() {
  state.lang = detectInitialLang();
  applyI18n();
  bindEvents();
  $("#list").innerHTML = `<div class="empty"><span>${esc(t("loading"))}</span></div>`;

  fetch(CONFIG.DATA_URL, { cache: "no-store" })
    .then((r) => {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .then((json) => {
      if (!json || !Array.isArray(json.trades) || !json.trades.length) throw new Error("empty snapshot");
      DATA = json;
      renderAll();
    })
    .catch((err) => {
      $("#list").innerHTML = `<div class="empty"><strong>${esc(t("loadErrTitle"))}</strong><span>${esc(err.message || "")}</span></div>`;
    });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
