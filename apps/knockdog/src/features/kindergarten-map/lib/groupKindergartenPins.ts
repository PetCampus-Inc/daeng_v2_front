import type { KindergartenListItem } from '@entities/kindergarten';

const FLOOR_OR_UNIT = String.raw`(?:(?:지하\s*|지상\s*|[Bb])?\d+\s*층|\d+\s*호)`;
const FLOOR_OR_UNIT_SUFFIX = new RegExp(
  String.raw`[\s,]+(?:${FLOOR_OR_UNIT}(?:[\s,]*${FLOOR_OR_UNIT})*|\(\s*${FLOOR_OR_UNIT}(?:[\s,]*${FLOOR_OR_UNIT})*\s*\))$`,
  'u'
);

interface KindergartenPinGroup {
  key: string;
  items: KindergartenListItem[];
  anchor: KindergartenListItem;
}

/** 도로명 주소 끝의 층·호수를 빼서 같은 건물을 가리키는 주소로 만든다. */
function getBuildingAddress(roadAddress: string | undefined) {
  let address = roadAddress?.trim().replace(/\s+/gu, ' ') ?? '';
  while (FLOOR_OR_UNIT_SUFFIX.test(address)) {
    address = address.replace(FLOOR_OR_UNIT_SUFFIX, '');
  }
  return address;
}

/** 유치원·데이케어를 같은 건물 주소끼리 묶어 핀 그룹 목록으로 만든다. */
function groupKindergartenPins(list: KindergartenListItem[], exact: KindergartenListItem | null): KindergartenPinGroup[] {
  const byId = new Map(list.map((item) => [item.id, item]));
  if (exact) byId.set(exact.id, exact);

  const groups = new Map<string, KindergartenListItem[]>();
  for (const item of byId.values()) {
    if (!Number.isFinite(item.coords?.lat) || !Number.isFinite(item.coords?.lng)) continue;
    const categories = item.ctg.split(' ・ ');
    if (!categories.includes('유치원') && !categories.includes('데이케어')) continue;

    const address = getBuildingAddress(item.roadAddress);
    const key = address ? `address:${address}` : `item:${item.id}`;
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }

  return Array.from(groups, ([key, items]) => ({
    key,
    items,
    anchor: items.reduce((first, item) => item.id < first.id ? item : first),
  }));
}

export { groupKindergartenPins, type KindergartenPinGroup };
