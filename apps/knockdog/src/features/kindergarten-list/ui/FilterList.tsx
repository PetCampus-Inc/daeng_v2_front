import { Icon } from '@knockdog/ui';
import { FILTER_OPTIONS, OPERATING_HOUR_FILTER_ICONS, type FilterOption } from '@entities/kindergarten';

import { FilterChip } from './FilterChip';

interface FilterChoice {
  label: string;
  option?: FilterOption;
}

interface FilterGroup {
  title: string;
  choices: FilterChoice[];
  description?: string;
}

const filterChoice = (option: FilterOption, label: string = FILTER_OPTIONS[option]): FilterChoice => ({ option, label });

const FILTER_GROUPS: FilterGroup[] = [
  {
    title: '이용 가능 크기',
    choices: [
      filterChoice('SMALL_DOG_ONLY', '소형견'),
      filterChoice('MEDIUM_LARGE_DOG_ONLY', '중대형견'),
      filterChoice('ALL_BREEDS', '크기 무관'),
    ],
  },
  {
    title: '서비스 유형',
    choices: [filterChoice('DAYCARE'), filterChoice('HOTEL'), filterChoice('GROOMING'), filterChoice('TRAINING'), filterChoice('REHABILITATION')],
  },
  {
    title: '운영 시간',
    choices: [
      filterChoice('OPEN_NOW'),
      filterChoice('WEEKEND_OPEN'),
      filterChoice('EARLY_DROP_OFF'),
      filterChoice('LATE_PICK_UP'),
    ],
    description: '이른 등원: 오전 8시 이전 / 늦은 하원: 오후 8시 이후',
  },
  {
    title: '돌봄 환경',
    choices: [filterChoice('STAY_24H'), filterChoice('TEMPERAMENT'), filterChoice('SPLIT_CLASS'), filterChoice('BATH_SERVICE'), filterChoice('WALK')],
  },
  {
    title: '안전·시설',
    choices: [
      filterChoice('NON_SLIP', '미끄럼 방지 바닥'),
      filterChoice('CCTV'),
      filterChoice('PLAYGROUND'),
      filterChoice('ROOFTOP_TERRACE'),
    ],
  },
  {
    title: '편의',
    choices: [filterChoice('PICKDROP'), filterChoice('DIARY'), filterChoice('DOG_CAFE', '강아지카페'), filterChoice('PARKING'), filterChoice('VALET')],
  },
];

interface FilterListProps {
  isSelected: (option: FilterOption) => boolean;
  onToggleOption: (option: FilterOption) => void;
}

const FilterList = ({ isSelected, onToggleOption }: FilterListProps) => (
  <div className='scrollbar-hide px-x4 pt-x7 pb-x7 gap-x5 flex min-h-0 flex-1 flex-col overflow-y-auto'>
    {FILTER_GROUPS.map(({ title, choices, description }) => (
      <section key={title} className='gap-x2 flex shrink-0 flex-col'>
        <h3 className='body1-bold text-text-primary'>{title}</h3>
        <div className='gap-x2 gap-y-2.5 flex flex-wrap'>
          {choices.map(({ option, label }) => {
            const isActive = option != null && isSelected(option);
            const icon = option && OPERATING_HOUR_FILTER_ICONS[option as keyof typeof OPERATING_HOUR_FILTER_ICONS];
            return (
              <FilterChip
                key={label}
                type='button'
                variant='status'
                activated={isActive}
                aria-pressed={isActive}
                disabled={!option}
                className='disabled:opacity-60'
                onClick={() => option && onToggleOption(option)}
              >
                {icon && <Icon icon={icon} className='size-4' />}
                {label}
              </FilterChip>
            );
          })}
        </div>
        {description && <p className='caption1-regular text-text-tertiary pl-1.5'>{description}</p>}
      </section>
    ))}
  </div>
);

export { FilterList };
