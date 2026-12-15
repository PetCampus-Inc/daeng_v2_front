'use client';

import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { api } from '@shared/api';
import { syncWebViewQuery } from '@shared/lib/sync-webview-query';
import { parseApiDateTime } from '../model/guardianHome';
import { guardianHomeQueryKey } from './useGuardianHomeQuery';

const commentSchema = z.object({
  id: z.number(),
  parentId: z.number().nullish(),
  authorType: z.enum(['GUARDIAN', 'OWNER']),
  authorName: z.string(),
  content: z.string(),
  createdAt: z.union([z.string(), z.array(z.number())]),
  deletable: z.boolean(),
});
const commentsSchema = z.object({ data: z.object({ comments: z.array(commentSchema), writable: z.boolean() }) });
type CommentDto = z.infer<typeof commentSchema>;
const toComment = (comment: CommentDto) => ({
  id: comment.id,
  parentId: comment.parentId,
  isOwner: comment.authorType === 'OWNER',
  authorName: comment.authorName,
  content: comment.content,
  createdAt: parseApiDateTime(comment.createdAt),
  canDelete: comment.deletable,
});

const recordPath = (recordId: string) => 'guardian/school/records/' + encodeURIComponent(recordId);
const commentPath = ({ recordId, owner }: NoticeParams) =>
  (owner ? 'owner/attendance-records/' + encodeURIComponent(recordId) : recordPath(recordId)) + '/comments';

interface NoticeParams {
  owner?: boolean;
  recordId: string;
  userId: string;
}
const commentKeys = {
  all: ['guardianNoticeComments'] as const,
  list: ({ userId, recordId, owner }: NoticeParams) =>
    [...commentKeys.all, owner ? 'owner' : 'guardian', userId, recordId] as const,
};
const getComments = async (params: NoticeParams) =>
  commentsSchema.parse(await api.get(commentPath(params)).json()).data;
const createCommentsQueryOptions = (params: NoticeParams) =>
  queryOptions({
    queryKey: commentKeys.list(params),
    refetchOnMount: 'always',
    queryFn: () => getComments(params),
    select: ({ comments, writable }) => ({ comments: comments.map(toComment), canWrite: writable }),
  });
const postComment = async (params: NoticeParams, { content, parentId }: { content: string; parentId?: number }) => {
  await api.post(commentPath(params), { json: { content, ...(params.owner && parentId != null ? { parentId } : {}) } });
};
const deleteComment = async (params: NoticeParams, id: number) => {
  await api.delete(commentPath(params) + '/' + id);
};

export const useGuardianNoticeComments = (params: NoticeParams) => {
  const client = useQueryClient();
  const query = useQuery(createCommentsQueryOptions(params));
  const refresh = async () => {
    const queryKey = commentKeys.list(params);
    await client.invalidateQueries({ queryKey });
    syncWebViewQuery.invalidate([...queryKey]);
  };
  const create = useMutation({
    mutationFn: (input: { content: string; parentId?: number }) => postComment(params, input),
    onSettled: refresh,
  });
  const remove = useMutation({ mutationFn: (id: number) => deleteComment(params, id), onSettled: refresh });
  return { query, create, remove };
};

interface ReadParams extends NoticeParams {
  petId: string;
}
export const useReadGuardianNotice = () => {
  const client = useQueryClient();
  return useMutation({
    retry: (failures, error) =>
      failures < 1 && !('status' in error && typeof error.status === 'number' && error.status < 500),
    mutationFn: async ({ recordId }: ReadParams) => {
      await api.put(recordPath(recordId) + '/read');
    },
    onSuccess: (_, { userId, petId }) => {
      const queryKey = guardianHomeQueryKey(userId, petId);
      void client.invalidateQueries({ queryKey });
      syncWebViewQuery.invalidate([queryKey[0], userId, petId]);
    },
  });
};
