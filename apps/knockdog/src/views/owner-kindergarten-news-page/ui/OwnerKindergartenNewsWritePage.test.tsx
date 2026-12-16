// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { OverlayProvider } from 'overlay-kit';
import { afterEach, expect, test, vi } from 'vitest';

import { ownerKindergartenNewsContent } from '../config/ownerKindergartenNewsContent';
import { OwnerKindergartenNewsComposer } from './OwnerKindergartenNewsWritePage';

const { pickImage } = vi.hoisted(() => ({ pickImage: vi.fn() }));

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock('@entities/owner-home', () => ({
  useOwnerHomeQuery: () => ({ data: { school: { schoolId: '1' } }, isPending: false }),
}));
vi.mock('@entities/user', () => ({ useUserStore: () => '1' }));
vi.mock('@entities/school-news', () => ({
  parseSchoolId: (value?: string) => (value ? Number(value) : null),
  useSchoolNewsInfiniteQuery: () => ({ data: { pages: [{ items: [{}] }] } }),
  useSchoolNewsDetailQuery: () => ({
    data: { title: '기존 소식 제목', body: '기존 소식 본문', images: [], isAnnouncement: false },
  }),
  useSchoolNewsDraftQuery: () => ({
    data: {
      title: '저장한 제목',
      body: '저장한 본문',
      images: [],
      isAnnouncement: true,
      notifyGuardiansOnUpload: false,
    },
    isLoading: false,
  }),
}));
vi.mock('@shared/lib/bridge', () => ({
  useStackNavigation: () => ({ back: vi.fn(), replace: vi.fn() }),
  useNativeBackHandler: vi.fn(),
  getCurrentTxId: () => null,
  useNavigationResult: () => ({ send: vi.fn() }),
  openConfirmDialog: async () => ({ status: 'unavailable' }),
}));
vi.mock('./OwnerKindergartenNewsWriteSettingsSheet', () => ({
  OwnerKindergartenNewsWriteSettingsSheet: ({ isOpen }: { isOpen: boolean }) =>
    isOpen ? <div role='dialog' /> : null,
}));
vi.mock('@shared/lib/media', () => ({ useImagePicker: () => ({ pickImage }) }));
vi.mock('@widgets/Header', () => {
  const Header = ({ children }: { children: React.ReactNode }) => <header>{children}</header>;
  return { Header: Object.assign(Header, { LeftSection: Header, RightSection: Header, Title: Header, BackButton: () => null }) };
});

afterEach(cleanup);

const renderComposer = (mode: 'write' | 'edit' = 'write') => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <OverlayProvider>
        <OwnerKindergartenNewsComposer mode={mode} newsId={mode === 'edit' ? '5' : undefined} />
      </OverlayProvider>
    </QueryClientProvider>
  );
};

test.each([
  ['이어 쓰기', '저장한 제목', '저장한 본문'],
  ['새로 쓰기', '', ''],
])('%s 선택에 따라 작성 화면을 채운다', async (label, title, body) => {
  renderComposer();
  const dialog = await screen.findByRole('alertdialog');
  await userEvent.click(within(dialog).getByRole('button', { name: label }));

  expect((screen.getByRole('textbox', { name: '제목' }) as HTMLInputElement).value).toBe(title);
  expect((screen.getByRole('textbox', { name: ownerKindergartenNewsContent.write.bodyPlaceholder }) as HTMLTextAreaElement).value).toBe(body);
});

test('본문 입력 중 설정 버튼을 누르면 입력 포커스를 해제하고 설정 시트를 연다', async () => {
  renderComposer();
  const draftDialog = await screen.findByRole('alertdialog');
  await userEvent.click(within(draftDialog).getByRole('button', { name: '새로 쓰기' }));

  const body = screen.getByRole('textbox', { name: ownerKindergartenNewsContent.write.bodyPlaceholder });
  body.focus();
  expect(document.activeElement).toBe(body);

  fireEvent.click(screen.getByRole('button', { name: '공지 및 알림 설정' }));

  expect(document.activeElement).not.toBe(body);
  expect(await screen.findByRole('dialog')).toBeTruthy();
});

