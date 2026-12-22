const { PAGE_LABELS } = require('./lib/metrics.cjs');

// 2026-12 로컬 next build 중앙값과 페이지별 3회 수집 평균, 기존 CI 준비 시간.
function estimateSeconds(count, repeatBaseline) {
  if (!count) return [0, 0];
  return [96, 152].map(build => 40 + (build + count * 79) * (repeatBaseline ? 2 : 1));
}

if (require.main === module) {
  const count = Object.keys(PAGE_LABELS).length;
  const repeat = process.env.REPEAT_BASELINE === 'true';
  const times = estimateSeconds(count, repeat).map(s => `${Math.floor(s / 60)}분 ${s % 60}초`);
  console.log(`로컬 실측 기반 예상 · ${count}개 경로 · ${repeat ? 'develop 재측정 포함' : '단일 빌드'} · 캐시 재사용 ${times[0]} / 캐시 비움 ${times[1]}`);
}

module.exports = { estimateSeconds };
