import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/vue-query'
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
  recent: () => [...storageKeys.all, 'recent'] as const,
}

const PER_PAGE = 30

export function useFilesInfiniteQuery(params: Ref<Omit<StorageListParams, 'page'>>) {
  return useInfiniteQuery({
    queryKey: computed(() => storageKeys.files(params.value)),
    // Parameter dibaca dari queryKey agar selalu sama dengan cache entry yang sedang diisi.
    queryFn: ({ pageParam, queryKey }) =>
      storageApi.listPage({ ...queryKey[2], page: pageParam, per_page: PER_PAGE }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.meta.page < last.meta.total_pages ? last.meta.page + 1 : undefined,
    // Daftar lama tetap tampil saat filter/pencarian berganti; skeleton hanya untuk muat pertama.
    placeholderData: keepPreviousData,
  })
}

// "Terbaru": 3 file terbaru workspace, tidak terpengaruh pencarian/filter/urutan daftar.
export const RECENT_COUNT = 3

export function useRecentFilesQuery() {
  return useQuery({
    queryKey: storageKeys.recent(),
    queryFn: () =>
      storageApi.listPage({
        page: 1,
        per_page: RECENT_COUNT,
        sort: 'created_at',
        order: 'desc',
      }),
    select: (res) => res.data.slice(0, RECENT_COUNT),
    placeholderData: keepPreviousData,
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
    const refetching = queryClient.invalidateQueries({ queryKey: storageKeys.all })
    invalidateEntitlements()
    return refetching
  }
}

export function useChangeAccessMutation() {
  const invalidate = useInvalidateStorage()
  return useMutation({
    mutationFn: ({ id, cls }: { id: string; cls: StorageObjectClass }) =>
      storageApi.changeAccess(id, cls),
    // Dikembalikan agar mutateAsync baru selesai setelah daftar segar (tidak ada PATCH basi).
    onSuccess: () => invalidate(),
  })
}

export function useDeleteFileMutation() {
  const invalidate = useInvalidateStorage()
  return useMutation({
    mutationFn: (id: string) => storageApi.delete(id),
    onSuccess: () => {
      void invalidate()
    },
  })
}
