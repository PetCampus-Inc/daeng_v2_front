interface DiaryWalkMissionCardProps {
  mission: readonly [string, string];
  onRemove?: () => void;
}

const DiaryWalkMissionCard = ({ mission, onRemove }: DiaryWalkMissionCardProps) => (
  <section className='flex flex-col gap-2'>
    <h2 className='body2-bold text-text-primary'>오늘의 산책 미션</h2>
    <div className='border-line-200 bg-bg-0 relative flex flex-col items-center gap-2 rounded-2xl border p-5 text-center'>
      <span className='caption1-semibold bg-info-light text-info inline-flex h-6 items-center rounded-lg px-2 leading-[18px]'>
        미션 완료
      </span>
      <div className='flex flex-col gap-1'>
        <p className='h2-extrabold text-text-primary'>{mission[0]}</p>
        <p className='body2-regular text-text-secondary'>{mission[1]}</p>
      </div>
      {onRemove && (
        <button
          type='button'
          aria-label='산책 미션 제외'
          className='absolute top-[5px] right-[7px] grid size-8 cursor-pointer place-items-center'
          onClick={onRemove}
        >
          <img src='/images/walk-mission-remove.svg' alt='' />
        </button>
      )}
    </div>
  </section>
);

export { DiaryWalkMissionCard };
