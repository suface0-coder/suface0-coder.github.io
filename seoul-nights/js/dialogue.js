/* ============================================================
   dialogue.js — 《동급생》 스타일 대화창 (타이프라이터 · 선택지)
   + MetaHuman 3D 스탠딩 전신 이미지 (화면 우측)
   ============================================================ */

const SPEED = 34; // 글자 / 초

export class Dialogue {
  constructor(root, opts = {}) {
    this.root = root;
    this.nameEl = root.querySelector('#dlg-name');
    this.textEl = root.querySelector('#dlg-text');
    this.choicesEl = root.querySelector('#dlg-choices');
    this.hintEl = root.querySelector('.dlg-hint');
    this.portrait = root.querySelector('#dlg-portrait');
    this.portraitImg = root.querySelector('#dlg-portrait-img');
    this.portraitJob = root.querySelector('#dlg-portrait-job');
    this.bgEl = root.querySelector('#dlg-bg');
    this.queue = [];
    this.cur = null;
    this.full = '';
    this.shown = 0;
    this.opened = false;
    this.waitingChoice = false;
    this.onLine = opts.onLine || (() => {});
    this.onClose = opts.onClose || (() => {});
    this.blipT = 0;
    this._portraitToken = 0;

    document.addEventListener('keydown', (e) => {
      if (!this.opened || !this.waitingChoice) return;
      const m = /^Digit([1-9])$/.exec(e.code);
      if (!m) return;
      const idx = parseInt(m[1], 10) - 1;
      const btns = [...this.choicesEl.querySelectorAll('.choice')];
      if (btns[idx]) { e.preventDefault(); btns[idx].click(); }
    });
  }

  isOpen() { return this.opened; }

  open(lines, opt = {}) {
    this.queue = lines.slice();
    this.opt = opt;
    this.opened = true;
    this.root.hidden = false;
    document.body.classList.add('dialogue-open');
    this.nameEl.textContent = opt.name || '';
    this.nameEl.classList.toggle('on', !!opt.name);
    this.textEl.textContent = '';
    this.choicesEl.hidden = true;
    this.choicesEl.innerHTML = '';
    this.waitingChoice = false;
    this.setPortrait(opt);
    this.nextLine();
  }

  /** 캐릭터 전신 이미지 — 새 이미지 decode 완료 전에는 이전 이미지를 숨겨 잔상 방지 */
  setPortrait(opt) {
    if (!this.portrait || !this.portraitImg) return;
    const token = ++this._portraitToken;
    if (!opt.char) {
      if (this.bgEl) this.bgEl.hidden = true;
      this.portrait.hidden = true;
      this.portrait.classList.remove('in');
      this.portraitImg.removeAttribute('src');
      return;
    }
    const src = opt.portraitSrc || `assets/characters/${opt.char}.webp`;
    this.portrait.classList.toggle('outfit', !!opt.portraitSrc);
    if (this.bgEl) {
      if (opt.bg) { this.bgEl.style.backgroundImage = `url(${opt.bg})`; this.bgEl.hidden = false; }
      else this.bgEl.hidden = true;
    }
    this.portraitImg.alt = `${opt.job || ''} ${opt.name || ''}`.trim();
    if (this.portraitJob) this.portraitJob.textContent = opt.job || '';
    const show = () => {
      if (token !== this._portraitToken || !this.opened) return;
      if (this.portraitImg.getAttribute('src') !== src) this.portraitImg.src = src;
      this.portrait.hidden = false;
      this.portrait.classList.remove('in');
      void this.portrait.offsetWidth;
      this.portrait.classList.add('in');
    };
    if (this.portraitImg.getAttribute('src') === src && this.portraitImg.complete && this.portraitImg.naturalWidth) { show(); return; }
    // 이전 캐릭터 잔상 제거 후 새 이미지를 따로 로드/decode
    this.portrait.classList.remove('in');
    this.portrait.hidden = true;
    this.portraitImg.removeAttribute('src');
    const img = new Image();
    img.src = src;
    const done = () => show();
    if (img.decode) img.decode().then(done).catch(() => { if (img.complete) done(); else { img.onload = done; img.onerror = done; } });
    else { img.onload = done; img.onerror = done; }
  }

  nextLine() {
    if (!this.queue.length) return this.close();
    const line = this.queue.shift();
    if (line.choices) {
      this.cur = line;
      this.full = '무엇을 할까?';
      this.shown = this.full.length;
      this.textEl.textContent = this.full;
      this.nameEl.classList.remove('on');
      this.renderChoices(line.choices);
      return;
    }
    this.cur = line;
    const isNar = !!line.nar;
    this.full = line.nar || line.text || '';
    this.shown = 0;
    const nm = line.name || (isNar ? '' : this.opt.name || '');
    this.nameEl.textContent = nm;
    this.nameEl.classList.toggle('on', !!nm);
    this.textEl.className = 'dlg-text' + (isNar ? ' nar' : '');
    this.textEl.textContent = '';
    this.onLine(isNar);
  }

  renderChoices(choices) {
    this.waitingChoice = true;
    this.choicesEl.hidden = false;
    this.choicesEl.innerHTML = '';
    this.hintEl.style.display = 'none';
    choices.forEach((c, i) => {
      const b = document.createElement('button');
      b.className = 'choice';
      b.type = 'button';
      b.innerHTML = `<span class="num">${i + 1}</span>${escapeHtml(c.label)}`;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.pick(c);
      });
      this.choicesEl.appendChild(b);
    });
  }

  pick(choice) {
    this.waitingChoice = false;
    this.choicesEl.hidden = true;
    this.choicesEl.innerHTML = '';
    this.hintEl.style.display = '';
    if (this.opt && this.opt.onChoice) this.opt.onChoice(choice);
    if (choice && choice.next) this.queue = choice.next.concat(this.queue);
    else if (choice && choice.say) this.queue.unshift({ text: choice.say });
    this.nextLine();
  }

  update(dt) {
    if (!this.opened || this.waitingChoice) return;
    if (this.shown < this.full.length) {
      const before = Math.floor(this.shown);
      this.shown = Math.min(this.full.length, this.shown + dt * SPEED);
      const n = Math.floor(this.shown);
      if (n !== before) {
        this.textEl.textContent = this.full.slice(0, n);
        this.blipT -= dt;
        if (this.blipT <= 0) { this.blipT = 0.055; this.onLine(false, true); }
      }
    }
  }

  /** Space / A 입력 */
  advance() {
    if (!this.opened) return false;
    if (this.waitingChoice) return true;
    if (this.shown < this.full.length) {
      this.shown = this.full.length;
      this.textEl.textContent = this.full;
      return true;
    }
    this.nextLine();
    return true;
  }

  close() {
    if (!this.opened) return;
    this.opened = false;
    this.root.hidden = true;
    document.body.classList.remove('dialogue-open');
    this.cur = null;
    this.queue = [];
    this.waitingChoice = false;
    this.choicesEl.hidden = true;
    this.choicesEl.innerHTML = '';
    this.hintEl.style.display = '';
    if (this.bgEl) this.bgEl.hidden = true;
    this._portraitToken++;
    if (this.portrait) {
      this.portrait.hidden = true;
      this.portrait.classList.remove('in');
      if (this.portraitImg) this.portraitImg.removeAttribute('src');
    }
    const cb = this.opt && this.opt.onEnd;
    this.opt = null;
    this.onClose();
    if (cb) cb();
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
