import { describe, expect, it } from 'vitest';

import { isVersionOutdated } from './versionCompare';

describe('isVersionOutdated', () => {
  it('낮은 버전은 true', () => expect(isVersionOutdated('4.0.0', '4.1.0')).toBe(true));
  it('같은 버전은 false', () => expect(isVersionOutdated('4.1.0', '4.1.0')).toBe(false));
  it('숫자로 비교한다', () => expect(isVersionOutdated('4.10.0', '4.9.0')).toBe(false));
  it('v 접두사와 0 패딩을 정규화한다', () => expect(isVersionOutdated('v1.0.000', '1.0.1')).toBe(true));
});
