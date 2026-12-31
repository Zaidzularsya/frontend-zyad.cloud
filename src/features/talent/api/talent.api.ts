import { http } from '@/lib/http'
import type { ApiEnvelope } from '@/types/api'

import type {
  AdminBatchControl,
  AdminTalentApplication,
  AdminTalentApplicationList,
  AdminTalentBatch,
  AdminTalentFilterParams,
  BatchAnnouncement,
  BatchAnnouncementComment,
  BatchContentBundle,
  BatchMaterial,
  BatchSchedule,
  BatchTask,
  CreateForumCommentPayload,
  CreateTalentBatchPayload,
  CreateTalentForumPostPayload,
  ForumToggleResult,
  MyTalentApplication,
  MyTalentPortalState,
  PublicTalentBatch,
  SubmitTalentApplicationPayload,
  TalentDocument,
  TalentDocumentType,
  ReviewSubmissionPayload,
  TalentTaskSubmission,
  TaskResponses,
  UpdateMyTalentApplicationPayload,
  UpdateTalentBatchPayload,
  UpdateTalentStatusPayload,
  UpdateTalentStatusResult,
  UpsertBatchAnnouncementPayload,
  UpsertBatchMaterialForm,
  UpsertBatchSchedulePayload,
  UpsertBatchTaskPayload,
  UpsertMyTaskSubmissionPayload,
  BulkTalentStatusPayload,
  BulkTalentStatusResult,
} from '../types'

function buildMaterialFormData(input: UpsertBatchMaterialForm): FormData {
  const fd = new FormData()
  fd.append('week_label', input.week_label)
  fd.append('phase', input.phase)
  fd.append('title', input.title)
  fd.append('description', input.description)
  fd.append('role_scope', input.role_scope)
  fd.append('duration_label', input.duration_label)
  fd.append('video_url', input.video_url)
  fd.append('sort_order', String(input.sort_order ?? 0))
  fd.append('is_published', input.is_published ? 'true' : 'false')
  if (input.pdf_file) fd.append('pdf_file', input.pdf_file)
  if (input.thumbnail_file) fd.append('thumbnail_file', input.thumbnail_file)
  if (input.remove_pdf) fd.append('remove_pdf', 'true')
  if (input.remove_thumbnail) fd.append('remove_thumbnail', 'true')
  return fd
}

