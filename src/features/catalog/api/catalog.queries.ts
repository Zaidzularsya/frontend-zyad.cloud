import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'

import { useTenantStore } from '@/stores/tenant.store'

import {
  catalogApi,
  type CategoryPayload,
  type PackagePayload,
  type ProductListParams,
  type ProductPayload,
} from '@/features/catalog/api/catalog.api'

export const catalogKeys = {
  all: ['catalog'] as const,
  products: (params: ProductListParams) => [...catalogKeys.all, 'products', params] as const,
  product: (id: string) => [...catalogKeys.all, 'product', id] as const,
  packages: () => [...catalogKeys.all, 'packages'] as const,
  categories: () => [...catalogKeys.all, 'categories'] as const,
  // Diskop per organisasi aktif: registry/tenant_max berbeda antar org dan izin.
  features: (orgId: string | null) => [...catalogKeys.all, 'features', orgId] as const,
}

export function useProductsQuery(params: Ref<ProductListParams>) {
  return useQuery({
    queryKey: computed(() => catalogKeys.products(params.value)),
    queryFn: () => catalogApi.products(params.value),
    placeholderData: keepPreviousData,
  })
}

export function usePackagesQuery() {
  return useQuery({ queryKey: catalogKeys.packages(), queryFn: () => catalogApi.packages() })
}

export function useCategoriesQuery() {
  return useQuery({
    queryKey: catalogKeys.categories(),
    queryFn: () => catalogApi.categories(),
  })
}

// Registry fitur: platform, atau org lain yang berizin catalog_product.manage_entitlements
// (backend 403 tanpa izin, jadi query dimatikan).
export function useCatalogFeaturesQuery(enabled: Ref<boolean>) {
  const tenant = useTenantStore()
  return useQuery({
    queryKey: computed(() => catalogKeys.features(tenant.activeTenantId)),
    queryFn: () => catalogApi.features(),
    enabled,
    staleTime: 5 * 60_000,
  })
}

function useInvalidateCatalog() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: catalogKeys.all })
  }
}

export function useSaveProductMutation() {
  const invalidate = useInvalidateCatalog()
  return useMutation({
    mutationFn: ({ id, payload }: { id?: string; payload: ProductPayload }) =>
      id ? catalogApi.updateProduct(id, payload) : catalogApi.createProduct(payload),
    onSuccess: invalidate,
  })
}

export function useDeleteProductMutation() {
  const invalidate = useInvalidateCatalog()
  return useMutation({
    mutationFn: (id: string) => catalogApi.deleteProduct(id),
    onSuccess: invalidate,
  })
}

export function useSaveCategoryMutation() {
  const invalidate = useInvalidateCatalog()
  return useMutation({
    mutationFn: ({ id, payload }: { id?: string; payload: CategoryPayload }) =>
      id
        ? catalogApi.updateCategory(id, payload)
        : catalogApi.createCategory({ name: payload.name ?? '', position: payload.position }),
    onSuccess: invalidate,
  })
}

export function useDeleteCategoryMutation() {
  const invalidate = useInvalidateCatalog()
  return useMutation({
    mutationFn: (id: string) => catalogApi.deleteCategory(id),
    onSuccess: invalidate,
  })
}

export function useSavePackageMutation() {
  const invalidate = useInvalidateCatalog()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: PackagePayload }) =>
      catalogApi.savePackage(id, payload),
    onSuccess: invalidate,
  })
}

export function useDeletePackageMutation() {
  const invalidate = useInvalidateCatalog()
  return useMutation({
    mutationFn: (id: string) => catalogApi.deletePackage(id),
    onSuccess: invalidate,
  })
}

export function useRestorePackageMutation() {
  const invalidate = useInvalidateCatalog()
  return useMutation({
    mutationFn: (productIds: string[]) => catalogApi.restorePackage(productIds),
    onSuccess: invalidate,
  })
}
