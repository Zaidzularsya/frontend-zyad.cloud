import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'

import { talentApi } from './talent.api'
import type {
  AdminTalentFilterParams,
  CreateTalentBatchPayload,
  SubmitTalentApplicationPayload,
  TalentDocumentType,
  UpdateMyTalentApplicationPayload,
  UpdateTalentBatchPayload,
  UpdateTalentStatusPayload,
  UpsertBatchAnnouncementPayload,
  UpsertBatchMaterialForm,
  UpsertBatchSchedulePayload,
  UpsertBatchTaskPayload,
  UpsertMyTaskSubmissionPayload,
} from '../types'

export const talentKeys = {
  all: ['talent'] as const,
  activeBatch: () => [...talentKeys.all, 'active-batch'] as const,
  myState: () => [...talentKeys.all, 'me'] as const,
  myDocuments: () => [...talentKeys.all, 'me', 'documents'] as const,
  myBatchContent: (batchId: string) => [...talentKeys.all, 'me', 'batch-content', batchId] as const,
  adminBatches: () => [...talentKeys.all, 'admin', 'batches'] as const,
  adminBatchControl: (batchId: string) =>
    [...talentKeys.all, 'admin', 'batch-control', batchId] as const,
  adminApplications: (params: AdminTalentFilterParams) =>
    [...talentKeys.all, 'admin', 'applications', params] as const,
  adminApplicationDetail: (id: string) => [...talentKeys.all, 'admin', 'application', id] as const,
}

export function useActiveTalentBatchQuery() {
  return useQuery({
    queryKey: talentKeys.activeBatch(),
    queryFn: () => talentApi.getActiveBatch(),
    staleTime: 60_000,
  })
}

export function useMyTalentPortalQuery(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: talentKeys.myState(),
    queryFn: () => talentApi.getMyPortalState(),
    enabled: computed(() => toValue(enabled)),
  })
}

export function useSubmitMyTalentApplicationMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: SubmitTalentApplicationPayload) => talentApi.submitMyApplication(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: talentKeys.myState() })
    },
  })
}

export function useUpdateMyTalentApplicationMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpdateMyTalentApplicationPayload) =>
      talentApi.updateMyApplication(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: talentKeys.myState() })
    },
  })
}

export function useRequestMyTalentDeletionMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => talentApi.requestMyDataDeletion(),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: talentKeys.myState() })
    },
  })
}

export function useMyTalentDocumentsQuery(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: talentKeys.myDocuments(),
    queryFn: () => talentApi.listMyDocuments(),
    enabled: computed(() => toValue(enabled)),
  })
}

export function useUploadMyTalentDocumentMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { file: File; docType: TalentDocumentType; title?: string }) =>
      talentApi.uploadMyDocument(input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: talentKeys.myDocuments() })
    },
  })
}

export function useDeleteMyTalentDocumentMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => talentApi.deleteMyDocument(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: talentKeys.myDocuments() })
    },
  })
}

export function useMyBatchContentQuery(batchId: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => talentKeys.myBatchContent(toValue(batchId))),
    queryFn: () => talentApi.getMyBatchContent(toValue(batchId)),
    enabled: computed(() => Boolean(toValue(batchId))),
  })
}

export function useUpsertMyTaskSubmissionMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      taskId,
      payload,
    }: {
      batchId: string
      taskId: string
      payload: UpsertMyTaskSubmissionPayload
    }) => talentApi.upsertMyTaskSubmission(taskId, payload),
    onSuccess: (_res, vars) => {
      void qc.invalidateQueries({ queryKey: talentKeys.myBatchContent(vars.batchId) })
    },
  })
}

// --- Super Admin ---

export function useAdminTalentBatchesQuery() {
  return useQuery({
    queryKey: talentKeys.adminBatches(),
    queryFn: () => talentApi.listAdminBatches(),
  })
}

export function useAdminBatchControlQuery(batchId: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => talentKeys.adminBatchControl(toValue(batchId))),
    queryFn: () => talentApi.getAdminBatchControl(toValue(batchId)),
    enabled: computed(() => Boolean(toValue(batchId))),
  })
}

export function useCreateAdminBatchMaterialMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ batchId, input }: { batchId: string; input: UpsertBatchMaterialForm }) =>
      talentApi.createAdminBatchMaterial(batchId, input),
    onSuccess: (_res, vars) => {
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatchControl(vars.batchId) })
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatches() })
    },
  })
}

export function useUpdateAdminBatchMaterialMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      materialId,
      input,
    }: {
      batchId: string
      materialId: string
      input: UpsertBatchMaterialForm
    }) => talentApi.updateAdminBatchMaterial(materialId, input),
    onSuccess: (_res, vars) => {
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatchControl(vars.batchId) })
    },
  })
}

export function useDeleteAdminBatchMaterialMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ materialId }: { batchId: string; materialId: string }) =>
      talentApi.deleteAdminBatchMaterial(materialId),
    onSuccess: (_res, vars) => {
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatchControl(vars.batchId) })
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatches() })
    },
  })
}

export function useCreateAdminBatchTaskMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ batchId, payload }: { batchId: string; payload: UpsertBatchTaskPayload }) =>
      talentApi.createAdminBatchTask(batchId, payload),
    onSuccess: (_res, vars) => {
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatchControl(vars.batchId) })
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatches() })
    },
  })
}

export function useUpdateAdminBatchTaskMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      taskId,
      payload,
    }: {
      batchId: string
      taskId: string
      payload: UpsertBatchTaskPayload
    }) => talentApi.updateAdminBatchTask(taskId, payload),
    onSuccess: (_res, vars) => {
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatchControl(vars.batchId) })
    },
  })
}

export function useDeleteAdminBatchTaskMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ taskId }: { batchId: string; taskId: string }) =>
      talentApi.deleteAdminBatchTask(taskId),
    onSuccess: (_res, vars) => {
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatchControl(vars.batchId) })
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatches() })
    },
  })
}

export function useCreateAdminBatchAnnouncementMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      batchId,
      payload,
    }: {
      batchId: string
      payload: UpsertBatchAnnouncementPayload
    }) => talentApi.createAdminBatchAnnouncement(batchId, payload),
    onSuccess: (_res, vars) => {
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatchControl(vars.batchId) })
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatches() })
    },
  })
}

export function useUpdateAdminBatchAnnouncementMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      announcementId,
      payload,
    }: {
      batchId: string
      announcementId: string
      payload: UpsertBatchAnnouncementPayload
    }) => talentApi.updateAdminBatchAnnouncement(announcementId, payload),
    onSuccess: (_res, vars) => {
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatchControl(vars.batchId) })
    },
  })
}

export function useDeleteAdminBatchAnnouncementMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ announcementId }: { batchId: string; announcementId: string }) =>
      talentApi.deleteAdminBatchAnnouncement(announcementId),
    onSuccess: (_res, vars) => {
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatchControl(vars.batchId) })
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatches() })
    },
  })
}

export function useCreateAdminBatchScheduleMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ batchId, payload }: { batchId: string; payload: UpsertBatchSchedulePayload }) =>
      talentApi.createAdminBatchSchedule(batchId, payload),
    onSuccess: (_res, vars) => {
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatchControl(vars.batchId) })
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatches() })
      void qc.invalidateQueries({ queryKey: talentKeys.activeBatch() })
      void qc.invalidateQueries({ queryKey: talentKeys.myState() })
    },
  })
}

export function useUpdateAdminBatchScheduleMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      scheduleId,
      payload,
    }: {
      batchId: string
      scheduleId: string
      payload: UpsertBatchSchedulePayload
    }) => talentApi.updateAdminBatchSchedule(scheduleId, payload),
    onSuccess: (_res, vars) => {
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatchControl(vars.batchId) })
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatches() })
      void qc.invalidateQueries({ queryKey: talentKeys.activeBatch() })
      void qc.invalidateQueries({ queryKey: talentKeys.myState() })
    },
  })
}

export function useDeleteAdminBatchScheduleMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ scheduleId }: { batchId: string; scheduleId: string }) =>
      talentApi.deleteAdminBatchSchedule(scheduleId),
    onSuccess: (_res, vars) => {
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatchControl(vars.batchId) })
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatches() })
      void qc.invalidateQueries({ queryKey: talentKeys.activeBatch() })
      void qc.invalidateQueries({ queryKey: talentKeys.myState() })
    },
  })
}

export function useCreateAdminTalentBatchMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateTalentBatchPayload) => talentApi.createAdminBatch(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatches() })
      void qc.invalidateQueries({ queryKey: talentKeys.activeBatch() })
    },
  })
}

export function useUpdateAdminTalentBatchMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateTalentBatchPayload }) =>
      talentApi.updateAdminBatch(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: talentKeys.adminBatches() })
      void qc.invalidateQueries({ queryKey: talentKeys.activeBatch() })
    },
  })
}

export function useAdminTalentApplicationsQuery(params: MaybeRefOrGetter<AdminTalentFilterParams>) {
  const resolved = computed(() => toValue(params))
  return useQuery({
    queryKey: computed(() => talentKeys.adminApplications(resolved.value)),
    queryFn: () => talentApi.listAdminApplications(resolved.value),
  })
}

export function useUpdateTalentStatusMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateTalentStatusPayload }) =>
      talentApi.updateApplicationStatus(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...talentKeys.all, 'admin'] })
    },
  })
}
