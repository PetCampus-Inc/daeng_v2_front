import type { ReactNode } from 'react';

function Title({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <h2
      className={`text-primitive-neutral-800 flex min-h-[50px] items-center py-4 text-lg leading-[18px] font-bold tracking-[-0.216px] [font-family:Pretendard,var(--font-suit),sans-serif] ${className}`}
    >
      {children}
    </h2>
  );
}

export { Title };
