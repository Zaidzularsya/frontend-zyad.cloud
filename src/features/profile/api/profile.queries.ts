import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'

import { profileApi } from '@/features/profile/api/profile.api'
import { useAuthStore } from '@/stores/auth.store'

export const profileKeys = {
  all: ['profile'] as const,
  me: () => [...profileKeys.all, 'me'] as const,
  identities: () => [...profileKeys.all, 'identities'] as const,
  sessions: () => [...profileKeys.all, 'sessions'] as const,
}

export function useMeQuery() {
  return useQuery({ queryKey: profileKeys.me(), queryFn: profileApi.getMe })
}

/** Mutasi yang mengubah data tampilan header (nama/avatar/username) menyegarkan sesi auth juga. */
function useAccountMutation<TArg, TResult>(fn: (arg: TArg) => Promise<TResult>) {
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: profileKeys.all })
      await auth.reloadSession()
    },
  })
}

export const useUpdateProfileMutation = () => useAccountMutation(profileApi.updateProfile)
export const useUploadAvatarMutation = () => useAccountMutation(profileApi.uploadAvatar)
export const useRemoveAvatarMutation = () => useAccountMutation(() => profileApi.removeAvatar())
export const useChangeUsernameMutation = () => useAccountMutation(profileApi.changeUsername)

export function useIdentitiesQuery() {
  return useQuery({ queryKey: profileKeys.identities(), queryFn: profileApi.listIdentities })
}

export function useSessionsQuery() {
  return useQuery({ queryKey: profileKeys.sessions(), queryFn: profileApi.listSessions })
}

export function useRevokeSessionMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: profileApi.revokeSession,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKeys.sessions() }),
  })
}

export function useLogoutOtherDevicesMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => profileApi.logoutOtherDevices(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKeys.sessions() }),
  })
}

export function useChangePasswordMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: profileApi.changePassword,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKeys.all }),
  })
}

export function useRequestPasswordSetupMutation() {
  return useMutation({ mutationFn: profileApi.requestPasswordSetup })
}
