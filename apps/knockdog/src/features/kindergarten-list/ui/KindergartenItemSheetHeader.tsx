'use client';

import { SaveButton } from '@features/kindergarten-main';
import { cn } from '@knockdog/ui/lib';

/** 상세 스크롤 상단 헤더 높이(px). 탭을 헤더 밑에 고정할 때 같은 값을 쓴다 */
const DETAIL_HEADER_HEIGHT = 66;

interface KindergartenItemSheetHeaderProps {
  title?: string;
  saved: boolean;
  /** 유치원 이름이 화면 밖으로 나갔을 때만 true */
  visible: boolean;
  onSave: () => void;
  onClose: () => void;
}

/**
 * 시트 안 상세(S-02 B) 상단 헤더: 유치원 이름 + 저장 + 닫기
 * 이름이 화면 밖으로 나가면 나타나 상단에 고정되고, 다시 이름이 보이면 사라진다.
 */
function KindergartenItemSheetHeader({ title, saved, visible, onSave, onClose }: KindergartenItemSheetHeaderProps) {
  return (
    <div
      aria-hidden={!visible}
      inert={!visible}
      style={{ height: DETAIL_HEADER_HEIGHT }}
      className={cn(
        'bg-fill-secondary-0 px-x4 gap-x2 absolute inset-x-0 top-0 z-30 flex items-center justify-between transition-opacity duration-150',
        !visible && 'pointer-events-none opacity-0'
      )}
    >
      <h1 className='h2-extrabold text-text-primary min-w-0 flex-1 truncate'>{title}</h1>
      <div className='gap-x3_5 flex shrink-0 items-center'>
        <SaveButton variant='bookmark' appearance='plain' saved={saved} onClick={onSave} />
        <SaveButton variant='close' appearance='plain' onClick={onClose} />
      </div>
    </div>
  );
}

export { KindergartenItemSheetHeader, DETAIL_HEADER_HEIGHT };
