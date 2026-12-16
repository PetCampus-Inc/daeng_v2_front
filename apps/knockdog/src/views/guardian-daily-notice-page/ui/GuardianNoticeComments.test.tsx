// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { GuardianNoticeComments } from '@views/guardian-daily-notice-page/ui/GuardianNoticeComments';

const { submit, remove, query, showToast } = vi.hoisted(() => ({
  submit: vi.fn(),
  remove: vi.fn(),
  query: vi.fn(),
  showToast: vi.fn(),
}));
vi.mock('@entities/guardian-home', () => ({
  useGuardianNoticeComments: () => ({
    query: { data: query() },
    create: { mutate: submit },
    remove: { mutate: remove },
  }),
}));
vi.mock('@shared/ui/toast', () => ({ toast: showToast }));
vi.mock('next/image', () => ({ default: () => null }));

const comment = { id: 12, authorName: '김민지', isOwner: false, canDelete: true, content: '감사합니다' };
const renderComments = () =>
  render(
    <GuardianNoticeComments recordId='1' userId='2'>
      <div>알림장</div>
    </GuardianNoticeComments>
  );
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it('댓글이 없을 때 공백 전송을 막고 500자까지 입력받는다', () => {
  query.mockReturnValue({ comments: [], canWrite: true });
  renderComments();
  const input = screen.getByRole('textbox') as HTMLTextAreaElement;
  const send = screen.getByRole('button', { name: '댓글 보내기' }) as HTMLButtonElement;
  expect(input.maxLength).toBe(500);
  fireEvent.change(input, { target: { value: '   ' } });
  expect(send.disabled).toBe(true);
  fireEvent.change(input, { target: { value: '  반가워요 ' } });
  fireEvent.click(send);
  expect(submit).toHaveBeenCalledWith({ content: '반가워요' }, expect.any(Object));
});

it('연결이 해제되면 기존 댓글만 표시하고 입력을 비활성화한다', () => {
  query.mockReturnValue({ comments: [{ ...comment, canDelete: false }], canWrite: false });
  renderComments();
  expect(screen.getByText(comment.content)).toBeTruthy();
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).disabled).toBe(true);
  expect(screen.queryByRole('button', { name: '삭제' })).toBeNull();
});

it('삭제할 수 있는 보호자 댓글만 확인 후 삭제한다', () => {
  query.mockReturnValue({
    comments: [comment, { ...comment, id: 13, isOwner: true, canDelete: false, authorName: '모모네 유치원' }],
    canWrite: true,
  });
  renderComments();
  fireEvent.click(screen.getByRole('button', { name: '삭제' }));
  expect(remove).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '삭제하기' }));
  expect(remove).toHaveBeenCalledWith(comment.id, expect.any(Object));
});

it('원장 댓글 목록에는 답글 없이 삭제만 있다', () => {
  query.mockReturnValue({ comments: [comment, { ...comment, id: 13, parentId: 12, isOwner: true }], canWrite: true });
  render(<GuardianNoticeComments owner recordId='1' userId='2' />);
  expect(screen.queryByRole('button', { name: '답글' })).toBeNull();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '네!' } });
  fireEvent.click(screen.getByRole('button', { name: '댓글 보내기' }));
  expect(submit).toHaveBeenCalledWith({ content: '네!' }, expect.any(Object));
  expect(screen.getAllByRole('button', { name: '삭제' })).toHaveLength(2);
});
it('연결 해제 후 원 댓글이 없더라도 삭제 가능한 답글은 남긴다', () => {
  query.mockReturnValue({ comments: [{ ...comment, id: 13, parentId: 12, isOwner: true }], canWrite: false });
  render(<GuardianNoticeComments owner recordId='1' userId='2' />);
  expect(screen.getByText('삭제된 댓글의 답글')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: '삭제' }));
  fireEvent.click(screen.getAllByRole('button', { name: '삭제' }).at(-1)!);
  expect(remove).toHaveBeenCalledWith(13, expect.any(Object));
});

it('삭제 확인 시 대상 댓글이 없거나 권한이 없으면 닫고 안내한다', () => {
  let comments = [comment];
  query.mockImplementation(() => ({ comments, canWrite: true }));
  const view = renderComments();
  fireEvent.click(screen.getByRole('button', { name: '삭제' }));
  comments = [{ ...comment, canDelete: false }];
  view.rerender(
    <GuardianNoticeComments recordId='1' userId='2'>
      <div>알림장</div>
    </GuardianNoticeComments>
  );
  fireEvent.click(screen.getByRole('button', { name: '삭제하기' }));
  expect(remove).not.toHaveBeenCalled();
  expect(showToast).toHaveBeenCalledWith({ title: '이미 삭제되었거나 삭제할 수 없는 댓글이에요.' });
  expect(screen.queryByRole('button', { name: '삭제하기' })).toBeNull();
});

it('댓글 삭제 권한 오류는 작성 오류와 구분해 안내한다', () => {
  query.mockReturnValue({ comments: [comment], canWrite: true });
  renderComments();
  fireEvent.click(screen.getByRole('button', { name: '삭제' }));
  fireEvent.click(screen.getByRole('button', { name: '삭제하기' }));
  const options = remove.mock.calls[0]?.[1] as { onError: (error: unknown) => void };
  options.onError({ code: 'ATTENDANCE_COMMENT-403-1' });
  expect(showToast).toHaveBeenCalledWith({ title: '이 댓글을 삭제할 수 없어요.' });
});
