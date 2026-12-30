export type TalentBatchStatus = 'draft' | 'open' | 'closed' | 'archived'

export type TalentApplicationStatus =
  | 'registered'
  | 'invited'
  | 'accepted'
  | 'waitlisted'
  | 'rejected'

export type TalentRateUnit = 'per_project' | 'per_week' | 'per_month'

export type TalentBackground =
  | 'non_tech'
  | 'student'
  | 'it_support'
  | 'network_infra'
  | 'junior_dev'
  | 'career_switcher'
  | 'other'

export type TalentRoleInterest =
  | 'solution_engineer'
  | 'analyst_coordinator'
  | 'builder'
  | 'qa'
  | 'data_ops'

export type TalentRegistrationState = 'open' | 'upcoming' | 'expired' | 'closed'

export interface PublicTalentBatch {
  id: string
  slug: string
  title: string
  description: string
  status: TalentBatchStatus
  capacity: number
  registration_opens_at?: string | null
  registration_closes_at?: string | null
  starts_at?: string | null
  ends_at?: string | null
  is_registration_open?: boolean
  registration_state?: TalentRegistrationState
}

export interface MyTalentApplication {
  id: string
  batch_id: string
  batch_slug: string
  batch_title: string
  full_name: string
  email: string
  whatsapp: string
  city: string
  background: TalentBackground
  experience_summary: string
  role_interest: TalentRoleInterest
  device_specs: string
  weekly_hours: number
  motivation: string
  portfolio_url: string
  expected_rate_amount: number
  expected_rate_unit: TalentRateUnit
  rate_notes: string
  is_age_18_plus: boolean
  consent_selection_data: boolean
  consent_selection_at: string
  consent_client_sharing: boolean
  consent_client_sharing_at?: string | null
  status: TalentApplicationStatus
  data_deletion_requested_at?: string | null
  created_at: string
  updated_at: string
}

export interface MyTalentPortalState {
  active_batch: PublicTalentBatch | null
  application: MyTalentApplication | null
  batches?: PublicTalentBatch[]
  applications?: MyTalentApplication[]
}

export type TalentBatchAccessMode =
  | 'active'
  | 'pending'
  | 'history_failed'
  | 'history_closed'
  | 'locked_unenrolled'

export type TalentDocumentType = 'ktp' | 'cv' | 'certificate' | 'portfolio' | 'other'

export interface TalentDocument {
  id: string
  doc_type: TalentDocumentType
  title: string
  file_name: string
  content_type: string
  file_size: number
  created_at: string
}

export type BatchRoleScope = 'all' | 'solution_engineer' | 'qa'
export type BatchTaskKind = 'assignment' | 'questionnaire' | 'project_requirement'
export type BatchSchedulePhaseKind =
  | 'registration'
  | 'learning'
  | 'task'
  | 'assessment'
  | 'announcement'
  | 'custom'

export interface BatchSchedule {
  id: string
  batch_id: string
  phase_kind: BatchSchedulePhaseKind
  custom_label?: string
  title: string
  description: string
  starts_at: string
  ends_at: string
  sort_order: number
  is_published: boolean
  created_at: string
  updated_at: string
}

export interface UpsertBatchSchedulePayload {
  phase_kind: BatchSchedulePhaseKind
  custom_label?: string
  title: string
  description: string
  starts_at: string
  ends_at: string
  sort_order: number
  is_published: boolean
}

export interface BatchMaterial {
  id: string
  batch_id: string
  week_label: string
  title: string
  description: string
  role_scope: BatchRoleScope
  duration_label: string
  video_url: string
  has_pdf: boolean
  pdf_file_name: string
  pdf_file_size: number
  has_thumbnail: boolean
  sort_order: number
  is_published: boolean
  created_at: string
  updated_at: string
}

export interface QuestionnaireQuestion {
  question: string
  type: 'text' | 'textarea' | 'single_choice'
  required: boolean
  options?: string[]
}

export interface BatchTask {
  id: string
  batch_id: string
  kind: BatchTaskKind
  stage_label: string
  title: string
  description: string
  role_scope: BatchRoleScope
  deliverable: string
  qa_criteria: string
  questions: QuestionnaireQuestion[]
  weight_percent: number
  due_at?: string | null
  sort_order: number
  is_published: boolean
  created_at: string
  updated_at: string
}

export type ForumPostCategory = 'pengumuman' | 'diskusi' | 'tanya_qa' | 'showcase'

export interface BatchAnnouncementComment {
  id: string
  announcement_id: string
  batch_id: string
  user_id?: string | null
  author_name: string
  author_role: string
  is_mentor: boolean
  body: string
  likes_count: number
  liked_by_me: boolean
  created_at: string
  updated_at: string
}

export interface BatchAnnouncement {
  id: string
  batch_id: string
  category?: ForumPostCategory
  author_name?: string
  author_role?: string
  is_mentor?: boolean
  title: string
  body: string
  code_snippet?: string
  code_lang?: string
  tags?: string[]
  is_pinned: boolean
  is_published: boolean
  likes_count?: number
  liked_by_me?: boolean
  bookmarked_by_me?: boolean
  comments?: BatchAnnouncementComment[]
  created_by?: string | null
  created_at: string
  updated_at: string
}

