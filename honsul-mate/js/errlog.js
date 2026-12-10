/* 검증용 콘솔 에러 수집 (임시) — 검증이 끝나면 index.html에서 이 스크립트를 뺍니다.
   페이지 제목에 누적 오류 수를 붙여, 원격 브라우저 상태에서도 몇 건인지 읽을 수 있게 합니다. */
(function () {
  var base = document.title;
  var n = 0;
  function mark(m) {
    n += 1;
    document.title = 'ERR' + n + ' | ' + m + ' | ' + base;
  }
  window.addEventListener('error', function (e) {
    mark((e.message || 'error') + ' @' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || ''));
  });
  window.addEventListener('unhandledrejection', function (e) {
    mark('rejection ' + String(e.reason));
  });
})();
