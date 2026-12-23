import { expect, test } from '../fixtures/test';
import { gotoAuthed } from '../helpers/nav';

test.describe('CF-GUARDIAN-ALBUM', () => {
  test('월별 앨범 목록 노출 후 상세 진입', async ({ page }) => {
    await gotoAuthed(page, '/kindergarten/album');
    // stack 페이지 — 바텀내비 없을 수 있음. 세션만 확인
    await expect(page).not.toHaveURL(/\/auth\/login/);

    await expect(page.getByTestId('guardian-album-root')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('guardian-album-month-nav')).toBeVisible();
    await expect(page.getByTestId('guardian-album-month-label')).toBeVisible();

    const empty = page.getByTestId('guardian-album-empty');
    const monthEmpty = page.getByTestId('guardian-album-month-empty');
    const timeline = page.getByTestId('guardian-album-timeline');
    const dayCard = page.getByTestId('guardian-album-day-card').first();
    const prev = page.getByTestId('guardian-album-prev-month');
    const monthLabel = page.getByTestId('guardian-album-month-label');

    // 입학·퇴원 이력만 있는 달에도 타임라인은 표시된다.
    for (let step = 0; ; step += 1) {
      await expect(timeline.or(monthEmpty).or(empty)).toBeVisible({ timeout: 30_000 });
      if (await dayCard.isVisible()) break;

      test.skip(await empty.isVisible(), '등록된 앨범이 없어 상세 진입을 검증할 수 없음');
      test.skip((await prev.getAttribute('data-can-go-prev')) === 'false', '조회 가능한 기간에 앨범 카드가 없음');
      test.skip(step >= 24, '최근 24개월을 탐색했으나 앨범 카드가 없음');

      const before = await monthLabel.innerText();
      await prev.click();
      await expect(monthLabel).not.toHaveText(before);
    }

    await dayCard.click();
    await expect(page.getByTestId('guardian-album-detail')).toBeVisible({ timeout: 15_000 });
    await expect(page).toHaveURL(/\/kindergarten\/album/);
  });
});
