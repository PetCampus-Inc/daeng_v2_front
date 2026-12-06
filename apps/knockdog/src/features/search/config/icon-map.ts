import type { IconType } from '@knockdog/ui';
import { OPERATING_HOUR_FILTER_ICONS, type FilterItemCode } from '@entities/kindergarten';

export const FILTER_ICON_MAP: Record<FilterItemCode, IconType> = {
  OPEN_NOW: 'Time',
  ...OPERATING_HOUR_FILTER_ICONS,
  ALL_BREEDS: 'Alldogs',
  SMALL_DOG_ONLY: 'Smalldog',
  MEDIUM_LARGE_DOG_ONLY: 'Largedog',

  DAYCARE: 'Daycare',
  HOTEL: 'Hotel',
  STAY_24H: 'Time',
  SPLIT_CLASS: 'Babydelivery',
  TEMPERAMENT: 'Personalitycheck',
  BATH_SERVICE: 'Bath',
  WALK: 'Walk',
  TRAINING: 'Training',
  GROOMING: 'Salon',
  REHABILITATION: 'Rehabilitation',

  NON_SLIP: 'Floor',
  CCTV: 'Cctv',
  PLAYGROUND: 'Playground',
  ROOFTOP_TERRACE: 'Rooftop',
  TRAINING_GROUND_YARD: 'Field',

  PICKDROP: 'PickdropLine',
  DIARY: 'Noticebook',
  DOG_CAFE: 'Toyshop',
  DOG_SHOP: 'Cafe',
  PARKING: 'Parking',
  VALET: 'Valet',
} as const;
