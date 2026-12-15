// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { GuardianNoticeComments } from './GuardianNoticeComments';

const { submit, remove, query } = vi.hoisted(() => ({ submit: vi.fn(), remove: vi.fn(), query: vi.fn() }));
vi.mock('@entities/guardian-home', () => ({
  useGuardianNoticeComments: () => ({
    query: { data: query() },
    create: { mutate: submit },
    remove: { mutate: remove },
  }),
}));
vi.mock('@shared/ui/toast', () => ({ toast: vi.fn() }));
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
  expect(submit).toHaveBeenCalledWith('반가워요', expect.any(Object));
});

it('연결이 해제되면 기존 댓글만 표시하고 입력과 삭제를 숨긴다', () => {
  query.mockReturnValue({ comments: [comment], canWrite: false });
  renderComments();
  expect(screen.getByText(comment.content)).toBeTruthy();
  expect(screen.queryByRole('textbox')).toBeNull();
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
