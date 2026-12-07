import { type ReactNode } from 'react';

import { IconTitle, type IconTitleProps } from './IconTitle';

interface InfoSectionProps extends IconTitleProps {
  children: ReactNode;
}

/**
 * 기본정보 탭의 섹션 한 덩이. 아이콘+타이틀 아래에 아이콘 너비(18px)+간격(8px)만큼 들여 쓴 본문을 둔다.
 */
const InfoSection = ({ icon, title, children }: InfoSectionProps) => {
  return (
    <section className='gap-x3 flex flex-col'>
      <IconTitle icon={icon} title={title} />
      <div className='pl-[26px]'>{children}</div>
    </section>
  );
};

export { InfoSection };
