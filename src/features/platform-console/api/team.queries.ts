import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'

import { teamApi } from './team.api'

export const teamKeys = {
  staff: ['platform-console', 'team', 'staff'] as const,
}

export function useStaffQuery() {
  return useQuery({ queryKey: teamKeys.staff, queryFn: () => teamApi.listStaff() })
}

export function useTeamMutations() {
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: teamKeys.staff })
  return {
    assignRole: useMutation({
      mutationFn: (v: { userId: string; roleId: string }) => teamApi.assignRole(v.userId, v.roleId),
      onSuccess: refresh,
    }),
    revokeRole: useMutation({
      mutationFn: (v: { userId: string; roleId: string }) => teamApi.revokeRole(v.userId, v.roleId),
      onSuccess: refresh,
    }),
    inviteStaff: useMutation({
      mutationFn: (v: { name: string; email: string; roleId: string }) => teamApi.inviteStaff(v),
      onSuccess: refresh,
    }),
    setStatus: useMutation({
      mutationFn: (v: { userId: string; status: 'active' | 'suspended'; reason?: string }) =>
        teamApi.setStatus(v.userId, v.status, v.reason),
      onSuccess: refresh,
    }),
  }
}
