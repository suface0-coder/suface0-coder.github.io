// Platform layer for the standalone / Microsoft Store PWA build.
// The Playgama Bridge is no longer loaded on this page, so every portal call is skipped
// and the player's save lives in the browser's localStorage instead.
// If window.bridge happens to be present (portal build), the original Bridge v2 path is used.
const KEY = 'tingle_v1', b = typeof window !== 'undefined' ? window.bridge : undefined;
const LOCAL = !b;
let on = false, readable = false, last = '';
const quiet = f => { try { const r = f(); r?.catch?.(() => {}); } catch { /* the portal does not know this call */ } };

export const platform = {
  saved: null,
  async init() {
    if (LOCAL) {
      // localStorage may be unavailable (private mode, blocked storage): play on without saving
      try { this.saved = window.localStorage.getItem(KEY); readable = true; } catch { /* no local save */ }
      return;
    }
    try { await b.initialize(); on = true; } catch { return; }
    // a save that could not be read must never be overwritten by an empty one
    for (let i = 0; i < 2 && !readable; i++) try { const r = await b.storage.get([KEY]); this.saved = Array.isArray(r) ? r[0] : r; readable = true; } catch { /* once more */ }
  },
  store(text) {
    if (!readable || text === last) return;
    last = text;
    if (LOCAL) { quiet(() => window.localStorage.setItem(KEY, text)); return; }
    quiet(() => b.storage.set([KEY], [text]));
  },
  progress(n) { if (on) quiet(() => b.setGameLoadingProgress(n)); },
  ready() { if (on) quiet(() => b.platform.sendMessage('game_ready')); },
  event(name) { if (on) quiet(() => b.platform.sendMessage(name)); },
  watch(cb) {
    if (!on) return; const s = { paused: !!b.platform.isPaused, muted: b.platform.isAudioEnabled === false }, E = b.EVENT_NAME;
    quiet(() => b.platform.on(E.AUDIO_STATE_CHANGED, v => { s.muted = !v; cb(s); }));
    quiet(() => b.platform.on(E.PAUSE_STATE_CHANGED, v => { s.paused = !!v; cb(s); }));
    cb(s);
  },
  // The Bridge decides how often: a call that comes too early ends as 'failed' and the game simply goes on
  breakAd() {
    if (LOCAL || !on || !b.advertisement?.isInterstitialSupported) return Promise.resolve();
    return new Promise(done => {
      const A = b.advertisement, E = b.EVENT_NAME.INTERSTITIAL_STATE_CHANGED; let t;
      const end = () => { clearTimeout(t); try { A.off?.(E, see); } catch { /* already gone */ } done(); };
      const see = s => { if (s === 'opened') clearTimeout(t); if (s === 'closed' || s === 'failed') end(); };
      t = setTimeout(end, 8000);                // nothing opened: never hold the player
      try { A.on(E, see); const r = A.showInterstitial('level_completed'); r?.catch?.(end); } catch { end(); }
    });
  },
  // purchases need Playgama's approval first, so the button stays hidden
  canBuy: false, price: '',
  async buyNoAds() { return false; },
  async ownsNoAds() { return null; },
};
