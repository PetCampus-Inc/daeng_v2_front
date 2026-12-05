import useEmblaCarousel from 'embla-carousel-react';
import { Icon } from '@knockdog/ui';

interface BannerImageSliderProps {
  name: string;
  slides?: string[];
  onClick: () => void;
}

const BannerImageSlider = ({ name, slides, onClick }: BannerImageSliderProps) => {
  const [emblaRef] = useEmblaCarousel({ loop: true });

  return (
    <div
      ref={emblaRef}
      onClick={onClick}
      className='radius-r3 bg-fill-secondary-50 relative z-10 flex size-[100px] shrink-0 cursor-pointer items-center overflow-hidden'
    >
      {slides?.length ? (
        <div className='flex w-full'>
          {slides.map((item) => (
            <img
              key={item}
              src={`${process.env.NEXT_PUBLIC_IMAGE_BASE_URL}${item}`}
              alt={name}
              className='size-[100px] shrink-0 object-cover'
              loading='lazy'
              decoding='async'
              draggable={false}
              referrerPolicy='no-referrer'
            />
          ))}
        </div>
      ) : (
        <Icon icon='Kindergarten' className='text-text-caption mx-auto size-10' />
      )}
    </div>
  );
};

export { BannerImageSlider };
