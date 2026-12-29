/* ==========================================================================
   LexDesk — internal legal consultation AI workspace (Wishket demo prototype)
   Static, client-only. All documents, answers and citations are mock data.
   ========================================================================== */
(function () {
  "use strict";

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const escapeHtml = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ------------------------------------------------------------------------
     Citation excerpts (kept in one place so document pages and citations match)
     ------------------------------------------------------------------------ */
  const EX = {
    lease3:
      "임차인은 임대차계약 만료 6개월 전부터 1개월 전까지 서면으로 계약 갱신을 요청할 수 있으며, 임대인은 정당한 사유 없이 이를 거절하지 못한다.",
    lease4:
      "임차인은 계약 종료 시 임차목적물을 원상으로 복구하여 반환한다. 다만, 통상적인 사용에 의한 마모는 제외한다.",
    lease5:
      "임대인은 임차목적물의 인도일로부터 7일 이내에 보증금을 반환하며, 기한을 초과하는 경우 연 12%의 지연손해금을 가산한다.",
    privacy2:
      "상담 과정에서 수집하는 성명, 연락처, 상담 내용은 서비스 제공 목적에 한하여 이용하며, 이용자는 언제든지 동의를 철회할 수 있다.",
    privacy4:
      "개인정보의 보유 기간은 수집 목적 달성 시까지로 하며, 상담 종료 후 3년이 경과하면 지체 없이 파기한다.",
    service7:
      "대법원은 용역계약의 임의해지가 허용되는 경우에도 상대방이 해지 통지를 받고 실제로 지출한 이행 준비 비용 상당액은 손해배상 범위에 포함된다고 판시하였다.",
    service12:
      "손해배상액 예정 조항이 있는 경우에는 실제 손해액을 초과하더라도 예정액이 원칙적으로 유효하되, 부당히 과다한 경우 법원이 감액할 수 있다.",
    rehab6:
      "채권자목록에 기재되지 않은 채권은 원칙적으로 개인회생절차의 면책 효력이 미치지 않으므로, 변제계획안 제출 전 누락 여부를 반드시 확인하여야 한다.",
    rehab8:
      "채권자목록의 추가·변경은 변제계획인가 전까지 법원의 허가를 받아 정정할 수 있으며, 채권자가 법원에 직접 채권신고를 하는 경우에도 진술서를 보정하여야 한다.",
    commercial5:
      "임차인은 임대차기간이 끝나기 6개월 전부터 1개월 전까지 계약 갱신을 요청할 수 있고, 임대인은 정당한 사유 없이 거절하거나 차임 등을 현저히 높여 재계약을 요구할 수 없다.",
    commercial9:
      "묵시적 갱신의 경우 임대차기간은 종전 계약과 같은 조건으로 1년으로 하며, 임차인은 언제든지 통지로 해지할 수 있다.",
    security5:
      "내부 상담일지 및 검토 의견은 지정된 사내 저장소에만 보관하며, 외부 클라우드 개인 계정으로 반출하는 것을 금지한다.",
  };

  /* ------------------------------------------------------------------------
     Document library (mock)
     ------------------------------------------------------------------------ */
  const DOCS = [
    {
      id: "lease-review-v3",
      name: "임대차계약서_검토안_v3.hwp",
      type: "HWP",
      pages: 14,
      updated: "2026-12-27",
      role: "변호사",
      pagesMap: {
        1: [
          { h: "계약 당사자", p: "임대인: 주식회사 한빛자산 (대표이사 정○○)" },
          { p: "임차인: 김○○ (사업자등록번호 000-00-00000)" },
          { p: "목적물: 서울특별시 마포구 ○○로 00, 1층 상가 (전용면적 82.4㎡)" },
        ],
        3: [{ h: "제5조(계약의 갱신)", p: EX.lease3 }],
        4: [{ h: "제9조(원상복구)", p: EX.lease4 }],
        5: [{ h: "제11조(보증금의 반환)", p: EX.lease5 }],
        14: [{ h: "검토 의견", p: "갱신요청권 행사 기간 및 원상복구 범위에 대한 특약 정비가 필요합니다. (담당: 김지원 변호사)" }],
      },
    },
    {
      id: "privacy-2026",
      name: "개인정보처리방침_2026.pdf",
      type: "PDF",
      pages: 8,
      updated: "2026-12-20",
      role: "전체",
      pagesMap: {
        1: [{ h: "제1조(목적)", p: "본 방침은 한결 법률사무소가 상담 및 법률 서비스 제공 과정에서 처리하는 개인정보의 처리 기준을 정합니다." }],
        2: [{ h: "제3조(수집 항목 및 목적)", p: EX.privacy2 }],
        4: [{ h: "제7조(보유 기간)", p: EX.privacy4 }],
        8: [{ h: "부칙", p: "본 방침은 2026년 1월 1일부터 시행한다. (가상 문서)" }],
      },
    },
    {
      id: "service-disputes",
      name: "용역계약_분쟁판례_요약.docx",
      type: "DOCX",
      pages: 22,
      updated: "2026-12-18",
      role: "변호사",
      pagesMap: {
        1: [{ h: "요약 개요", p: "용역계약 해지와 관련된 대법원·하급심 판례 12건을 정리한 내부 검토 자료입니다. (가상 문서)" }],
        7: [{ h: "판례 4 · 임의해지와 손해배상", p: EX.service7 }],
        12: [{ h: "판례 8 · 손해배상액 예정", p: EX.service12 }],
        22: [{ h: "실무 메모", p: "계약서 해지 조항과 손해배상액 예정 조항을 함께 검토할 것. (가상 문서)" }],
      },
    },
    {
      id: "rehab-checklist",
      name: "개인회생_채권자목록_작성지침.pdf",
      type: "PDF",
      pages: 11,
      updated: "2026-12-15",
      role: "실무자",
      pagesMap: {
        1: [{ h: "1. 목적", p: "개인회생 신청 시 채권자목록 작성 및 정정 절차를 안내하기 위한 사내 실무 지침입니다." }],
        6: [{ h: "4. 누락 채권의 처리", p: EX.rehab6 }],
        8: [{ h: "5. 목록의 정정", p: EX.rehab8 }],
        11: [{ h: "붙임", p: "채권자목록 대조 체크리스트 (가상 양식)" }],
      },
    },
    {
      id: "labor-standard-2026",
      name: "근로계약서_표준양식_2026.docx",
      type: "DOCX",
      pages: 6,
      updated: "2026-12-11",
      role: "전체",
      pagesMap: {
        1: [{ h: "제1조(당사자)", p: "사용자와 근로자는 근로기준법이 정하는 바에 따라 근로계약을 체결한다. (가상 양식)" }],
        2: [{ h: "제4조(근로시간)", p: "소정근로시간은 1주 40시간, 1일 8시간으로 한다." }],
        6: [{ h: "서명", p: "사용자 · 근로자 각 1통씩 보관한다." }],
      },
    },
    {
      id: "commercial-lease-law",
      name: "상가임대차_보호법_해설_요약.pdf",
      type: "PDF",
      pages: 18,
      updated: "2026-12-05",
      role: "변호사",
      pagesMap: {
        1: [{ h: "개요", p: "상가건물 임대차보호법의 주요 조항을 실무 관점에서 정리한 해설 요약입니다. (가상 문서)" }],
        5: [{ h: "제10조 · 계약갱신 요구권", p: EX.commercial5 }],
        9: [{ h: "제9조 · 묵시적 갱신", p: EX.commercial9 }],
        18: [{ h: "실무 메모", p: "갱신요청서는 내용증명으로 발송하고 송달 시점을 기록할 것." }],
      },
    },
    {
      id: "settlement-sample",
      name: "손해배상_합의서_샘플.hwp",
      type: "HWP",
      pages: 4,
      updated: "2026-11-28",
      role: "실무자",
      pagesMap: {
        1: [{ h: "합의 당사자", p: "갑: ○○ 주식회사 / 을: △△ (가상 샘플)" }],
        2: [{ h: "제1조(합의금)", p: "을은 갑에게 합의금 금 오천만 원(₩50,000,000)을 지급한다." }],
        4: [{ h: "제4조(비밀유지)", p: "양 당사자는 본 합의 내용을 제3자에게 공개하지 않는다." }],
      },
    },
    {
      id: "security-policy-v2",
      name: "사내_문서_보안규정_v2.pdf",
      type: "PDF",
      pages: 9,
      updated: "2026-11-20",
      role: "전체",
      pagesMap: {
        1: [{ h: "제1조(목적)", p: "본 규정은 사내 문서 및 상담 자료의 보관·반출 기준을 정한다. (가상 문서)" }],
        5: [{ h: "제12조(보관 및 반출)", p: EX.security5 }],
        9: [{ h: "부칙", p: "본 규정은 2026년 12월 1일부터 시행한다." }],
      },
    },
  ];

  const DOC_BY_ID = {};
  DOCS.forEach((d) => (DOC_BY_ID[d.id] = d));

  /* ------------------------------------------------------------------------
     Preset consultation Q&A + citations (mock RAG)
     ------------------------------------------------------------------------ */
  const PRESETS = [
    {
      id: "q1",
      tag: "임대차",
      q: "임대차계약서 검토 시 확인해야 할 특약은?",
      keywords: ["임대차계약서", "특약", "원상복구", "보증금", "검토"],
      topic: "임대차계약서 특약 검토",
      lead: "임대차계약서 검토 시에는 갱신·원상복구·보증금 반환 조항을 우선 확인하는 것이 안전합니다.",
      bullets: [
        { text: "갱신요청권 행사 기간과 통지 방법이 명시되어 있는지 확인해야 합니다.", cite: 1 },
        { text: "원상복구 범위는 ‘통상적인 사용에 의한 마모를 제외한다’는 문구로 명확히 한정하는 것이 좋습니다.", cite: 2 },
        { text: "보증금 반환 시기와 기한 초과 시 지연손해금 조항이 있는지 점검해야 합니다.", cite: 3 },
      ],
      cites: [
        { docId: "lease-review-v3", page: 3, excerpt: EX.lease3 },
        { docId: "lease-review-v3", page: 4, excerpt: EX.lease4 },
        { docId: "lease-review-v3", page: 5, excerpt: EX.lease5 },
      ],
      summary: [
        "갱신요청권 행사 기간(만료 6개월~1개월 전) 및 서면 통지 여부 확인",
        "원상복구 범위는 ‘통상 마모 제외’ 문구로 한정 필요",
        "보증금 반환 시기·지연손해금 조항 점검 필요",
      ],
      followups: ["특약의 갱신요청 기간이 상가임대차보호법 기준과 일치하는지 확인", "보증금 반환 계좌·지연손해금 조항 최종 확인"],
    },
    {
      id: "q2",
      tag: "용역계약",
      q: "용역계약 해지 시 손해배상 범위는?",
      keywords: ["용역", "해지", "손해배상", "판례", "예정"],
      topic: "용역계약 해지 시 손해배상 범위",
      lead: "용역계약 해지 시 손해배상 범위는 ‘실제 지출한 이행 준비 비용’과 ‘손해배상액 예정 조항’을 중심으로 판단합니다.",
      bullets: [
        { text: "임의해지가 허용되더라도 상대방이 해지 통지를 받고 실제로 지출한 이행 준비 비용은 손해배상 범위에 포함됩니다.", cite: 1 },
        { text: "손해배상액 예정 조항이 있으면 예정액이 원칙적으로 유효하지만, 부당히 과다하면 법원이 감액할 수 있습니다.", cite: 2 },
      ],
      cites: [
        { docId: "service-disputes", page: 7, excerpt: EX.service7 },
        { docId: "service-disputes", page: 12, excerpt: EX.service12 },
      ],
      summary: [
        "임의해지 시 실제 지출한 이행 준비 비용은 손해배상 범위에 포함",
        "손해배상액 예정 조항은 원칙적으로 유효하나 과다 시 감액 가능",
      ],
      followups: ["계약서 해지 조항의 손해배상액 예정 문언 확인", "상대방이 제출한 이행 준비 비용 증빙 검토"],
    },
    {
      id: "q3",
      tag: "개인정보",
      q: "상담 기록에 고객 정보를 남길 때 개인정보 동의는 어떻게 받나요?",
      keywords: ["개인정보", "동의", "상담 기록", "상담일지", "보유 기간", "파기"],
      topic: "상담 기록 내 개인정보 수집·보관",
      lead: "상담 기록에 개인정보가 포함되는 경우에는 수집 목적·보유 기간을 명시한 동의를 받고, 사내 보관 규정을 함께 확인해야 합니다.",
      bullets: [
        { text: "성명·연락처·상담 내용은 서비스 제공 목적에 한해 이용하며, 이용자는 언제든지 동의를 철회할 수 있어야 합니다.", cite: 1 },
        { text: "보유 기간은 수집 목적 달성 시까지이며, 상담 종료 후 3년이 지나면 지체 없이 파기합니다.", cite: 2 },
        { text: "상담일지와 검토 의견은 지정된 사내 저장소에만 보관하고 외부 개인 클라우드로 반출하면 안 됩니다.", cite: 3 },
      ],
      cites: [
        { docId: "privacy-2026", page: 2, excerpt: EX.privacy2 },
        { docId: "privacy-2026", page: 4, excerpt: EX.privacy4 },
        { docId: "security-policy-v2", page: 5, excerpt: EX.security5 },
      ],
      summary: [
        "수집 항목·목적 명시 및 동의 철회권 안내 필요",
        "상담 종료 후 3년 보유 뒤 파기 원칙 확인",
        "상담일지는 사내 저장소에만 보관, 외부 반출 금지",
      ],
      followups: ["동의서 양식의 수집 항목·보유 기간 최신본 대조", "상담일지 저장 위치가 사내 저장소인지 확인"],
    },
    {
      id: "q4",
      tag: "상가임대차",
      q: "상가임대차 계약갱신요청권 행사 기간은?",
      keywords: ["상가", "갱신요청", "행사 기간", "계약갱신요청권", "묵시적 갱신"],
      topic: "상가임대차 계약갱신요청권 행사 기간",
      lead: "상가임대차 계약갱신요청권은 임대차기간이 끝나기 6개월 전부터 1개월 전까지 행사할 수 있습니다.",
      bullets: [
        { text: "임차인은 만료 6개월 전부터 1개월 전까지 계약 갱신을 요청할 수 있고, 임대인은 정당한 사유 없이 거절하거나 차임을 현저히 올려 재계약을 요구할 수 없습니다.", cite: 1 },
        { text: "묵시적 갱신의 경우 임대차기간은 종전과 같은 조건으로 1년이며, 임차인은 언제든지 통지로 해지할 수 있습니다.", cite: 2 },
      ],
      cites: [
        { docId: "commercial-lease-law", page: 5, excerpt: EX.commercial5 },
        { docId: "commercial-lease-law", page: 9, excerpt: EX.commercial9 },
      ],
      summary: [
        "계약갱신요청권 행사 기간: 만료 6개월 전 ~ 1개월 전",
        "묵시적 갱신 시 기간은 1년, 임차인은 언제든 해지 통지 가능",
      ],
      followups: ["해당 계약의 만료일 기준 행사 가능 기간 역산", "권리금 회수기회 보호 조항 별도 검토 여부 확인"],
    },
    {
      id: "q5",
      tag: "개인회생",
      q: "개인회생 채권자목록에 누락된 채권은 어떻게 처리하나요?",
      keywords: ["개인회생", "채권자목록", "누락", "채권", "정정"],
      topic: "개인회생 채권자목록 누락 채권 처리",
      lead: "누락된 채권은 면책 범위에 영향을 줄 수 있으므로 변제계획안 제출 전에 목록을 반드시 보정해야 합니다.",
      bullets: [
        { text: "채권자목록에 기재되지 않은 채권은 원칙적으로 면책 효력이 미치지 않으므로 제출 전 누락 여부를 확인해야 합니다.", cite: 1 },
        { text: "목록의 추가·변경은 변제계획인가 전까지 법원 허가를 받아 정정할 수 있고, 채권자가 직접 신고한 경우에도 진술서를 보정합니다.", cite: 2 },
      ],
      cites: [
        { docId: "rehab-checklist", page: 6, excerpt: EX.rehab6 },
        { docId: "rehab-checklist", page: 8, excerpt: EX.rehab8 },
      ],
      summary: [
        "누락 채권은 원칙적으로 면책 효력이 미치지 않음",
        "변제계획인가 전까지 법원 허가로 목록 정정 가능",
      ],
      followups: ["채권추심 통지서·신용정보 조회 내역과 채권자목록 대조", "법원 허가 정정 신청 일정 확인"],
    },
  ];

  const CITE_INDEX = {};
  PRESETS.forEach((p) => {
    p.cites.forEach((c, i) => {
      const doc = DOC_BY_ID[c.docId];
      c.key = `${p.id}-${i + 1}`;
      c.num = i + 1;
      c.doc = doc;
      c.ref = `${doc.name} p.${c.page}`;
      c.label = `[근거 ${i + 1}] ${doc.name} p.${c.page}`;
      CITE_INDEX[c.key] = c;
    });
  });

  const ROLE_CLASS = { 변호사: "lawyer", 실무자: "staff", 전체: "all" };

  /* ------------------------------------------------------------------------
     State
     ------------------------------------------------------------------------ */
  const state = {
    role: "변호사",
    docQuery: "",
    docType: "all",
    docs: DOCS.slice(),
    sheetDocId: null,
    sheetCite: null,
    streaming: false,
    asked: false,
    uploads: 0,
    lastFocus: null,
    mobileTab: "chat",
  };

  const draft = {
    dateTime: "",
    topics: [],
    questions: [],
    summaries: [],
    docs: [],
    followups: [],
  };

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  let toastTimer = null;
  function toast(msg) {
    const el = $("#toast");
    $("#toastText").textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2500);
  }

  function pad(n) {
    return String(n).padStart(2, "0");
  }
  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  function nowStr() {
    const d = new Date();
    return `${todayStr()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  function isLocked(doc) {
    return state.role === "실무자" && doc.role === "변호사";
  }
  function docById(id) {
    return state.docs.find((d) => d.id === id);
  }

  /* ------------------------------------------------------------------------
     Document library
     ------------------------------------------------------------------------ */
  const docList = $("#docList");

  function renderDocs() {
    const q = state.docQuery.trim().toLowerCase();
    const rows = state.docs.filter((d) => {
      if (state.docType !== "all" && d.type !== state.docType) return false;
      if (q && !d.name.toLowerCase().includes(q)) return false;
      return true;
    });

    if (!rows.length) {
      docList.innerHTML = `<div class="doc-empty">검색 결과가 없습니다.</div>`;
    } else {
      docList.innerHTML = rows
        .map((d) => {
          const locked = isLocked(d);
          const active = state.sheetDocId === d.id && $("#sheetWrap").classList.contains("open");
          return `
          <button type="button" class="doc-item${locked ? " is-locked" : ""}${active ? " is-active" : ""}${d.isNew ? " is-new" : ""}" data-doc="${d.id}" role="listitem" aria-label="${escapeHtml(d.name)} · ${escapeHtml(d.role)} 열람">
            <span class="doc-ico t-${d.type}">${d.type}</span>
            <span class="doc-main">
              <span class="doc-name">${escapeHtml(d.name)}</span>
              <span class="doc-meta">${d.pages}p · ${escapeHtml(d.updated)}</span>
            </span>
            <span class="doc-side">
              <span class="role-badge role-${ROLE_CLASS[d.role]}">${d.role}</span>
              ${locked ? '<svg class="ic" aria-hidden="true"><use href="#i-lock"/></svg>' : ""}
            </span>
          </button>`;
        })
        .join("");
      state.docs.forEach((d) => delete d.isNew);
    }

    const total = state.docs.length;
    $("#docCount").textContent = String(total);
    $("#mtabDocCount").textContent = String(total);
    $("#indexCount").textContent = String(total);
  }

  docList.addEventListener("click", (e) => {
    const item = e.target.closest(".doc-item");
    if (!item) return;
    const doc = docById(item.dataset.doc);
    if (!doc) return;
    if (isLocked(doc)) {
      toast("열람 권한이 없습니다 · 변호사 전용 문서입니다.");
      return;
    }
    openSheet(doc.id, null);
  });

  $("#docSearch").addEventListener("input", (e) => {
    state.docQuery = e.target.value;
    renderDocs();
  });

  $$(".dchip").forEach((chip) => {
    chip.addEventListener("click", () => {
      state.docType = chip.dataset.dtype;
      $$(".dchip").forEach((c) => c.classList.toggle("is-active", c === chip));
      renderDocs();
    });
  });

  $$(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (state.role === btn.dataset.role) return;
      state.role = btn.dataset.role;
      $$(".seg-btn").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", active ? "true" : "false");
      });
      renderDocs();
      if ($("#sheetWrap").classList.contains("open")) renderSheet();
      toast(`열람 역할이 ‘${state.role}’로 전환되었습니다.`);
    });
  });

  $("#uploadBtn").addEventListener("click", () => {
    state.uploads += 1;
    const doc = {
      id: "upload-" + Date.now(),
      name: `업로드_문서_${pad(state.uploads)}.pdf`,
      type: "PDF",
      pages: 1,
      updated: todayStr(),
      role: "전체",
      isNew: true,
      pagesMap: {
        1: [
          { h: "업로드 문서 (목업)", p: "데모에서 시뮬레이션된 업로드 문서입니다. 실제 파일은 서버로 전송되지 않았습니다." },
          { p: "이 문서는 문서함과 RAG 인덱스에 추가된 것으로 표시되며, 내용은 목업입니다." },
        ],
      },
    };
    state.docs.unshift(doc);
    renderDocs();
    toast("문서가 업로드되고 색인되었습니다 (목업)");
  });

  /* ------------------------------------------------------------------------
     Document preview sheet
     ------------------------------------------------------------------------ */
  const sheetWrap = $("#sheetWrap");
  const sheetBody = $("#sheetBody");

  function markParagraph(doc, pageNum, text) {
    let html = escapeHtml(text);
    const cites = Object.values(CITE_INDEX)
      .filter((c) => c.docId === doc.id && c.page === pageNum && text.includes(c.excerpt))
      .sort((a, b) => text.indexOf(a.excerpt) - text.indexOf(b.excerpt));
    for (const c of cites) {
      const esc = escapeHtml(c.excerpt);
      if (!html.includes(esc)) continue;
      const mark = `<mark class="excerpt-mark" id="mark-${c.key}" data-mark="${c.key}">${esc}</mark><span class="mark-ref">근거 ${c.num}</span>`;
      html = html.replace(esc, mark);
    }
    return html;
  }

  function renderPage(doc, n, paras) {
    const body = paras
      .map((item) => {
        const h = item.h ? `<h5 class="paper-clause">${escapeHtml(item.h)}</h5>` : "";
        const p = item.p ? `<p>${markParagraph(doc, n, item.p)}</p>` : "";
        return h + p;
      })
      .join("");
    return `
      <article class="paper-page" data-page="${n}">
        <div class="paper-head"><span>한결 법률사무소 · 내부 검토자료</span><span>가상 문서 · 데모</span></div>
        <h4 class="paper-title">${escapeHtml(doc.name)}</h4>
        ${body}
        <div class="paper-foot"><span>대외비 (가상) · ${escapeHtml(doc.role)} 열람</span><span>p.${n} / ${doc.pages}</span></div>
      </article>`;
  }

  function renderSheet() {
    const doc = docById(state.sheetDocId);
    if (!doc) return;
    const typeEl = $("#sheetType");
    typeEl.textContent = doc.type;
    typeEl.className = `doc-ico t-${doc.type}`;
    $("#sheetTitle").textContent = doc.name;
    $("#sheetMeta").innerHTML = `${doc.type} · ${doc.pages}p · ${escapeHtml(doc.updated)} · <span class="role-badge role-${ROLE_CLASS[doc.role]}">${doc.role}</span>`;

    if (isLocked(doc)) {
      sheetBody.innerHTML = `
        <div class="sheet-locked">
          <span class="lock-tile"><svg class="ic"><use href="#i-lock"/></svg></span>
          <h3>열람 권한이 없습니다</h3>
          <p>이 문서는 <strong>변호사</strong> 전용 자료입니다. 현재 열람 역할은 ‘${escapeHtml(state.role)}’입니다.<br>문서함에서 열람 역할을 ‘변호사’로 전환하면 확인할 수 있습니다.</p>
        </div>`;
      return;
    }

    const pagesMap = doc.pagesMap || { 1: [{ p: "미리보기가 준비되지 않은 문서입니다." }] };
    const nums = Object.keys(pagesMap)
      .map(Number)
      .sort((a, b) => a - b);
    let html = "";
    let prev = 0;
    for (const n of nums) {
      if (prev === 0 && n > 1) html += `<div class="page-divider">p.${n} 발췌</div>`;
      else if (prev > 0 && n > prev + 1) html += `<div class="page-divider">p.${n} 발췌</div>`;
      html += renderPage(doc, n, pagesMap[n]);
      prev = n;
    }
    sheetBody.innerHTML = html;
  }

  function openSheet(docId, citeKey) {
    state.sheetDocId = docId;
    state.sheetCite = citeKey || null;
    state.lastFocus = document.activeElement;
    renderSheet();
    sheetWrap.classList.add("open");
    sheetWrap.setAttribute("aria-hidden", "false");
    renderDocs();

    requestAnimationFrame(() => {
      if (citeKey) {
        const mark = document.getElementById(`mark-${citeKey}`);
        if (mark) {
          setTimeout(() => {
            mark.scrollIntoView({ behavior: "smooth", block: "center" });
            mark.classList.remove("is-flash");
            void mark.offsetWidth;
            mark.classList.add("is-flash");
          }, 80);
          return;
        }
      }
      sheetBody.scrollTop = 0;
    });
    $("#sheetClose").focus({ preventScroll: true });
  }

  function closeSheet() {
    if (!$("#sheetWrap").classList.contains("open")) return;
    sheetWrap.classList.remove("open");
    sheetWrap.setAttribute("aria-hidden", "true");
    state.sheetDocId = null;
    state.sheetCite = null;
    $$(".cite.is-active").forEach((b) => b.classList.remove("is-active"));
    renderDocs();
    if (state.lastFocus && document.contains(state.lastFocus)) {
      state.lastFocus.focus({ preventScroll: true });
    }
  }

  $("#sheetClose").addEventListener("click", closeSheet);
  $("#sheetBackdrop").addEventListener("click", closeSheet);

  /* ------------------------------------------------------------------------
     Chat — presets, streaming mock answer
     ------------------------------------------------------------------------ */
  const chatScroll = $("#chatScroll");
  const chatWelcome = $("#chatWelcome");
  const chatMessages = $("#chatMessages");
  const presetList = $("#presetList");
  const composerInput = $("#composerInput");
  const sendBtn = $("#sendBtn");

  function renderPresetList() {
    presetList.innerHTML = PRESETS.map(
      (p) => `
      <button type="button" class="preset-item" data-preset="${p.id}">
        <span class="preset-ico"><svg class="ic"><use href="#i-message"/></svg></span>
        <span class="preset-q">${escapeHtml(p.q)}</span>
        <span class="preset-tag">근거 ${p.cites.length}건</span>
        <svg class="ic preset-chev"><use href="#i-chevron-right"/></svg>
      </button>`
    ).join("");
  }

  function matchPreset(text) {
    const low = text.toLowerCase();
    let best = null;
    let bestScore = 0;
    for (const p of PRESETS) {
      let score = 0;
      for (const kw of p.keywords) {
        if (low.includes(kw.toLowerCase())) score += kw.length >= 3 ? 2 : 1;
      }
      // exact question match wins
      if (low === p.q.toLowerCase()) score += 100;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    return bestScore > 0 ? best : null;
  }

  function setStreamingUI(on) {
    state.streaming = on;
    sendBtn.disabled = on;
    $$(".preset-item").forEach((b) => (b.disabled = on));
  }

  function scrollToBottom() {
    chatScroll.scrollTop = chatScroll.scrollHeight;
  }

  function citeButtonHtml(cite) {
    return `<button type="button" class="cite" data-cite="${cite.key}" title="문서에서 근거 발췌 보기"><span class="cite-num">[근거 ${cite.num}]</span><span class="cite-doc">${escapeHtml(cite.doc.name)} p.${cite.page}</span></button>`;
  }

  function appendUserMessage(text) {
    const el = document.createElement("div");
    el.className = "msg msg-user";
    el.innerHTML = `<div class="user-bubble">${escapeHtml(text)}</div><span class="msg-avatar user" aria-hidden="true">김</span>`;
    chatMessages.appendChild(el);
  }

  function appendAssistantShell() {
    const el = document.createElement("div");
    el.className = "msg msg-assistant";
    el.innerHTML = `
      <span class="msg-avatar ai" aria-hidden="true"><svg class="ic"><use href="#i-scale"/></svg></span>
      <div class="msg-content">
        <div class="msg-meta">
          <span class="msg-author">LexDesk AI</span>
          <span class="msg-tag">목업 응답 · 사내 문서 기반</span>
        </div>
        <div class="ans-bubble">
          <p class="ans-lead"><span class="typing" aria-label="답변 생성 중"><i></i><i></i><i></i></span></p>
        </div>
        <div class="msg-foot"><svg class="ic"><use href="#i-check-circle"/></svg><span>상담일지 초안에 반영됨</span></div>
      </div>`;
    chatMessages.appendChild(el);
    return el;
  }

  function makeFallback(questionText) {
    return {
      id: "free",
      topic: "기타 상담 문의",
      lead: "입력하신 질문과 직접 일치하는 문서를 찾지 못했습니다. 이 데모에는 프리셋 질문 5건에 대한 목업 RAG 응답이 연결되어 있습니다.",
      bullets: [{ text: "‘자주 묻는 상담 질문’ 중 하나를 선택하면 근거 페이지 발췌와 함께 상세한 답변을 확인할 수 있습니다.", cite: null }],
      cites: [],
      summary: ["프리셋 외 질문 — 담당 변호사 확인 필요"],
      followups: ["질문을 프리셋 예시에서 다시 선택"],
    };
  }

  async function ask(questionText, preset) {
    if (state.streaming) return;
    preset = preset || makeFallback(questionText);

    setStreamingUI(true);
    if (!state.asked) {
      state.asked = true;
      chatWelcome.hidden = true;
      chatMessages.hidden = false;
    }

    appendUserMessage(questionText);
    const msgEl = appendAssistantShell();
    const bubble = msgEl.querySelector(".ans-bubble");
    const leadEl = msgEl.querySelector(".ans-lead");
    scrollToBottom();

    await sleep(520);

    // Lead sentence
    leadEl.textContent = preset.lead;
    scrollToBottom();

    // Bullets reveal one by one
    if (preset.bullets && preset.bullets.length) {
      const list = document.createElement("ul");
      list.className = "ans-list";
      bubble.appendChild(list);
      for (const b of preset.bullets) {
        await sleep(360);
        const li = document.createElement("li");
        let html = `<span>${escapeHtml(b.text)}</span>`;
        if (b.cite && preset.cites && preset.cites[b.cite - 1]) {
          html += " " + citeButtonHtml(preset.cites[b.cite - 1]);
        }
        li.innerHTML = html;
        list.appendChild(li);
        scrollToBottom();
      }
    }

    await sleep(220);
    msgEl.classList.add("is-done");
    msgEl.dataset.preset = preset.id;

    // Update draft
    addToDraft(preset, questionText);
    setStreamingUI(false);
    scrollToBottom();
  }

  $("#presetList").addEventListener("click", (e) => {
    const btn = e.target.closest(".preset-item");
    if (!btn) return;
    const preset = PRESETS.find((p) => p.id === btn.dataset.preset);
    if (preset) ask(preset.q, preset);
  });

  chatScroll.addEventListener("click", (e) => {
    const citeBtn = e.target.closest(".cite[data-cite]");
    if (!citeBtn) return;
    const cite = CITE_INDEX[citeBtn.dataset.cite];
    if (!cite) return;
    $$(".cite.is-active", chatScroll).forEach((b) => b.classList.remove("is-active"));
    citeBtn.classList.add("is-active");
    openSheet(cite.docId, cite.key);
  });

  // Composer
  $("#composer").addEventListener("submit", (e) => {
    e.preventDefault();
    if (state.streaming) return;
    const text = composerInput.value.trim();
    if (!text) return;
    composerInput.value = "";
    autoResizeComposer();
    const preset = matchPreset(text);
    ask(text, preset || makeFallback(text));
  });

  composerInput.addEventListener("input", autoResizeComposer);
  composerInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      $("#composer").requestSubmit();
    }
  });

  function autoResizeComposer() {
    composerInput.style.height = "auto";
    composerInput.style.height = Math.min(composerInput.scrollHeight, 132) + "px";
  }

  $("#resetChatBtn").addEventListener("click", () => {
    if (state.streaming) return;
    chatMessages.innerHTML = "";
    chatMessages.hidden = true;
    chatWelcome.hidden = false;
    state.asked = false;
    resetDraft();
    $$(".cite.is-active").forEach((b) => b.classList.remove("is-active"));
    toast("새 상담을 시작합니다.");
    chatScroll.scrollTop = 0;
    composerInput.focus({ preventScroll: true });
  });

  /* ------------------------------------------------------------------------
     Consultation log draft (right pane)
     ------------------------------------------------------------------------ */
  const logEmpty = $("#logEmpty");
  const logForm = $("#logForm");
  const copyLogBtn = $("#copyLogBtn");
  const exportLogBtn = $("#exportLogBtn");
  const clearLogBtn = $("#clearLogBtn");
  const mtabLogDot = $("#mtabLogDot");

  function addToDraft(preset, questionText) {
    if (!draft.dateTime) draft.dateTime = nowStr();
    if (preset.topic && !draft.topics.includes(preset.topic)) draft.topics.push(preset.topic);
    if (!draft.questions.includes(questionText)) draft.questions.push(questionText);
    (preset.summary || []).forEach((s) => {
      if (!draft.summaries.includes(s)) draft.summaries.push(s);
    });
    (preset.cites || []).forEach((c) => {
      const ref = `${c.doc.name} p.${c.page}`;
      if (!draft.docs.includes(ref)) draft.docs.push(ref);
    });
    (preset.followups || []).forEach((f) => {
      if (!draft.followups.includes(f)) draft.followups.push(f);
    });
    syncDraftForm();
    logEmpty.hidden = true;
    logForm.hidden = false;
    copyLogBtn.disabled = false;
    exportLogBtn.disabled = false;
    clearLogBtn.disabled = false;
    mtabLogDot.hidden = false;
  }

  function syncDraftForm() {
    $("#dDateTime").value = draft.dateTime;
    $("#dTopic").value = draft.topics.join(" / ");
    $("#dQuestions").value = draft.questions.map((q, i) => `${i + 1}. ${q}`).join("\n");
    $("#dSummary").value = draft.summaries.map((s) => `· ${s}`).join("\n");
    $("#dDocs").value = draft.docs.map((d) => `· ${d}`).join("\n");
    $("#dFollowups").value = draft.followups.map((f) => `· ${f}`).join("\n");
  }

  function resetDraft() {
    draft.dateTime = "";
    draft.topics = [];
    draft.questions = [];
    draft.summaries = [];
    draft.docs = [];
    draft.followups = [];
    logForm.hidden = true;
    logEmpty.hidden = false;
    copyLogBtn.disabled = true;
    exportLogBtn.disabled = true;
    clearLogBtn.disabled = true;
    mtabLogDot.hidden = true;
  }

  function buildLogText() {
    const val = (id) => ($(id).value || "").trim() || "-";
    return [
      "상담일지 초안",
      "",
      `· 상담일시: ${val("#dDateTime")}`,
      `· 담당 변호사: ${val("#dLawyer")}`,
      "",
      "[상담 주제]",
      val("#dTopic"),
      "",
      "[주요 질문]",
      val("#dQuestions"),
      "",
      "[안내 요약]",
      val("#dSummary"),
      "",
      "[근거 문서]",
      val("#dDocs"),
      "",
      "[후속 확인 사항]",
      val("#dFollowups"),
      "",
      "※ 본 상담일지는 AI가 작성한 초안이며, 변호사가 최종 검토·확정합니다. (데모 목업 데이터)",
    ].join("\n");
  }

  async function copyLog() {
    const text = buildLogText();
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch (err) {
      ok = false;
    }
    if (!ok) {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand("copy");
        ta.remove();
      } catch (err) {
        ok = false;
      }
    }
    toast(ok ? "상담일지 초안이 복사되었습니다." : "복사에 실패했습니다. TXT 저장을 이용해 주세요.");
  }

  function exportLog() {
    const text = buildLogText();
    const blob = new Blob(["\uFEFF" + text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `상담일지_초안_${todayStr()}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast("상담일지 초안을 TXT 파일로 저장했습니다.");
  }

  copyLogBtn.addEventListener("click", copyLog);
  exportLogBtn.addEventListener("click", exportLog);
  clearLogBtn.addEventListener("click", () => {
    resetDraft();
    toast("상담일지 초안을 비웠습니다.");
  });

  /* ------------------------------------------------------------------------
     Mobile tabs
     ------------------------------------------------------------------------ */
  const workspace = $("#workspace");

  function setMobileTab(tab) {
    state.mobileTab = tab;
    workspace.dataset.tab = tab;
    $$(".mtab").forEach((b) => {
      const active = b.dataset.mtab === tab;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
    });
    if (tab === "log") mtabLogDot.hidden = true;
  }

  $$(".mtab").forEach((btn) => {
    btn.addEventListener("click", () => setMobileTab(btn.dataset.mtab));
  });

  /* ------------------------------------------------------------------------
     Global keys
     ------------------------------------------------------------------------ */
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && sheetWrap.classList.contains("open")) closeSheet();
  });

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  renderPresetList();
  renderDocs();
  setMobileTab("chat");
  resetDraft();
})();
