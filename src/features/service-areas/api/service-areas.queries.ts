import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'

import { regionsApi } from './regions.api'
import { serviceAreasApi } from './service-areas.api'

export const serviceAreaKeys = {
  all: ['service-areas'] as const,
  children: (parent: string) => ['regions', 'children', parent] as const,
  search: (q: string) => ['regions', 'search', q] as const,
}

export const MIN_SEARCH_LENGTH = 3

// Data referensi wilayah jarang berubah (backend memberi Cache-Control 1 hari).
const REGION_STALE_MS = 10 * 60 * 1000

export function useServiceAreasQuery(options: { enabled?: MaybeRefOrGetter<boolean> } = {}) {
  return useQuery({
    queryKey: serviceAreaKeys.all,
    queryFn: () => serviceAreasApi.get(),
    enabled: options.enabled,
  })
}

export function useReplaceServiceAreasMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (regionCodes: string[]) => serviceAreasApi.replace(regionCodes),
    onSuccess: (data) => queryClient.setQueryData(serviceAreaKeys.all, data),
  })
}

export function useRegionChildrenQuery(parent: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => serviceAreaKeys.children(toValue(parent))),
    queryFn: () => regionsApi.children(toValue(parent) || undefined),
    staleTime: REGION_STALE_MS,
  })
}

export function useRegionSearchQuery(q: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => serviceAreaKeys.search(toValue(q))),
    queryFn: () => regionsApi.search(toValue(q)),
    enabled: computed(() => toValue(q).length >= MIN_SEARCH_LENGTH),
    staleTime: REGION_STALE_MS,
  })
}
