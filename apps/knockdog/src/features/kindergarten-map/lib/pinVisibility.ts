import { formatMapPinName } from './formatMapPinName';
import type { KindergartenListItem } from '@entities/kindergarten';

const PIN_PRIORITY = {
  selected: 0,
  connected: 1,
  saved: 2,
  verified: 3,
  default: 4,
} as const;

type PinState = keyof typeof PIN_PRIORITY;

/** 유치원의 선택·연결·저장·인증 여부로 핀 상태를 정한다. */
function getPinState(item: KindergartenListItem, selectedId: string | null): PinState {
  if (item.id === selectedId) return 'selected';
  if (item.attending) return 'connected';
  if (item.bookmarked || item.memo) return 'saved';
  if (item.verified) return 'verified';
  return 'default';
}

/** 흰 테두리(2px)가 원 바깥에 붙는 Figma 기준이라, 원 크기에 테두리 양쪽 4px를 더한 전체 크기다. */
const PIN_LAYOUTS = {
  dot: { width: 12, height: 12, align: 'center' },
  numbered: { width: 30, height: 30, align: 'center' },
  selected: { width: 31, height: 41, align: 'bottom-center' },
  connected: { width: 22, height: 22, align: 'center' },
  verified: { width: 22, height: 22, align: 'center' },
  saved: { width: 22, height: 22, align: 'center' },
  default: { width: 22, height: 22, align: 'center' },
} as const;

type PinAppearance = keyof typeof PIN_LAYOUTS;

/** 핀 상태·같은 건물 여부·축소 여부로 화면에 그릴 핀 모양을 정한다. */
function getPinAppearance(state: PinState, isGroup: boolean, isZoomedOut: boolean): PinAppearance {
  if (isGroup) return isZoomedOut ? 'dot' : 'numbered';
  if (isZoomedOut && (state === 'default' || state === 'verified')) return 'dot';
  return state;
}

type LabeledPin = Exclude<PinAppearance, 'dot' | 'numbered'>;

/** 핀 이름의 간격·글자 크기·굵기·줄 높이를 돌려준다. */
function getPinLabelStyle(appearance: LabeledPin) {
  const selected = appearance === 'selected';
  return {
    // Figma 간격 3px는 원 아래부터 잰 값이라, 테두리(2px)를 포함한 핀은 1px만 띄운다.
    marginTop: selected ? 3 : 1,
    fontSize: selected ? 13 : 12,
    fontWeight: selected ? 800 : 700,
    lineHeight: 1.25,
  };
}

interface ScreenBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** 핀 아이콘과 이름이 화면에서 차지하는 사각형 영역을 계산한다. */
function getPinFootprint(
  appearance: PinAppearance,
  { x, y }: { x: number; y: number },
  title: string,
  measureContext: CanvasRenderingContext2D | null,
  fontFamily: string
): ScreenBox[] {
  const { width, height, align } = PIN_LAYOUTS[appearance];
  const top = align === 'bottom-center' ? y - height : y - height / 2;
  const bottom = top + height;
  const icon = { left: x - width / 2, right: x + width / 2, top, bottom };
  if (!measureContext || appearance === 'dot' || appearance === 'numbered') return [icon];

  const lines = formatMapPinName(title).split('\n');
  const { marginTop, fontSize, fontWeight, lineHeight } = getPinLabelStyle(appearance);
  measureContext.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
  const labelWidth = Math.ceil(Math.max(...lines.map((line) => measureContext.measureText(line).width)));
  const labelTop = bottom + marginTop;

  return [
    icon,
    {
      left: x - labelWidth / 2,
      right: x + labelWidth / 2,
      top: labelTop,
      bottom: labelTop + lines.length * fontSize * lineHeight,
    },
  ];
}

interface ScreenPin {
  key: string;
  state: PinState;
  footprint: ScreenBox[];
}

/** 우선순위가 높은 핀부터 놓고, 앞서 놓인 핀과 겹치는 핀은 뺀다. */
function getVisiblePins<T extends ScreenPin>(pins: T[]) {
  const ordered = [...pins].sort(
    (first, second) => PIN_PRIORITY[first.state] - PIN_PRIORITY[second.state] || first.key.localeCompare(second.key)
  );
  const visible: T[] = [];

  for (const pin of ordered) {
    const overlaps = visible.some(({ footprint }) =>
      pin.footprint.some((box) =>
        footprint.some(
          (other) =>
            box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top
        )
      )
    );
    if (!overlaps) visible.push(pin);
  }

  return visible;
}

export {
  getPinAppearance,
  getPinFootprint,
  getPinLabelStyle,
  getPinState,
  getVisiblePins,
  PIN_LAYOUTS,
  PIN_PRIORITY,
  type PinAppearance,
};
