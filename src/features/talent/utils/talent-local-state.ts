import type { BatchSchedule } from '../types'

// ============================================================================
// SHARED LOCAL STATE HELPERS (CURRICULUM PROGRESS, ATTENDANCE, COMMUNITY FEED)
// Keeps Dashboard, Status Roadmap, Curriculum, Attendance & Forum in sync.
// ============================================================================

export function curriculumProgressKey(userId: string | undefined, batchId: string): string {
  return `zyad_talent_curriculum_done:${userId || 'guest'}:${batchId || 'none'}`
}

export function readCompletedMaterialIds(userId: string | undefined, batchId: string): Set<string> {
  if (!batchId || typeof window === 'undefined') return new Set()
  try {
    const raw = window.localStorage.getItem(curriculumProgressKey(userId, batchId))
    if (!raw) return new Set()
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((item): item is string => typeof item === 'string'))
  } catch {
    return new Set()
  }
}

export function writeCompletedMaterialIds(
  userId: string | undefined,
  batchId: string,
  ids: Set<string>,
): void {
  if (!batchId || typeof window === 'undefined') return
  try {
    window.localStorage.setItem(
      curriculumProgressKey(userId, batchId),
      JSON.stringify(Array.from(ids)),
    )
  } catch {
    // Ignore storage quota errors
  }
}

// ============================================================================
// ATTENDANCE (LIVE SESSIONS + CHECK-IN + LEAVE REQUESTS)
// ============================================================================

export type LiveSessionStatus = 'hadir' | 'terbuka' | 'mendatang' | 'izin' | 'tidak_hadir'
export type LeaveRequestCategory = 'Sakit' | 'Izin' | 'Kendala Teknis'
export type LeaveRequestStatus = 'Menunggu Review' | 'Disetujui' | 'Ditolak'

export interface LiveSessionItem {
  id: string
  sessionNumber: string
  topic: string
  dateLabel: string
  timeRange: string
  mentorName: string
  mentorRole: string
  method: string
  checkedInAt: string | null
  status: LiveSessionStatus
  summary: string
  recordingUrl: string
  meetingUrl: string
}

export interface LeaveRequestItem {
  id: string
  sessionId: string
  sessionLabel: string
  category: LeaveRequestCategory
  reason: string
  attachmentName: string
  status: LeaveRequestStatus
  createdAt: string
}

export interface AttendanceStoreState {
  checkIns: Record<string, { checkedInAt: string; method: string }>
  leaveRequests: LeaveRequestItem[]
}

export function attendanceStorageKey(userId: string | undefined, batchId: string): string {
  return `zyad_talent_attendance_v1:${userId || 'guest'}:${batchId || 'none'}`
}

export function readAttendanceState(
  userId: string | undefined,
  batchId: string,
): AttendanceStoreState {
  if (!batchId || typeof window === 'undefined') {
    return { checkIns: {}, leaveRequests: [] }
  }
  try {
    const raw = window.localStorage.getItem(attendanceStorageKey(userId, batchId))
    if (!raw) return { checkIns: {}, leaveRequests: [] }
    const parsed = JSON.parse(raw) as Partial<AttendanceStoreState>
    return {
      checkIns: parsed.checkIns && typeof parsed.checkIns === 'object' ? parsed.checkIns : {},
      leaveRequests: Array.isArray(parsed.leaveRequests) ? parsed.leaveRequests : [],
    }
  } catch {
    return { checkIns: {}, leaveRequests: [] }
  }
}

export function writeAttendanceState(
  userId: string | undefined,
  batchId: string,
  state: AttendanceStoreState,
): void {
  if (!batchId || typeof window === 'undefined') return
  try {
    window.localStorage.setItem(attendanceStorageKey(userId, batchId), JSON.stringify(state))
  } catch {
    // Ignore storage quota errors
  }
}

