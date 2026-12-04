import { InputChip } from './InputChip';
import { RecentSearchKeywordSection } from './RecentSearchKeywordSection';
import type { RecentSearchKeyword } from '@entities/kindergarten';
import { useSearchHistory } from '@shared/store';
import { useStackNavigation } from '@shared/lib/bridge';

export function RecentlyKeywordList({ onSearch }: { onSearch: (keyword: RecentSearchKeyword) => void }) {
  const {
    recentView,
    recentSearchKeywords,
    removeRecentView,
    removeRecentSearchKeyword,
    clearRecentViews,
    clearRecentSearchKeywords,
  } = useSearchHistory();

  const { push } = useStackNavigation();

  const handleRecentViewClick = (id: string) => {
    void push({ pathname: `/kindergarten/${id}` });
  };

  const handleRecentKeywordClick = (keyword: string) => {
    const entry = recentSearchKeywords.find(({ label }) => label === keyword);
    if (entry) onSearch(entry);
  };

  return (
    <>
      {/* 최근 찾아본 장소 섹션 */}
      {recentView.length > 0 && <section className='bg-fill-secondary-0 gap-x4 flex flex-col py-x3'>
        <div className='px-x4 flex items-center justify-between'>
          <h3 className='body1-extrabold text-text-primary'>최근 찾아본 장소</h3>
          <button onClick={clearRecentViews} className='caption1-semibold text-text-tertiary px-x2 py-x1'>
            전체 삭제
          </button>
        </div>
        {/* 최근 찾아본 장소 목록 */}
        <div className='gap-x2 scrollbar-hide px-x4 flex overflow-x-scroll'>
          {recentView?.map((place) => (
            <div key={place.id} className='shrink-0'>
              <InputChip
                name={place.label}
                onClick={() => handleRecentViewClick(place.id)}
                onRemove={() => removeRecentView(place.id)}
              />
            </div>
          ))}
        </div>
      </section>}

      <RecentSearchKeywordSection
        keywords={(recentSearchKeywords ?? []).map((keyword) => keyword.label)}
        onSelect={handleRecentKeywordClick}
        onRemove={removeRecentSearchKeyword}
        onClearAll={clearRecentSearchKeywords}
        className="py-x3 mt-2"
      />
    </>
  );
}
