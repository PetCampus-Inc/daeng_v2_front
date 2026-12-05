import { Icon } from '@knockdog/ui';
import { FILTER_ICON_MAP } from '../config/icon-map';
import { isRegionSuggestion } from '../lib/is';
import { HighlightedText } from './HighlightedText';
import {
  type Autocomplete,
  type RegionSuggestion,
  type FilterItemSuggestion,
  type AutocompletePlace,
} from '@entities/kindergarten';
import { CTG } from '@entities/kindergarten/config/enum';
import { formatDistance } from '@shared/lib';

interface AutoCompleteListProps {
  data: Autocomplete;
  query: string;
  bookmarkedIds?: string[];
  memoedIds?: string[];
  showDistance?: boolean;
  onSuggestionClick?: (suggestion: RegionSuggestion | FilterItemSuggestion) => void;
  onPlaceClick?: (place: AutocompletePlace) => void;
}

export function AutoCompleteList({ data, query, bookmarkedIds = [], memoedIds = [], showDistance = true, onSuggestionClick, onPlaceClick }: AutoCompleteListProps) {
  const getPlacePriority = (id: string) => memoedIds.includes(id) ? 0 : bookmarkedIds.includes(id) ? 1 : 2;
  const places = [...data.place].sort((left, right) => getPlacePriority(String(left.id)) - getPlacePriority(String(right.id)));

  const getSuggestionIcon = (suggestion: (typeof data.suggestion)[0]) => {
    if (isRegionSuggestion(suggestion)) return 'Map' as const;
    return FILTER_ICON_MAP[suggestion.code] ?? 'LocationFill';
  };

  if (data.suggestion.length === 0 && data.place.length === 0) {
    return null;
  }

  return (
    <section className='flex flex-col' aria-label='검색 자동완성'>
      {data.suggestion.length > 0 && (
        <ul className='flex flex-col'>
          {data.suggestion.map((suggestion, index) => (
            <li key={`${suggestion.type}-${suggestion.code}-${index}`}>
              <button
                onClick={() => onSuggestionClick?.(suggestion)}
                className='px-x4 hover:rounded-r2 hover:bg-fill-secondary-50 w-full text-left'
              >
                <div className='gap-x2 border-primitive-neutral-100 py-x4 flex w-full items-center border-b'>
                  <Icon icon={getSuggestionIcon(suggestion)} className='text-fill-secondary-400' />
                  <p className='body1-bold text-text-primary'>
                    <HighlightedText text={suggestion.label} query={query} />
                    <span className='text-text-tertiary'> ({suggestion.count}개)</span>
                  </p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      {data.place.length > 0 && (
        <ul className='flex flex-col'>
          {places.map((place) => (
            <li key={place.id}>
              <button
                onClick={() => onPlaceClick?.(place)}
                className='px-x4 hover:rounded-r2 hover:bg-fill-secondary-50 w-full text-left'
              >
                <div className='gap-x2 border-primitive-neutral-100 py-x4 flex w-full items-center border-b'>
                  <Icon
                    icon={getPlacePriority(String(place.id)) === 0 ? 'Note' : getPlacePriority(String(place.id)) === 1 ? 'BookmarkFill' : 'LocationFill'}
                    className='text-fill-secondary-400 size-5 shrink-0'
                  />

                  <div className='gap-x1 flex min-w-0 flex-auto flex-col overflow-hidden'>
                    <div className='gap-x2 flex min-w-0 items-baseline'>
                      <p className='body1-bold text-text-primary truncate'><HighlightedText text={place.title} query={query} /></p>
                      <span className='caption1-regular text-text-tertiary truncate'>
                        {place.ctg.split(',').map((tag) => CTG[tag.trim() as keyof typeof CTG] || tag.trim()).join('·')}
                      </span>
                    </div>
                    <span className='caption1-regular text-text-tertiary truncate'>{place.roadAddress}</span>
                  </div>
                  {showDistance && Number.isFinite(place.dist) && (
                    <span className='caption1-regular text-text-tertiary shrink-0 whitespace-nowrap'>{formatDistance(place.dist)}</span>
                  )}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
