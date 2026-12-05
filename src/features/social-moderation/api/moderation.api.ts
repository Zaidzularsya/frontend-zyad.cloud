import { http } from '@/lib/http'
import type { ApiEnvelope } from '@/types/api'
import type {
  ModerationActionInput,
  ModerationQueuePage,
  ModerationReportStatus,
  ModerationSummary,
  ModerationTarget,
  ModerationTargetType,
  PurgeResult,
  QuarantinePage,
  SocialPlatformSettings,
  SocialPostRevision,
  SocialStorageUsage,
  SocialUserQuota,
} from '@/features/social-moderation/types'

const BASE = '/social/moderation'

async function unwrap<T>(promise: Promise<{ data: ApiEnvelope<T> }>): Promise<T> {
  const response = await promise
  return response.data.data
}

export interface QueueParams {
  status: ModerationReportStatus
  target_type?: ModerationTargetType | ''
  cursor?: string | null
  limit?: number
}

export interface QuarantineParams {
  cursor?: string | null
  limit?: number
}

function actionRequest(input: ModerationActionInput) {
  const { kind, id, reason, until } = input
  switch (kind) {
    case 'restore-post':
      return http.post(`${BASE}/posts/${id}/restore`, { reason })
    case 'remove-post':
      return http.post(`${BASE}/posts/${id}/remove`, { reason })
    case 'restore-comment':
      return http.post(`${BASE}/comments/${id}/restore`, { reason })
    case 'remove-comment':
      return http.post(`${BASE}/comments/${id}/remove`, { reason })
    case 'suspend':
      return http.post(`${BASE}/users/${id}/suspend`, { reason, until: until ?? null })
    case 'unsuspend':
      return http.post(`${BASE}/users/${id}/unsuspend`, { reason })
    case 'dismiss':
      return http.post(`${BASE}/reports/${id}/dismiss`, { reason })
  }
}

export const moderationApi = {
  summary: () => unwrap<ModerationSummary>(http.get(`${BASE}/summary`)),

  queue: (params: QueueParams) =>
    unwrap<ModerationQueuePage>(
      http.get(`${BASE}/reports`, {
        params: {
          status: params.status,
          target_type: params.target_type || undefined,
          cursor: params.cursor || undefined,
          limit: params.limit,
        },
      }),
    ),

  target: (type: ModerationTargetType, id: string) =>
    unwrap<ModerationTarget>(http.get(`${BASE}/targets/${type}/${id}`)),

  act: async (input: ModerationActionInput) => {
    await actionRequest(input)
  },

  // Photos have no public URL; fetch the bytes with the authenticated client.
  mediaBlob: async (mediaId: string, variant: 'large' | 'thumb' = 'large') => {
    const response = await http.get<Blob>(`${BASE}/media/${mediaId}/content`, {
      params: { variant },
      responseType: 'blob',
    })
    return response.data
  },

  storage: () => unwrap<SocialStorageUsage>(http.get(`${BASE}/storage`)),

  userQuota: (userId: string) => unwrap<SocialUserQuota>(http.get(`${BASE}/users/${userId}/quota`)),

  setUserQuota: async (userId: string, quotaBytes: number | null, reason: string) => {
    await http.put(`${BASE}/users/${userId}/quota`, { quota_bytes: quotaBytes, reason })
  },

  quarantine: (params: QuarantineParams) =>
    unwrap<QuarantinePage>(
      http.get(`${BASE}/quarantine`, {
        params: { cursor: params.cursor || undefined, limit: params.limit },
      }),
    ),

  settings: () => unwrap<SocialPlatformSettings>(http.get(`${BASE}/settings`)),

  setSettings: (postEditWindowMinutes: number) =>
    unwrap<SocialPlatformSettings>(
      http.put(`${BASE}/settings`, { post_edit_window_minutes: postEditWindowMinutes }),
    ),

  revisions: (postId: string) =>
    unwrap<SocialPostRevision[]>(http.get(`${BASE}/posts/${postId}/revisions`)),

  // DELETE carries a JSON body ({reason}); axios only sends it through `data`.
  purgePost: (postId: string, reason: string) =>
    unwrap<PurgeResult>(http.delete(`${BASE}/quarantine/posts/${postId}`, { data: { reason } })),
}