export interface AdminBatchControl {
  batch: AdminTalentBatch
  materials: BatchMaterial[]
  tasks: BatchTask[]
  announcements: BatchAnnouncement[]
  schedules: BatchSchedule[]
}

export type TaskSubmissionStatus = 'draft' | 'submitted' | 'graded'

export interface TalentTaskSubmission {
  id: string
  task_id: string
  batch_id: string
  status: TaskSubmissionStatus
  submission_url: string
  demo_url: string
  notes: string
  answers: string[]
  qa_checks: boolean[]
  score?: number | null
  mentor_feedback: string
  submitted_at?: string | null
  graded_at?: string | null
  created_at: string
  updated_at: string
}

export interface UpsertMyTaskSubmissionPayload {
  status: 'draft' | 'submitted'
  submission_url: string
  demo_url: string
  notes: string
  answers: string[]
  qa_checks: boolean[]
}

export interface BatchContentBundle {
  batch: PublicTalentBatch
  materials: BatchMaterial[]
  tasks: BatchTask[]
  announcements: BatchAnnouncement[]
  schedules: BatchSchedule[]
  submissions?: TalentTaskSubmission[]
}

export interface UpsertBatchMaterialForm {
  week_label: string
  title: string
  description: string
  role_scope: BatchRoleScope
  duration_label: string
  video_url: string
  sort_order: number
  is_published: boolean
  pdf_file?: File | null
  thumbnail_file?: File | null
  remove_pdf?: boolean
  remove_thumbnail?: boolean
}

export interface UpsertBatchTaskPayload {
  kind: BatchTaskKind
  stage_label: string
  title: string
  description: string
  role_scope: BatchRoleScope
  deliverable: string
  qa_criteria: string
  questions: QuestionnaireQuestion[]
  weight_percent: number
  due_at?: string | null
  sort_order: number
  is_published: boolean
}

export interface UpsertBatchAnnouncementPayload {
  category?: ForumPostCategory
  title: string
  body: string
  code_snippet?: string
  code_lang?: string
  tags?: string[]
  is_pinned: boolean
  is_published: boolean
}

export interface CreateTalentForumPostPayload {
  category: Exclude<ForumPostCategory, 'pengumuman'>
  title: string
  body: string
  code_snippet?: string
  code_lang?: string
  tags?: string[]
}

export interface CreateForumCommentPayload {
  body: string
}

export interface ForumToggleResult {
  active: boolean
  count?: number
}

export interface SubmitTalentApplicationPayload {
  batch_id?: string
  full_name: string
  whatsapp: string
  city: string
  background: TalentBackground
  experience_summary: string
  role_interest: TalentRoleInterest
  device_specs: string
  weekly_hours: number
  motivation: string
  portfolio_url: string
  expected_rate_amount: number
  expected_rate_unit: TalentRateUnit
  rate_notes: string
  is_age_18_plus: boolean
  consent_selection_data: boolean
  consent_client_sharing: boolean
}

export interface UpdateMyTalentApplicationPayload {
  full_name?: string
  whatsapp?: string
  city?: string
  background?: TalentBackground
  experience_summary?: string
  role_interest?: TalentRoleInterest
  device_specs?: string
  weekly_hours?: number
  motivation?: string
  portfolio_url?: string
  expected_rate_amount?: number
  expected_rate_unit?: TalentRateUnit
  rate_notes?: string
  consent_client_sharing?: boolean
}

export interface AdminTalentBatch extends PublicTalentBatch {
  application_count: number
  status_counts: Record<string, number>
  material_count?: number
  task_count?: number
  announcement_count?: number
  schedule_count?: number
  created_at: string
  updated_at: string
}

export interface CreateTalentBatchPayload {
  slug: string
  title: string
  description: string
  status: TalentBatchStatus
  capacity: number
  registration_opens_at?: string | null
  registration_closes_at?: string | null
  starts_at?: string | null
  ends_at?: string | null
}

export interface UpdateTalentBatchPayload {
  title?: string
  description?: string
  status?: TalentBatchStatus
  capacity?: number
  registration_opens_at?: string | null
  registration_closes_at?: string | null
  starts_at?: string | null
  ends_at?: string | null
}

export interface AdminTalentApplication extends MyTalentApplication {
  user_id: string
  admin_notes: string
  reviewed_by?: string | null
  reviewed_at?: string | null
}

export interface AdminTalentSummary {
  total: number
  registered: number
  invited: number
  accepted: number
  waitlisted: number
  rejected: number
}

export interface AdminTalentApplicationList {
  items: AdminTalentApplication[]
  summary: AdminTalentSummary
  total: number
  page: number
  per_page: number
}

export interface AdminTalentFilterParams {
  batch_id?: string
  status?: string
  background?: string
  rate_unit?: string
  search?: string
  page?: number
  per_page?: number
}

export interface UpdateTalentStatusPayload {
  status: TalentApplicationStatus
  admin_notes?: string
  notify_email?: boolean
}

export interface UpdateTalentStatusResult {
  application: AdminTalentApplication
  email_notified: boolean
  email_error?: string
}
