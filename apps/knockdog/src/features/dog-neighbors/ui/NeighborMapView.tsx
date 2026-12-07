import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { Map, Marker } from '@knockdog/react-naver-map';
import { FloatingActionButton } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';

import type { NeighborMap, NeighborPin, Radius } from '../api/neighbors';
import { formatNeighborName } from '../model/presentation';
import { NeighborPhoto } from './NeighborSheet';

interface NeighborMapViewProps {
  data: NeighborMap;
  radius: Radius;
  bottom: number;
  isLoading: boolean;
  onZoomRadiusChange: (radius: Radius) => void;
  onBubble: () => void;
  onReceived: () => void;
  onKnock: (pin: NeighborPin) => void;
}

const getPosition = (pin: NeighborPin) => ({ lat: pin.displayLat, lng: pin.displayLng });

const getRadiusBounds = (center: NeighborMap['center'], radius: number) => {
  const latitude = radius / 111;
  const longitude = latitude / Math.cos((center.lat * Math.PI) / 180);
  return new naver.maps.LatLngBounds(
    new naver.maps.LatLng(center.lat - latitude, center.lng - longitude),
    new naver.maps.LatLng(center.lat + latitude, center.lng + longitude)
  );
};

const groupPins = (map: naver.maps.Map, neighbors: NeighborMap['neighbors']) => {
  type Pin = NeighborMap['neighbors'][number];
  const groups: [Pin, ...Pin[]][] = [];
  const projection = map.getProjection();
  for (const pin of neighbors) {
    const position = projection.fromCoordToOffset(new naver.maps.LatLng(pin.displayLat, pin.displayLng));
    const group = groups.find(([anchor]) => {
      const offset = projection.fromCoordToOffset(new naver.maps.LatLng(anchor.displayLat, anchor.displayLng));
      const isSameLocation =
        Math.abs(anchor.displayLat - pin.displayLat) < 0.00002 &&
        Math.abs(anchor.displayLng - pin.displayLng) < 0.00002;
      return isSameLocation || (Math.abs(offset.x - position.x) < 64 && Math.abs(offset.y - position.y) < 76);
    });
    if (group && map.getZoom() < 19) group.push(pin);
    else groups.push([pin]);
  }
  return groups;
};

interface PinProps {
  pin: NeighborPin;
  isMine?: boolean;
  hasKnocked?: boolean;
  onBubble?: () => void;
  onKnock: () => void;
}

const Pin = ({ pin, isMine, hasKnocked, onBubble, onKnock }: PinProps) => {
  const hasReaction = hasKnocked || (isMine && pin.knockCount > 0);
  const hasPhoto = !!pin.pet.profileImage;
  const pawVariant = hasReaction ? (isMine ? 'received' : 'sent') : !isMine && !pin.bubble ? 'empty' : 'default';
  const hasText = isMine || !!pin.bubble || !hasKnocked;

  return (
    <div className='text-text-primary relative flex flex-col items-center' style={{ fontFamily: 'var(--font-suit)' }}>
      <div className='absolute bottom-full isolate mb-2 drop-shadow-[0_4px_3px_#0000001f]'>
        <div
          className={cn(
            'bg-bg-0 relative z-10 flex h-[30px] items-center gap-1 rounded-[16px] border pr-[5px] pl-[7px]',
            'text-[11px] leading-[18px] font-semibold whitespace-nowrap',
            isMine ? 'border-primitive-orange-400' : 'border-line-200',
            !hasText && 'pl-[5px]'
          )}
        >
          {isMine ? (
            <button
              type='button'
              className={cn('flex items-center gap-0.5', !pin.bubble && 'text-text-secondary')}
              onClick={onBubble}
            >
              {pin.bubble?.content ?? '말풍선을 남겨보세요'}
              {!pin.bubble && (
                <span className='grid size-4 place-items-center'>
                  <Image
                    src='/images/dog-neighbors-bubble-pencil.svg'
                    alt=''
                    width={13.3333}
                    height={13.3333}
                    unoptimized
                  />
                </span>
              )}
            </button>
          ) : (
            (pin.bubble?.content ?? (!hasKnocked && <span className='text-text-secondary'>킁킁을 눌러보세요!</span>))
          )}
          {(!isMine || pin.bubble) && (
            <button
              type='button'
              disabled={hasKnocked}
              aria-label={isMine ? '받은 킁킁' : `${pin.pet.name}에게 킁킁 보내기`}
              onClick={onKnock}
              className={cn(
                'flex items-center gap-0.5 rounded-xl px-1 text-[10px]',
                hasReaction ? 'bg-fill-primary-50 text-text-accent' : 'bg-fill-secondary-100 text-text-tertiary'
              )}
            >
              <span className='flex items-center'>
                <span className='grid size-3 place-items-center'>
                  <Image
                    src={`/images/dog-neighbors-knock-paw-${pawVariant}.svg`}
                    alt=''
                    width={8.5}
                    height={8.3}
                    unoptimized
                  />
                </span>
                <span className='w-[18px] text-center'>킁킁</span>
              </span>
              {hasReaction && pin.knockCount > 0 && (
                <span className={isMine ? undefined : 'font-bold'}>{pin.knockCount}</span>
              )}
            </button>
          )}
        </div>
        <Image
          src={isMine ? '/images/dog-neighbors-bubble-mine.svg' : '/images/dog-neighbors-bubble-neighbor.svg'}
          alt=''
          width={15.5132}
          height={9.50515}
          unoptimized
          className='pointer-events-none absolute -bottom-[6px] left-1/2 -translate-x-1/2 rotate-180'
        />
        <Image
          src='/images/dog-neighbors-bubble-seam.svg'
          alt=''
          width={10.4}
          height={1.5}
          unoptimized
          className='pointer-events-none absolute bottom-0 left-1/2 z-20 -translate-x-1/2'
        />
      </div>
      <div
        className={cn(
          'relative size-11 rounded-[16px] p-0.5',
          isMine
            ? 'bg-primitive-orange-500 shadow-[0_0_10px_7px_rgba(0,136,255,0.21)]'
            : !hasPhoto
              ? 'bg-bg-100'
              : 'bg-bg-0 drop-shadow-[0_4px_3px_#0000001f]'
        )}
      >
        <div
          className={cn(
            'size-10 overflow-hidden rounded-[16px]',
            isMine && 'border-line-accent border',
            !isMine && hasPhoto && 'border-line-100 border'
          )}
        >
          <NeighborPhoto shape='pin' className='bg-bg-0 size-full' src={pin.pet.profileImage} />
        </div>
        {!isMine && hasPhoto && (
          <Image
            src='/images/dog-neighbors-pin-neighbor.svg'
            alt=''
            width={11.5964}
            height={7.48141}
            unoptimized
            className='pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 rotate-180'
          />
        )}
      </div>
      {!isMine && (
        <span className='absolute top-full mt-1 text-xs leading-[15px] font-bold whitespace-nowrap'>
          {formatNeighborName(pin.pet.name)}
        </span>
      )}
    </div>
  );
};