test('앱에서 첨부한 사진을 WebView에서 표시할 수 있는 썸네일로 보여준다', async () => {
  const uri = 'file:///cache/news.jpg';
  const previewUrl = 'data:image/jpeg;base64,dGh1bWJuYWls';
  pickImage.mockResolvedValueOnce({
    cancelled: false,
    assets: [{ key: '', preSignedUrl: uri, uri, previewUrl, fileSize: 1024 }],
  });
  renderComposer();
  const draftDialog = await screen.findByRole('alertdialog');
  await userEvent.click(within(draftDialog).getByRole('button', { name: '새로 쓰기' }));
  await userEvent.click(screen.getByRole('button', { name: '사진' }));

  expect(pickImage).toHaveBeenCalledWith(expect.objectContaining({ skipUpload: true, includePreview: true }));
  expect((await screen.findByRole('img', { name: '사진' })).getAttribute('src')).toBe(previewUrl);
});

test('여러 번 사진을 선택해도 한 소식에 최대 10장만 첨부한다', async () => {
  const photoButton = () => screen.getByRole('button', { name: '사진' });
  const assets = Array.from({ length: 12 }, (_, index) => ({
    key: '',
    preSignedUrl: `file:///cache/news-${index}.jpg`,
    uri: `file:///cache/news-${index}.jpg`,
    previewUrl: `data:image/jpeg;base64,dGh1bWJuYWls#${index}`,
    fileSize: 1024,
  }));
  pickImage.mockClear();
  pickImage.mockResolvedValueOnce({ cancelled: false, assets: assets.slice(0, 7) });
  pickImage.mockResolvedValueOnce({ cancelled: false, assets: assets.slice(7), exceededLimit: true });
  renderComposer();
  const draftDialog = await screen.findByRole('alertdialog');
  await userEvent.click(within(draftDialog).getByRole('button', { name: '새로 쓰기' }));

  await userEvent.click(photoButton());
  expect(screen.getAllByRole('img', { name: '사진' })).toHaveLength(7);
  await userEvent.click(photoButton());
  expect(pickImage).toHaveBeenNthCalledWith(2, expect.objectContaining({ selectionLimit: 3 }));
  expect(screen.getAllByRole('img', { name: '사진' })).toHaveLength(10);
  await userEvent.click(photoButton());
  expect(pickImage).toHaveBeenCalledTimes(2);
  expect(screen.queryByText(ownerKindergartenNewsContent.write.imageUpload.networkFailedTitle)).toBeNull();
});

test('수정 화면은 임시저장본 대신 서버 원본을 표시한다', () => {
  renderComposer('edit');

  expect(screen.getByRole('textbox', { name: '제목' })).toHaveProperty('value', '기존 소식 제목');
  expect(screen.queryByRole('button', { name: '임시저장' })).toBeNull();
  expect(screen.getByRole('button', { name: '수정하기' })).toBeTruthy();
});

test.each([
  [{ failure: 'none_valid', skipped: { invalidSpecCount: 0, unreadableCount: 1 } }, '사진을 읽을 수 없어요'],
  [{ failure: 'none_valid', skipped: { invalidSpecCount: 1 } }, '올릴 수 있는 사진이 없어요'],
  [{ failure: 'network' }, '사진을 올리지 못했어요'],
])('선택한 사진 실패 유형 %j에 맞는 안내를 표시한다', async (failure, title) => {
  pickImage.mockResolvedValueOnce({ cancelled: false, assets: [], ...failure });
  renderComposer();
  const draftDialog = await screen.findByRole('alertdialog');
  await userEvent.click(within(draftDialog).getByRole('button', { name: '새로 쓰기' }));
  await userEvent.click(screen.getByRole('button', { name: '사진' }));

  expect(await screen.findByRole('alertdialog', { name: title })).toBeTruthy();
});
