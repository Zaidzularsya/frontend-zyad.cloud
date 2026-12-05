export type ModerationTargetType = 'post' | 'comment' | 'user'
export type ModerationReportStatus = 'open' | 'resolved' | 'dismissed'

export interface ModerationPerson {
  id: string
  name: string
  username: string | null
}

export interface ModerationQueueItem {
  target_type: ModerationTargetType
  target_id: string
  target: {
    excerpt: string
    author: ModerationPerson | null
    moderation_state: string
    photo_count: number
  }
  report_count: number
  reasons: Record<string, number>
  latest_report_at: string
}

export interface ModerationQueuePage {
  items: ModerationQueueItem[]
  next_cursor: string | null
}

export interface ModerationSummary {
  open_reports: number
  hidden_pending_review: number
}

export interface ModerationPhoto {
  id: string
  // photo or video; a video's large variant is the MP4, thumb the poster.
  kind: 'photo' | 'video'
  width: number
  height: number
  quarantine_state: string
}

export interface ModerationReport {
  id: string
  reporter_id: string
  reporter_name: string
  reason: string
  note: string | null
  status: ModerationReportStatus
  created_at: string
  resolved_at: string | null
  resolution_note: string | null
}

export interface ModerationHistoryEvent {
  event: string
  actor_user_id: string | null
  actor_name: string | null
  reason: string
  created_at: string
}

export interface ModerationTarget {
  target_type: ModerationTargetType
  target_id: string
  body: string
  author: ModerationPerson | null
  page: { organization_id: string; name: string } | null
  post_id: string | null
  moderation_state: string
  deleted_by_author: boolean
  photos: ModerationPhoto[]
  reports: ModerationReport[]
  history: ModerationHistoryEvent[]
}

export interface SocialStorageUsage {
  active_bytes: number
  quarantine_bytes: number
  total_bytes: number
  cap_bytes: number
  percent: number | null
}

export interface SocialUserQuota {
  quota_bytes: number | null
  default_bytes: number
  used_bytes: number
}

export interface QuarantineItem {
  post_id: string
  author: ModerationPerson
  deleted_by: 'author' | 'moderator'
  deleted_at: string
  file_count: number
  total_bytes: number
  state: string
}

export interface QuarantinePage {
  items: QuarantineItem[]
  next_cursor: string | null
}

export interface PurgeResult {
  requested: number
  skipped: number
}

export type ModerationActionKind =
  | 'restore-post'
  | 'remove-post'
  | 'restore-comment'
  | 'remove-comment'
  | 'suspend'
  | 'unsuspend'
  | 'dismiss'

export interface ModerationActionInput {
  kind: ModerationActionKind
  /** Post/comment/user/report id, depending on `kind`. */
  id: string
  reason: string
  /** ISO timestamp, only for `suspend`. */
  until?: string | null
}

export interface QueueFilters {
  status: ModerationReportStatus
  target_type: ModerationTargetType | ''
  reason: string
}

export interface SocialPlatformSettings {
  /** How long after publishing an author may edit a post; 0 = no limit. */
  post_edit_window_minutes: number
  updated_by: string | null
  updated_at: string | null
}

/** A post as it was before one of the author's edits (oldest first). */
export interface SocialPostRevision {
  revision: number
  body: string
  media_ids: string[]
  edited_by: string | null
  created_at: string
}
