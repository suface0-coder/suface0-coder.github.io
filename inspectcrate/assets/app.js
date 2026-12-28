/* ==========================================================================
   InspectCrate v0.1 Beta — offline-first home inspection report builder
   Everything runs in the browser: localStorage (report) + IndexedDB (photos).
   No network calls, no CDN, no accounts. Photos never leave the device.
   ========================================================================== */
(() => {
  'use strict';

  /* ------------------------------------------------------------------------
     Constants
     ------------------------------------------------------------------------ */
  const APP_VERSION = '0.1.0';
  const LS_KEY = 'inspectcrate.report.v1';
  const DB_NAME = 'inspectcrate';
  const DB_STORE = 'photos';
  const PHOTO_MAX_DIM = 1200;
  const PHOTO_JPEG_QUALITY = 0.78;

  const STATUSES = [
    { id: 'good', label: 'Good' },
    { id: 'monitor', label: 'Monitor' },
    { id: 'repair', label: 'Repair' },
    { id: 'safety', label: 'Safety' },
    { id: 'na', label: 'N/A' },
  ];
  const STATUS_LABEL = Object.fromEntries(STATUSES.map((s) => [s.id, s.label]));

  const STANDARD_SECTIONS = [
    { key: 'roof', name: 'Roof', icon: 'i-roof' },
    { key: 'exterior', name: 'Exterior', icon: 'i-exterior' },
    { key: 'electrical', name: 'Electrical', icon: 'i-electrical' },
    { key: 'plumbing', name: 'Plumbing', icon: 'i-plumbing' },
    { key: 'hvac', name: 'HVAC', icon: 'i-hvac' },
    { key: 'interior', name: 'Interior', icon: 'i-interior' },
  ];

  /* ------------------------------------------------------------------------
     Small helpers
     ------------------------------------------------------------------------ */
  const $ = (id) => document.getElementById(id);
  const pad2 = (n) => String(n).padStart(2, '0');
  const uid = (p) => `${p}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }
  function formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(`${iso}T00:00:00`);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  }
  function makeReportId() {
    return `IC-${todayISO().replace(/-/g, '')}-${1000 + Math.floor(Math.random() * 9000)}`;
  }
  function slugify(s) {
    return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  }
  function autoGrow(el, max = 640) {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight + 2, max)}px`;
  }
  function elFromHtml(html) {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }

  /* ------------------------------------------------------------------------
     DOM refs
     ------------------------------------------------------------------------ */
  const els = {
    empty: $('emptyState'),
    editor: $('editor'),
    sections: $('sections'),
    tipBanner: $('tipBanner'),
    statsGrid: $('statsGrid'),
    saveStatus: $('saveStatus'),
    detailsCard: $('detailsCard'),
    fCompany: $('fCompany'),
    fInspector: $('fInspector'),
    fClient: $('fClient'),
    fAddress: $('fAddress'),
    fDate: $('fDate'),
    fSummary: $('fSummary'),
    logoPreview: $('logoPreview'),
    btnLogoPick: $('btnLogoPick'),
    btnLogoRemove: $('btnLogoRemove'),
    logoInput: $('logoInput'),
    photoInput: $('photoInput'),
    restoreInput: $('restoreInput'),
    btnSampleTop: $('btnSampleTop'),
    btnSampleHero: $('btnSampleHero'),
    btnBlankHero: $('btnBlankHero'),
    btnPrintTop: $('btnPrintTop'),
    btnBackup: $('btnBackup'),
    btnRestore: $('btnRestore'),
    btnNew: $('btnNew'),
    btnAddSection: $('btnAddSection'),
    btnTipClose: $('btnTipClose'),
    heroPhoto: $('heroPhoto'),
    previewOverlay: $('previewOverlay'),
    previewScroll: $('previewScroll'),
    sheets: $('sheets'),
    previewMeta: $('previewMeta'),
    paperSelect: $('paperSelect'),
    btnPreviewClose: $('btnPreviewClose'),
    btnPrintNow: $('btnPrintNow'),
    photoViewer: $('photoViewer'),
    photoViewerImg: $('photoViewerImg'),
    photoViewerClose: $('photoViewerClose'),
    toast: $('toast'),
  };

  /* ------------------------------------------------------------------------
     Runtime state
     ------------------------------------------------------------------------ */
  let state = null;
  let photoCache = new Map(); // photoId -> { id, name, dataUrl, type }
  let saveTimer = null;
  let toastTimer = null;
  let pendingPhotoItemId = null;

  /* ------------------------------------------------------------------------
     IndexedDB (photo store) — falls back to memory if unavailable
     ------------------------------------------------------------------------ */
  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) { reject(new Error('IndexedDB unavailable')); return; }
      let req;
      try { req = indexedDB.open(DB_NAME, 1); } catch (e) { reject(e); return; }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
    }).catch((e) => { dbPromise = null; throw e; });
    return dbPromise;
  }
  async function idbPut(rec) {
    const db = await openDB();
    return new Promise((res, rej) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).put(rec);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error || new Error('IDB tx aborted'));
    });
  }
  async function idbDelete(id) {
    try {
      const db = await openDB();
      await new Promise((res) => {
        const tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).delete(id);
        tx.oncomplete = () => res();
        tx.onerror = () => res();
        tx.onabort = () => res();
      });
    } catch (e) { /* memory-only fallback */ }
  }
  async function idbClear() {
    const db = await openDB();
    await new Promise((res, rej) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).clear();
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error);
    });
  }
  async function idbGetAll() {
    const db = await openDB();
    return new Promise((res, rej) => {
      const tx = db.transaction(DB_STORE, 'readonly');
      const rq = tx.objectStore(DB_STORE).getAll();
      rq.onsuccess = () => res(rq.result || []);
      rq.onerror = () => rej(rq.error);
    });
  }

  /* ------------------------------------------------------------------------
     Image helpers
     ------------------------------------------------------------------------ */
  function readAsDataURL(blobOrFile) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(String(fr.result));
      fr.onerror = () => rej(fr.error || new Error('File read failed'));
      fr.readAsDataURL(blobOrFile);
    });
  }
  function blobToDataURL(blob) { return readAsDataURL(blob); }
  function loadImageEl(src) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = () => rej(new Error('Image decode failed'));
      img.src = src;
    });
  }

  /** Resize + re-encode an uploaded photo (max 1200px, JPEG 0.78). */
  async function compressPhotoFile(file) {
    if (!file || !file.type || !file.type.startsWith('image/')) throw new Error('Not an image');
    const src = await readAsDataURL(file);
    const img = await loadImageEl(src);
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) throw new Error('Bad image dimensions');
    const scale = Math.min(1, PHOTO_MAX_DIM / Math.max(w, h));
    const cw = Math.max(1, Math.round(w * scale));
    const ch = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = cw; canvas.height = ch;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(img, 0, 0, cw, ch);
    const blob = await new Promise((res, rej) => {
      canvas.toBlob((b) => (b ? res(b) : rej(new Error('Compression failed'))), 'image/jpeg', PHOTO_JPEG_QUALITY);
    });
    return { dataUrl: await blobToDataURL(blob), width: cw, height: ch };
  }

  /** Resize a logo to fit 420x200 and keep transparency (PNG, JPEG fallback). */
  async function processLogoFile(file) {
    if (!file || !file.type || !file.type.startsWith('image/')) throw new Error('Not an image');
    const src = await readAsDataURL(file);
    const img = await loadImageEl(src);
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const scale = Math.min(1, 420 / w, 200 / h);
    const cw = Math.max(1, Math.round(w * scale));
    const ch = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = cw; canvas.height = ch;
    canvas.getContext('2d').drawImage(img, 0, 0, cw, ch);
    const png = canvas.toDataURL('image/png');
    if (png.length <= 450000) return png;
    const canvas2 = document.createElement('canvas');
    canvas2.width = cw; canvas2.height = ch;
    const ctx2 = canvas2.getContext('2d');
    ctx2.fillStyle = '#ffffff';
    ctx2.fillRect(0, 0, cw, ch);
    ctx2.drawImage(img, 0, 0, cw, ch);
    return canvas2.toDataURL('image/jpeg', 0.85);
  }

  /* ------------------------------------------------------------------------
     State model
     ------------------------------------------------------------------------ */
  function iconFor(sec) {
    if (sec && typeof sec.icon === 'string' && sec.icon) return sec.icon;
    const std = STANDARD_SECTIONS.find((s) => s.key === (sec && sec.key));
    return std ? std.icon : 'i-section';
  }

  function blankReport() {
    return {
      v: 1,
      reportId: makeReportId(),
      started: false,
      savedAt: null,
      meta: { company: '', inspector: '', client: '', address: '', date: todayISO(), summary: '', logo: '' },
      settings: { paper: 'letter' },
      sections: STANDARD_SECTIONS.map((s) => ({ id: uid('sec'), key: s.key, name: s.name, icon: s.icon, items: [] })),
    };
  }

  function hasMeaningful(s) {
    if (!s) return false;
    const m = s.meta || {};
    if (['company', 'inspector', 'client', 'address', 'summary'].some((k) => String(m[k] || '').trim() !== '')) return true;
    if (m.logo) return true;
    for (const sec of s.sections || []) {
      for (const it of sec.items || []) {
        if (String(it.title || '').trim() || String(it.comment || '').trim() || (it.photos || []).length) return true;
      }
    }
    return false;
  }

  function normalizeState(raw) {
    const base = blankReport();
    const s = raw && typeof raw === 'object' ? raw : {};
    const metaIn = s.meta && typeof s.meta === 'object' ? s.meta : {};
    const meta = { ...base.meta };
    ['company', 'inspector', 'client', 'address', 'summary', 'logo', 'date'].forEach((k) => {
      if (typeof metaIn[k] === 'string') meta[k] = metaIn[k];
    });
    const settings = { paper: 'letter' };
    if (s.settings && s.settings.paper === 'a4') settings.paper = 'a4';

    const sectionsIn = Array.isArray(s.sections) && s.sections.length
      ? s.sections
      : base.sections;

    const sections = sectionsIn.map((secIn) => {
      const key = typeof secIn.key === 'string' ? secIn.key : 'custom';
      const std = STANDARD_SECTIONS.find((x) => x.key === key);
      return {
        id: typeof secIn.id === 'string' && secIn.id ? secIn.id : uid('sec'),
        key,
        name: typeof secIn.name === 'string' ? secIn.name : (std ? std.name : 'Section'),
        icon: typeof secIn.icon === 'string' ? secIn.icon : (std ? std.icon : 'i-section'),
        items: (Array.isArray(secIn.items) ? secIn.items : []).map((itIn) => ({
          id: typeof itIn.id === 'string' && itIn.id ? itIn.id : uid('it'),
          title: typeof itIn.title === 'string' ? itIn.title : '',
          status: STATUSES.some((x) => x.id === itIn.status) ? itIn.status : 'good',
          comment: typeof itIn.comment === 'string' ? itIn.comment : '',
          photos: (Array.isArray(itIn.photos) ? itIn.photos : [])
            .filter((p) => p && typeof p.id === 'string')
            .map((p) => ({ id: p.id, name: typeof p.name === 'string' ? p.name : '' })),
        })),
      };
    });

    return {
      v: 1,
      reportId: typeof s.reportId === 'string' && s.reportId ? s.reportId : base.reportId,
      started: typeof s.started === 'boolean' ? s.started : hasMeaningful({ meta, sections }),
      savedAt: typeof s.savedAt === 'string' ? s.savedAt : null,
      meta,
      settings,
      sections,
    };
  }

  function loadStateFromStorage() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return null;
      return normalizeState(JSON.parse(raw));
    } catch (e) {
      console.warn('Could not read saved report', e);
      return null;
    }
  }

  function saveStateNow() {
    if (!state) return;
    try {
      state.savedAt = new Date().toISOString();
      localStorage.setItem(LS_KEY, JSON.stringify(state));
      setSaveStatus('Saved');
    } catch (e) {
      setSaveStatus('Save failed');
      toast('Could not save — this browser\u2019s storage may be full.');
    }
  }
  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    setSaveStatus('Saving…', true);
    saveTimer = setTimeout(() => { saveTimer = null; saveStateNow(); }, 350);
  }
  function flushPendingSave() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; saveStateNow(); }
  }
  function setSaveStatus(text, saving) {
    els.saveStatus.textContent = text;
    els.saveStatus.classList.toggle('saving', !!saving);
  }

  function totalCounts() {
    const c = { safety: 0, repair: 0, monitor: 0, good: 0, na: 0, total: 0 };
    if (!state) return c;
    for (const sec of state.sections) {
      for (const it of sec.items) {
        if (c[it.status] !== undefined) c[it.status] += 1;
        c.total += 1;
      }
    }
    return c;
  }
  function countByStatus(items) {
    const c = { safety: 0, repair: 0, monitor: 0, good: 0, na: 0, total: 0 };
    for (const it of items || []) {
      if (c[it.status] !== undefined) c[it.status] += 1;
      c.total += 1;
    }
    return c;
  }

  /* ------------------------------------------------------------------------
     Rendering — editor
     ------------------------------------------------------------------------ */
  function render() {
    const showEditor = !!state && (state.started || hasMeaningful(state));
    els.empty.hidden = showEditor;
    els.editor.hidden = !showEditor;
    if (!showEditor) return;
    syncDetails();
    renderSections();
    updateCounts();
    setSaveStatus('Saved');
  }

  function syncDetails() {
    const m = state.meta;
    const active = document.activeElement;
    const pairs = [
      [els.fCompany, m.company], [els.fInspector, m.inspector], [els.fClient, m.client],
      [els.fAddress, m.address], [els.fDate, m.date], [els.fSummary, m.summary],
    ];
    for (const [el, val] of pairs) {
      if (el && active !== el) el.value = val || '';
    }
    autoGrow(els.fSummary, 420);
    renderLogo();
  }

  function renderLogo() {
    const logo = state && state.meta.logo;
    els.logoPreview.innerHTML = logo
      ? `<img src="${esc(logo)}" alt="Company logo" />`
      : '<span>No logo</span>';
    els.btnLogoRemove.hidden = !logo;
  }

  function renderSections() {
    els.sections.innerHTML = state.sections.map((sec) => {
      const itemsHtml = sec.items.length
        ? sec.items.map((item) => renderItemHtml(item)).join('')
        : '<div class="items-empty">No findings in this section yet.</div>';
      return `<article class="section-card" data-section-id="${esc(sec.id)}">
        <header class="section-head">
          <span class="section-icon"><svg class="ic" aria-hidden="true"><use href="#${esc(iconFor(sec))}"/></svg></span>
          <input class="sec-name" value="${esc(sec.name)}" aria-label="Section name" maxlength="40" placeholder="Section name" />
          <div class="section-tools">
            <span class="section-count">${sec.items.length} finding${sec.items.length === 1 ? '' : 's'}</span>
            <button class="btn btn-ghost btn-sm" data-action="add-item" type="button"><svg class="ic" aria-hidden="true"><use href="#i-plus"/></svg>Add item</button>
            <button class="icon-btn" data-action="del-section" type="button" title="Delete section" aria-label="Delete section"><svg class="ic" aria-hidden="true"><use href="#i-trash"/></svg></button>
          </div>
        </header>
        <div class="items">${itemsHtml}</div>
      </article>`;
    }).join('');
    els.sections.querySelectorAll('.item-comment').forEach((t) => autoGrow(t));
  }

  function renderItemHtml(item) {
    const chips = STATUSES.map((s) => {
      const on = item.status === s.id;
      return `<button class="chip${on ? ' is-active' : ''}" data-status="${s.id}" type="button" aria-pressed="${on}">${s.label}</button>`;
    }).join('');
    const photos = item.photos.map((ph) => {
      const rec = photoCache.get(ph.id);
      if (!rec) return '';
      return `<div class="photo" data-photo-id="${esc(ph.id)}">
        <img src="${esc(rec.dataUrl)}" alt="${esc(ph.name || 'Inspection photo')}" data-action="view-photo" />
        <button class="photo-x" data-action="remove-photo" type="button" aria-label="Remove photo" title="Remove photo">×</button>
      </div>`;
    }).join('');
    const st = STATUSES.some((s) => s.id === item.status) ? item.status : 'good';
    return `<div class="item" data-item-id="${esc(item.id)}" data-status="${st}">
      <div class="item-top">
        <input class="item-title" type="text" value="${esc(item.title)}" placeholder="Finding title (e.g. Roof covering)" maxlength="90" aria-label="Finding title" />
        <button class="icon-btn" data-action="del-item" type="button" title="Delete finding" aria-label="Delete finding"><svg class="ic" aria-hidden="true"><use href="#i-trash"/></svg></button>
      </div>
      <div class="chips" role="group" aria-label="Finding status">${chips}</div>
      <textarea class="item-comment" rows="2" placeholder="Comment, location, recommendation…" maxlength="2500" aria-label="Comment">${esc(item.comment)}</textarea>
      <div class="photos">${photos}<button class="add-photo" data-action="add-photo" type="button"><svg class="ic" aria-hidden="true"><use href="#i-camera"/></svg>Add photos</button></div>
    </div>`;
  }

  function updateCounts() {
    const c = totalCounts();
    els.statsGrid.querySelectorAll('.stat').forEach((el) => {
      const k = el.dataset.stat;
      const b = el.querySelector('b');
      if (b) b.textContent = String(c[k] != null ? c[k] : 0);
    });
  }

  function findSection(id) { return state.sections.find((s) => s.id === id); }
  function findItem(sectionId, itemId) {
    const sec = findSection(sectionId);
    return sec ? sec.items.find((i) => i.id === itemId) : null;
  }

  /* ------------------------------------------------------------------------
     Editor events (delegated)
     ------------------------------------------------------------------------ */
  function wireEvents() {
    // --- details fields ---
    const fieldMap = [
      [els.fCompany, 'company'], [els.fInspector, 'inspector'], [els.fClient, 'client'],
      [els.fAddress, 'address'], [els.fDate, 'date'], [els.fSummary, 'summary'],
    ];
    for (const [el, key] of fieldMap) {
      const handler = () => {
        if (!state) return;
        state.meta[key] = el.value;
        if (key === 'summary') autoGrow(el, 420);
        scheduleSave();
      };
      el.addEventListener('input', handler);
      el.addEventListener('change', handler);
    }

    // --- sections: input ---
    els.sections.addEventListener('input', (e) => {
      const t = e.target;
      const secEl = t.closest('[data-section-id]');
      if (!secEl || !state) return;
      const sec = findSection(secEl.dataset.sectionId);
      if (!sec) return;
      if (t.classList.contains('sec-name')) { sec.name = t.value; scheduleSave(); return; }
      const itemEl = t.closest('[data-item-id]');
      if (!itemEl) return;
      const item = sec.items.find((i) => i.id === itemEl.dataset.itemId);
      if (!item) return;
      if (t.classList.contains('item-title')) { item.title = t.value; scheduleSave(); }
      else if (t.classList.contains('item-comment')) { item.comment = t.value; autoGrow(t); scheduleSave(); }
    });

    // --- sections: click ---
    els.sections.addEventListener('click', async (e) => {
      const target = e.target.closest('button, img[data-action]');
      if (!target || !state) return;
      const secEl = target.closest('[data-section-id]');
      if (!secEl) return;
      const sec = findSection(secEl.dataset.sectionId);
      if (!sec) return;
      const action = target.dataset.action;

      if (action === 'add-item') {
        const item = { id: uid('it'), title: '', status: 'good', comment: '', photos: [] };
        sec.items.push(item);
        renderSections(); updateCounts(); scheduleSave();
        const input = els.sections.querySelector(`[data-item-id="${item.id}"] .item-title`);
        if (input) { input.focus(); input.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
        return;
      }
      if (action === 'del-section') {
        const n = sec.items.length;
        const msg = n ? `Delete the “${sec.name || 'Section'}” section and its ${n} finding${n === 1 ? '' : 's'}?` : `Delete the “${sec.name || 'Section'}” section?`;
        if (!confirm(msg)) return;
        state.sections = state.sections.filter((s) => s.id !== sec.id);
        renderSections(); updateCounts(); scheduleSave();
        return;
      }

      const itemEl = target.closest('[data-item-id]');
      if (!itemEl) return;
      const item = sec.items.find((i) => i.id === itemEl.dataset.itemId);
      if (!item) return;

      if (target.classList.contains('chip')) {
        item.status = target.dataset.status;
        itemEl.dataset.status = item.status;
        itemEl.querySelectorAll('.chip').forEach((c) => {
          const on = c.dataset.status === item.status;
          c.classList.toggle('is-active', on);
          c.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        updateCounts(); scheduleSave();
        return;
      }
      if (action === 'del-item') {
        if (item.title.trim() || item.comment.trim() || item.photos.length) {
          if (!confirm('Delete this finding?')) return;
        }
        sec.items = sec.items.filter((i) => i.id !== item.id);
        renderSections(); updateCounts(); scheduleSave();
        return;
      }
      if (action === 'add-photo') {
        pendingPhotoItemId = item.id;
        els.photoInput.value = '';
        els.photoInput.click();
        return;
      }
      if (action === 'remove-photo') {
        const photoEl = target.closest('.photo');
        const pid = photoEl && photoEl.dataset.photoId;
        if (!pid) return;
        item.photos = item.photos.filter((p) => p.id !== pid);
        photoCache.delete(pid);
        idbDelete(pid);
        renderSections(); updateCounts(); scheduleSave();
        return;
      }
      if (action === 'view-photo') {
        const photoEl = target.closest('.photo');
        const rec = photoEl && photoCache.get(photoEl.dataset.photoId);
        if (rec) {
          els.photoViewerImg.src = rec.dataUrl;
          els.photoViewer.hidden = false;
        }
        return;
      }
    });

    // --- photo upload ---
    els.photoInput.addEventListener('change', async () => {
      const files = Array.from(els.photoInput.files || []);
      els.photoInput.value = '';
      if (!files.length || !pendingPhotoItemId || !state) return;
      let item = null;
      for (const sec of state.sections) {
        const hit = sec.items.find((i) => i.id === pendingPhotoItemId);
        if (hit) { item = hit; break; }
      }
      const itemId = pendingPhotoItemId;
      pendingPhotoItemId = null;
      if (!item) return;

      const addBtn = els.sections.querySelector(`[data-item-id="${itemId}"] [data-action="add-photo"]`);
      if (addBtn) { addBtn.classList.add('busy'); addBtn.textContent = 'Compressing…'; }

      let added = 0; let failed = 0;
      for (const file of files) {
        try {
          const { dataUrl } = await compressPhotoFile(file);
          const id = uid('ph');
          const name = (file.name || '').replace(/\.[^.]+$/, '').slice(0, 60) || `Photo ${item.photos.length + 1}`;
          const rec = { id, name, dataUrl, type: 'image/jpeg' };
          photoCache.set(id, rec);
          try { await idbPut(rec); } catch (err) { console.warn('Photo stored in memory only', err); }
          item.photos.push({ id, name });
          added += 1;
        } catch (err) {
          failed += 1;
          console.warn('Skipped photo', file && file.name, err);
        }
      }
      renderSections(); updateCounts(); scheduleSave();
      if (added) toast(`${added} photo${added > 1 ? 's' : ''} added — resized to ≤${PHOTO_MAX_DIM}px and kept on this device.`);
      if (failed) toast(`Couldn't read ${failed} file${failed > 1 ? 's' : ''}. Use JPG/PNG (iPhone: Settings → Camera → Formats → Most Compatible).`);
    });

    // --- logo ---
    els.btnLogoPick.addEventListener('click', () => { els.logoInput.value = ''; els.logoInput.click(); });
    els.btnLogoRemove.addEventListener('click', () => {
      if (!state) return;
      state.meta.logo = '';
      renderLogo(); scheduleSave();
    });
    els.logoInput.addEventListener('change', async () => {
      const file = els.logoInput.files && els.logoInput.files[0];
      els.logoInput.value = '';
      if (!file || !state) return;
      try {
        state.meta.logo = await processLogoFile(file);
        renderLogo(); scheduleSave();
        toast('Logo added to the report cover.');
      } catch (err) {
        console.warn('Logo failed', err);
        toast('Couldn\u2019t read that logo file. Try a PNG or JPG.');
      }
    });

    // --- main buttons ---
    els.btnSampleTop.addEventListener('click', loadSample);
    els.btnSampleHero.addEventListener('click', loadSample);
    els.btnBlankHero.addEventListener('click', () => newBlank(false));
    els.btnNew.addEventListener('click', () => newBlank(true));
    els.btnPrintTop.addEventListener('click', openPreview);
    els.btnTipClose.addEventListener('click', () => { els.tipBanner.hidden = true; });

    els.btnAddSection.addEventListener('click', () => {
      if (!state) return;
      const sec = { id: uid('sec'), key: 'custom', name: 'Custom section', icon: 'i-section', items: [] };
      state.sections.push(sec);
      renderSections(); scheduleSave();
      const card = els.sections.querySelector(`[data-section-id="${sec.id}"]`);
      const input = card && card.querySelector('.sec-name');
      if (input) { input.focus(); input.select(); input.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    });

    // --- backup / restore ---
    els.btnBackup.addEventListener('click', exportBackup);
    els.btnRestore.addEventListener('click', () => { els.restoreInput.value = ''; els.restoreInput.click(); });
    els.restoreInput.addEventListener('change', async () => {
      const file = els.restoreInput.files && els.restoreInput.files[0];
      els.restoreInput.value = '';
      if (file) { try { await restoreBackup(file); } catch (e) { console.warn(e); toast('Could not restore that backup file.'); } }
    });

    // --- preview overlay ---
    els.btnPreviewClose.addEventListener('click', closePreview);
    els.btnPrintNow.addEventListener('click', () => window.print());
    els.paperSelect.addEventListener('change', () => {
      if (!state) return;
      state.settings.paper = els.paperSelect.value === 'a4' ? 'a4' : 'letter';
      scheduleSave();
      applyPageRule(state.settings.paper);
      buildPreview();
    });
    window.addEventListener('resize', () => {
      if (!els.previewOverlay.hidden) fitPreviewZoom();
    });
    window.addEventListener('beforeprint', () => {
      if (els.previewOverlay.hidden && state && (state.started || hasMeaningful(state))) {
        els.previewOverlay.hidden = false;
        document.body.style.overflow = 'hidden';
        els.paperSelect.value = state.settings.paper;
        applyPageRule(state.settings.paper);
        buildPreview();
      }
    });

    // --- photo viewer ---
    els.photoViewerClose.addEventListener('click', () => { els.photoViewer.hidden = true; });
    els.photoViewer.addEventListener('click', (e) => {
      if (e.target === els.photoViewer) els.photoViewer.hidden = true;
    });

    // --- keyboard ---
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!els.photoViewer.hidden) { els.photoViewer.hidden = true; return; }
      if (!els.previewOverlay.hidden) closePreview();
    });

    window.addEventListener('beforeunload', flushPendingSave);
  }

  /* ------------------------------------------------------------------------
     Sample inspection (fictional but realistic)
     ------------------------------------------------------------------------ */
  function buildSampleData() {
    const photos = [];
    const mk = (key, name, kind) => {
      const id = `smp_${key}`;
      photos.push({ id, name, dataUrl: svgPhoto(kind), type: 'image/svg+xml' });
      return { id, name };
    };
    const ph = {
      roof: mk('roof', 'South slope — granule loss', 'roof'),
      deck: mk('deck', 'Rear deck guardrail', 'deck'),
      foundation: mk('foundation', 'NE corner grading', 'foundation'),
      panel: mk('panel', 'Main panel — double-tapped breaker', 'panel'),
      gfci: mk('gfci', 'Guest bath GFCI', 'gfci'),
      heater: mk('heater', 'Water heater — T&P valve', 'waterheater'),
      hvac: mk('hvac', 'Outdoor condenser', 'hvac'),
      window: mk('window', 'Primary bedroom window', 'window'),
      attic: mk('attic', 'Attic insulation depth', 'attic'),
    };
    const it = (id, title, status, comment, list) => ({ id: `smp_it_${id}`, title, status, comment, photos: list || [] });
    const sec = (key, name, icon, items) => ({ id: `smp_sec_${key}`, key, name, icon, items });

    const report = {
      v: 1,
      reportId: makeReportId(),
      started: true,
      savedAt: null,
      meta: {
        company: 'Northgate Home Inspections',
        inspector: 'Daniel R. Whitfield',
        client: 'Megan & Paul Harrell',
        address: '4218 Cedar Ridge Dr, Round Rock, TX 78681',
        date: todayISO(),
        summary: 'Inspected the property from the roof covering to the foundation on a clear, dry afternoon. The home is generally well maintained for its age. Three items need attention: a double-tapped circuit breaker at the main panel (safety), an unguarded rear deck rail (safety), and negative grading along the northeast corner that should be corrected to protect the foundation. Several smaller items are noted for routine maintenance. Recommend the safety items be addressed by licensed contractors before move-in.',
        logo: '',
      },
      settings: { paper: 'letter' },
      sections: [
        sec('roof', 'Roof', 'i-roof', [
          it('roof1', 'Asphalt shingle covering', 'monitor', 'Architectural shingles appear to be 14–16 years old with moderate granule loss on the south slope and exposed mat near two ridge vents. No active leaks or soft spots were found. Plan for replacement within the next 3–5 years and have the roof re-evaluated after the next severe hail event.', [ph.roof]),
          it('roof2', 'Flashing & roof penetrations', 'good', 'All vent boots and the chimney flashing appeared properly sealed and intact at the time of inspection.'),
        ]),
        sec('exterior', 'Exterior', 'i-exterior', [
          it('ext1', 'Rear deck guardrail', 'safety', 'The guardrail at the rear patio landing has baluster spacing of roughly 4¾ inches and no graspable rail at the stair landing. Both are fall hazards; recommend repair by a qualified contractor before occupancy.', [ph.deck]),
          it('ext2', 'Grading & drainage — northeast corner', 'repair', 'Soil slopes back toward the foundation at the northeast corner (about 2 inches across 4 feet). Water pooling is likely during heavy rain. Recommend regrading to slope away from the wall and extending the downspout 6–8 feet.', [ph.foundation]),
          it('ext3', 'Siding, trim & paint', 'good', 'Siding and exterior trim were in serviceable condition with only minor paint wear at the west gable.'),
          it('ext4', 'Pool / spa', 'na', 'No pool or spa on the property at the time of inspection.'),
        ]),
        sec('electrical', 'Electrical', 'i-electrical', [
          it('el1', 'Main distribution panel', 'safety', 'Observed a double-tapped 20A breaker feeding two circuits, with slight discoloration on the adjacent busbar. Recommend evaluation and repair by a licensed electrician. The panel dead-front was opened for the inspection.', [ph.panel]),
          it('el2', 'GFCI protection', 'repair', 'The guest-bathroom GFCI receptacle did not trip when tested with a plug tester. Recommend replacement by a licensed electrician.', [ph.gfci]),
          it('el3', 'Smoke & CO alarms', 'monitor', 'Smoke alarms were present and tested OK. No carbon-monoxide alarm was found near the sleeping areas; recommend installing one per floor per manufacturer guidance.'),
        ]),
        sec('plumbing', 'Plumbing', 'i-plumbing', [
          it('pl1', 'Water heater', 'repair', '47-gallon gas water heater (manufactured 2019) showed corrosion at the T&P discharge valve and no expansion tank on the cold-water line. Recommend service by a licensed plumber.', [ph.heater]),
          it('pl2', 'Supply, drain & waste lines', 'good', 'No leaks were observed at visible supply or drain lines. Static water pressure measured 62 psi.'),
        ]),
        sec('hvac', 'HVAC', 'i-hvac', [
          it('hv1', 'Central air conditioning — condenser', 'monitor', 'The outdoor condenser (manufactured 2012) cooled the home properly during the test; supply air was about 16°F below return. The unit is near the end of its typical service life — budget for replacement and keep up annual servicing.', [ph.hvac]),
          it('hv2', 'Furnace / air handler', 'good', 'Furnace fired and operated normally in heat mode; the filter is clean.'),
        ]),
        sec('interior', 'Interior', 'i-interior', [
          it('in1', 'Walls, ceilings & floors', 'good', 'Walls, ceilings and floors were in good condition throughout the accessible areas. No signs of moisture staining were observed.'),
          it('in2', 'Primary bedroom windows', 'monitor', 'Two windows on the east wall of the primary bedroom have failed thermal seals (clouded glass). Recommend replacement by a window contractor.', [ph.window]),
          it('in3', 'Attic insulation & ventilation', 'repair', 'Attic insulation is uneven and averages about 6 inches, below the current recommended level for this climate zone. Recommend adding blown-in insulation to improve comfort and energy use.', [ph.attic]),
        ]),
      ],
    };
    return { report, photos };
  }

  async function loadSample() {
    if (state && hasMeaningful(state)) {
      if (!confirm('Load the sample inspection? This replaces the report currently in the editor.')) return;
    }
    const { report, photos } = buildSampleData();
    photoCache = new Map();
    try { await idbClear(); } catch (e) { console.warn('IDB clear skipped', e); }
    for (const rec of photos) {
      photoCache.set(rec.id, rec);
      try { await idbPut(rec); } catch (e) { console.warn('Sample photo stored in memory only', e); }
    }
    state = report;
    saveStateNow();
    render();
    els.tipBanner.hidden = false;
    if (window.innerWidth <= 980) els.detailsCard.open = false;
    window.scrollTo({ top: 0, behavior: 'auto' });
    toast('Sample inspection loaded — edit anything, then hit Print / Save PDF.');
  }

  async function newBlank(confirmFirst) {
    if (confirmFirst && state && hasMeaningful(state)) {
      if (!confirm('Start a new blank report? The current report and photos stored in this browser will be cleared. Download a JSON backup first if you need it.')) return;
    }
    photoCache = new Map();
    try { await idbClear(); } catch (e) { console.warn('IDB clear skipped', e); }
    state = blankReport();
    state.started = true;
    saveStateNow();
    render();
    els.tipBanner.hidden = true;
    if (els.fCompany) els.fCompany.focus();
  }

  /* ------------------------------------------------------------------------
     JSON backup / restore
     ------------------------------------------------------------------------ */
  function collectPhotoRecords() {
    const out = [];
    const seen = new Set();
    if (!state) return out;
    for (const sec of state.sections) {
      for (const it of sec.items) {
        for (const p of it.photos) {
          if (seen.has(p.id)) continue;
          const rec = photoCache.get(p.id);
          if (rec) { out.push(rec); seen.add(p.id); }
        }
      }
    }
    return out;
  }

  function exportBackup() {
    if (!state) return;
    const payload = {
      app: 'InspectCrate',
      version: APP_VERSION,
      exportedAt: new Date().toISOString(),
      report: state,
      photos: collectPhotoRecords(),
    };
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const addr = (state.meta.address || '').trim();
    a.href = url;
    a.download = `inspectcrate-backup-${todayISO()}${addr ? `-${slugify(addr.split(',')[0])}` : ''}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('JSON backup downloaded (includes photos).');
  }

  async function restoreBackup(file) {
    const text = await file.text();
    let data;
    try { data = JSON.parse(text); } catch (e) { toast('That file is not valid JSON.'); return; }
    const report = data && typeof data === 'object' && data.report ? data.report : data;
    const photos = data && Array.isArray(data.photos) ? data.photos : [];
    if (!report || typeof report !== 'object' || !Array.isArray(report.sections)) {
      toast('That file does not look like an InspectCrate backup.');
      return;
    }
    if (state && hasMeaningful(state)) {
      if (!confirm('Restore this backup? It replaces the report and photos currently stored in this browser.')) return;
    }
    photoCache = new Map();
    try { await idbClear(); } catch (e) { console.warn('IDB clear skipped', e); }
    for (const rec of photos) {
      if (!rec || typeof rec.id !== 'string' || typeof rec.dataUrl !== 'string') continue;
      const clean = { id: rec.id, name: typeof rec.name === 'string' ? rec.name : '', dataUrl: rec.dataUrl, type: rec.type || 'image/jpeg' };
      photoCache.set(clean.id, clean);
      try { await idbPut(clean); } catch (e) { console.warn('Restored photo stored in memory only', e); }
    }
    state = normalizeState(report);
    state.started = true;
    saveStateNow();
    render();
    els.tipBanner.hidden = true;
    toast(`Backup restored — ${photos.length} photo${photos.length === 1 ? '' : 's'}.`);
  }

  /* ------------------------------------------------------------------------
     Print preview: build paginated sheets
     ------------------------------------------------------------------------ */
  const pageRuleStyle = document.createElement('style');
  pageRuleStyle.id = 'pageRuleStyle';
  document.head.appendChild(pageRuleStyle);
  function applyPageRule(paper) {
    pageRuleStyle.textContent = `@page { size: ${paper === 'a4' ? 'A4' : 'letter'}; margin: 0; }`;
  }

  function buildPrintBlocks() {
    const m = state.meta;
    const company = String(m.company || '').trim();
    const address = String(m.address || '').trim() || 'Property address not entered';
    const client = String(m.client || '').trim() || '—';
    const inspector = String(m.inspector || '').trim() || '—';
    const dateStr = formatDate(m.date);
    const counts = totalCounts();
    const blocks = [];

    const brandInner = m.logo
      ? `<img class="p-logo" src="${esc(m.logo)}" alt="Company logo" /><span class="p-company">${esc(company)}</span>`
      : `<svg class="mark" viewBox="0 0 64 64" aria-hidden="true"><use href="#i-mark"/></svg><span>InspectCrate</span>${company ? `<span class="p-company">${esc(company)}</span>` : ''}`;

    blocks.push(elFromHtml(`<header class="p-cover">
      <div class="p-cover-band">
        <div class="p-brand">${brandInner}</div>
        <div class="p-band-r">INSPECTION REPORT · ${esc(state.reportId || '')}</div>
      </div>
      <div class="p-cover-body">
        <div class="p-kicker">HOME INSPECTION REPORT</div>
        <h1 class="p-addr">${esc(address)}</h1>
        <p class="p-sub">Prepared for ${esc(client)} · Inspected ${esc(dateStr)}</p>
        <div class="p-meta-grid">
          <div><span>Prepared for</span><strong>${esc(client)}</strong></div>
          <div><span>Property</span><strong>${esc(address)}</strong></div>
          <div><span>Inspector</span><strong>${esc(inspector)}</strong></div>
          <div><span>Company</span><strong>${esc(company || '—')}</strong></div>
          <div><span>Inspection date</span><strong>${esc(dateStr)}</strong></div>
          <div><span>Report ID</span><strong>${esc(state.reportId || '—')}</strong></div>
        </div>
      </div>
    </header>`));

    const glanceRows = state.sections.map((sec) => {
      const c = countByStatus(sec.items);
      const bits = [];
      if (c.safety) bits.push(`<span class="c-safety">${c.safety} Safety</span>`);
      if (c.repair) bits.push(`<span class="c-repair">${c.repair} Repair</span>`);
      if (c.monitor) bits.push(`<span class="c-monitor">${c.monitor} Monitor</span>`);
      if (c.good) bits.push(`<span class="c-good">${c.good} Good</span>`);
      if (c.na) bits.push(`<span class="c-na">${c.na} N/A</span>`);
      return `<div class="p-glance-row"><span class="g-name">${esc(sec.name || 'Section')}</span><span class="g-counts">${bits.join('') || '—'}</span></div>`;
    }).join('');

    blocks.push(elFromHtml(`<section class="p-summary">
      <h2 class="p-h2">Summary of findings</h2>
      <div class="p-badges">
        <div class="p-badge b-safety"><span class="num">${counts.safety}</span><span class="lbl">Safety</span></div>
        <div class="p-badge b-repair"><span class="num">${counts.repair}</span><span class="lbl">Repair</span></div>
        <div class="p-badge b-monitor"><span class="num">${counts.monitor}</span><span class="lbl">Monitor</span></div>
        <div class="p-badge b-good"><span class="num">${counts.good}</span><span class="lbl">Good</span></div>
        <div class="p-badge b-na"><span class="num">${counts.na}</span><span class="lbl">N/A</span></div>
      </div>
      ${String(m.summary || '').trim() ? `<p class="p-summary-text">${esc(String(m.summary).trim())}</p>` : ''}
      <div class="p-glance">
        <h3 class="p-glance-title">Findings by section · ${counts.total} item${counts.total === 1 ? '' : 's'}</h3>
        ${glanceRows}
      </div>
    </section>`));

    for (const sec of state.sections) {
      if (!sec.items.length) continue;
      const secId = sec.id;
      const secName = String(sec.name || 'Section').trim() || 'Section';
      const head = elFromHtml(`<div class="p-section-head" data-sec="${esc(secId)}">
        <span class="p-sec-ic"><svg class="ic" aria-hidden="true"><use href="#${esc(iconFor(sec))}"/></svg></span>
        <h2>${esc(secName)}</h2>
        <span class="p-sec-count">${sec.items.length} finding${sec.items.length === 1 ? '' : 's'}</span>
      </div>`);
      head.dataset.isHead = '1';
      head.dataset.secId = secId;
      head.dataset.secName = secName;
      blocks.push(head);

      for (const item of sec.items) {
        const st = STATUSES.some((s) => s.id === item.status) ? item.status : 'good';
        const title = String(item.title || '').trim() || 'Untitled finding';
        const comment = String(item.comment || '').trim();
        const card = elFromHtml(`<article class="p-item s-${st}">
          <div class="p-item-head">
            <span class="p-pill st-${st}">${STATUS_LABEL[st]}</span>
            <h3>${esc(title)}</h3>
          </div>
          ${comment ? `<p class="p-comment">${esc(comment)}</p>` : ''}
        </article>`);
        card.dataset.secId = secId;
        card.dataset.secName = secName;
        blocks.push(card);

        const withRec = item.photos.map((p) => ({ name: p.name, rec: photoCache.get(p.id) })).filter((p) => p.rec);
        for (let i = 0; i < withRec.length; i += 3) {
          const chunk = withRec.slice(i, i + 3);
          const figs = chunk.map((p, idx) => `<figure><img src="${esc(p.rec.dataUrl)}" alt="${esc(p.name || 'Inspection photo')}" /><figcaption>${esc(p.name || `Photo ${i + idx + 1}`)}</figcaption></figure>`).join('');
          const cols = chunk.length === 1 ? 2 : 3;
          const grid = elFromHtml(`<div class="p-photo-grid s-${st}" style="grid-template-columns: repeat(${cols}, 1fr)">${figs}</div>`);
          grid.dataset.secId = secId;
          grid.dataset.secName = secName;
          blocks.push(grid);
        }
      }
    }

    const closing = elFromHtml(`<section class="p-closing">
      <div class="p-sign">
        <div><span>Inspected by</span><div class="p-line"></div><strong>${esc(inspector)}</strong>${company ? `<em>${esc(company)}</em>` : ''}</div>
        <div><span>Report date</span><div class="p-line"></div><strong>${esc(dateStr)}</strong><em>Report ID ${esc(state.reportId || '—')}</em></div>
      </div>
      <div class="p-disclaimer">
        <strong>Disclaimer</strong>
        <p>Field-note &amp; PDF formatting tool only. Not affiliated with any licensing board or inspection standard; user is responsible for report content.</p>
        <p class="p-beta">Generated with InspectCrate v0.1 Beta — Free during early access. No account, no cloud, photos never leave your device.</p>
      </div>
    </section>`);
    blocks.push(closing);

    return blocks;
  }

  function makeSheet(paper, footerInfo) {
    const sheet = document.createElement('div');
    sheet.className = 'sheet';
    sheet.dataset.paper = paper;
    sheet.innerHTML = `<div class="sheet-body"></div>
      <div class="sheet-foot">
        <span class="f-left">${esc(footerInfo.left)}</span>
        <span class="f-mid">${esc(footerInfo.mid)}</span>
        <span class="f-right"></span>
      </div>`;
    return sheet;
  }

  function paginate(blocks, paper) {
    const wrap = els.sheets;
    wrap.innerHTML = '';
    const m = state.meta;
    const company = String(m.company || '').trim();
    const client = String(m.client || '').trim();
    const address = String(m.address || '').trim();
    const footerInfo = {
      left: `InspectCrate · ${company || 'Home inspection report'}`,
      mid: client ? `Confidential — prepared for ${client}` : address,
    };

    let sheet = null;
    let body = null;

    function openSheet(continuation) {
      sheet = makeSheet(paper, footerInfo);
      wrap.appendChild(sheet);
      body = sheet.querySelector('.sheet-body');
      if (continuation) {
        body.appendChild(elFromHtml(`<div class="p-cont">${esc(continuation)} — continued</div>`));
      }
    }
    const fits = () => body.scrollHeight <= body.clientHeight + 1;

    openSheet(null);

    for (const block of blocks) {
      const isHead = block.dataset.isHead === '1';
      const secId = block.dataset.secId || null;
      const secName = block.dataset.secName || 'Section';

      body.appendChild(block);
      if (fits()) continue;

      if (body.children.length === 1) {
        // Single block taller than a full page — extremely rare; leave it as-is.
        continue;
      }
      // Try to keep a section header together with the block that follows it
      body.removeChild(block);
      let carry = null;
      const prev = body.lastElementChild;
      if (prev && prev.dataset.isHead === '1' && prev.dataset.secId === secId) {
        carry = prev;
        body.removeChild(prev);
      }
      if (body.children.length === 0 || (body.children.length === 1 && body.firstElementChild.classList.contains('p-cont'))) {
        // The sheet has nothing else on it — reuse the same sheet.
        if (carry) body.appendChild(carry);
        body.appendChild(block);
        continue;
      }
      const leftLast = body.lastElementChild;
      const leavingSec = leftLast ? (leftLast.dataset.secId || null) : null;
      const continuation = (secId && leavingSec === secId && !isHead) ? secName : null;
      openSheet(continuation);
      if (carry) body.appendChild(carry);
      body.appendChild(block);
    }

    const sheets = wrap.querySelectorAll('.sheet');
    const total = sheets.length;
    sheets.forEach((s, i) => {
      const pg = s.querySelector('.f-right');
      if (pg) pg.textContent = `Page ${i + 1} of ${total}`;
    });
    return total;
  }

  function fitPreviewZoom() {
    const paper = (state && state.settings.paper) || 'letter';
    const sheetW = paper === 'a4' ? (210 / 25.4) * 96 : 816;
    const pad = window.innerWidth <= 640 ? 16 : 32;
    const avail = Math.max(200, els.previewScroll.clientWidth - pad);
    const z = Math.max(0.2, Math.min(1, avail / sheetW));
    els.sheets.style.zoom = z.toFixed(4);
  }

  function buildPreview() {
    const paper = (state && state.settings.paper) || 'letter';
    els.sheets.style.width = paper === 'a4' ? '210mm' : '8.5in';
    const blocks = buildPrintBlocks();
    const n = paginate(blocks, paper);
    els.previewMeta.textContent = `${n} page${n === 1 ? '' : 's'} · ${paper === 'a4' ? 'A4' : 'US Letter'}`;
    fitPreviewZoom();
  }

  function openPreview() {
    if (!state || !(state.started || hasMeaningful(state)) || !hasMeaningful(state)) {
      toast('Load the sample inspection or fill in report details first.');
      return;
    }
    if (els.toast) els.toast.classList.remove('show');
    els.previewOverlay.hidden = false;
    document.body.style.overflow = 'hidden';
    els.paperSelect.value = state.settings.paper;
    applyPageRule(state.settings.paper);
    buildPreview();
    els.previewScroll.scrollTop = 0;
    try { els.btnPrintNow.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }

  function closePreview() {
    els.previewOverlay.hidden = true;
    document.body.style.overflow = '';
    els.sheets.innerHTML = '';
  }

  /* ------------------------------------------------------------------------
     Toast
     ------------------------------------------------------------------------ */
  function toast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { els.toast.classList.remove('show'); toastTimer = null; }, 3400);
  }

  /* ------------------------------------------------------------------------
     Inline SVG "inspection photo" placeholders (sample data)
     ------------------------------------------------------------------------ */
  function svgWrap(inner, callout) {
    let pill = '';
    if (callout) {
      const w = Math.min(1110, 90 + callout.text.length * 15.2);
      pill = `<g transform="translate(34, 806)">
        <rect width="${w}" height="60" rx="14" fill="#0F172A" opacity="0.93"/>
        <rect width="9" height="60" rx="4.5" fill="#F59E0B"/>
        <circle cx="38" cy="30" r="7" fill="#F59E0B"/>
        <text x="58" y="39" font-family="Arial, Helvetica, sans-serif" font-size="25" font-weight="700" fill="#F8FAFC">${esc(callout.text)}</text>
      </g>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900" width="1200" height="900">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#DCE8F3"/><stop offset="1" stop-color="#F2F6FA"/></linearGradient>
        <linearGradient id="slate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#475569"/><stop offset="1" stop-color="#2B374A"/></linearGradient>
        <linearGradient id="steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F8FAFC"/><stop offset="1" stop-color="#CBD5E1"/></linearGradient>
      </defs>
      ${inner}
      <rect x="3" y="3" width="1194" height="894" fill="none" stroke="#0F172A" stroke-opacity="0.10" stroke-width="6"/>
      ${pill}
    </svg>`;
  }

  function sceneRoof() {
    let s = `<rect width="1200" height="900" fill="url(#sky)"/>
      <circle cx="1035" cy="120" r="88" fill="#FDE68A" opacity="0.35"/>
      <circle cx="1035" cy="120" r="62" fill="#FDE68A"/>
      <rect x="0" y="218" width="1200" height="682" fill="url(#slate)"/>
      <rect x="0" y="206" width="1200" height="54" fill="#1E293B"/>`;
    for (let y = 320; y < 900; y += 86) {
      s += `<line x1="0" y1="${y}" x2="1200" y2="${y}" stroke="#1E293B" stroke-width="8" opacity="0.55"/>`;
      const off = (Math.floor(y / 86) % 2) * 70;
      for (let x = off; x < 1200; x += 140) {
        s += `<line x1="${x}" y1="${y - 86}" x2="${x}" y2="${y}" stroke="#1E293B" stroke-width="5" opacity="0.42"/>`;
      }
    }
    s += `<ellipse cx="430" cy="560" rx="205" ry="98" fill="#0F172A" opacity="0.32"/>`;
    let seed = 7;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    for (let i = 0; i < 90; i += 1) {
      const a = rnd() * Math.PI * 2; const r = Math.sqrt(rnd());
      s += `<circle cx="${(430 + Math.cos(a) * r * 190).toFixed(0)}" cy="${(560 + Math.sin(a) * r * 86).toFixed(0)}" r="${(3 + rnd() * 4).toFixed(1)}" fill="#CBD5E1" opacity="0.75"/>`;
    }
    s += `<path d="M310 560 l70 -18 l52 22 l66 -14" fill="none" stroke="#E2E8F0" stroke-width="4" opacity="0.5"/>`;
    return svgWrap(s, { text: 'Granule loss — south slope' });
  }

  function sceneFoundation() {
    let s = `<rect width="1200" height="900" fill="url(#sky)"/>
      <rect x="430" y="40" width="770" height="580" fill="#E2E8F0"/>`;
    for (let y = 100; y < 600; y += 46) {
      s += `<line x1="430" y1="${y}" x2="1200" y2="${y}" stroke="#CBD5E1" stroke-width="4"/>`;
    }
    s += `<rect x="400" y="610" width="800" height="80" fill="#94A3B8"/>
      <rect x="400" y="610" width="800" height="12" fill="#64748B" opacity="0.5"/>
      <path d="M0 900 L0 710 L400 664 L1200 764 L1200 900 Z" fill="#8D6E4E"/>
      <path d="M0 710 L400 664 L1200 764" fill="none" stroke="#6B5340" stroke-width="7"/>
      <rect x="1010" y="40" width="28" height="716" fill="#CBD5E1" stroke="#64748B" stroke-width="3"/>
      <path d="M1038 756 l38 18 l-8 24 l-38 -18 z" fill="#CBD5E1" stroke="#64748B" stroke-width="3"/>
      <path d="M960 830 L482 718" stroke="#F59E0B" stroke-width="15" stroke-linecap="round" fill="none"/>
      <path d="M478 717 l56 -4 l-6 44 z" fill="#F59E0B"/>
      <circle cx="640" cy="700" r="11" fill="#38BDF8"/><circle cx="700" cy="770" r="9" fill="#38BDF8"/>
      <circle cx="860" cy="748" r="10" fill="#38BDF8"/>`;
    return svgWrap(s, { text: 'Soil slopes toward foundation' });
  }

  function sceneDeck() {
    let s = `<rect width="1200" height="900" fill="url(#sky)"/>
      <rect x="0" y="620" width="1200" height="280" fill="#A16207"/>`;
    for (let y = 668; y < 900; y += 54) {
      s += `<line x1="0" y1="${y}" x2="1200" y2="${y}" stroke="#78350F" stroke-width="5" opacity="0.5"/>`;
    }
    s += `<rect x="60" y="230" width="1080" height="46" rx="8" fill="#78350F"/>
      <rect x="60" y="470" width="1080" height="26" rx="6" fill="#92400E"/>
      <rect x="60" y="230" width="46" height="440" fill="#78350F"/>
      <rect x="1094" y="230" width="46" height="440" fill="#78350F"/>`;
    for (let x = 120; x < 1080; x += 86) {
      if (x > 620 && x < 760) continue;
      s += `<rect x="${x}" y="276" width="22" height="194" fill="#92400E"/>`;
    }
    s += `<rect x="606" y="260" width="152" height="228" rx="10" fill="none" stroke="#F59E0B" stroke-width="10" stroke-dasharray="18 12"/>
      <line x1="628" y1="540" x2="734" y2="540" stroke="#0F172A" stroke-width="6"/>
      <path d="M624 540 l22 -13 v26 z" fill="#0F172A"/><path d="M738 540 l-22 -13 v26 z" fill="#0F172A"/>
      <text x="681" y="596" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="34" font-weight="700" fill="#0F172A">4¾ in</text>`;
    return svgWrap(s, { text: 'Guardrail baluster gap 4¾ in' });
  }

  function scenePanel() {
    let s = `<rect width="1200" height="900" fill="#E2E8F0"/>
      <rect x="330" y="66" width="540" height="764" rx="16" fill="#94A3B8" stroke="#475569" stroke-width="8"/>
      <rect x="372" y="108" width="456" height="680" rx="8" fill="#F1F5F9" stroke="#64748B" stroke-width="4"/>`;
    const bx = [392, 630]; const bw = 190; const bh = 62; const gapY = 16; const startY = 128;
    for (let r = 0; r < 8; r += 1) {
      for (let c = 0; c < 2; c += 1) {
        const x = bx[c]; const y = startY + r * (bh + gapY);
        const hi = (r === 3 && c === 0);
        s += `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="6" fill="${hi ? '#D97706' : (r % 2 ? '#334155' : '#1E293B')}"/>`;
        s += `<rect x="${x + 14}" y="${y + 14}" width="${bw - 28}" height="${bh - 28}" rx="3" fill="${hi ? '#FBBF24' : '#475569'}" opacity="0.8"/>`;
        if (hi) {
          s += `<path d="M${x + 44} ${y} C ${x + 30} ${y - 60}, ${x - 50} ${y - 66}, ${x - 40} ${y - 122}" fill="none" stroke="#DC2626" stroke-width="11" stroke-linecap="round"/>`;
          s += `<path d="M${x + 140} ${y} C ${x + 152} ${y - 60}, ${x + 236} ${y - 66}, ${x + 226} ${y - 122}" fill="none" stroke="#DC2626" stroke-width="11" stroke-linecap="round"/>`;
          s += `<circle cx="${x + bw / 2}" cy="${y + bh / 2}" r="72" fill="none" stroke="#F59E0B" stroke-width="9" stroke-dasharray="16 12"/>`;
        }
      }
    }
    return svgWrap(s, { text: 'Double-tapped 20A breaker' });
  }

  function sceneGfci() {
    let s = `<rect width="1200" height="900" fill="#E2E8F0"/>
      <rect x="360" y="86" width="480" height="746" rx="26" fill="#F8FAFC" stroke="#94A3B8" stroke-width="6"/>
      <rect x="400" y="126" width="400" height="666" rx="18" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="4"/>`;
    for (const y of [222, 402]) {
      s += `<rect x="520" y="${y}" width="160" height="140" rx="14" fill="#F1F5F9" stroke="#94A3B8" stroke-width="4"/>
        <rect x="545" y="${y + 28}" width="14" height="38" rx="4" fill="#334155"/><rect x="575" y="${y + 28}" width="14" height="38" rx="4" fill="#334155"/>
        <rect x="611" y="${y + 28}" width="14" height="38" rx="4" fill="#334155"/><rect x="641" y="${y + 28}" width="14" height="38" rx="4" fill="#334155"/>
        <circle cx="600" cy="${y + 98}" r="10" fill="#334155"/>`;
    }
    s += `<rect x="464" y="592" width="112" height="56" rx="8" fill="#0F172A"/>
      <text x="520" y="629" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="700" fill="#F8FAFC">TEST</text>
      <rect x="624" y="592" width="112" height="56" rx="8" fill="#D97706"/>
      <text x="680" y="629" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="700" fill="#FFFFFF">RESET</text>
      <text x="600" y="716" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="26" font-weight="700" fill="#64748B">GFCI · 20A</text>
      <circle cx="520" cy="620" r="72" fill="none" stroke="#F59E0B" stroke-width="9" stroke-dasharray="16 12"/>`;
    return svgWrap(s, { text: 'GFCI did not trip when tested' });
  }

  function sceneWaterheater() {
    let s = `<rect width="1200" height="900" fill="#E2E8F0"/>
      <rect x="0" y="800" width="1200" height="100" fill="#94A3B8"/>
      <rect x="512" y="0" width="22" height="184" fill="#DC2626"/>
      <rect x="666" y="0" width="22" height="184" fill="#2563EB"/>
      <rect x="410" y="170" width="380" height="640" rx="44" fill="url(#steel)" stroke="#64748B" stroke-width="8"/>
      <ellipse cx="600" cy="186" rx="176" ry="26" fill="#CBD5E1" stroke="#64748B" stroke-width="5"/>
      <rect x="470" y="330" width="260" height="120" rx="14" fill="#FFFFFF" stroke="#94A3B8" stroke-width="4"/>
      <text x="600" y="382" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="30" font-weight="700" fill="#334155">47 GAL · 2019</text>
      <text x="600" y="420" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="19" fill="#64748B">GAS WATER HEATER</text>
      <rect x="790" y="238" width="70" height="46" rx="8" fill="#64748B"/>
      <rect x="862" y="244" width="20" height="470" fill="#94A3B8"/>
      <circle cx="812" cy="300" r="11" fill="#B45309"/><circle cx="845" cy="318" r="9" fill="#B45309"/>
      <circle cx="872" cy="286" r="10" fill="#B45309"/><circle cx="858" cy="356" r="8" fill="#B45309"/>
      <circle cx="800" cy="300" r="88" fill="none" stroke="#F59E0B" stroke-width="9" stroke-dasharray="16 12"/>`;
    return svgWrap(s, { text: 'T&P valve corrosion' });
  }

  function sceneHvac() {
    let s = `<rect width="1200" height="900" fill="url(#sky)"/>
      <rect x="0" y="700" width="1200" height="200" fill="#7A9A7E"/>
      <rect x="330" y="672" width="560" height="40" rx="6" fill="#94A3B8"/>
      <rect x="360" y="280" width="500" height="400" rx="20" fill="url(#steel)" stroke="#64748B" stroke-width="8"/>
      <circle cx="610" cy="484" r="150" fill="#F8FAFC" stroke="#475569" stroke-width="10"/>`;
    for (let i = 0; i < 6; i += 1) {
      const ang = (i * 60) * Math.PI / 180;
      const x2 = 610 + Math.cos(ang) * 132; const y2 = 484 + Math.sin(ang) * 132;
      s += `<line x1="610" y1="484" x2="${x2.toFixed(0)}" y2="${y2.toFixed(0)}" stroke="#94A3B8" stroke-width="16" stroke-linecap="round"/>`;
    }
    s += `<circle cx="610" cy="484" r="34" fill="#334155"/>`;
    for (let y = 306; y < 342; y += 12) {
      s += `<line x1="392" y1="${y}" x2="828" y2="${y}" stroke="#94A3B8" stroke-width="5"/>`;
    }
    s += `<path d="M860 470 h180 v-160" fill="none" stroke="#64748B" stroke-width="18"/>
      <rect x="752" y="560" width="76" height="58" rx="6" fill="#FDE68A"/>
      <text x="790" y="598" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="700" fill="#92400E">2012</text>`;
    return svgWrap(s, { text: 'Condenser — mfg. 2012' });
  }

  function sceneWindow() {
    let s = `<rect width="1200" height="900" fill="#E2E8F0"/>
      <rect x="300" y="110" width="600" height="640" rx="18" fill="#475569"/>
      <rect x="330" y="140" width="260" height="580" rx="6" fill="#BFDBFE"/>
      <circle cx="410" cy="300" r="54" fill="#FFFFFF" opacity="0.65"/>
      <circle cx="470" cy="320" r="42" fill="#FFFFFF" opacity="0.55"/>
      <circle cx="510" cy="560" r="40" fill="#FFFFFF" opacity="0.4"/>
      <rect x="610" y="140" width="260" height="580" rx="6" fill="#CBD5E1"/>
      <path d="M625 260 q40 -34 80 0 t80 0 t70 0" fill="none" stroke="#F8FAFC" stroke-width="10" opacity="0.85"/>
      <path d="M625 390 q40 -34 80 0 t80 0 t70 0" fill="none" stroke="#F8FAFC" stroke-width="10" opacity="0.75"/>
      <path d="M625 520 q40 -34 80 0 t80 0 t70 0" fill="none" stroke="#F8FAFC" stroke-width="10" opacity="0.65"/>
      <rect x="270" y="738" width="660" height="26" rx="8" fill="#64748B"/>
      <rect x="618" y="148" width="244" height="564" rx="8" fill="none" stroke="#F59E0B" stroke-width="9" stroke-dasharray="16 12"/>`;
    return svgWrap(s, { text: 'Failed thermal seal (clouded)' });
  }

  function sceneAttic() {
    let s = `<rect width="1200" height="900" fill="#1E293B"/>`;
    for (let x = 20; x < 1200; x += 360) {
      s += `<path d="M${x} 650 L${x + 180} 190 L${x + 360} 650" fill="none" stroke="#475569" stroke-width="18" stroke-linejoin="round"/>`;
      s += `<path d="M${x + 180} 190 V650" stroke="#475569" stroke-width="10"/>`;
    }
    s += `<line x1="0" y1="330" x2="1200" y2="330" stroke="#475569" stroke-width="12"/>
      <path d="M0 900 L0 668 Q80 618 160 668 T320 672 T480 706 T640 656 T800 704 T960 664 T1120 694 T1200 666 L1200 900 Z" fill="#FDE68A"/>
      <line x1="985" y1="656" x2="985" y2="742" stroke="#F59E0B" stroke-width="7" stroke-dasharray="8 8"/>
      <path d="M985 656 l-14 22 h28 z" fill="#F59E0B"/><path d="M985 742 l-14 -22 h28 z" fill="#F59E0B"/>
      <text x="1010" y="706" font-family="Arial, Helvetica, sans-serif" font-size="32" font-weight="700" fill="#F59E0B">≈ 6 in</text>`;
    return svgWrap(s, { text: 'Insulation below recommended' });
  }

  function svgPhoto(kind) {
    const scenes = {
      roof: sceneRoof, foundation: sceneFoundation, deck: sceneDeck, panel: scenePanel,
      gfci: sceneGfci, waterheater: sceneWaterheater, hvac: sceneHvac, window: sceneWindow, attic: sceneAttic,
    };
    const fn = scenes[kind] || sceneRoof;
    const svg = fn();
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  /* ------------------------------------------------------------------------
     Service worker + init
     ------------------------------------------------------------------------ */
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    const doRegister = () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('Service worker registration failed', err));
    };
    if (document.readyState === 'complete') doRegister();
    else window.addEventListener('load', doRegister, { once: true });
  }

  async function init() {
    wireEvents();
    if (els.heroPhoto) els.heroPhoto.src = svgPhoto('roof');
    try {
      const recs = await idbGetAll();
      for (const r of recs) if (r && r.id && r.dataUrl) photoCache.set(r.id, r);
    } catch (e) {
      console.warn('Photo store unavailable — photos will live in memory only', e);
    }
    state = loadStateFromStorage();
    if (!state) state = blankReport();
    render();
    registerSW();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
