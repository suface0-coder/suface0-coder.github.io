/* 검증용 콘솔 에러 수집 (임시) — 검증이 끝나면 index.html에서 이 스크립트를 뺍니다. */
(function () {
  var K = 'honsulMate.errlog.test';
  function rec(m) {
    try {
      var a = JSON.parse(localStorage.getItem(K) || '[]');
      a.push(m);
      localStorage.setItem(K, JSON.stringify(a.slice(-30)));
    } catch (e) {}
  }
  window.addEventListener('error', function (e) {
    rec('error: ' + (e.message || '') + ' @ ' + (e.filename || '').split('/').pop() + ':' + (e.lineno || ''));
  });
  window.addEventListener('unhandledrejection', function (e) {
    rec('rejection: ' + String(e.reason));
  });
  try { localStorage.removeItem(K); } catch (e) {}
})();
