import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'

import { moderationApi } from '@/features/social-moderation/api/moderation.api'
import type {
  ModerationActionInput,
  ModerationReportStatus,
  ModerationTargetType,
} from '@/features/social-moderation/types'

export const moderationKeys = {
  all: ['social-moderation'] as const,
  summary: () => [...moderationKeys.all, 'summary'] as const,
  queue: (status: string, targetType: string) =>
    [...moderationKeys.all, 'queue', status, targetType] as const,
  target: (type: string, id: string) => [...moderationKeys.all, 'target', type, id] as const,
  storage: () => [...moderationKeys.all, 'storage'] as const,
  quarantine: () => [...moderationKeys.all, 'quarantine'] as const,
  quota: (userId: string) => [...moderationKeys.all, 'quota', userId] as const,
  settings: () => [...moderationKeys.all, 'settings'] as const,
  revisions: (postId: string) => [...moderationKeys.all, 'revisions', postId] as const,
}

export function useSocialSettingsQuery() {
  return useQuery({
    queryKey: moderationKeys.settings(),
    queryFn: () => moderationApi.settings(),
  })
}

export function useSetSocialSettingsMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (postEditWindowMinutes: number) => moderationApi.setSettings(postEditWindowMinutes),
    onSuccess: (data) => {
      queryClient.setQueryData(moderationKeys.settings(), data)
    },
  })
}

export function usePostRevisionsQuery(postId: MaybeRefOrGetter<string | null>) {
  return useQuery({
    queryKey: computed(() => moderationKeys.revisions(toValue(postId) ?? '')),
    queryFn: () => moderationApi.revisions(toValue(postId)!),
    enabled: computed(() => Boolean(toValue(postId))),
    retry: false,
  })
}

export function useModerationSummaryQuery(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: moderationKeys.summary(),
    queryFn: () => moderationApi.summary(),
    enabled: computed(() => toValue(enabled)),
    refetchInterval: 60_000,
    retry: false,
  })
}

export function useModerationQueueQuery(
  status: MaybeRefOrGetter<ModerationReportStatus>,
  targetType: MaybeRefOrGetter<ModerationTargetType | ''>,
) {
  return useInfiniteQuery({
    queryKey: computed(() => moderationKeys.queue(toValue(status), toValue(targetType))),
    queryFn: ({ pageParam }) =>
      moderationApi.queue({
        status: toValue(status),
        target_type: toValue(targetType),
        cursor: pageParam,
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
    placeholderData: keepPreviousData,
  })
}

export function useModerationTargetQuery(
  type: MaybeRefOrGetter<ModerationTargetType | null>,
  id: MaybeRefOrGetter<string | null>,
) {
  return useQuery({
    queryKey: computed(() => moderationKeys.target(toValue(type) ?? '', toValue(id) ?? '')),
    queryFn: () => moderationApi.target(toValue(type)!, toValue(id)!),
    enabled: computed(() => Boolean(toValue(type) && toValue(id))),
    retry: false,
  })
}

export function useModerationStorageQuery() {
  return useQuery({
    queryKey: moderationKeys.storage(),
    queryFn: () => moderationApi.storage(),
  })
}

export function useQuarantineQuery() {
  return useInfiniteQuery({
    queryKey: moderationKeys.quarantine(),
    queryFn: ({ pageParam }) => moderationApi.quarantine({ cursor: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
  })
}

export function useUserQuotaQuery(userId: MaybeRefOrGetter<string | null>) {
  return useQuery({
    queryKey: computed(() => moderationKeys.quota(toValue(userId) ?? '')),
    queryFn: () => moderationApi.userQuota(toValue(userId)!),
    enabled: computed(() => Boolean(toValue(userId))),
  })
}

export function useModerationActionMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: ModerationActionInput) => moderationApi.act(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: moderationKeys.all })
    },
  })
}

export function usePurgeQuarantinedPostMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ postId, reason }: { postId: string; reason: string }) =>
      moderationApi.purgePost(postId, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: moderationKeys.quarantine() })
      void queryClient.invalidateQueries({ queryKey: moderationKeys.storage() })
    },
  })
}

export function useSetUserQuotaMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { userId: string; quotaBytes: number | null; reason: string }) =>
      moderationApi.setUserQuota(input.userId, input.quotaBytes, input.reason),
    onSuccess: (_data, input) => {
      void queryClient.invalidateQueries({ queryKey: moderationKeys.quota(input.userId) })
      void queryClient.invalidateQueries({ queryKey: moderationKeys.storage() })
    },
  })
}
