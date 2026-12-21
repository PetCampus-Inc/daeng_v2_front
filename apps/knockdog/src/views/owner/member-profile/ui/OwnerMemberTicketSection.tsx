'use client';

import { ChargeButton, TicketEmptyCard, TicketSectionLink, TicketSummaryCard } from '@knockdog/ui';

import { ownerMemberProfileContent } from '@views/owner/member-profile/config/ownerMemberProfileContent';

import { usePetTicketListQuery } from '@entities/owner-pet-ticket';
import { useDemoDb } from '@widgets/owner-tour';

import { route } from '@shared/constants/route';
import { useStackNavigation } from '@shared/lib/bridge';
import { isDemoModeActive } from '@shared/lib/demo-mode';
import { DelayedLoadingSpinner } from '@shared/ui/loading-spinner';
import { toast } from '@shared/ui/toast';

interface OwnerMemberTicketSectionProps {
  petId: string;
}

function OwnerMemberTicketSection({ petId }: OwnerMemberTicketSectionProps) {
  const { push, pushForResult } = useStackNavigation();
  const { data, isLoading, isLoadingError, isRefetchError } = usePetTicketListQuery(petId);
  const tickets = data?.tickets ?? [];
  const showLoadError = isLoadingError || (!isLoading && data == null);
  const demoChargedTicketId = String(useDemoDb()?.chargedTicketId);

  const handleCharge = async () => {
    try {
      const charged = await pushForResult<boolean>(
        { pathname: route.owner.members.detail.ticketCharge.root.replace('[id]', petId) },
        600_000
      );
      // 체험 중에는 체험 안내 토스트가 대신 뜬다.
      if (!charged || isDemoModeActive()) return;

      toast({
        type: 'success',
        shape: 'rounded',
        position: 'bottom',
        nativeTitle: ownerMemberProfileContent.ticketChargeSuccessToast,
        title: ownerMemberProfileContent.ticketChargeSuccessToast,
      });
    } catch {
      // 충전 화면에서 결과 없이 돌아온 경우
    }
  };

  return (
    <section className='flex flex-col gap-4 px-4 py-4'>
      <div className='flex items-center justify-between px-1'>
        <TicketSectionLink
          onClick={() => {
            push({ pathname: route.owner.members.detail.tickets.root.replace('[id]', petId) }).catch(() => undefined);
          }}
        />
        <ChargeButton
          data-tour='charge-button'
          data-demo-allowed
          onClick={() => {
            handleCharge().catch(() => undefined);
          }}
        />
      </div>
      {isLoading ? (
        <DelayedLoadingSpinner isLoading layout='content' className='py-6' />
      ) : showLoadError ? (
        <p className='body2-regular text-text-secondary'>{ownerMemberProfileContent.ticketLoadErrorText}</p>
      ) : (
        <>
          {isRefetchError ? (
            <p className='body2-regular text-text-secondary'>{ownerMemberProfileContent.ticketLoadErrorText}</p>
          ) : null}
          {tickets.length === 0 ? (
            <div data-demo-allowed>
              <TicketEmptyCard
                onAction={() => {
                  handleCharge().catch(() => undefined);
                }}
              />
            </div>
          ) : (
            // 체험에서는 방금 충전한 이용권만 열린다. 카드는 버튼이 아니라서, 막을 때도 표시를 달아야 한다.
            tickets.map((ticket) => (
              <div
                key={ticket.id}
                data-tour-ticket={ticket.id}
                data-demo-allowed={ticket.id === demoChargedTicketId ? '' : undefined}
                data-demo-blocked={ticket.id === demoChargedTicketId ? undefined : ''}
                className='rounded-2xl'
              >
                <TicketSummaryCard
                  title={ticket.name}
                  status={ticket.status}
                  remainingCount={ticket.remainingCount}
                  totalCount={ticket.totalCount}
                  period={ticket.period}
                  remainingDays={ticket.remainingDays ?? undefined}
                  className='cursor-pointer'
                  onClick={() => {
                    const pathname = route.owner.members.detail.tickets.detail.root
                      .replace('[id]', petId)
                      .replace('[ticketId]', ticket.id);
                    push({ pathname }).catch(() => undefined);
                  }}
                />
              </div>
            ))
          )}
        </>
      )}
    </section>
  );
}

export { OwnerMemberTicketSection };