const NeighborMapView = ({
  data,
  radius,
  bottom,
  isLoading,
  onZoomRadiusChange,
  onBubble,
  onReceived,
  onKnock,
}: NeighborMapViewProps) => {
  const [map, setMap] = useState<naver.maps.Map | null>(null);
  const [, setViewport] = useState(0);
  const handleViewportChange = () => setViewport((value) => value + 1);
  const { lat, lng } = data.center;
  const fittedView = useRef<{ radius: Radius; zoom: number } | null>(null);
  const gestureRadius = useRef<Radius | null>(null);

  const handleZoomChange = (zoom: number) => {
    handleViewportChange();
    const fitted = fittedView.current;
    if (!fitted) return;
    const visibleRadius = fitted.radius * 2 ** (fitted.zoom - zoom);
    const nextRadius: Radius = visibleRadius < 1.5 ? 1 : visibleRadius < 2.5 ? 2 : 3;
    if (nextRadius === radius) return;
    gestureRadius.current = nextRadius;
    onZoomRadiusChange(nextRadius);
  };

  useEffect(() => {
    if (!map) return;
    map.setOptions('maxBounds', getRadiusBounds({ lat, lng }, 3));
    if (gestureRadius.current === radius) {
      gestureRadius.current = null;
      return;
    }
    fittedView.current = null;
    map.fitBounds(getRadiusBounds({ lat, lng }, radius), { top: 90, bottom: 64, left: 20, right: 20 });
    fittedView.current = { radius, zoom: map.getZoom() };
  }, [lat, lng, map, radius]);

  const groups = map && !isLoading ? groupPins(map, data.neighbors) : [];
  const handleCenterClick = () => map?.panTo(new naver.maps.LatLng(lat, lng));

  return (
    <div className='absolute inset-x-0 top-0 z-0' style={{ bottom }}>
      <Map
        gl
        center={data.center}
        zoom={14}
        minZoom={12}
        maxZoom={19}
        baseTileOpacity={0.88}
        className='h-full w-full'
        onLoad={setMap}
        onIdle={handleViewportChange}
        onZoomChanged={handleZoomChange}
      >
        <Marker
          position={getPosition(data.myPin)}
          zIndex={100}
          customIcon={{
            align: 'center',
            content: <Pin pin={data.myPin} isMine onBubble={onBubble} onKnock={onReceived} />,
          }}
        />
        {isLoading &&
          data.neighbors.map((pin) => (
            <Marker
              key={pin.neighborId}
              position={getPosition(pin)}
              customIcon={{
                align: 'center',
                content: <span className='bg-fill-secondary-200 block size-11 animate-pulse rounded-2xl' />,
              }}
            />
          ))}
        {groups.map(([pin, ...rest]) => (
          <Marker
            key={pin.neighborId}
            position={getPosition(pin)}
            zIndex={rest.length > 0 ? 110 : 10}
            customIcon={{
              align: 'center',
              content:
                rest.length > 0 ? (
                  <button
                    type='button'
                    aria-label={`멍이웃 ${rest.length + 1}마리 묶음 확대`}
                    className='bg-fill-secondary-800 text-text-primary-inverse body2-bold border-bg-0 grid size-12 place-items-center rounded-full border-[3px] shadow-[0_-4px_16px_#0000001a]'
                    onClick={(event) => {
                      event.stopPropagation();
                      if (!map) return;
                      map.setCenter(new naver.maps.LatLng(pin.displayLat, pin.displayLng));
                      map.setZoom(map.getZoom() + 2);
                    }}
                  >
                    +{rest.length + 1}
                  </button>
                ) : (
                  <Pin pin={pin} hasKnocked={pin.knockedToday} onKnock={() => onKnock(pin)} />
                ),
            }}
          />
        ))}
      </Map>
      <FloatingActionButton
        icon='LocationSearching'
        label='우리 동네로 이동'
        extended={false}
        variant='neutralLight'
        iconClassName='text-fill-secondary-700 [&>circle:first-child]:[r:9.25px] [&>circle:first-child]:[stroke-width:1.5px]'
        className='border-line-200 absolute right-4 bottom-3 h-12 max-w-12 min-w-12 border shadow-[0_2px_6px_#0000001f]'
        onClick={handleCenterClick}
      />
    </div>
  );
};

export { NeighborMapView };
