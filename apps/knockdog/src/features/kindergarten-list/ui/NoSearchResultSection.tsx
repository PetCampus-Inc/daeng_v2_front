import { ActionButton } from '@knockdog/ui';
import { EXTERNAL_LINKS } from '@shared/constants';
import { useOpenExternalLink } from '@shared/lib/bridge';
import Image from 'next/image';

export function NoSearchResultSection({ mapArea = false, filtered = false, searchResult = false }: { mapArea?: boolean; filtered?: boolean; searchResult?: boolean }) {
  const openExternalLink = useOpenExternalLink();

  const handleInformClick = () => {
    openExternalLink(EXTERNAL_LINKS.INFORM);
  };

  if (mapArea || filtered) {
    return (
      <div className='px-x5 flex min-h-[266px] flex-1 flex-col items-center justify-center gap-x1 py-2 text-center'>
        <div className='relative size-[190px] shrink-0' aria-hidden='true'>
          <img src='/images/nearby-no-results.svg' alt='' className='absolute -left-[10.45px] top-[13px] max-w-none' />
        </div>
        <p className='h3-extrabold text-text-primary'>{filtered ? '조건에 맞는 유치원이 없어요' : '이 주변에 유치원이 없어요'}</p>
        <p className='body1-regular text-text-tertiary'>
          {filtered ? '필터 조건을 변경해 다시 찾아보세요.' : '지도를 이동하거나 확대 범위를 조절해 보세요.'}
        </p>
      </div>
    );
  }

  return (
    <div className='flex min-h-[340px] w-full flex-1 items-center'>
      <div className='px-x4 py-x8 flex w-full flex-col items-center justify-center'>
        <Image src='/images/img_no_result.png' alt='검색 결과 없음 이미지' width={190} height={190} />
        <div className='mt-1 mb-5 text-center'>
          <p className='text-text-primary h3-extrabold pb-x1'>검색 결과가 없어요</p>
          <p className='text-text-tertiary body1-regular'>
            똑독에 등록되지 않은 업체인가요? <br />
            우리 동네 강아지 유치원을 제보해 주세요!
          </p>
        </div>

        <ActionButton variant={searchResult ? 'primaryFill' : 'secondaryFill'} size='medium' className='w-auto min-w-[174px]' onClick={handleInformClick}>
          {searchResult ? '유치원 제보하기' : '강아지 유치원 제보하기'}
        </ActionButton>
      </div>
    </div>
  );
}
