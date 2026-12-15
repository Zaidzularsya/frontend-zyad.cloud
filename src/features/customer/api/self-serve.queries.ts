import { useQuery } from '@tanstack/vue-query'

import { selfServeApi } from './self-serve.api'

export const selfServeKeys = {
  all: ['self-serve'] as const,
  subscription: () => [...selfServeKeys.all, 'subscription'] as const,
  bills: () => [...selfServeKeys.all, 'bills'] as const,
}

export function useSubscriptionQuery() {
  return useQuery({
    queryKey: selfServeKeys.subscription(),
    queryFn: () => selfServeApi.subscription(),
    staleTime: 60_000,
    retry: false,
  })
}

export function useBillsQuery() {
  return useQuery({
    queryKey: selfServeKeys.bills(),
    queryFn: () => selfServeApi.bills(),
    staleTime: 60_000,
    retry: false,
  })
}
