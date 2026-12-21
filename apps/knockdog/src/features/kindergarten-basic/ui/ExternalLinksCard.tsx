'use client';

import { isValidExternalLinkUrl, toExternalLinkHref } from '../lib/externalLinkUrl';
import { InfoSection } from './InfoSection';
import { useOpenExternalLink } from '@shared/lib/bridge';

interface ExternalLinksCardProps {
  homepageUrl?: string | null;
  instagramUrl?: string | null;
  youtubeUrl?: string | null;
  blogUrl?: string | null;
}

interface ChannelConfig {
  id: 'homepage' | 'instagram' | 'youtube' | 'blog';
  label: string;
  url: string;
}

/**
 * 웹사이트·SNS 섹션. 등록된(유효한) 링크만 칩으로 보여 주고, 하나도 없으면 섹션을 숨긴다.
 * 칩을 누르면 기존처럼 openExternalLink로 연다.
 */
const ExternalLinksCard = ({ homepageUrl, instagramUrl, youtubeUrl, blogUrl }: ExternalLinksCardProps) => {
  const openExternalLink = useOpenExternalLink();

  const channelCandidates: ChannelConfig[] = [
    { id: 'homepage', label: '홈페이지', url: homepageUrl ?? '' },
    { id: 'instagram', label: '인스타그램', url: instagramUrl ?? '' },
    { id: 'youtube', label: '유튜브', url: youtubeUrl ?? '' },
    { id: 'blog', label: '블로그', url: blogUrl ?? '' },
  ];
  const channels = channelCandidates.filter((channel) => isValidExternalLinkUrl(channel.url));

  if (channels.length === 0) return null;

  return (
    <InfoSection icon='Url' title='웹사이트·SNS'>
      <div className='gap-x1_5 flex flex-wrap'>
        {channels.map((channel) => {
          const href = toExternalLinkHref(channel.url);
          if (!href) return null;

          return (
            <button
              key={channel.id}
              type='button'
              onClick={() => openExternalLink(href)}
              className='bg-fill-secondary-0 border-line-200 radius-full body2-semibold text-text-secondary px-x3 py-x2 inline-flex items-center border-[1.4px] border-solid whitespace-nowrap'
            >
              {channel.label}
            </button>
          );
        })}
      </div>
    </InfoSection>
  );
};

export { ExternalLinksCard };
