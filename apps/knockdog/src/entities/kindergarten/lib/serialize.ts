import { BoundsSnapshot } from '@features/kindergarten-map/lib/searchMachine';
import type { FilterOption } from '../config/filter-options';
import { isValidBounds, isValidBoundsSnapshot } from './is';
import { isValidCoord, serializeCoords } from '@shared/lib';
import type { Bounds, Coord } from '@shared/types';

export interface KindergartenSearchCriteria {
  refPoint?: Coord | null;
  bounds?: Bounds | null;
  distance?: number;
  query?: string;
  region?: string;
  filters?: FilterOption[];
}

export function serializeSearchCriteria(criteria: KindergartenSearchCriteria): Record<string, string> {
  const refPoint = isValidCoord(criteria.refPoint) ? serializeCoords(criteria.refPoint) : undefined;
  const bounds = serializeBounds(criteria.bounds);
  const filters = serializeFilters(criteria.filters);
  const query = criteria.query?.trim();
  const region = criteria.region?.trim();
  return {
    ...(refPoint && { refPoint }),
    ...(bounds && { bounds }),
    ...(filters && { filters }),
    ...(query && { query }),
    ...(region && { region }),
    ...(criteria.distance != null && { distance: String(criteria.distance) }),
  };
}

/**
 * 지도 경계 객체를 문자열로 직렬화합니다.
 * @returns sw.lng,sw.lat,ne.lng,ne.lat
 */
export function serializeBounds(bounds?: Bounds | null): string | undefined {
  if (!isValidBounds(bounds)) return undefined;
  return `${bounds.sw.lng},${bounds.sw.lat},${bounds.ne.lng},${bounds.ne.lat}`;
}

export function serializeBoundSnapshot(bounds?: BoundsSnapshot | null): string | undefined {
  if (!isValidBoundsSnapshot(bounds)) return undefined;
  return `${bounds.swLng},${bounds.swLat},${bounds.neLng},${bounds.neLat}`;
}

/**
 * 필터 옵션을 문자열로 직렬화합니다.
 * @returns filter1,filter2,filter3
 */
export function serializeFilters(filters?: FilterOption[]): string | undefined {
  if (!filters || filters.length === 0) return undefined;
  return filters.join(',');
}
