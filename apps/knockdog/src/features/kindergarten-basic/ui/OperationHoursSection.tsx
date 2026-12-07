import { InfoSection } from './InfoSection';
import { SERVICE_TAGS, type OperationTime } from '@entities/kindergarten';
import { DAY_OF_WEEK, sortDaysOfWeek } from '@shared/constants';

interface OperationHoursSectionProps {
  operationTimes?: OperationTime[] | null;
  /** 등록된 운영시간이 하나도 없을 때 보여 줄 문구 */
  emptyText?: string;
}

const HOURS_SERVICE_TAG_LABEL = {
  DEFAULT: '기본',
  KINDERGARTEN: '유치원',
};

const NO_INFO_TEXT = '정보 없음';
const DEFAULT_EMPTY_TEXT = '아직 등록된 정보가 없어요';

interface HoursRowProps {
  label: string;
  value: string;
}

/**
 * 운영시간 한 줄. 값이 없으면 '정보 없음'을 흐린 색으로 보여 준다.
 */
const HoursRow = ({ label, value }: HoursRowProps) => {
  return (
    <dl className='gap-x3 flex items-start'>
      <dt className='body2-regular text-text-secondary w-16 shrink-0'>{label}</dt>
      <dd className={value ? 'label-medium text-text-primary' : 'label-medium text-text-caption'}>
        {value || NO_INFO_TEXT}
      </dd>
    </dl>
  );
};

/**
 * BE: `{ time: 시작, breakTime: 종료 }[]` → '08:00 ~ 20:00'
 */
const formatDayHours = (slots: { time: string; breakTime: string }[] | null | undefined) => {
  return (slots ?? [])
    .map((slot) => {
      const start = slot.time?.trim();
      const end = slot.breakTime?.trim();
      if (start && end) return `${start} ~ ${end}`;
      return start || end || '';
    })
    .filter(Boolean)
    .join(', ');
};

/**
 * 정기 휴무 요일을 '월요일·화요일' 형태로 만든다.
 */
const formatClosedDays = (closedDays: string[] | null | undefined) => {
  return sortDaysOfWeek(closedDays ?? [])
    .map((day) => DAY_OF_WEEK[day as keyof typeof DAY_OF_WEEK] ?? day)
    .join('·');
};

/**
 * 운영시간 섹션. 평일·주말·정기 휴무를 펼침 없이 모두 보여 주고, 값이 없는 줄은 '정보 없음'으로 표시한다.
 * 모든 줄이 비어 있으면 빈 상태 박스를 보여 준다.
 */
const OperationHoursSection = ({ operationTimes, emptyText = DEFAULT_EMPTY_TEXT }: OperationHoursSectionProps) => {
  const rows = (operationTimes ?? []).map((operationTime) => ({
    operationTime,
    weekdayHours: formatDayHours(operationTime.weekday),
    weekendHours: formatDayHours(operationTime.weekend),
    closedDays: formatClosedDays(operationTime.closedDays),
  }));
  const filledRows = rows.filter((row) => row.weekdayHours || row.weekendHours || row.closedDays);

  if (filledRows.length === 0) {
    return (
      <InfoSection icon='Clock' title='운영시간'>
        <div className='bg-bg-50 radius-r2 py-x4 mr-[26px] flex justify-center'>
          <span className='body2-regular text-fill-secondary-500'>{emptyText}</span>
        </div>
      </InfoSection>
    );
  }

  const hasMultipleRows = filledRows.length > 1;

  return (
    <InfoSection icon='Clock' title='운영시간'>
      <div className='gap-x4 flex flex-col'>
        {filledRows.map(({ operationTime, weekdayHours, weekendHours, closedDays }) => (
          <div key={operationTime.serviceTags} className='gap-x2 flex flex-col'>
            {hasMultipleRows && (
              <p className='body2-semibold text-text-primary'>
                {HOURS_SERVICE_TAG_LABEL[operationTime.serviceTags as keyof typeof HOURS_SERVICE_TAG_LABEL] ??
                  SERVICE_TAGS[operationTime.serviceTags as keyof typeof SERVICE_TAGS] ??
                  HOURS_SERVICE_TAG_LABEL.DEFAULT}
              </p>
            )}
            <HoursRow label='평일' value={weekdayHours} />
            <HoursRow label='주말' value={weekendHours} />
            <HoursRow label='정기 휴무' value={closedDays} />
          </div>
        ))}
      </div>
    </InfoSection>
  );
};

export { OperationHoursSection };
