'use client';

import { useOpenNaverMap } from '../lib/useOpenNaverMap';
import { InfoSection } from './InfoSection';
import { type Coord } from '@entities/kindergarten';
import { useClipboardCopy } from '@shared/lib/device';
import { toast } from '@shared/ui/toast';

interface LocationSectionProps {
  address: string;
  coord?: Coord | null;
  /** 지도 앱 검색·길찾기에 넘기는 장소 이름 */
  name?: string;
}

/**
 * 위치 섹션. 주소를 누르면 네이버 지도(앱 → 앱이 없으면 웹)로 이동하고, 복사 버튼은 주소를 클립보드에 복사한다.
 */
const LocationSection = ({ address, coord, name }: LocationSectionProps) => {
  const copy = useClipboardCopy();
  const openNaverMap = useOpenNaverMap();

  const handleAddressClick = () => {
    openNaverMap({ address, coord, name: name ?? address });
  };

  const handleCopyClick = async () => {
    if (!address) return;

    const isCopied = await copy(address);
    if (!isCopied) return;

    toast({
      type: 'success',
      shape: 'rounded',
      position: 'bottom',
      title: '주소가 클립보드에 복사됐어요',
    });
  };

  return (
    <InfoSection icon='Location' title='위치'>
      <div className='gap-x2 flex flex-col'>
        <div className='gap-x3 flex items-center'>
          <button type='button' onClick={handleAddressClick} className='label-medium text-text-primary min-w-0 text-left'>
            {address}
          </button>
          <button
            type='button'
            onClick={handleCopyClick}
            aria-label='주소 복사'
            className='radius-r2 caption1-regular text-text-accent px-x2_5 shrink-0 py-[5px]'
          >
            복사
          </button>
        </div>
        <p className='caption1-regular text-text-tertiary'>주소를 누르면 지도 앱으로 이동해요</p>
      </div>
    </InfoSection>
  );
};

export { LocationSection };
