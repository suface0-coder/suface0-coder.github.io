/* 짠! 오늘의 혼술 — 앱 설정
 * AdMob 광고 단위 ID와 공유 URL만 바꾸면 실제 앱에 붙일 수 있습니다.
 */
window.APP_CONFIG = {
  appName: '짠! 오늘의 혼술',
  version: '1.2.1',
  weightDefault: 70,
  ad: {
    // TODO(배포 시): AdMob 콘솔에서 발급받은 실제 광고 단위 ID로 교체
    bannerUnit: 'ca-app-pub-0000000000000000/0000000000',
    rewardedUnit: 'ca-app-pub-0000000000000000/1111111111',
    demoSeconds: 5
  },
  share: {
    url: 'https://suface0-coder.github.io/honsul-mate/',
    text: '오늘 혼술 친구랑 짠! 했어요 🍻 혼술집 안내도 있어요'
  }
};
