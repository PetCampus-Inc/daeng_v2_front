import { Icon } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';
import { useRef, useEffect, useState, useCallback } from 'react';
import { ServiceBadge } from './ServiceBadge';
import { PICKUP, SERVICE_TAGS } from '../config/enum';

interface ServiceBadgesTruncatedProps {
  serviceTags: (keyof typeof SERVICE_TAGS)[];
  pickupType: keyof typeof PICKUP;
  compact?: boolean;
}

function ServiceBadgesTruncated({ serviceTags, pickupType, compact = false }: ServiceBadgesTruncatedProps) {
  const allBadges = [];

  if (!!pickupType && pickupType !== 'NONE') {
    allBadges.push(
      <ServiceBadge key={`pickup-${pickupType}`} variant={compact ? 'muted' : 'solid'}>
        {!compact && <Icon icon={pickupType === 'FREE_PICKUP' ? 'PickupFree' : 'PickupPaid'} className='size-x4' />}
        {PICKUP[pickupType]}
      </ServiceBadge>
    );
  }

  serviceTags
    .filter((tag) => SERVICE_TAGS[tag])
    .forEach((tag) => {
      allBadges.push(
        <ServiceBadge key={`service-${tag}`} variant={compact ? 'muted' : 'outline'}>
          {SERVICE_TAGS[tag]}
        </ServiceBadge>
      );
    });

  return <BadgeGroup compact={compact}>{allBadges}</BadgeGroup>;
}

interface BadgeGroupProps {
  children: React.ReactNode[];
  compact: boolean;
}

// Reference: https://primer.style/product/components/label-group/#truncated
function BadgeGroup({ children, compact }: BadgeGroupProps) {
  const visibleBadges = compact ? children.slice(0, 2) : children;
  const containerRef = useRef<HTMLUListElement>(null);
  const [visibilityMap, setVisibilityMap] = useState<Record<string, boolean>>({});
  const [buttonClientRect, setButtonClientRect] = useState<DOMRect>({
    width: 0,
    right: 0,
    height: 0,
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    bottom: 0,
    toJSON: () => undefined,
  });

  const moreButtonRef: React.RefCallback<HTMLButtonElement> = useCallback(
    (node) => {
      if (node !== null) {
        const nodeClientRect = node.getBoundingClientRect();

        if (nodeClientRect.width !== buttonClientRect.width || nodeClientRect.right !== buttonClientRect.right) {
          setButtonClientRect(nodeClientRect);
        }

        // @ts-expect-error you can set `.current` on ref objects or ref callbacks in React
        moreButtonRef.current = node;
      }
    },
    [buttonClientRect]
  );

  const hiddenItemIds = Object.keys(visibilityMap).filter((key) => Number(key) < visibleBadges.length && !visibilityMap[key]);
  const hiddenCount = children.length - visibleBadges.length + hiddenItemIds.length;

  useEffect(() => {
    if (!containerRef.current || !children || children.length === 0) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries: IntersectionObserverEntry[]) => {
        const updatedEntries: Record<string, boolean> = {};

        for (const entry of entries) {
          // Checks which children are intersecting the root container
          const targetId = entry.target.getAttribute('data-index');
          if (targetId) {
            updatedEntries[targetId] = entry.isIntersecting;
          }
        }

        // Updates the visibility map based on the intersection results.
        setVisibilityMap((prev) => ({
          ...prev,
          ...updatedEntries,
        }));
      },
      {
        root: containerRef.current,
        rootMargin: `0px -${buttonClientRect.width}px 0px 0px`,
        threshold: 0.999,
      }
    );

    // Start observing each badge element
    for (const item of containerRef.current?.children || []) {
      if (item.getAttribute('data-index')) {
        observer.observe(item);
      }
    }

    return () => observer.disconnect();
  }, [buttonClientRect, children]);

  if (!children || children.length === 0) return null;

  return (
    <ul ref={containerRef} className='gap-x1 flex flex-nowrap items-center overflow-hidden'>
      {visibleBadges.map((child, index) => (
        <li
          key={index}
          data-index={index}
          className={cn(
            'flex shrink-0 items-center',
            hiddenItemIds.includes(index.toString()) && 'pointer-events-none invisible order-last'
          )}
        >
          {child}
        </li>
      ))}

      {/* 외+n 표시 */}
      {hiddenCount > 0 && (
        <span ref={moreButtonRef} className='caption1-semibold text-text-secondary shrink-0'>
          {compact ? '+' : '외+'}{hiddenCount}
        </span>
      )}
    </ul>
  );
}

export { ServiceBadgesTruncated };
