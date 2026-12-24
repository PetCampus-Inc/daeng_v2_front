import { expect, test } from '../fixtures/test';
import { expectOwnerNav, gotoAuthed } from '../helpers/nav';

test.describe('CF-OWNER-DAILY', () => {
  test('등원 예정이 없으면 빈 화면을 표시하고, 있으면 출석 탭을 전환한다', async ({ page }) => {
    await gotoAuthed(page, '/owner/daily');
    await expectOwnerNav(page);

    await expect(page.getByTestId('owner-daily-root')).toBeVisible();
    const empty = page.getByTestId('owner-daily-no-reservation');
    const checkTab = page.getByTestId('owner-daily-tab-attendance-check');
    await expect(checkTab.or(empty)).toBeVisible({ timeout: 30_000 });
    if (await empty.isVisible()) {
      await expect(checkTab).toBeHidden();
      await expect(page.getByTestId('owner-daily-tab-today-attendance')).toBeHidden();
      return;
    }
    await expect(page.getByTestId('owner-daily-tab-today-attendance')).toBeVisible();
    await expect(checkTab).toHaveAttribute('data-state', 'active');

    await page.getByTestId('owner-daily-tab-today-attendance').click();
    await expect(page.getByTestId('owner-daily-tab-today-attendance')).toHaveAttribute('data-state', 'active');
  });
});
