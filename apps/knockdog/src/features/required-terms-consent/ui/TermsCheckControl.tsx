import { Icon } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';

interface TermsCheckControlProps {
  checked: boolean;
}

function TermsCheckControl({ checked }: TermsCheckControlProps) {
  return (
    <span className='flex shrink-0 items-center justify-center p-[3px]' aria-hidden>
      <span
        className={cn(
          'flex size-[18px] items-center justify-center rounded-[4px] border',
          checked ? 'border-fill-primary-500 bg-fill-primary-500' : 'border-line-400 bg-bg-0'
        )}
      >
        {checked ? <Icon icon='Check' className='size-3.5 text-white' /> : null}
      </span>
    </span>
  );
}

export { TermsCheckControl };
