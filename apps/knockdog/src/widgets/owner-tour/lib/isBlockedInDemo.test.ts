// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import { isBlockedInDemo } from './isBlockedInDemo';

/** `id="target"`인 요소를 눌렀을 때 막히는지 */
const isBlocked = (html: string) => {
  document.body.innerHTML = html;
  return isBlockedInDemo(document.getElementById('target') as Element);
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('체험 중 막는 버튼', () => {
  it('표시가 없는 버튼·탭·링크는 막고, 버튼이 아닌 곳은 그대로 둔다', () => {
    expect(isBlocked('<button><span id="target">알림</span></button>')).toBe(true);
    expect(isBlocked('<div role="tab" id="target">보호자</div>')).toBe(true);
    expect(isBlocked('<a href="/mypage" id="target">마이</a>')).toBe(true);
    expect(isBlocked('<p id="target">글</p>')).toBe(false);
    expect(isBlocked('<textarea id="target"></textarea>')).toBe(false);
  });

  it('되는 곳 안의 버튼은 동작하고, 그 안에서 막은 것은 다시 막는다', () => {
    expect(isBlocked('<div data-demo-allowed><button id="target">보내기</button></div>')).toBe(false);
    expect(isBlocked('<div data-demo-allowed><button data-demo-blocked id="target">수정</button></div>')).toBe(true);
    expect(isBlocked('<button data-header-back id="target">뒤로</button>')).toBe(false);
  });

  it('모달·시트·토스트 안의 버튼은 동작한다', () => {
    expect(isBlocked('<div role="alertdialog"><button id="target">거절하기</button></div>')).toBe(false);
    expect(isBlocked('<ol><li data-swipe-direction="right"><button id="target">다음</button></li></ol>')).toBe(false);
  });

  it('원생 승인 완료 모달은 [이용권 충전하기]만 된다', () => {
    const modal = (target: 'close' | 'charge') =>
      `<div role="alertdialog"><button ${target === 'close' ? 'id="target"' : ''}>닫기</button><button ${target === 'charge' ? 'id="target"' : ''}>이용권 충전하기</button></div>`;

    expect(isBlocked(modal('close'))).toBe(true);
    expect(isBlocked(modal('charge'))).toBe(false);
  });
});
