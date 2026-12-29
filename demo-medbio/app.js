/* ==========================================================================
   NOVEX Bio — Wishket demo concept (static, no backend, no tracking)
   ========================================================================== */
(function () {
  "use strict";

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /* ------------------------------------------------------------------------
     i18n dictionary
     ------------------------------------------------------------------------ */
  const I18N = {
    ko: {
      docTitle: "NOVEX Bio — 노벡스 바이오 (Demo)",
      navAbout: "회사소개",
      navProducts: "제품·솔루션",
      navRnd: "R&D",
      navQuality: "품질·인증",
      navContact: "문의",
      btnAdmin: "관리자 예시",
      btnContact: "상담 문의",

      heroTitle: "정밀 바이오 소재로<br>치료의 기준을 만듭니다",
      heroLead:
        "노벡스 바이오는 바이오의약품 원료부터 체외진단 솔루션까지 아우르는 연구·생산 기업입니다. 축적된 공정 데이터와 GMP 생산 역량으로 국내외 파트너의 개발 속도를 높입니다.",
      heroCta1: "제품·솔루션 살펴보기",
      heroCta2: "도입 문의하기",
      heroFootnote: "샘플 기업·수치로 구성된 데모 페이지입니다.",
      heroBadge: "GMP-CERTIFIED PRODUCTION",
      heroCardLabel: "R&D Pipeline",
      heroCardSub: "개 진행 중 프로그램<br>3개 임상 단계",

      kpi1Label: "진행 중 파이프라인",
      kpi2Label: "등록·출원 특허",
      kpi3Label: "GMP 인증 생산 시설",
      kpi4Label: "개국 수출 파트너",
      kpiNote: "수치는 데모용 샘플 데이터입니다.",

      aboutEyebrow: "About NOVEX",
      aboutTitle: "연구실의 정밀함을<br>생산 현장까지",
      aboutLead:
        "2012년 설립된 노벡스 바이오는 재조합 단백질 플랫폼과 체외진단 시약 기술을 기반으로 바이오의약품 밸류체인을 연결해 왔습니다. 자체 개발한 발현 벡터와 정제 공정은 높은 수율과 배치 재현성을 함께 제공합니다.",
      pillar1Title: "플랫폼 기술",
      pillar1Text: "재조합 단백질 발현·정제 플랫폼으로 후보물질의 개발 기간과 실패 비용을 줄입니다.",
      pillar2Title: "GMP 생산 역량",
      pillar2Text: "원료의약품(DS)부터 완제(DP)까지 일관된 품질 관리 체계를 운영합니다.",
      pillar3Title: "글로벌 파트너십",
      pillar3Text: "27개국 파트너와 공동 개발·기술 이전·위탁 생산을 함께 진행합니다.",

      productsEyebrow: "Products & Solutions",
      productsTitle: "제품·솔루션",
      productsLead:
        "진단 키트부터 치료 후보물질, 연구용 단백질, 배지까지. 카테고리를 선택해 자세한 사양을 확인하세요.",
      filterAll: "전체",
      filterDiagnostics: "체외진단",
      filterTherapeutics: "치료제",
      filterResearch: "연구용",
      filterMaterial: "배지·소재",
      cardDetail: "상세 보기",
      cardEmpty: "해당 카테고리에 노출 중인 제품이 없습니다.",
      productsNote: "{n}개 제품 표시 중 · 모든 제품 정보는 데모용 샘플입니다.",

      rndEyebrow: "R&D Pipeline",
      rndTitle: "연구개발<br>파이프라인",
      rndLead:
        "표적 발굴부터 상용화까지, 단계별로 검증된 프로그램을 운영합니다. 각 단계는 사내 품질 기준과 규제 요구사항에 따라 관리됩니다.",
      rndNote: "단계·진행률은 데모용 샘플입니다.",
      pipe1Stage: "전임상",
      pipe1Title: "항 IL-6R 항체 · 자가면역질환",
      pipe1Desc: "후보물질을 확정하고 GLP 독성시험을 준비하는 단계입니다.",
      pipe2Stage: "임상 1상",
      pipe2Title: "재조합 백신 면역증강제",
      pipe2Desc: "건강한 성인을 대상으로 안전성·내약성을 평가하고 있습니다.",
      pipe3Stage: "출시 완료",
      pipe3Title: "다중 감염병 진단 패널",
      pipe3Desc: "호흡기·발열성 질환 5종을 동시에 검출하는 패널입니다.",
      pipe4Stage: "탐색",
      pipe4Title: "차세대 ADC 링커 플랫폼",
      pipe4Desc: "표적 선택성을 높이는 신규 링커 후보를 평가하고 있습니다.",

      qualEyebrow: "Quality & Compliance",
      qualTitle: "품질·인증",
      qualLead:
        "원료 입고부터 출하까지 전 공정을 데이터로 추적합니다. 변경 관리와 일탈 조사 절차를 문서화해 파트너의 감사 요구에 대응합니다.",
      qualNote: "인증 표기는 샘플이며 실제 인증 현황과 무관합니다.",
      cert1Text: "원료의약품·완제 생산",
      cert2Text: "의료기기 품질경영",
      cert3Text: "품질경영시스템",
      cert4Text: "환경경영시스템",

      contactEyebrow: "Partner With Us",
      contactTitle: "도입 문의",
      contactLead:
        "제품 도입, 기술 이전, 위탁 생산에 대해 궁금한 점을 남겨 주세요. 담당자가 검토 후 회신드립니다.",
      contactEmailLabel: "이메일",
      contactPhoneLabel: "전화",
      contactAddrLabel: "주소",
      contactAddrVal: "대전 유성구 연구단지 · 서울 R&D 센터 (샘플)",
      contactNote:
        "본 페이지는 위시켓 프로젝트 지원용 데모입니다. 입력하신 내용은 서버로 전송되지 않으며 브라우저에서만 처리됩니다.",

      formName: "이름",
      formNamePh: "홍길동",
      formCompany: "회사명",
      formCompanyPh: "회사명을 입력하세요",
      formEmail: "이메일",
      formEmailPh: "name@company.com",
      formPhone: "연락처 (선택)",
      formPhonePh: "010-0000-0000",
      formProduct: "관심 제품",
      formProductPh: "제품을 선택하세요",
      formProductOther: "기타 / 미정",
      formType: "문의 유형",
      typeProduct: "제품 도입",
      typeTech: "기술 이전",
      typeCdmo: "CDMO 위탁 생산",
      typeOther: "기타",
      formMessage: "문의 내용",
      formMessagePh: "도입 규모, 일정, 요청 사항을 입력해 주세요.",
      formConsent: "개인정보 수집·이용에 동의합니다. (데모: 전송·저장되지 않음)",
      formSubmit: "문의 접수하기",
      formHint: "* 필수 항목",
      errRequired: "필수 항목입니다.",
      errEmail: "올바른 이메일 형식이 아닙니다.",
      errConsent: "동의가 필요합니다.",
      successTitle: "문의가 접수되었습니다.",
      successText:
        "데모 페이지이므로 실제 전송은 되지 않았습니다. 접수된 내용은 상단의 ‘관리자 예시’에서 확인할 수 있습니다.",
      successAgain: "새 문의 작성",

      footerDesc: "정밀 바이오 소재와 진단 솔루션으로 더 나은 치료의 기준을 만듭니다.",
      footerNote: "본 페이지는 위시켓 프로젝트 지원용 데모이며 모든 회사명·수치·제품 정보는 샘플입니다.",

      drawerSpecs: "제품 사양",
      drawerFeatures: "주요 특징",
      drawerApps: "적용 분야",
      drawerInquiry: "이 제품으로 문의하기",
      drawerClose: "닫기",

      adminTitle: "관리자 페이지 예시",
      adminSub: "실제 데이터가 아닌 데모 화면입니다. 문의 상태 변경과 제품 노출 설정이 바로 반영됩니다.",
      adminTabInq: "문의 관리",
      adminTabProd: "제품 관리",
      adminSearchPh: "회사명·담당자 검색",
      adminFilterAll: "전체 상태",
      statusNew: "신규",
      statusChecking: "확인중",
      statusDone: "답변완료",
      adminInqNote: "상태·검색·정렬 동작 예시",
      adminProdNote: "노출 상태를 바꾸면 메인 페이지의 제품 카탈로그에 바로 반영됩니다.",
      adminNoRows: "조회 결과가 없습니다.",
      adminDetailMsg: "문의 내용",
      adminStatusChange: "상태 변경",
      colDate: "접수일",
      colCompany: "회사 / 담당자",
      colProduct: "관심 제품",
      colType: "문의 유형",
      colStatus: "상태",
      colCode: "코드",
      colName: "제품명",
      colCategory: "카테고리",
      colVisible: "노출",
      visOn: "게시중",
      visOff: "숨김",

      toastInquiry: "문의가 접수되었습니다 (데모 — 실제 전송 없음)",
      toastPrefill: "관심 제품이 선택되었습니다. 문의 내용을 입력해 주세요.",
      toastStatus: "문의 상태가 변경되었습니다.",
      toastProdOn: "제품이 카탈로그에 노출되었습니다.",
      toastProdOff: "제품이 카탈로그에서 숨김 처리되었습니다.",
    },

    en: {
      docTitle: "NOVEX Bio — Precision Biologics (Demo)",
      navAbout: "About",
      navProducts: "Products",
      navRnd: "R&D",
      navQuality: "Quality",
      navContact: "Contact",
      btnAdmin: "Admin preview",
      btnContact: "Contact us",

      heroTitle: "Precision bio materials for<br>a new standard of care",
      heroLead:
        "NOVEX Bio is a research and manufacturing company spanning biologic drug substances and in-vitro diagnostics. Process data and GMP capacity help our partners move faster from candidate to clinic.",
      heroCta1: "Explore products",
      heroCta2: "Talk to our team",
      heroFootnote: "Demo page built with sample company details and figures.",
      heroBadge: "GMP-CERTIFIED PRODUCTION",
      heroCardLabel: "R&D Pipeline",
      heroCardSub: "active programs<br>3 in clinical stage",

      kpi1Label: "Active pipeline programs",
      kpi2Label: "Patents registered / filed",
      kpi3Label: "GMP-certified facilities",
      kpi4Label: "Export partner countries",
      kpiNote: "Figures are sample data for this demo.",

      aboutEyebrow: "About NOVEX",
      aboutTitle: "Laboratory precision,<br>carried into production",
      aboutLead:
        "Founded in 2012, NOVEX Bio connects the biologic value chain through a recombinant protein platform and IVD reagent technology. In-house expression vectors and purification processes deliver high yield with batch-to-batch consistency.",
      pillar1Title: "Platform technology",
      pillar1Text: "Recombinant protein expression and purification shorten development timelines and reduce failure cost.",
      pillar2Title: "GMP manufacturing",
      pillar2Text: "One quality system from drug substance (DS) to drug product (DP), with full traceability.",
      pillar3Title: "Global partnership",
      pillar3Text: "Co-development, tech transfer and contract manufacturing with partners in 27 countries.",

      productsEyebrow: "Products & Solutions",
      productsTitle: "Products & solutions",
      productsLead:
        "From diagnostic kits and therapeutic candidates to research proteins and media. Pick a category to see detailed specifications.",
      filterAll: "All",
      filterDiagnostics: "Diagnostics",
      filterTherapeutics: "Therapeutics",
      filterResearch: "Research",
      filterMaterial: "Media & materials",
      cardDetail: "View details",
      cardEmpty: "No products are currently shown in this category.",
      productsNote: "{n} products shown · All product information is sample data for this demo.",

      rndEyebrow: "R&D Pipeline",
      rndTitle: "Research &<br>development pipeline",
      rndLead:
        "Validated programs at every stage, from target discovery to commercialization. Each stage is governed by internal quality standards and regulatory requirements.",
      rndNote: "Stages and progress values are sample data for this demo.",
      pipe1Stage: "Preclinical",
      pipe1Title: "Anti-IL-6R antibody · Autoimmune disease",
      pipe1Desc: "Candidate selected; preparing GLP toxicology studies.",
      pipe2Stage: "Phase 1",
      pipe2Title: "Recombinant vaccine adjuvant",
      pipe2Desc: "Evaluating safety and tolerability in healthy adults.",
      pipe3Stage: "Commercial",
      pipe3Title: "Multiplex infectious disease panel",
      pipe3Desc: "Five respiratory and febrile pathogens detected in one run.",
      pipe4Stage: "Discovery",
      pipe4Title: "Next-generation ADC linker platform",
      pipe4Desc: "Assessing novel linker candidates for improved target selectivity.",

      qualEyebrow: "Quality & Compliance",
      qualTitle: "Quality & compliance",
      qualLead:
        "Every step from material intake to release is tracked as data. Change control and deviation procedures are documented to meet partner audit requirements.",
      qualNote: "Certification labels are samples and do not reflect real certifications.",
      cert1Text: "Drug substance & product manufacturing",
      cert2Text: "Medical device quality management",
      cert3Text: "Quality management system",
      cert4Text: "Environmental management system",

      contactEyebrow: "Partner With Us",
      contactTitle: "Partner with us",
      contactLead:
        "Leave a note about product adoption, tech transfer or contract manufacturing. Our team will review and get back to you.",
      contactEmailLabel: "Email",
      contactPhoneLabel: "Phone",
      contactAddrLabel: "Address",
      contactAddrVal: "Daejeon Research Complex · Seoul R&D Center (Sample)",
      contactNote:
        "This page is a demo for a Wishket proposal. What you enter is never sent to a server and is processed in your browser only.",

      formName: "Name",
      formNamePh: "Jane Doe",
      formCompany: "Company",
      formCompanyPh: "Enter your company name",
      formEmail: "Email",
      formEmailPh: "name@company.com",
      formPhone: "Phone (optional)",
      formPhonePh: "+82 10 0000 0000",
      formProduct: "Product of interest",
      formProductPh: "Select a product",
      formProductOther: "Other / Not sure",
      formType: "Inquiry type",
      typeProduct: "Product adoption",
      typeTech: "Tech transfer",
      typeCdmo: "CDMO manufacturing",
      typeOther: "Other",
      formMessage: "Message",
      formMessagePh: "Tell us about volume, timeline and requirements.",
      formConsent: "I agree to the collection and use of my personal information. (Demo: nothing is sent or stored)",
      formSubmit: "Submit inquiry",
      formHint: "* Required",
      errRequired: "This field is required.",
      errEmail: "Enter a valid email address.",
      errConsent: "Please agree to continue.",
      successTitle: "Your inquiry has been received.",
      successText:
        "This is a demo page, so nothing was actually sent. You can review the entry in ‘Admin preview’ at the top.",
      successAgain: "Write another inquiry",

      footerDesc: "Precision bio materials and diagnostic solutions for a better standard of care.",
      footerNote: "This page is a demo for a Wishket proposal. All company names, figures and product details are sample data.",

      drawerSpecs: "Specifications",
      drawerFeatures: "Key features",
      drawerApps: "Applications",
      drawerInquiry: "Inquire about this product",
      drawerClose: "Close",

      adminTitle: "Admin CMS preview",
      adminSub: "Demo screen with mock data. Inquiry status changes and product visibility apply immediately.",
      adminTabInq: "Inquiries",
      adminTabProd: "Products",
      adminSearchPh: "Search company or contact",
      adminFilterAll: "All statuses",
      statusNew: "New",
      statusChecking: "In review",
      statusDone: "Answered",
      adminInqNote: "Status, search and sorting are interactive mock controls",
      adminProdNote: "Toggle visibility to update the product catalog on the main page instantly.",
      adminNoRows: "No results found.",
      adminDetailMsg: "Message",
      adminStatusChange: "Change status",
      colDate: "Date",
      colCompany: "Company / Contact",
      colProduct: "Product",
      colType: "Type",
      colStatus: "Status",
      colCode: "Code",
      colName: "Product",
      colCategory: "Category",
      colVisible: "Visible",
      visOn: "Live",
      visOff: "Hidden",

      toastInquiry: "Inquiry received (demo — nothing was sent)",
      toastPrefill: "Product selected. Tell us a little about your inquiry.",
      toastStatus: "Inquiry status updated.",
      toastProdOn: "Product is now visible in the catalog.",
      toastProdOff: "Product hidden from the catalog.",
    },
  };

  /* ------------------------------------------------------------------------
     Data (all sample / mock)
     ------------------------------------------------------------------------ */
  const CAT_KEY = {
    diagnostics: "filterDiagnostics",
    therapeutics: "filterTherapeutics",
    research: "filterResearch",
    material: "filterMaterial",
  };

  const PRODUCTS = [
    {
      id: "nvx-dx-01",
      cat: "diagnostics",
      code: "NVX-DX 01",
      visible: true,
      name: { ko: "NVX-DX 호흡기 멀티플렉스 진단 키트", en: "NVX-DX Respiratory Multiplex Kit" },
      short: {
        ko: "코로나19·인플루엔자 A/B를 한 번에 검출하는 등온 증폭 분자진단 키트",
        en: "Isothermal molecular diagnostic kit for SARS-CoV-2 and Influenza A/B in a single run",
      },
      desc: {
        ko: "비인두 도말 검체에서 3종의 호흡기 병원체를 동시에 검출합니다. 등온 증폭 방식을 적용해 별도의 열순환 장비 없이 25분 이내에 결과를 판독할 수 있으며, 검사실 워크플로에 맞춘 단일 튜브 포맷을 지원합니다.",
        en: "Detects three respiratory pathogens simultaneously from a nasopharyngeal swab. The isothermal amplification format delivers results within 25 minutes without a thermal cycler, using a single-tube format built for routine lab workflows.",
      },
      stage: { ko: "출시 완료", en: "Commercial" },
      specs: [
        { k: { ko: "검출 대상", en: "Targets" }, v: { ko: "SARS-CoV-2 · Influenza A · B", en: "SARS-CoV-2 · Influenza A/B" } },
        { k: { ko: "판독 시간", en: "Time to result" }, v: { ko: "25분", en: "25 min" } },
        { k: { ko: "검체 유형", en: "Sample type" }, v: { ko: "비인두 도말", en: "Nasopharyngeal swab" } },
        { k: { ko: "보관 조건", en: "Storage" }, v: { ko: "2–8 ℃", en: "2–8 °C" } },
        { k: { ko: "승인 구분", en: "Regulatory" }, v: { ko: "체외진단의료기기 (예시)", en: "IVD (sample)" } },
      ],
      features: [
        { ko: "단일 튜브 멀티플렉스 증폭", en: "Single-tube multiplex amplification" },
        { ko: "내부 대조군(IC) 내장", en: "Built-in internal control" },
        { ko: "열순환 장비 없이 판독", en: "Readout without a thermal cycler" },
        { ko: "로트별 품질 문서 제공", en: "Lot-level QC documentation" },
      ],
      apps: [
        { ko: "병원 검사실", en: "Hospital labs" },
        { ko: "호흡기 클리닉", en: "Respiratory clinics" },
        { ko: "공항·검역", en: "Airport & quarantine" },
      ],
    },
    {
      id: "nvx-dx-02",
      cat: "diagnostics",
      code: "NVX-DX 02",
      visible: true,
      name: { ko: "NVX-DX 패혈증 바이오마커 패널", en: "NVX-DX Sepsis Biomarker Panel" },
      short: {
        ko: "PCT·CRP·IL-6를 15분 내 정량하는 전혈 기반 패널",
        en: "Whole-blood panel quantifying PCT, CRP and IL-6 in 15 minutes",
      },
      desc: {
        ko: "응급·중환자 환경에서 패혈증 위험을 빠르게 평가하도록 설계된 3종 바이오마커 정량 패널입니다. 전혈 검체를 그대로 적용하며, 카트리지 일체형 구조로 검사 전처리 단계를 최소화합니다.",
        en: "A three-marker quantitative panel designed for rapid sepsis risk assessment in emergency and critical care. Whole blood is applied directly, and the all-in-one cartridge minimizes pre-analytical steps.",
      },
      stage: { ko: "출시 완료", en: "Commercial" },
      specs: [
        { k: { ko: "검출 항목", en: "Markers" }, v: { ko: "PCT · CRP · IL-6", en: "PCT · CRP · IL-6" } },
        { k: { ko: "판독 시간", en: "Time to result" }, v: { ko: "15분", en: "15 min" } },
        { k: { ko: "검체 유형", en: "Sample type" }, v: { ko: "전혈 (EDTA)", en: "Whole blood (EDTA)" } },
        { k: { ko: "정량 범위", en: "Measuring range" }, v: { ko: "PCT 0.05–50 ng/mL", en: "PCT 0.05–50 ng/mL" } },
      ],
      features: [
        { ko: "3종 마커 동시 정량", en: "Simultaneous quantification of 3 markers" },
        { ko: "전혈 직접 적용", en: "Direct whole-blood input" },
        { ko: "카트리지 일체형 구조", en: "Integrated cartridge design" },
        { ko: "LIS 연동 지원 (예시)", en: "LIS integration (sample)" },
      ],
      apps: [
        { ko: "응급의료센터", en: "Emergency department" },
        { ko: "중환자실", en: "ICU" },
        { ko: "감염내과", en: "Infectious disease" },
      ],
    },
    {
      id: "nvx-th-101",
      cat: "therapeutics",
      code: "NVX-TH 101",
      visible: true,
      name: { ko: "NVX-TH 101 · 항 IL-6R 항체", en: "NVX-TH 101 · Anti-IL-6R Antibody" },
      short: {
        ko: "자가면역질환을 표적으로 하는 차세대 항체 후보물질",
        en: "Next-generation antibody candidate targeting autoimmune disease",
      },
      desc: {
        ko: "IL-6 수용체에 높은 친화도로 결합해 염증 신호를 억제하는 인간화 IgG1 단클론 항체입니다. 자체 CHO 발현 플랫폼에서 생산되며, 전임상 단계의 안정성·효력 데이터를 확보하고 있습니다.",
        en: "A humanized IgG1 monoclonal antibody that binds the IL-6 receptor with high affinity to dampen inflammatory signaling. Produced on our in-house CHO expression platform, with preclinical stability and potency data in hand.",
      },
      stage: { ko: "전임상", en: "Preclinical" },
      specs: [
        { k: { ko: "분자 유형", en: "Format" }, v: { ko: "인간화 IgG1 단클론 항체", en: "Humanized IgG1 mAb" } },
        { k: { ko: "표적", en: "Target" }, v: { ko: "IL-6 수용체", en: "IL-6 receptor" } },
        { k: { ko: "숙주 세포", en: "Host cell" }, v: { ko: "CHO-K1", en: "CHO-K1" } },
        { k: { ko: "개발 단계", en: "Stage" }, v: { ko: "전임상 (샘플)", en: "Preclinical (sample)" } },
      ],
      features: [
        { ko: "고친화도 결합 (예시)", en: "High-affinity binding (sample)" },
        { ko: "CHO 플랫폼 자체 생산", en: "Produced on in-house CHO platform" },
        { ko: "장기 안정성 데이터 확보", en: "Long-term stability data available" },
        { ko: "기술 이전 옵션 협의 가능", en: "Tech-transfer options available" },
      ],
      apps: [
        { ko: "류마티스 관절염", en: "Rheumatoid arthritis" },
        { ko: "자가면역질환", en: "Autoimmune disease" },
      ],
    },
    {
      id: "nvx-th-202",
      cat: "therapeutics",
      code: "NVX-TH 202",
      visible: true,
      name: { ko: "NVX-TH 202 · 재조합 백신 면역증강제", en: "NVX-TH 202 · Recombinant Vaccine Adjuvant" },
      short: {
        ko: "백신 면역 반응을 강화하는 재조합 단백질 면역증강제",
        en: "Recombinant protein adjuvant that enhances vaccine immune response",
      },
      desc: {
        ko: "재조합 단백질 기반의 차세대 면역증강제로, 항원 제시세포 활성화를 통해 체액성 면역을 강화합니다. 현재 임상 1상에서 안전성과 내약성을 평가하고 있습니다.",
        en: "A next-generation recombinant protein adjuvant that boosts humoral immunity through antigen-presenting cell activation. Currently in Phase 1 evaluation for safety and tolerability.",
      },
      stage: { ko: "임상 1상", en: "Phase 1" },
      specs: [
        { k: { ko: "분자 유형", en: "Format" }, v: { ko: "재조합 단백질 (다이머)", en: "Recombinant protein (dimer)" } },
        { k: { ko: "작용 기전", en: "Mechanism" }, v: { ko: "항원 제시세포 활성화", en: "APC activation" } },
        { k: { ko: "개발 단계", en: "Stage" }, v: { ko: "임상 1상 (샘플)", en: "Phase 1 (sample)" } },
        { k: { ko: "제형", en: "Formulation" }, v: { ko: "주사용 액상", en: "Injectable liquid" } },
      ],
      features: [
        { ko: "저용량 면역증강 (예시)", en: "Low-dose immune enhancement (sample)" },
        { ko: "광범위 백신 항원 호환", en: "Broad antigen compatibility" },
        { ko: "안정적인 제조 공정", en: "Scalable manufacturing process" },
        { ko: "임상 1상 진행 중", en: "Phase 1 study ongoing" },
      ],
      apps: [
        { ko: "예방 백신", en: "Preventive vaccines" },
        { ko: "재조합 항원 백신", en: "Recombinant antigen vaccines" },
      ],
    },
    {
      id: "nvx-rg-480",
      cat: "research",
      code: "NVX-RG 480",
      visible: true,
      name: { ko: "NVX-RG 재조합 단백질 라이브러리", en: "NVX-RG Recombinant Protein Library" },
      short: {
        ko: "480종 재조합 단백질을 순도 95% 이상으로 공급하는 연구용 라이브러리",
        en: "Research-grade library of 480 recombinant proteins at ≥95% purity",
      },
      desc: {
        ko: "신약 타깃 탐색과 항체 스크리닝을 위한 연구용 단백질 라이브러리입니다. 96-well 포맷으로 공급되며, His·Fc·GST 태그 옵션과 배치별 순도·엔도톡신 분석 성적서를 제공합니다.",
        en: "A research-use protein library for target discovery and antibody screening. Supplied in 96-well format with His, Fc or GST tag options, plus lot-level purity and endotoxin data and QC certificates.",
      },
      stage: { ko: "연구용 제품", en: "Research use" },
      specs: [
        { k: { ko: "구성", en: "Format" }, v: { ko: "480종 · 96-well", en: "480 targets · 96-well" } },
        { k: { ko: "순도", en: "Purity" }, v: { ko: "≥ 95% (HPLC)", en: "≥ 95% (HPLC)" } },
        { k: { ko: "용량", en: "Size" }, v: { ko: "10 µg / 50 µg", en: "10 µg / 50 µg" } },
        { k: { ko: "태그", en: "Tags" }, v: { ko: "His · Fc · GST", en: "His · Fc · GST" } },
      ],
      features: [
        { ko: "타깃 탐색용 고커버리지", en: "Broad target coverage" },
        { ko: "배치별 QC 성적서", en: "Lot-level QC certificates" },
        { ko: "맞춤 태그 옵션", en: "Configurable tag options" },
        { ko: "드라이아이스 배송 (예시)", en: "Dry-ice shipping (sample)" },
      ],
      apps: [
        { ko: "항체 스크리닝", en: "Antibody screening" },
        { ko: "타깃 검증", en: "Target validation" },
        { ko: "기초 연구", en: "Basic research" },
      ],
    },
    {
      id: "nvx-mb-01",
      cat: "material",
      code: "NVX-MB 01",
      visible: true,
      name: { ko: "NVX-MB CHO 무혈청 배지", en: "NVX-MB CHO Serum-Free Medium" },
      short: {
        ko: "CHO 세포주 고발현을 위한 화학정의(CD) 무혈청 배지",
        en: "Chemically defined serum-free medium for high-titer CHO culture",
      },
      desc: {
        ko: "CHO 세포주의 세포 성장과 단백질 발현을 균형 있게 최적화한 화학정의 무혈청 배지입니다. GMP 등급으로 공급되며, 배치 간 재현성을 검증한 데이터를 제공합니다.",
        en: "A chemically defined, serum-free medium optimized for balanced CHO cell growth and protein expression. Supplied at GMP grade with batch-to-batch reproducibility data.",
      },
      stage: { ko: "GMP 등급", en: "GMP grade" },
      specs: [
        { k: { ko: "유형", en: "Type" }, v: { ko: "화학정의 무혈청 (CD)", en: "Chemically defined, serum-free" } },
        { k: { ko: "대상 세포", en: "Host cells" }, v: { ko: "CHO-K1 · CHO-DG44", en: "CHO-K1 · CHO-DG44" } },
        { k: { ko: "성능", en: "Performance" }, v: { ko: "고발현 · 배치 재현성 (예시)", en: "High titer · batch consistency (sample)" } },
        { k: { ko: "공급 규격", en: "Packaging" }, v: { ko: "1 L · 10 L · 맞춤형", en: "1 L · 10 L · custom" } },
      ],
      features: [
        { ko: "무혈청·무동물성분", en: "Serum-free, animal-origin free" },
        { ko: "GMP 등급 생산", en: "GMP-grade manufacturing" },
        { ko: "배치 재현성 데이터", en: "Batch reproducibility data" },
        { ko: "맞춤 포뮬레이션 협의", en: "Custom formulation options" },
      ],
      apps: [
        { ko: "항체 생산", en: "Antibody production" },
        { ko: "재조합 단백질 CDMO", en: "Recombinant protein CDMO" },
      ],
    },
  ];

  const INQUIRY_SEED = [
    {
      id: "q-1001",
      date: "2026-12-29",
      company: "메디컬인사이트",
      person: "김서연",
      email: "seoyeon@medicalinsight.example",
      productId: "nvx-dx-01",
      type: "product",
      status: "new",
      message: {
        ko: "호흡기 클리닉 3개 지점에 진단 키트 도입을 검토 중입니다. 월 공급량 및 샘플 제공이 가능한지 문의드립니다.",
        en: "We are evaluating the respiratory diagnostic kit for three clinic locations. Could you share monthly supply options and sample availability?",
      },
    },
    {
      id: "q-1002",
      date: "2026-12-28",
      company: "세종바이오랩",
      person: "박준호",
      email: "junho@sjbiolab.example",
      productId: "nvx-mb-01",
      type: "product",
      status: "checking",
      message: {
        ko: "CHO 배지 10 L 규격 견적과 리드타임을 알고 싶습니다.",
        en: "Please share pricing for the 10 L CHO medium and the lead time.",
      },
    },
    {
      id: "q-1003",
      date: "2026-12-27",
      company: "오리엔트파마",
      person: "이하린",
      email: "harin@orientpharma.example",
      productId: "nvx-th-101",
      type: "tech",
      status: "done",
      message: {
        ko: "항 IL-6R 항체 후보물질의 공동개발 또는 라이선스 아웃 가능성을 논의하고 싶습니다.",
        en: "We would like to discuss co-development or licensing options for the anti-IL-6R antibody candidate.",
      },
    },
    {
      id: "q-1004",
      date: "2026-12-26",
      company: "한빛의료재단",
      person: "정민수",
      email: "minsu@hanbitcare.example",
      productId: "nvx-dx-02",
      type: "product",
      status: "checking",
      message: {
        ko: "응급실 패혈증 패널 도입 전 임상 검증 자료를 요청드립니다.",
        en: "We are requesting clinical validation data ahead of adopting the sepsis panel in our emergency department.",
      },
    },
    {
      id: "q-1005",
      date: "2026-12-24",
      company: "글로컬바이오",
      person: "최유진",
      email: "yujin@glocalbio.example",
      productId: null,
      type: "cdmo",
      status: "done",
      message: {
        ko: "재조합 단백질 위탁생산(CDMO) 일정과 최소 배치 규모를 문의드립니다.",
        en: "We would like to ask about recombinant protein CDMO timelines and minimum batch size.",
      },
    },
  ];

  /* ------------------------------------------------------------------------
     State
     ------------------------------------------------------------------------ */
  const state = {
    lang: "ko",
    filter: "all",
    currentProduct: null,
    lastFocus: null,
    adminTab: "inq",
    inqQuery: "",
    inqStatus: "all",
    sort: { key: "date", dir: "desc" },
    expandedId: null,
    products: PRODUCTS.map((p) => Object.assign({}, p)),
    inquiries: INQUIRY_SEED.map((q) => Object.assign({}, q)),
  };

  const t = (key) => (I18N[state.lang] && I18N[state.lang][key]) ?? I18N.ko[key] ?? key;
  const escapeHtml = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const STATUS_KEY = { new: "statusNew", checking: "statusChecking", done: "statusDone" };
  const STATUS_PILL = { new: "pill-teal", checking: "pill-amber", done: "pill-slate" };
  const STATUS_ORDER = { new: 0, checking: 1, done: 2 };
  const TYPE_KEY = { product: "typeProduct", tech: "typeTech", cdmo: "typeCdmo", other: "typeOther" };

  /* ------------------------------------------------------------------------
     Toast
     ------------------------------------------------------------------------ */
  let toastTimer = null;
  function toast(msg) {
    const el = $("#toast");
    $("#toastText").textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  /* ------------------------------------------------------------------------
     Static i18n
     ------------------------------------------------------------------------ */
  function applyI18n() {
    document.documentElement.lang = state.lang;
    document.title = t("docTitle");
    $$("[data-i18n]").forEach((el) => {
      const v = t(el.dataset.i18n);
      if (v) el.innerHTML = v;
    });
    $$("[data-i18n-ph]").forEach((el) => {
      el.setAttribute("placeholder", t(el.dataset.i18nPh));
    });
    // Language toggle state
    $$(".lang-btn").forEach((btn) => {
      const active = btn.dataset.lang === state.lang;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function setLang(lang) {
    if (lang === state.lang) return;
    state.lang = lang;
    applyI18n();
    renderFilters();
    rebuildProductSelect();
    renderProducts();
    if (state.currentProduct) {
      const p = state.products.find((x) => x.id === state.currentProduct);
      if (p) fillDrawer(p);
    }
    renderAdmin();
  }

  /* ------------------------------------------------------------------------
     Products
     ------------------------------------------------------------------------ */
  const MOTIF = (() => {
    const shell = (inner) =>
      `<svg class="card-art" viewBox="0 0 360 148" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${inner}</svg>`;

    const diagnostics = shell(`
      <circle cx="290" cy="74" r="86" fill="none" stroke="#C9D7E3" stroke-width="1"/>
      <circle cx="290" cy="74" r="56" fill="none" stroke="#BFD3D0" stroke-width="1" stroke-dasharray="3 6"/>
      <circle cx="290" cy="74" r="30" fill="#FFFFFF" stroke="#0D9488" stroke-width="1.4"/>
      <circle cx="290" cy="74" r="5" fill="#0D9488"/>
      <line x1="290" y1="74" x2="340" y2="40" stroke="#B9C9DA" stroke-width="1.2"/>
      <line x1="290" y1="74" x2="234" y2="106" stroke="#B9C9DA" stroke-width="1.2"/>
      <circle cx="340" cy="40" r="4" fill="#0B1F3A"/>
      <circle cx="234" cy="106" r="4" fill="#0B1F3A"/>
      <circle cx="330" cy="112" r="3" fill="#0D9488"/>
    `);

    const therapeutics = shell(`
      <circle cx="300" cy="76" r="66" fill="none" stroke="#C9D7E3" stroke-width="1" stroke-dasharray="3 6"/>
      <g stroke="#0B1F3A" stroke-width="1.6" stroke-linecap="round">
        <line x1="300" y1="30" x2="300" y2="68"/>
        <line x1="300" y1="68" x2="276" y2="84"/>
        <line x1="300" y1="68" x2="324" y2="84"/>
        <line x1="276" y1="84" x2="266" y2="108"/>
        <line x1="324" y1="84" x2="334" y2="108"/>
      </g>
      <circle cx="300" cy="30" r="5" fill="#0D9488"/>
      <circle cx="300" cy="68" r="4" fill="#0B1F3A"/>
      <circle cx="276" cy="84" r="4" fill="#0B1F3A"/>
      <circle cx="324" cy="84" r="4" fill="#0B1F3A"/>
      <circle cx="266" cy="108" r="5" fill="#0D9488"/>
      <circle cx="334" cy="108" r="5" fill="#0D9488"/>
    `);

    let grid = "";
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 7; c++) {
        const x = 216 + c * 20;
        const y = 48 + r * 26;
        const hot = (r === 1 && c === 3) || (r === 0 && c === 5) || (r === 2 && c === 1);
        grid += `<circle cx="${x}" cy="${y}" r="${hot ? 5 : 3}" fill="${hot ? "#0D9488" : "#B9C9DA"}"/>`;
      }
    }
    const research = shell(`
      <path d="M204 116h156" stroke="#D3DEE8" stroke-width="1"/>
      <g>${grid}</g>
    `);

    const material = shell(`
      <path d="M0 92 C 70 62, 130 116, 200 88 S 310 58, 360 86" fill="none" stroke="#B9C9DA" stroke-width="1.4"/>
      <path d="M0 112 C 70 82, 130 136, 200 108 S 310 78, 360 106" fill="none" stroke="#0D9488" stroke-width="1.4" opacity=".5"/>
      <circle cx="286" cy="58" r="26" fill="#FFFFFF" stroke="#0D9488" stroke-width="1.4"/>
      <circle cx="286" cy="58" r="9" fill="#0D9488" opacity=".18"/>
      <circle cx="286" cy="58" r="4" fill="#0D9488"/>
    `);

    return { diagnostics, therapeutics, research, material };
  })();

  function renderFilters() {
    const cats = ["all", "diagnostics", "therapeutics", "research", "material"];
    const row = $("#filterRow");
    row.innerHTML = cats
      .map((c) => {
        const label = c === "all" ? t("filterAll") : t(CAT_KEY[c]);
        return `<button type="button" class="chip${state.filter === c ? " is-active" : ""}" role="tab" aria-selected="${state.filter === c}" data-filter="${c}">${label}</button>`;
      })
      .join("");
  }

  function renderProducts() {
    const grid = $("#productGrid");
    const L = state.lang;
    const list = state.products.filter((p) => {
      if (!p.visible) return false;
      if (state.filter !== "all" && p.cat !== state.filter) return false;
      return true;
    });

    if (!list.length) {
      grid.innerHTML = `<div class="empty-state">${escapeHtml(t("cardEmpty"))}</div>`;
    } else {
      grid.innerHTML = list
        .map((p) => {
          const s1 = p.specs[0];
          const s2 = p.specs[1];
          return `
          <article class="product-card" data-id="${p.id}" tabindex="0" role="button" aria-label="${escapeHtml(p.name[L])}">
            <div class="card-visual">
              ${MOTIF[p.cat] || ""}
              <span class="card-code">${escapeHtml(p.code)}</span>
              <span class="card-tag pill pill-white">${escapeHtml(t(CAT_KEY[p.cat]))}</span>
            </div>
            <div class="card-body">
              <h3 class="card-title">${escapeHtml(p.name[L])}</h3>
              <p class="card-short">${escapeHtml(p.short[L])}</p>
              <dl class="card-specs">
                <div class="card-spec"><dt>${escapeHtml(s1.k[L])}</dt><dd>${escapeHtml(s1.v[L])}</dd></div>
                <div class="card-spec"><dt>${escapeHtml(s2.k[L])}</dt><dd>${escapeHtml(s2.v[L])}</dd></div>
              </dl>
              <div class="card-foot">
                <span class="card-stage"><span class="stage-dot" aria-hidden="true"></span>${escapeHtml(p.stage[L])}</span>
                <span class="card-more">${escapeHtml(t("cardDetail"))}<svg class="ic"><use href="#i-arrow-right"/></svg></span>
              </div>
            </div>
          </article>`;
        })
        .join("");
    }

    $("#productsNote").textContent = t("productsNote").replace("{n}", String(list.length));
  }

  function rebuildProductSelect() {
    const sel = $("#fProduct");
    const prev = sel.value;
    const L = state.lang;
    const opts = [`<option value="">${escapeHtml(t("formProductPh"))}</option>`]
      .concat(
        state.products
          .filter((p) => p.visible)
          .map((p) => `<option value="${p.id}">${escapeHtml(p.name[L])}</option>`)
      )
      .concat([`<option value="other">${escapeHtml(t("formProductOther"))}</option>`]);
    sel.innerHTML = opts.join("");
    if (prev && Array.from(sel.options).some((o) => o.value === prev)) sel.value = prev;
  }

  /* ------------------------------------------------------------------------
     Product drawer
     ------------------------------------------------------------------------ */
  const drawer = $("#productDrawer");
  const drawerOverlay = $("#drawerOverlay");

  function fillDrawer(p) {
    const L = state.lang;
    $("#drawerTag").textContent = t(CAT_KEY[p.cat]);
    $("#drawerCode").textContent = p.code;
    $("#drawerTitle").textContent = p.name[L];
    $("#drawerDesc").textContent = p.desc[L];
    $("#drawerSpecs").innerHTML = p.specs
      .map((s) => `<div><dt>${escapeHtml(s.k[L])}</dt><dd>${escapeHtml(s.v[L])}</dd></div>`)
      .join("");
    $("#drawerFeatures").innerHTML = p.features
      .map((f) => `<li><svg class="ic"><use href="#i-check"/></svg><span>${escapeHtml(f[L])}</span></li>`)
      .join("");
    $("#drawerApps").innerHTML = p.apps.map((a) => `<span class="app-chip">${escapeHtml(a[L])}</span>`).join("");
  }

  function openDrawer(id) {
    const p = state.products.find((x) => x.id === id);
    if (!p) return;
    state.currentProduct = id;
    state.lastFocus = document.activeElement;
    fillDrawer(p);
    drawerOverlay.classList.add("open");
    drawer.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    $("#drawerClose").focus({ preventScroll: true });
  }

  function closeDrawer() {
    if (!state.currentProduct) return;
    state.currentProduct = null;
    drawerOverlay.classList.remove("open");
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    syncScrollLock();
    if (state.lastFocus && document.contains(state.lastFocus)) {
      state.lastFocus.focus({ preventScroll: true });
    }
  }

  function syncScrollLock() {
    const adminOpen = $("#adminModal").classList.contains("open");
    const locked = adminOpen || !!state.currentProduct;
    document.body.classList.toggle("no-scroll", locked);
  }

  function prefillInquiry() {
    const id = state.currentProduct;
    const formCard = $("#formCard");
    closeDrawer();
    if (!id) return;
    const sel = $("#fProduct");
    if (Array.from(sel.options).some((o) => o.value === id)) {
      sel.value = id;
    } else {
      sel.value = "other";
    }
    $("#formSuccess").hidden = true;
    $("#inquiryForm").hidden = false;
    $("#contact").scrollIntoView({ behavior: "smooth", block: "start" });
    formCard.classList.add("is-flash");
    setTimeout(() => formCard.classList.remove("is-flash"), 1600);
    toast(t("toastPrefill"));
    setTimeout(() => {
      const msg = $("#fMessage");
      if (msg) msg.focus({ preventScroll: true });
    }, 420);
  }

  /* ------------------------------------------------------------------------
     Inquiry form
     ------------------------------------------------------------------------ */
  const form = $("#inquiryForm");
  const formSuccess = $("#formSuccess");

  function setFieldError(input, on) {
    const field = input.closest(".field");
    if (field) field.classList.toggle("has-error", on);
  }

  function clearErrors() {
    $$(".field.has-error", form).forEach((f) => f.classList.remove("has-error"));
  }

  function showError(el, msg) {
    const field = el.closest(".field");
    if (!field) return;
    field.classList.add("has-error");
    const err = field.querySelector(".field-err");
    if (err) err.textContent = msg;
  }

  function validate() {
    clearErrors();
    const name = $("#fName");
    const company = $("#fCompany");
    const email = $("#fEmail");
    const message = $("#fMessage");
    const consent = $("#fConsent");
    const invalid = [];

    if (!name.value.trim()) { showError(name, t("errRequired")); invalid.push(name); }
    if (!company.value.trim()) { showError(company, t("errRequired")); invalid.push(company); }
    const emailVal = email.value.trim();
    if (!emailVal) {
      showError(email, t("errRequired"));
      invalid.push(email);
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
      showError(email, t("errEmail"));
      invalid.push(email);
    }
    if (!message.value.trim()) { showError(message, t("errRequired")); invalid.push(message); }
    if (!consent.checked) { showError(consent, t("errConsent")); invalid.push(consent); }

    if (invalid.length) {
      invalid[0].focus({ preventScroll: false });
      return false;
    }
    return true;
  }

  function todayISO() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${d.getFullYear()}-${m}-${day}`;
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validate()) return;

    const messageText = $("#fMessage").value.trim();
    const productVal = $("#fProduct").value;
    const inquiry = {
      id: "q-" + Date.now(),
      date: todayISO(),
      company: $("#fCompany").value.trim(),
      person: $("#fName").value.trim(),
      email: $("#fEmail").value.trim(),
      productId: productVal && productVal !== "other" ? productVal : null,
      type: $("#fType").value || "other",
      status: "new",
      message: { ko: messageText, en: messageText },
    };
    state.inquiries.unshift(inquiry);
    state.expandedId = inquiry.id;
    renderAdmin();

    form.hidden = true;
    formSuccess.hidden = false;
    toast(t("toastInquiry"));
  });

  // Clear errors as the user edits
  form.addEventListener("input", (e) => {
    const field = e.target.closest(".field");
    if (field && field.classList.contains("has-error")) field.classList.remove("has-error");
  });
  form.addEventListener("change", (e) => {
    if (e.target.id === "fConsent") {
      const field = e.target.closest(".field");
      if (field && field.classList.contains("has-error")) field.classList.remove("has-error");
    }
  });

  $("#newInquiryBtn").addEventListener("click", () => {
    form.reset();
    clearErrors();
    formSuccess.hidden = true;
    form.hidden = false;
    $("#fName").focus();
  });

  /* ------------------------------------------------------------------------
     Admin CMS preview
     ------------------------------------------------------------------------ */
  const adminModal = $("#adminModal");

  function adminIsOpen() {
    return adminModal.classList.contains("open");
  }

  function openAdmin() {
    state.lastFocus = document.activeElement;
    state.expandedId = null;
    adminModal.classList.add("open");
    adminModal.setAttribute("aria-hidden", "false");
    syncScrollLock();
    renderAdmin();
    $("#adminClose").focus({ preventScroll: true });
  }

  function closeAdmin() {
    adminModal.classList.remove("open");
    adminModal.setAttribute("aria-hidden", "true");
    syncScrollLock();
    if (state.lastFocus && document.contains(state.lastFocus)) {
      state.lastFocus.focus({ preventScroll: true });
    }
  }

  function productName(id) {
    if (!id) return t("formProductOther");
    const p = state.products.find((x) => x.id === id);
    return p ? p.name[state.lang] : t("formProductOther");
  }

  function filteredInquiries() {
    const q = state.inqQuery.trim().toLowerCase();
    let rows = state.inquiries.filter((item) => {
      if (state.inqStatus !== "all" && item.status !== state.inqStatus) return false;
      if (!q) return true;
      const hay = `${item.company} ${item.person} ${productName(item.productId)}`.toLowerCase();
      return hay.includes(q);
    });
    const { key, dir } = state.sort;
    const val = {
      date: (it) => it.date,
      company: (it) => it.company.toLowerCase(),
      product: (it) => productName(it.productId),
      type: (it) => t(TYPE_KEY[it.type] || "typeOther"),
      status: (it) => STATUS_ORDER[it.status],
    }[key];
    rows = rows.slice().sort((a, b) => {
      const av = val(a);
      const bv = val(b);
      let cmp = 0;
      if (typeof av === "number" && typeof bv === "number") cmp = av - bv;
      else cmp = String(av).localeCompare(String(bv), state.lang === "ko" ? "ko" : "en");
      return dir === "asc" ? cmp : -cmp;
    });
    return rows;
  }

  function renderInquiries() {
    const rows = filteredInquiries();
    const tbody = $("#inqBody");
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="5"><div class="state-empty">${escapeHtml(t("adminNoRows"))}</div></td></tr>`;
      return;
    }
    tbody.innerHTML = rows
      .map((q) => {
        const open = state.expandedId === q.id;
        let detail = "";
        if (open) {
          detail = `
            <tr class="detail-row"><td colspan="5">
              <div class="detail-box">
                <p class="detail-label">${escapeHtml(t("adminDetailMsg"))}</p>
                <p class="detail-msg">${escapeHtml(q.message[state.lang] || q.message.ko)}</p>
                <div class="detail-actions">
                  <span class="detail-label">${escapeHtml(t("adminStatusChange"))}</span>
                  ${["new", "checking", "done"]
                    .map(
                      (s) =>
                        `<button type="button" class="status-btn${q.status === s ? " is-current" : ""}" data-set-status="${s}" data-id="${q.id}">${escapeHtml(t(STATUS_KEY[s]))}</button>`
                    )
                    .join("")}
                </div>
              </div>
            </td></tr>`;
        }
        return `
          <tr class="inq-row${open ? " is-open" : ""}" data-id="${q.id}">
            <td class="cell-date date-cell">${escapeHtml(q.date)}</td>
            <td class="cell-company">
              <span class="cell-strong">${escapeHtml(q.company)}</span>
              <span class="cell-sub">${escapeHtml(q.person)} · ${escapeHtml(q.email || "")}</span>
            </td>
            <td class="cell-product" data-label="${escapeHtml(t("colProduct"))}">${escapeHtml(productName(q.productId))}</td>
            <td class="cell-type" data-label="${escapeHtml(t("colType"))}">${escapeHtml(t(TYPE_KEY[q.type] || "typeOther"))}</td>
            <td class="cell-status">
              <span class="pill ${STATUS_PILL[q.status]}">${escapeHtml(t(STATUS_KEY[q.status]))}</span>
              <span class="row-arrow"><svg class="ic"><use href="#i-chevron-right"/></svg></span>
            </td>
          </tr>${detail}`;
      })
      .join("");

    // sort indicators
    $$("#inqTable thead th.sortable").forEach((th) => {
      const active = th.dataset.sort === state.sort.key;
      th.classList.toggle("sorted", active);
      th.setAttribute("aria-sort", active ? (state.sort.dir === "asc" ? "ascending" : "descending") : "none");
    });
  }

  function renderProductAdmin() {
    const tbody = $("#prodBody");
    const L = state.lang;
    tbody.innerHTML = state.products
      .map(
        (p) => `
          <tr class="prod-row">
            <td class="cell-code date-cell">${escapeHtml(p.code)}</td>
            <td class="cell-pname"><span class="cell-strong">${escapeHtml(p.name[L])}</span></td>
            <td class="cell-pcat" data-label="${escapeHtml(t("colCategory"))}">${escapeHtml(t(CAT_KEY[p.cat]))}</td>
            <td class="cell-pvis">
              <div class="vis-cell">
                <span class="vis-label${p.visible ? " is-on" : ""}">${escapeHtml(t(p.visible ? "visOn" : "visOff"))}</span>
                <button type="button" class="switch" role="switch" aria-checked="${p.visible}" aria-label="${escapeHtml(t("colVisible"))}: ${escapeHtml(p.name[L])}" data-toggle="${p.id}"></button>
              </div>
            </td>
          </tr>`
      )
      .join("");
  }

  function renderAdmin() {
    $("#inqCount").textContent = String(state.inquiries.length);
    $("#prodCount").textContent = String(state.products.length);
    $$(".admin-tab").forEach((tab) => {
      const active = tab.dataset.tab === state.adminTab;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    });
    $("#adminPanelInq").hidden = state.adminTab !== "inq";
    $("#adminPanelProd").hidden = state.adminTab !== "prod";
    renderInquiries();
    renderProductAdmin();
  }

  $$(".admin-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      state.adminTab = tab.dataset.tab;
      renderAdmin();
    });
  });

  $("#inqSearch").addEventListener("input", (e) => {
    state.inqQuery = e.target.value;
    renderInquiries();
  });
  $("#inqStatusFilter").addEventListener("change", (e) => {
    state.inqStatus = e.target.value;
    renderInquiries();
  });

  $$("#inqTable thead th.sortable").forEach((th) => {
    th.addEventListener("click", () => {
      const key = th.dataset.sort;
      if (state.sort.key === key) {
        state.sort.dir = state.sort.dir === "asc" ? "desc" : "asc";
      } else {
        state.sort.key = key;
        state.sort.dir = key === "date" || key === "status" ? "desc" : "asc";
      }
      renderInquiries();
    });
  });

  $("#inqBody").addEventListener("click", (e) => {
    const statusBtn = e.target.closest("[data-set-status]");
    if (statusBtn) {
      const item = state.inquiries.find((q) => q.id === statusBtn.dataset.id);
      if (item && item.status !== statusBtn.dataset.setStatus) {
        item.status = statusBtn.dataset.setStatus;
        renderInquiries();
        toast(t("toastStatus"));
      }
      return;
    }
    const row = e.target.closest("tr.inq-row");
    if (row) {
      state.expandedId = state.expandedId === row.dataset.id ? null : row.dataset.id;
      renderInquiries();
    }
  });

  $("#prodBody").addEventListener("click", (e) => {
    const sw = e.target.closest(".switch[data-toggle]");
    if (!sw) return;
    const p = state.products.find((x) => x.id === sw.dataset.toggle);
    if (!p) return;
    p.visible = !p.visible;
    renderProductAdmin();
    rebuildProductSelect();
    renderProducts();
    toast(t(p.visible ? "toastProdOn" : "toastProdOff"));
  });

  /* ------------------------------------------------------------------------
     Event wiring
     ------------------------------------------------------------------------ */
  $("#productGrid").addEventListener("click", (e) => {
    const card = e.target.closest(".product-card");
    if (card) openDrawer(card.dataset.id);
  });
  $("#productGrid").addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const card = e.target.closest(".product-card");
    if (card) {
      e.preventDefault();
      openDrawer(card.dataset.id);
    }
  });

  $("#filterRow").addEventListener("click", (e) => {
    const chip = e.target.closest(".chip[data-filter]");
    if (!chip) return;
    state.filter = chip.dataset.filter;
    renderFilters();
    renderProducts();
  });

  drawerOverlay.addEventListener("click", closeDrawer);
  $("#drawerClose").addEventListener("click", closeDrawer);
  $("#drawerCloseBtn").addEventListener("click", closeDrawer);
  $("#drawerInquiryBtn").addEventListener("click", prefillInquiry);

  $("#openAdminBtn").addEventListener("click", openAdmin);
  $("#openAdminBtnMobile").addEventListener("click", () => {
    closeMobileNav();
    openAdmin();
  });
  $("#adminClose").addEventListener("click", closeAdmin);
  $("#adminBackdrop").addEventListener("click", closeAdmin);

  $$(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => setLang(btn.dataset.lang));
  });

  // Mobile nav
  const mobileNav = $("#mobileNav");
  const menuToggle = $("#menuToggle");

  function closeMobileNav() {
    mobileNav.hidden = true;
    menuToggle.setAttribute("aria-expanded", "false");
  }
  menuToggle.addEventListener("click", () => {
    const next = mobileNav.hidden;
    mobileNav.hidden = !next;
    menuToggle.setAttribute("aria-expanded", next ? "true" : "false");
  });
  $$("#mobileNav a").forEach((a) => a.addEventListener("click", closeMobileNav));

  // Header shadow on scroll
  const header = $("#siteHeader");
  const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // ESC closes top-most layer
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (adminIsOpen()) closeAdmin();
    else if (state.currentProduct) closeDrawer();
    else if (!mobileNav.hidden) closeMobileNav();
  });

  // Close mobile nav when resizing to desktop
  window.addEventListener("resize", () => {
    if (window.innerWidth > 960 && !mobileNav.hidden) closeMobileNav();
  });

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  applyI18n();
  renderFilters();
  rebuildProductSelect();
  renderProducts();
  renderAdmin();
})();
