import { describe, expect, it } from 'vitest';

import { isLegacyMemo } from './isLegacyMemo';

const PHOTO = { key: 'memo/photo.jpg', url: 'https://example.com/photo.jpg' };

describe('isLegacyMemo', () => {
  it('본문이 100자이고 사진이 없으면 레거시가 아니다', () => {
    expect(isLegacyMemo({ content: 'a'.repeat(100), photos: [] })).toBe(false);
  });

  it('본문이 101자이면 레거시다', () => {
    expect(isLegacyMemo({ content: 'a'.repeat(101), photos: [] })).toBe(true);
  });

  it('본문이 짧아도 사진이 1장 있으면 레거시다', () => {
    expect(isLegacyMemo({ content: '짧은 메모', photos: [PHOTO] })).toBe(true);
  });

  it('사진이 0장이고 본문이 짧으면 레거시가 아니다', () => {
    expect(isLegacyMemo({ content: '짧은 메모', photos: [] })).toBe(false);
  });

  it('글자 수는 이모지를 한 글자로 센다', () => {
    expect(isLegacyMemo({ content: '😀'.repeat(100), photos: [] })).toBe(false);
    expect(isLegacyMemo({ content: '😀'.repeat(101), photos: [] })).toBe(true);
  });
});
