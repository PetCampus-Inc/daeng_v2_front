const fs = require('fs');

function resolveChromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;

  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ];

  return candidates.find((candidate) => fs.existsSync(candidate));
}

// 보호자와 원장의 /mypage는 동일한 URL이며, 보호자 앨범을 별도로 측정한다.
const pages = {
  '/kindergarten': '유치원 (보호자)',
  '/kindergarten/album': '앨범 (보호자)',
  '/owner/album': '앨범 (원장)',
  '/mypage': '마이페이지',
  '/owner/members': '구성원',
  '/': '내 주변',
  '/save': '저장',
  '/reservation': '예약',
  '/owner': '원장 홈',
  '/owner/daily': '원장 일과',
  '/owner/news': '원장 소식',
};
const paths = process.env.LHCI_PATHS ? JSON.parse(process.env.LHCI_PATHS) : Object.keys(pages);
if (!Array.isArray(paths) || !paths.length || paths.some(path => !Object.hasOwn(pages, path))) {
  throw new Error('Invalid LHCI_PATHS');
}

module.exports = {
  ci: {
    collect: {
      url: paths.map(path => `http://localhost:3000${path}`),

      numberOfRuns: 3,
      puppeteerScript: './lighthouse/auth.cjs',
      chromePath: resolveChromePath(),
      // GitHub Actions애서는 unprivileged user namespace sandbox로 불가
      puppeteerLaunchOptions: {
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
      },

      settings: {
        preset: 'perf',
        // 측정용 Chrome에서만 웹 GA4 태그와 수집 요청을 차단한다.
        blockedUrlPatterns: [
          '*://www.googletagmanager.com/gtag/js*',
          '*://www.googletagmanager.com/gtm.js*',
          '*://google-analytics.com/*',
          '*://*.google-analytics.com/*',
          '*://analytics.google.com/*',
          '*://*.analytics.google.com/*',
          '*://stats.g.doubleclick.net/*',
        ],
        formFactor: 'mobile',
        output: ['json'],
        chromeFlags: '--no-sandbox --disable-setuid-sandbox',
        // localStorage ACCESS_TOKEN / USER 유지 (게스트 로그인 세션)
        disableStorageReset: true,
        screenEmulation: {
          mobile: true,
          width: 390,
          height: 844,
          deviceScaleFactor: 1,
          disabled: false,
        },
      },
    },

    upload: {
      target: 'filesystem',
      outputDir: './lighthouse-results',
    },

    /**
     * Performance monitoring 설계
     *
     * 1) Absolute Health (참고용) — Web Vitals Good/NI/Poor
     * 2) Regression Overall (PR 등급) — baseline 대비 악화율
     *    🟢 GOOD ≤15% / 🟡 WARN ≤25% / 🔴 BAD >25%
     *    ※ non-blocking (PR merge 미차단)
     *
     * baseline: lighthouse/baselines/latest.json
     * 저장: pnpm lighthouse:baseline
     * 코멘트: pnpm lighthouse:comment
     */
    assert: {
      aggregationMethod: 'median',
      assertions: {
        'categories:performance': ['warn', { minScore: 0.4 }],
        'first-contentful-paint': ['warn', { maxNumericValue: 4000 }],
        'largest-contentful-paint': ['warn', { maxNumericValue: 6000 }],
        'total-blocking-time': ['warn', { maxNumericValue: 800 }],
        'cumulative-layout-shift': ['warn', { maxNumericValue: 0.25 }],
        'speed-index': ['warn', { maxNumericValue: 8000 }],
      },
    },
  },
};

// LHCI 설정 스키마에는 노출하지 않고 집계와 경로 선택에서 같은 목록을 사용한다.
Object.defineProperty(module.exports, 'pages', { value: pages });