export const talentApi = {
  async getActiveBatch(): Promise<PublicTalentBatch | null> {
    const { data } = await http.get<ApiEnvelope<PublicTalentBatch | null>>(
      '/public/talent/batches/active',
    )
    return data.data ?? null
  },

  async getMyPortalState(): Promise<MyTalentPortalState> {
    const { data } = await http.get<ApiEnvelope<MyTalentPortalState>>('/talent/me/application')
    return data.data
  },

  async submitMyApplication(payload: SubmitTalentApplicationPayload): Promise<MyTalentApplication> {
    const { data } = await http.post<ApiEnvelope<MyTalentApplication>>(
      '/talent/me/application',
      payload,
    )
    return data.data
  },

  async updateMyApplication(
    payload: UpdateMyTalentApplicationPayload,
  ): Promise<MyTalentApplication> {
    const { data } = await http.patch<ApiEnvelope<MyTalentApplication>>(
      '/talent/me/application',
      payload,
    )
    return data.data
  },

  async requestMyDataDeletion(): Promise<MyTalentApplication> {
    const { data } = await http.post<ApiEnvelope<MyTalentApplication>>(
      '/talent/me/application/deletion-request',
    )
    return data.data
  },

  async listMyDocuments(): Promise<TalentDocument[]> {
    const { data } = await http.get<ApiEnvelope<TalentDocument[]>>('/talent/me/documents')
    return data.data ?? []
  },

  async uploadMyDocument(input: {
    file: File
    docType: TalentDocumentType
    title?: string
  }): Promise<TalentDocument> {
    const formData = new FormData()
    formData.append('file', input.file)
    formData.append('doc_type', input.docType)
    if (input.title?.trim()) {
      formData.append('title', input.title.trim())
    }
    const { data } = await http.post<ApiEnvelope<TalentDocument>>(
      '/talent/me/documents',
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
      },
    )
    return data.data
  },

  async downloadMyDocument(id: string): Promise<Blob> {
    const response = await http.get<Blob>(
      `/talent/me/documents/${encodeURIComponent(id)}/download`,
      { responseType: 'blob' },
    )
    return response.data
  },

  async deleteMyDocument(id: string): Promise<void> {
    await http.delete(`/talent/me/documents/${encodeURIComponent(id)}`)
  },

  async getMyBatchContent(batchId: string): Promise<BatchContentBundle> {
    const { data } = await http.get<ApiEnvelope<BatchContentBundle>>(
      `/talent/me/batches/${encodeURIComponent(batchId)}/content`,
    )
    return data.data
  },

  async upsertMyTaskSubmission(
    taskId: string,
    payload: UpsertMyTaskSubmissionPayload,
  ): Promise<TalentTaskSubmission> {
    const { data } = await http.put<ApiEnvelope<TalentTaskSubmission>>(
      `/talent/me/tasks/${encodeURIComponent(taskId)}/submission`,
      payload,
    )
    return data.data
  },

  async createMyForumPost(
    batchId: string,
    payload: CreateTalentForumPostPayload,
  ): Promise<BatchAnnouncement> {
    const { data } = await http.post<ApiEnvelope<BatchAnnouncement>>(
      `/talent/me/batches/${encodeURIComponent(batchId)}/forum/posts`,
      payload,
    )
    return data.data
  },

  async deleteMyForumPost(postId: string): Promise<void> {
    await http.delete(`/talent/me/forum/posts/${encodeURIComponent(postId)}`)
  },

  async createMyForumComment(
    postId: string,
    payload: CreateForumCommentPayload,
  ): Promise<BatchAnnouncementComment> {
    const { data } = await http.post<ApiEnvelope<BatchAnnouncementComment>>(
      `/talent/me/forum/posts/${encodeURIComponent(postId)}/comments`,
      payload,
    )
    return data.data
  },

  async deleteMyForumComment(commentId: string): Promise<void> {
    await http.delete(`/talent/me/forum/comments/${encodeURIComponent(commentId)}`)
  },

  async toggleMyForumPostLike(postId: string): Promise<ForumToggleResult> {
    const { data } = await http.post<ApiEnvelope<ForumToggleResult>>(
      `/talent/me/forum/posts/${encodeURIComponent(postId)}/like`,
    )
    return data.data
  },

  async toggleMyForumPostBookmark(postId: string): Promise<ForumToggleResult> {
    const { data } = await http.post<ApiEnvelope<ForumToggleResult>>(
      `/talent/me/forum/posts/${encodeURIComponent(postId)}/bookmark`,
    )
    return data.data
  },

  async toggleMyForumCommentLike(commentId: string): Promise<ForumToggleResult> {
    const { data } = await http.post<ApiEnvelope<ForumToggleResult>>(
      `/talent/me/forum/comments/${encodeURIComponent(commentId)}/like`,
    )
    return data.data
  },

  async downloadMyMaterialPdf(materialId: string): Promise<Blob> {
    const response = await http.get<Blob>(
      `/talent/me/materials/${encodeURIComponent(materialId)}/pdf`,
      { responseType: 'blob' },
    )
    return response.data
  },

  async getMyMaterialThumbnail(materialId: string): Promise<Blob> {
    const response = await http.get<Blob>(
      `/talent/me/materials/${encodeURIComponent(materialId)}/thumbnail`,
      { responseType: 'blob' },
    )
    return response.data
  },

  // --- Super Admin ---

  async listAdminBatches(): Promise<AdminTalentBatch[]> {
    const { data } = await http.get<ApiEnvelope<AdminTalentBatch[]>>('/platform/talent/batches')
    return data.data ?? []
  },

  async getAdminBatchControl(batchId: string): Promise<AdminBatchControl> {
    const { data } = await http.get<ApiEnvelope<AdminBatchControl>>(
      `/platform/talent/batches/${encodeURIComponent(batchId)}/control`,
    )
    return data.data
  },

  async createAdminBatchMaterial(
    batchId: string,
    input: UpsertBatchMaterialForm,
  ): Promise<BatchMaterial> {
    const { data } = await http.post<ApiEnvelope<BatchMaterial>>(
      `/platform/talent/batches/${encodeURIComponent(batchId)}/materials`,
      buildMaterialFormData(input),
      { headers: { 'Content-Type': 'multipart/form-data' } },
    )
    return data.data
  },

  async updateAdminBatchMaterial(
    materialId: string,
    input: UpsertBatchMaterialForm,
  ): Promise<BatchMaterial> {
    const { data } = await http.patch<ApiEnvelope<BatchMaterial>>(
      `/platform/talent/materials/${encodeURIComponent(materialId)}`,
      buildMaterialFormData(input),
      { headers: { 'Content-Type': 'multipart/form-data' } },
    )
    return data.data
  },

  async deleteAdminBatchMaterial(materialId: string): Promise<void> {
    await http.delete(`/platform/talent/materials/${encodeURIComponent(materialId)}`)
  },

  async downloadAdminMaterialPdf(materialId: string): Promise<Blob> {
    const response = await http.get<Blob>(
      `/platform/talent/materials/${encodeURIComponent(materialId)}/pdf`,
      { responseType: 'blob' },
    )
    return response.data
  },

  async getAdminMaterialThumbnail(materialId: string): Promise<Blob> {
    const response = await http.get<Blob>(
      `/platform/talent/materials/${encodeURIComponent(materialId)}/thumbnail`,
      { responseType: 'blob' },
    )
    return response.data
  },

  async createAdminBatchTask(batchId: string, payload: UpsertBatchTaskPayload): Promise<BatchTask> {
    const { data } = await http.post<ApiEnvelope<BatchTask>>(
      `/platform/talent/batches/${encodeURIComponent(batchId)}/tasks`,
      payload,
    )
    return data.data
  },

  async updateAdminBatchTask(taskId: string, payload: UpsertBatchTaskPayload): Promise<BatchTask> {
    const { data } = await http.patch<ApiEnvelope<BatchTask>>(
      `/platform/talent/tasks/${encodeURIComponent(taskId)}`,
      payload,
    )
    return data.data
  },

  async deleteAdminBatchTask(taskId: string): Promise<void> {
    await http.delete(`/platform/talent/tasks/${encodeURIComponent(taskId)}`)
  },

  async getTaskResponses(taskId: string): Promise<TaskResponses> {
    const { data } = await http.get<ApiEnvelope<TaskResponses>>(
      `/platform/talent/tasks/${encodeURIComponent(taskId)}/responses`,
    )
    return data.data
  },

  async exportTaskResponsesCsv(taskId: string): Promise<Blob> {
    const response = await http.get<Blob>(
      `/platform/talent/tasks/${encodeURIComponent(taskId)}/responses/export.csv`,
      { responseType: 'blob' },
    )
    return response.data
  },

  async reviewSubmission(
    submissionId: string,
    payload: ReviewSubmissionPayload,
  ): Promise<TalentTaskSubmission> {
    const { data } = await http.patch<ApiEnvelope<TalentTaskSubmission>>(
      `/platform/talent/submissions/${encodeURIComponent(submissionId)}/review`,
      payload,
    )
    return data.data
  },

  async createAdminBatchAnnouncement(
    batchId: string,
    payload: UpsertBatchAnnouncementPayload,
  ): Promise<BatchAnnouncement> {
    const { data } = await http.post<ApiEnvelope<BatchAnnouncement>>(
      `/platform/talent/batches/${encodeURIComponent(batchId)}/announcements`,
      payload,
    )
    return data.data
  },

  async updateAdminBatchAnnouncement(
    announcementId: string,
    payload: UpsertBatchAnnouncementPayload,
  ): Promise<BatchAnnouncement> {
    const { data } = await http.patch<ApiEnvelope<BatchAnnouncement>>(
      `/platform/talent/announcements/${encodeURIComponent(announcementId)}`,
      payload,
    )
    return data.data
  },

  async deleteAdminBatchAnnouncement(announcementId: string): Promise<void> {
    await http.delete(`/platform/talent/announcements/${encodeURIComponent(announcementId)}`)
  },

  async createAdminForumComment(
    announcementId: string,
    payload: CreateForumCommentPayload,
  ): Promise<BatchAnnouncementComment> {
    const { data } = await http.post<ApiEnvelope<BatchAnnouncementComment>>(
      `/platform/talent/announcements/${encodeURIComponent(announcementId)}/comments`,
      payload,
    )
    return data.data
  },

  async deleteAdminForumComment(commentId: string): Promise<void> {
    await http.delete(`/platform/talent/comments/${encodeURIComponent(commentId)}`)
  },

  async toggleAdminAnnouncementLike(announcementId: string): Promise<ForumToggleResult> {
    const { data } = await http.post<ApiEnvelope<ForumToggleResult>>(
      `/platform/talent/announcements/${encodeURIComponent(announcementId)}/like`,
    )
    return data.data
  },

  async toggleAdminAnnouncementBookmark(announcementId: string): Promise<ForumToggleResult> {
    const { data } = await http.post<ApiEnvelope<ForumToggleResult>>(
      `/platform/talent/announcements/${encodeURIComponent(announcementId)}/bookmark`,
    )
    return data.data
  },

  async toggleAdminCommentLike(commentId: string): Promise<ForumToggleResult> {
    const { data } = await http.post<ApiEnvelope<ForumToggleResult>>(
      `/platform/talent/comments/${encodeURIComponent(commentId)}/like`,
    )
    return data.data
  },

  async createAdminBatchSchedule(
    batchId: string,
    payload: UpsertBatchSchedulePayload,
  ): Promise<BatchSchedule> {
    const { data } = await http.post<ApiEnvelope<BatchSchedule>>(
      `/platform/talent/batches/${encodeURIComponent(batchId)}/schedules`,
      payload,
    )
    return data.data
  },

  async updateAdminBatchSchedule(
    scheduleId: string,
    payload: UpsertBatchSchedulePayload,
  ): Promise<BatchSchedule> {
    const { data } = await http.patch<ApiEnvelope<BatchSchedule>>(
      `/platform/talent/schedules/${encodeURIComponent(scheduleId)}`,
      payload,
    )
    return data.data
  },

  async deleteAdminBatchSchedule(scheduleId: string): Promise<void> {
    await http.delete(`/platform/talent/schedules/${encodeURIComponent(scheduleId)}`)
  },

  async createAdminBatch(payload: CreateTalentBatchPayload): Promise<AdminTalentBatch> {
    const { data } = await http.post<ApiEnvelope<AdminTalentBatch>>(
      '/platform/talent/batches',
      payload,
    )
    return data.data
  },

  async updateAdminBatch(id: string, payload: UpdateTalentBatchPayload): Promise<AdminTalentBatch> {
    const { data } = await http.patch<ApiEnvelope<AdminTalentBatch>>(
      `/platform/talent/batches/${encodeURIComponent(id)}`,
      payload,
    )
    return data.data
  },

  async listAdminApplications(
    params: AdminTalentFilterParams = {},
  ): Promise<AdminTalentApplicationList> {
    const { data } = await http.get<ApiEnvelope<AdminTalentApplicationList>>(
      '/platform/talent/applications',
      { params },
    )
    return data.data
  },

  async getAdminApplication(id: string): Promise<AdminTalentApplication> {
    const { data } = await http.get<ApiEnvelope<AdminTalentApplication>>(
      `/platform/talent/applications/${encodeURIComponent(id)}`,
    )
    return data.data
  },

  async updateApplicationStatus(
    id: string,
    payload: UpdateTalentStatusPayload,
  ): Promise<UpdateTalentStatusResult> {
    const { data } = await http.patch<ApiEnvelope<UpdateTalentStatusResult>>(
      `/platform/talent/applications/${encodeURIComponent(id)}/status`,
      payload,
    )
    return data.data
  },

  async bulkUpdateApplicationStatus(
    payload: BulkTalentStatusPayload,
  ): Promise<BulkTalentStatusResult> {
    const { data } = await http.post<ApiEnvelope<BulkTalentStatusResult>>(
      '/platform/talent/applications/bulk-status',
      payload,
    )
    return data.data
  },

  async exportApplicationsCsv(params: AdminTalentFilterParams = {}): Promise<Blob> {
    const response = await http.get<Blob>('/platform/talent/applications/export.csv', {
      params,
      responseType: 'blob',
    })
    return response.data
  },
}