export function buildBatchLiveSessions(
  schedules: BatchSchedule[],
  store: AttendanceStoreState,
  isHistory: boolean,
): LiveSessionItem[] {
  const learningPhase = schedules.find((s) => s.phase_kind === 'learning')
  const phaseLabel = learningPhase ? learningPhase.title : 'Bootcamp Zero to Project'

  const baseSessions: LiveSessionItem[] = [
    {
      id: 'sess-01',
      sessionNumber: 'Sesi 01',
      topic: 'Kickoff Bootcamp, Pemetaan Alur ISP & Ekspektasi QA',
      dateLabel: 'Senin, 22 Feb 2027',
      timeRange: '19.30 - 21.00 WIB',
      mentorName: 'Yulianto Pratama',
      mentorRole: 'Lead Solution Architect',
      method: 'Check-In Portal',
      checkedInAt: '19.28 WIB',
      status: 'hadir',
      summary:
        'Pengenalan struktur 8 minggu, pembagian dua jalur peran (Solution Engineer & QA), serta demo standar kualitas proyek internal.',
      recordingUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      meetingUrl: '',
    },
    {
      id: 'sess-02',
      sessionNumber: 'Sesi 02',
      topic: 'Bedah Flowchart Gangguan, SLA & Observability Dasar',
      dateLabel: 'Kamis, 25 Feb 2027',
      timeRange: '19.30 - 21.00 WIB',
      mentorName: 'Hendra Wijaya',
      mentorRole: 'Principal QA Engineer',
      method: 'Check-In Portal',
      checkedInAt: '19.32 WIB',
      status: 'hadir',
      summary:
        'Studi kasus alur penanganan tiket gangguan pelanggan ISP, eskalasi SLA, dan pencatatan metrik latency serta error rate.',
      recordingUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      meetingUrl: '',
    },
    {
      id: 'sess-03',
      sessionNumber: 'Sesi 03',
      topic: 'Klinik Desain ERD 3NF, Indexing PostgreSQL & Review Tugas',
      dateLabel: 'Hari Ini · Sesi Live Dibuka',
      timeRange: '19.30 - 21.15 WIB',
      mentorName: 'Yulianto Pratama',
      mentorRole: 'Lead Solution Architect',
      method: 'Menunggu Check-In',
      checkedInAt: null,
      status: isHistory ? 'hadir' : 'terbuka',
      summary: `Sesi praktik langsung untuk ${phaseLabel}: review skema database relasional, analisis EXPLAIN ANALYZE, dan sesi tanya-jawab teknis.`,
      recordingUrl: '',
      meetingUrl: 'https://meet.google.com/zyad-bootcamp-live',
    },
    {
      id: 'sess-04',
      sessionNumber: 'Sesi 04',
      topic: 'Standar QA Test Plan, Edge Case Matrix & Bug Triage',
      dateLabel: 'Kamis, 4 Mar 2027',
      timeRange: '19.30 - 21.00 WIB',
      mentorName: 'Hendra Wijaya',
      mentorRole: 'Principal QA Engineer',
      method: 'Terjadwal',
      checkedInAt: null,
      status: isHistory ? 'tidak_hadir' : 'mendatang',
      summary:
        'Penyusunan test case positif/negatif, verifikasi responsif mobile 375px, dan pelaporan bug reproduktif sebelum sprint proyek internal.',
      recordingUrl: '',
      meetingUrl: '',
    },
    {
      id: 'sess-05',
      sessionNumber: 'Sesi 05',
      topic: 'Kickoff Sprint Proyek Internal & Penetapan Kriteria Kelayakan',
      dateLabel: 'Senin, 15 Mar 2027',
      timeRange: '19.30 - 21.00 WIB',
      mentorName: 'Yulianto Pratama',
      mentorRole: 'Lead Solution Architect',
      method: 'Terjadwal',
      checkedInAt: null,
      status: isHistory ? 'hadir' : 'mendatang',
      summary:
        'Pembagian peran tim Solution Engineer dan QA, walkthrough requirement proyek internal pertama, dan penjadwalan demo evaluasi.',
      recordingUrl: '',
      meetingUrl: '',
    },
  ]

  const leaveBySession = new Map<string, LeaveRequestItem>()
  for (const lr of store.leaveRequests) {
    leaveBySession.set(lr.sessionId, lr)
  }

  return baseSessions.map((session) => {
    const localCheckIn = store.checkIns[session.id]
    if (localCheckIn) {
      return {
        ...session,
        status: 'hadir' as LiveSessionStatus,
        checkedInAt: localCheckIn.checkedInAt,
        method: localCheckIn.method,
      }
    }
    const leave = leaveBySession.get(session.id)
    if (leave && leave.status !== 'Ditolak') {
      return {
        ...session,
        status: 'izin' as LiveSessionStatus,
        method: `Izin (${leave.category})`,
      }
    }
    return session
  })
}

export function computeAttendancePercent(sessions: LiveSessionItem[]): {
  attendedCount: number
  eligibleCount: number
  percent: number
} {
  const eligible = sessions.filter((s) => s.status !== 'mendatang')
  const attended = eligible.filter((s) => s.status === 'hadir').length
  if (eligible.length === 0) return { attendedCount: 0, eligibleCount: 0, percent: 100 }
  return {
    attendedCount: attended,
    eligibleCount: eligible.length,
    percent: Math.round((attended / eligible.length) * 100),
  }
}
