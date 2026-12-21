/**
 * Figma v4/ico_info(18px, 선 1.75px, neutral-400). 같은 모양의 LegacyMemoBanner 안 아이콘은 20px·주황색이라 크기와 색이 달라 따로 그린다.
 */
function LegacyMemoNoticeIcon() {
  return (
    <svg className='text-primitive-neutral-400 size-[18px] shrink-0' viewBox='0 0 18 18' fill='none' aria-hidden='true'>
      <path
        d='M16.5 9C16.5 13.1421 13.1421 16.5 9 16.5C4.85786 16.5 1.5 13.1421 1.5 9C1.5 4.85786 4.85786 1.5 9 1.5C13.1421 1.5 16.5 4.85786 16.5 9Z'
        stroke='currentColor'
        strokeWidth='1.75'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
      <path d='M9 12V9' stroke='currentColor' strokeWidth='1.75' strokeLinecap='round' strokeLinejoin='round' />
      <path d='M9 6H9.0075' stroke='currentColor' strokeWidth='1.75' strokeLinecap='round' strokeLinejoin='round' />
    </svg>
  );
}

/**
 * 개편 전 자유메모 아래에 두는 안내 문구 (Figma S-09 legacy_memo_info)
 */
function LegacyMemoNotice() {
  return (
    <div className='py-x3'>
      <div className='bg-bg-50 radius-r2 gap-x2 py-x4 pr-x4 pl-x3 flex items-center'>
        <LegacyMemoNoticeIcon />
        <p className='body2-semibold text-text-secondary'>새롭게 바뀐 메모를 쓰려면 이전 메모는 삭제해야 해요.</p>
      </div>
    </div>
  );
}

export { LegacyMemoNotice };
