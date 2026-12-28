# InspectCrate v0.1 Beta

Offline-first home inspection report builder — a single static web app (PWA) for solo home inspectors.
**Live:** https://suface0-coder.github.io/inspectcrate/

- No server, no account, no cloud. Report data stays in `localStorage`, photos in `IndexedDB`.
- Works on iPhone / Android / desktop. Installable as a PWA; service worker caches the app shell for offline use.
- One-tap **Load Sample Inspection** fills a realistic 6-section report with comments and SVG inspection photos.
- 6 standard sections (Roof, Exterior, Electrical, Plumbing, HVAC, Interior) + custom sections/items.
- Status chips: Good / Monitor / Repair / Safety / N/A; comments; multi-photo upload (auto-resized to ≤1200px, JPEG 0.78).
- JSON backup / restore (includes photos).
- Print / Save PDF via `window.print()` — paginated US Letter / A4 sheets built in JS with cover, summary badges,
  section cards, photo grids and page numbers. Pure CSS + inline SVG, no CDN.

## Files
- `index.html` — app shell + inline SVG icon sprite
- `assets/app.css` — screen styles + report sheet + `@media print`
- `assets/app.js` — state, IndexedDB photo store, sample data, SVG placeholders, paginated print builder
- `manifest.webmanifest`, `sw.js`, `assets/icon-*.png`, `assets/favicon.svg` — PWA bits

Privacy: everything runs in the browser. The only outbound link is the `mailto:` feedback address.
