import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'

import { useInvalidateEntitlements } from '@/features/entitlements/api/entitlements.queries'
import {
  storageApi,
  type StorageListParams,
  type StorageObjectClass,
} from '@/features/storage/api/storage.api'

export const storageKeys = {
  all: ['storage'] as const,
  files: (params: Omit<StorageListParams, 'page'>) =>
    [...storageKeys.all, 'files', params] as const,
  summary: () => [...storageKeys.all, 'summary'] as const,
}

const PER_PAGE = 30

export function useFilesInfiniteQuery(params: Ref<Omit<StorageListParams, 'page'>>) {
  return useInfiniteQuery({
    queryKey: computed(() => storageKeys.files(params.value)),
    queryFn: ({ pageParam }) =>
      storageApi.listPage({ ...params.value, page: pageParam, per_page: PER_PAGE }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.meta.page < last.meta.total_pages ? last.meta.page + 1 : undefined,
  })
}

export function useStorageSummaryQuery() {
  return useQuery({
    queryKey: storageKeys.summary(),
    queryFn: () => storageApi.summary(),
  })
}

export function useInvalidateStorage() {
  const queryClient = useQueryClient()
  const invalidateEntitlements = useInvalidateEntitlements()
  return () => {
    void queryClient.invalidateQueries({ queryKey: storageKeys.all })
    invalidateEntitlements()
  }
}

export function useChangeAccessMutation() {
  const invalidate = useInvalidateStorage()
  return useMutation({
    mutationFn: ({ id, cls }: { id: string; cls: StorageObjectClass }) =>
      storageApi.changeAccess(id, cls),
    onSuccess: invalidate,
  })
}

export function useDeleteFileMutation() {
  const invalidate = useInvalidateStorage()
  return useMutation({
    mutationFn: (id: string) => storageApi.delete(id),
    onSuccess: invalidate,
  })
}
