<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import {
  ArrowRight,
  BadgeCheck,
  Bookmark,
  Check,
  Code2,
  Copy,
  Hash,
  Heart,
  History,
  Lock,
  MessageCircle,
  Pin,
  Search,
  Send,
  Share2,
  ShieldAlert,
  X,
} from 'lucide-vue-next'

import { useToast } from '@/components/ui/toast'
import { useAuthStore } from '@/stores/auth.store'

import { useMyBatchContentQuery } from '../api/talent.queries'
import { useTalentBatchContext } from '../composables/useTalentBatchContext'
import { formatDateShort, roleInterestLabel } from '../utils/format'

type FeedCategory = 'pengumuman' | 'diskusi' | 'tanya_qa' | 'showcase'
type FeedFilterTab = 'all' | FeedCategory | 'saved'
type FeedSort = 'latest' | 'popular'

interface FeedReply {
  id: string
  authorName: string
  authorRole: string
  isMentor: boolean
  body: string
  createdAtLabel: string
  likes: number
  likedByMe: boolean
}

interface FeedPost {
  id: string
  source: 'official' | 'community'
  isPinned: boolean
  category: FeedCategory
  authorName: string
  authorRole: string
  isMentor: boolean
  createdAtMs: number
  createdAtLabel: string
  title: string
  body: string
  codeSnippet?: string
  codeLang?: string
  shortcutLink?: { label: string; subtitle: string; to: { name: string } }
  tags: string[]
  likes: number
  likedByMe: boolean
  bookmarked: boolean
  replies: FeedReply[]
}

interface StoredForumData {
  customPosts: FeedPost[]
  likedPostIds: string[]
  bookmarkedPostIds: string[]
  extraReplies: Record<string, FeedReply[]>
  likedReplyIds: string[]
}

const router = useRouter()
const auth = useAuthStore()
const toast = useToast()
const { selectedEntry, masterProfile, selectBatch } = useTalentBatchContext()

const batchId = computed(() => selectedEntry.value?.batch.id ?? '')
const batchContentQuery = useMyBatchContentQuery(() => batchId.value)
const announcements = computed(() => batchContentQuery.data.value?.announcements ?? [])

const isLocked = computed(() => Boolean(selectedEntry.value?.isProgramLocked))
const isReadOnlyHistory = computed(() => Boolean(selectedEntry.value?.isHistory))

const currentUserName = computed(
  () =>
    selectedEntry.value?.application?.full_name ||
    masterProfile.value?.full_name ||
    auth.user?.name ||
    'Peserta',
)
const currentUserRole = computed(() =>
  selectedEntry.value?.application
    ? roleInterestLabel(selectedEntry.value.application.role_interest)
    : 'Peserta Bootcamp',
)

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'ZT'
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase()
}

function avatarTone(isMentor: boolean, role: string): string {
  if (isMentor) return 'bg-[#0A5378] text-white'
  if (role.toLowerCase().includes('qa')) return 'bg-[#0D7A70] text-white'
  return 'bg-sky-100 text-[#0A5378] dark:bg-sky-900/60 dark:text-sky-200'
}

// =========================================================================
// PERSISTED COMMUNITY INTERACTIONS (PER USER + BATCH)
// =========================================================================
const storageKey = computed(
  () => `zyad_talent_forum_v1:${auth.user?.id || 'guest'}:${batchId.value || 'none'}`,
)

const storedData = ref<StoredForumData>({
  customPosts: [],
  likedPostIds: [],
  bookmarkedPostIds: [],
  extraReplies: {},
  likedReplyIds: [],
})

function loadForumData() {
  if (!batchId.value || typeof window === 'undefined') return
  try {
    const raw = window.localStorage.getItem(storageKey.value)
    if (!raw) {
      storedData.value = {
        customPosts: [],
        likedPostIds: [],
        bookmarkedPostIds: [],
        extraReplies: {},
        likedReplyIds: [],
      }
      return
    }
    const parsed = JSON.parse(raw) as Partial<StoredForumData>
    storedData.value = {
      customPosts: Array.isArray(parsed.customPosts) ? parsed.customPosts : [],
      likedPostIds: Array.isArray(parsed.likedPostIds) ? parsed.likedPostIds : [],
      bookmarkedPostIds: Array.isArray(parsed.bookmarkedPostIds) ? parsed.bookmarkedPostIds : [],
      extraReplies:
        parsed.extraReplies && typeof parsed.extraReplies === 'object' ? parsed.extraReplies : {},
      likedReplyIds: Array.isArray(parsed.likedReplyIds) ? parsed.likedReplyIds : [],
    }
  } catch {
    // Ignore parse errors
  }
}

function persistForumData() {
  if (!batchId.value || typeof window === 'undefined') return
  try {
    window.localStorage.setItem(storageKey.value, JSON.stringify(storedData.value))
  } catch {
    // Ignore quota errors
  }
}

watch(storageKey, loadForumData, { immediate: true })

// Seeded baseline community discussions (clearly anchored to Bootcamp Solution Engineer & QA modules)
const BASE_COMMUNITY_POSTS: FeedPost[] = [
  {
    id: 'comm-qa-1',
    source: 'community',
    isPinned: false,
    category: 'tanya_qa',
    authorName: 'Rizky Pratama',
    authorRole: 'QA (Quality Assurance)',
    isMentor: false,
    createdAtMs: Date.parse('2026-12-28T14:20:00Z'),
    createdAtLabel: '28 Des 2026',
    title: 'Cara menulis skenario uji batas waktu SLA gangguan ISP di Modul 3?',
    body: 'Teman-teman QA dan mentor, saat menyusun Acceptance Matrix untuk tiket gangguan ISP yang melewati 4 jam kerja (eskalasi NOC), apakah kita perlu memisahkan test case jam operasional vs akhir pekan?',
    shortcutLink: {
      label: 'Buka Modul 3: QA Test Plan & Bug Triage',
      subtitle: 'Referensi struktur skenario positif, negatif, dan edge case',
      to: { name: 'talent-curriculum' },
    },
    tags: ['qa-checklist', 'sla-isp', 'modul-3'],
    likes: 7,
    likedByMe: false,
    bookmarked: false,
    replies: [
      {
        id: 'rep-1',
        authorName: 'Hendra Wijaya',
        authorRole: 'Principal QA Mentor',
        isMentor: true,
        body: 'Ya, pisahkan minimal 2 skenario: eskalasi jam kerja normal dan batas eskalasi di luar jam kerja. Sertakan juga verifikasi status timestamp dalam WIB.',
        createdAtLabel: '28 Des 2026',
        likes: 4,
        likedByMe: false,
      },
      {
        id: 'rep-2',
        authorName: 'Dina Maharani',
        authorRole: 'Solution Engineer (SA & Builder)',
        isMentor: false,
        body: 'Setuju, dari sisi builder tabel sla_rules juga memisahkan flag business_hours agar query hitung keterlambatan tidak bias.',
        createdAtLabel: '28 Des 2026',
        likes: 2,
        likedByMe: false,
      },
    ],
  },
  {
    id: 'comm-diskusi-2',
    source: 'community',
    isPinned: false,
    category: 'diskusi',
    authorName: 'Dina Maharani',
    authorRole: 'Solution Engineer (SA & Builder)',
    isMentor: false,
    createdAtMs: Date.parse('2026-12-28T09:10:00Z'),
    createdAtLabel: '28 Des 2026',
    title: 'Optimasi indeks komposit untuk 10 Query SQL Gerbang Minggu 4',
    body: 'Berbagi temuan dari latihan EXPLAIN ANALYZE di tugas ERD & 10 Query SQL. Menggabungkan kolom status dan created_at pada indeks komposit memangkas waktu eksekusi dari Seq Scan ke Index Scan.',
    codeLang: 'sql',
    codeSnippet: `CREATE INDEX CONCURRENTLY idx_tickets_status_created
  ON support_tickets (status, created_at DESC)
  WHERE deleted_at IS NULL;

EXPLAIN ANALYZE
SELECT id, customer_id, sla_due_at
FROM support_tickets
WHERE status = 'open'
ORDER BY created_at DESC
LIMIT 25;`,
    shortcutLink: {
      label: 'Lihat Tugas Gerbang Minggu 4 (ERD & 10 Query SQL)',
      subtitle: 'Bobot 20% · Cek deliverable dan kriteria QA',
      to: { name: 'talent-tasks' },
    },
    tags: ['postgresql', 'erd-sql', 'solution-engineer'],
    likes: 11,
    likedByMe: false,
    bookmarked: false,
    replies: [
      {
        id: 'rep-3',
        authorName: 'Yulianto Pratama',
        authorRole: 'Lead Solution Architect Mentor',
        isMentor: true,
        body: 'Contoh partial index WHERE deleted_at IS NULL ini sudah sesuai standar produksi. Pastikan lampirkan output buffer hit di file EXPLAIN ANALYZE Anda.',
        createdAtLabel: '28 Des 2026',
        likes: 5,
        likedByMe: false,
      },
    ],
  },
]

// Merge Official Admin Announcements + Stored Custom Posts + Baseline Community Posts
const allPosts = computed<FeedPost[]>(() => {
  const likedPosts = new Set(storedData.value.likedPostIds)
  const bookmarkedPosts = new Set(storedData.value.bookmarkedPostIds)
  const likedReplies = new Set(storedData.value.likedReplyIds)

  const officialPosts: FeedPost[] = announcements.value.map((ann) => ({
    id: `ann-${ann.id}`,
    source: 'official',
    isPinned: Boolean(ann.is_pinned),
    category: 'pengumuman',
    authorName: 'Tim Mentor Zyad Talent',
    authorRole: 'Super Admin & Mentor',
    isMentor: true,
    createdAtMs: Date.parse(ann.created_at) || Date.now(),
    createdAtLabel: formatDateShort(ann.created_at),
    title: ann.title,
    body: ann.body,
    tags: ann.is_pinned ? ['pengumuman', 'wajib-baca'] : ['pengumuman', 'jadwal-live'],
    likes: ann.is_pinned ? 9 : 4,
    likedByMe: false,
    bookmarked: false,
    replies: [],
  }))

  const combined = [...officialPosts, ...storedData.value.customPosts, ...BASE_COMMUNITY_POSTS]

  return combined.map((post) => {
    const extra = storedData.value.extraReplies[post.id] ?? []
    const mergedReplies = [...post.replies, ...extra].map((r) => ({
      ...r,
      likedByMe: likedReplies.has(r.id) ? !r.likedByMe : r.likedByMe,
      likes: likedReplies.has(r.id) ? r.likes + 1 : r.likes,
    }))
    const toggledLike = likedPosts.has(post.id)
    return {
      ...post,
      likedByMe: toggledLike,
      likes: toggledLike ? post.likes + 1 : post.likes,
      bookmarked: bookmarkedPosts.has(post.id),
      replies: mergedReplies,
    }
  })
})

// =========================================================================
// COMPOSER STATE (EXPANDS INLINE ON CLICK)
// =========================================================================
const COMPOSER_CATEGORIES = [
  { id: 'diskusi' as const, label: 'Diskusi Teknis' },
  { id: 'tanya_qa' as const, label: 'Tanya QA' },
  { id: 'showcase' as const, label: 'Showcase Progres' },
] as const

const FEED_TABS = [
  { id: 'all' as const, label: 'Semua Feed' },
  { id: 'pengumuman' as const, label: 'Pengumuman' },
  { id: 'diskusi' as const, label: 'Diskusi' },
  { id: 'tanya_qa' as const, label: 'Tanya QA' },
  { id: 'showcase' as const, label: 'Showcase' },
  { id: 'saved' as const, label: 'Tersimpan' },
] as const

const composerExpanded = ref(false)
const showCodeField = ref(false)
const composerError = ref('')
const composer = reactive({
  category: 'diskusi' as Exclude<FeedCategory, 'pengumuman'>,
  title: '',
  body: '',
  tagsInput: '',
  codeSnippet: '',
})

function submitNewPost() {
  if (isReadOnlyHistory.value) return
  composerError.value = ''
  if (composer.body.trim().length < 10) {
    composerError.value = 'Tuliskan isi diskusi atau pertanyaan minimal 10 karakter.'
    return
  }
  const parsedTags = composer.tagsInput
    .split(/[\s,]+/)
    .map((t) => t.replace(/^#/, '').trim().toLowerCase())
    .filter((t) => t.length > 1)
    .slice(0, 5)

  const newPost: FeedPost = {
    id: `post-${Date.now()}`,
    source: 'community',
    isPinned: false,
    category: composer.category,
    authorName: currentUserName.value,
    authorRole: currentUserRole.value,
    isMentor: false,
    createdAtMs: Date.now(),
    createdAtLabel: 'Baru saja',
    title: composer.title.trim(),
    body: composer.body.trim(),
    codeSnippet:
      showCodeField.value && composer.codeSnippet.trim() ? composer.codeSnippet.trim() : undefined,
    codeLang: showCodeField.value ? 'code' : undefined,
    tags: parsedTags.length > 0 ? parsedTags : [composer.category.replace('_', '-')],
    likes: 0,
    likedByMe: false,
    bookmarked: false,
    replies: [],
  }

  storedData.value = {
    ...storedData.value,
    customPosts: [newPost, ...storedData.value.customPosts],
  }
  persistForumData()

  composer.title = ''
  composer.body = ''
  composer.tagsInput = ''
  composer.codeSnippet = ''
  showCodeField.value = false
  composerExpanded.value = false
  toast.success('Kiriman Anda berhasil dipublikasikan ke Feed Batch.')
}

// =========================================================================
// FILTER, SEARCH, TAG & SORT
// =========================================================================
const filterTab = ref<FeedFilterTab>('all')
const searchQuery = ref('')
const activeTag = ref('')
const sortBy = ref<FeedSort>('latest')

const filteredPosts = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const list = allPosts.value.filter((p) => {
    if (filterTab.value === 'saved' && !p.bookmarked) return false
    if (
      filterTab.value !== 'all' &&
      filterTab.value !== 'saved' &&
      p.category !== filterTab.value
    ) {
      return false
    }
    if (activeTag.value && !p.tags.includes(activeTag.value)) return false
    if (q) {
      const hay = `${p.title} ${p.body} ${p.authorName} ${p.tags.join(' ')}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })

  return [...list].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1
    if (sortBy.value === 'popular') {
      const scoreA = a.likes + a.replies.length * 2
      const scoreB = b.likes + b.replies.length * 2
      if (scoreB !== scoreA) return scoreB - scoreA
    }
    return b.createdAtMs - a.createdAtMs
  })
})

const pinnedPosts = computed(() =>
  allPosts.value.filter((p) => p.isPinned || p.source === 'official').slice(0, 4),
)

const trendingTags = computed(() => {
  const counts = new Map<string, number>()
  for (const post of allPosts.value) {
    for (const tag of post.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7)
    .map(([tag, count]) => ({ tag, count }))
})

const activeContributors = computed(() => {
  const map = new Map<string, { name: string; role: string; isMentor: boolean; count: number }>()
  for (const p of allPosts.value) {
    const existing = map.get(p.authorName)
    if (existing) existing.count += 1
    else
      map.set(p.authorName, {
        name: p.authorName,
        role: p.authorRole,
        isMentor: p.isMentor,
        count: 1,
      })
    for (const r of p.replies) {
      const ex = map.get(r.authorName)
      if (ex) ex.count += 1
      else
        map.set(r.authorName, {
          name: r.authorName,
          role: r.authorRole,
          isMentor: r.isMentor,
          count: 1,
        })
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 4)
})

// =========================================================================
// INTERACTIONS: LIKE, BOOKMARK, COPY, SHARE, THREADED REPLIES
// =========================================================================
const replyDrafts = reactive<Record<string, string>>({})
const expandedReplies = ref<Set<string>>(new Set())
const copiedCodeId = ref<string | null>(null)

function toggleLikePost(postId: string) {
  const exists = storedData.value.likedPostIds.includes(postId)
  storedData.value = {
    ...storedData.value,
    likedPostIds: exists
      ? storedData.value.likedPostIds.filter((id) => id !== postId)
      : [...storedData.value.likedPostIds, postId],
  }
  persistForumData()
}

function toggleBookmark(postId: string) {
  const exists = storedData.value.bookmarkedPostIds.includes(postId)
  storedData.value = {
    ...storedData.value,
    bookmarkedPostIds: exists
      ? storedData.value.bookmarkedPostIds.filter((id) => id !== postId)
      : [...storedData.value.bookmarkedPostIds, postId],
  }
  persistForumData()
  toast.success(
    exists ? 'Kiriman dihapus dari daftar Tersimpan.' : 'Kiriman disimpan ke tab Tersimpan.',
  )
}

function toggleLikeReply(replyId: string) {
  const exists = storedData.value.likedReplyIds.includes(replyId)
  storedData.value = {
    ...storedData.value,
    likedReplyIds: exists
      ? storedData.value.likedReplyIds.filter((id) => id !== replyId)
      : [...storedData.value.likedReplyIds, replyId],
  }
  persistForumData()
}

async function copyCode(postId: string, snippet: string) {
  try {
    await navigator.clipboard.writeText(snippet)
    copiedCodeId.value = postId
    toast.success('Cuplikan kode berhasil disalin.')
    window.setTimeout(() => {
      if (copiedCodeId.value === postId) copiedCodeId.value = null
    }, 2000)
  } catch {
    toast.error('Gagal menyalin kode ke clipboard.')
  }
}

async function sharePost(postId: string) {
  const url = `${window.location.origin}${window.location.pathname}#post-${postId}`
  try {
    await navigator.clipboard.writeText(url)
    toast.success('Tautan kiriman berhasil disalin.')
  } catch {
    toast.success('Tautan kiriman siap dibagikan.')
  }
}

async function focusReplyInput(postId: string) {
  await nextTick()
  const el = document.getElementById(`reply-input-${postId}`)
  el?.focus()
}

function submitReply(postId: string) {
  if (isReadOnlyHistory.value) return
  const text = (replyDrafts[postId] ?? '').trim()
  if (!text) return
  const reply: FeedReply = {
    id: `rep-${Date.now()}`,
    authorName: currentUserName.value,
    authorRole: currentUserRole.value,
    isMentor: false,
    body: text,
    createdAtLabel: 'Baru saja',
    likes: 0,
    likedByMe: false,
  }
  const prev = storedData.value.extraReplies[postId] ?? []
  storedData.value = {
    ...storedData.value,
    extraReplies: {
      ...storedData.value.extraReplies,
      [postId]: [...prev, reply],
    },
  }
  persistForumData()
  replyDrafts[postId] = ''
  toast.success('Komentar berhasil ditambahkan.')
}

function visibleReplies(post: FeedPost): FeedReply[] {
  if (expandedReplies.value.has(post.id) || post.replies.length <= 2) {
    return post.replies
  }
  return post.replies.slice(-2)
}

function expandAllReplies(postId: string) {
  const next = new Set(expandedReplies.value)
  next.add(postId)
  expandedReplies.value = next
}

function scrollToPost(postId: string) {
  filterTab.value = 'all'
  activeTag.value = ''
  searchQuery.value = ''
  void nextTick(() => {
    const el = document.getElementById(`post-${postId}`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  })
}

function categoryMeta(cat: FeedCategory): { label: string; textClass: string } {
  if (cat === 'pengumuman') {
    return { label: 'Pengumuman Resmi', textClass: 'text-[#0A5378] dark:text-sky-300' }
  }
  if (cat === 'tanya_qa') {
    return { label: 'Tanya QA', textClass: 'text-[#0D7A70] dark:text-teal-300' }
  }
  if (cat === 'showcase') {
    return { label: 'Showcase Progres', textClass: 'text-indigo-700 dark:text-indigo-300' }
  }
  return { label: 'Diskusi Teknis', textClass: 'text-[#0284C7] dark:text-sky-300' }
}

function handleEnroll() {
  if (!selectedEntry.value) return
  selectBatch(selectedEntry.value.batch.id)
  if (masterProfile.value) {
    void router.push({ name: 'talent-reenroll', params: { batchId: selectedEntry.value.batch.id } })
  } else {
    void router.push({ name: 'talent-onboarding' })
  }
}
</script>

<template>
  <div class="w-full space-y-6 pb-14" data-testid="talent-forum-page">
    <!-- LIGHT ARCHITECTURAL SKY-MINT HERO -->
    <section
      class="rounded-2xl border border-sky-200/70 bg-gradient-to-br from-[#F0F9FF] via-[#F8FCFE] to-[#ECFDF5] p-6 shadow-2xs sm:p-7 dark:border-sky-900/50 dark:from-[#0F1D32] dark:via-[#102238] dark:to-[#0D252C]"
    >
      <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div class="min-w-0 space-y-1.5">
          <p class="text-xs font-bold tracking-wide text-[#0A5378] uppercase dark:text-sky-300">
            {{ selectedEntry?.batch.title || 'Bootcamp Zero to Project' }}
          </p>
          <h1 class="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
            Forum &amp; Pengumuman Batch
          </h1>
          <p class="text-sm text-slate-600 dark:text-slate-300">
            Ruang diskusi teknis Solution Engineer &amp; QA, tanya-jawab kendala tugas, showcase
            progres, dan pengumuman resmi mentor.
          </p>
        </div>

        <div
          class="flex shrink-0 items-center gap-3 text-xs text-slate-600 tabular-nums dark:text-slate-300"
        >
          <span
            ><strong class="text-slate-950 dark:text-white">{{ allPosts.length }}</strong>
            kiriman</span
          >
          <span aria-hidden="true">·</span>
          <span
            ><strong class="text-slate-950 dark:text-white">{{ announcements.length }}</strong>
            pengumuman resmi</span
          >
        </div>
      </div>
    </section>

    <!-- LOCKED STATE -->
    <section
      v-if="isLocked && selectedEntry"
      class="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-950"
    >
      <Lock class="mx-auto size-7 text-slate-400" aria-hidden="true" />
      <h2 class="mt-3 text-base font-bold text-slate-950 dark:text-white">
        Daftar {{ selectedEntry.shortLabel }} untuk Bergabung di Forum Batch
      </h2>
      <p class="mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">
        Diskusi peserta dan pengumuman resmi batch akan terbuka setelah pendaftaran Anda aktif.
      </p>
      <button
        type="button"
        class="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0A5378] px-5 text-sm font-semibold text-white transition hover:bg-[#084260]"
        @click="handleEnroll"
      >
        <span>Daftar {{ selectedEntry.shortLabel }}</span>
        <ArrowRight class="size-4" aria-hidden="true" />
      </button>
    </section>

    <!-- MAIN 8/4 COMMUNITY SOCIAL FEED LAYOUT -->
    <div v-else class="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
      <!-- LEFT MAIN COLUMN (8 COLS): COMPOSER + FILTER + SOCIAL FEED -->
      <div class="min-w-0 space-y-5 xl:col-span-8">
        <!-- Read-Only History Banner -->
        <div
          v-if="isReadOnlyHistory && selectedEntry"
          class="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
        >
          <History class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Periode {{ selectedEntry.shortLabel }} dalam mode arsip baca-saja. Anda tetap dapat
            membaca diskusi dan menyalin referensi kode.
          </span>
        </div>

        <!-- INTERACTIVE EXPANDING COMPOSER BOX -->
        <section
          v-else
          data-testid="forum-composer"
          class="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-950"
        >
          <div class="flex items-start gap-3">
            <span
              class="grid size-10 shrink-0 place-items-center rounded-full text-xs font-bold"
              :class="avatarTone(false, currentUserRole)"
            >
              {{ initials(currentUserName) }}
            </span>

            <button
              v-if="!composerExpanded"
              type="button"
              data-testid="forum-composer-trigger"
              class="min-h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50/80 px-4 text-left text-sm text-slate-500 transition hover:border-sky-300 hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-sky-800"
              @click="composerExpanded = true"
            >
              Mulai diskusi, tanya kendala QA, atau bagikan progres...
            </button>

            <form v-else class="min-w-0 flex-1 space-y-3" @submit.prevent="submitNewPost">
              <!-- Category selector -->
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1.5">
                  <button
                    v-for="opt in COMPOSER_CATEGORIES"
                    :key="opt.id"
                    type="button"
                    class="min-h-9 rounded-xl border px-3 text-xs font-semibold transition"
                    :class="
                      composer.category === opt.id
                        ? 'border-[#0A5378] bg-[#0A5378] text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    "
                    @click="composer.category = opt.id"
                  >
                    {{ opt.label }}
                  </button>
                </div>

                <button
                  type="button"
                  aria-label="Tutup editor kiriman"
                  class="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                  @click="composerExpanded = false"
                >
                  <X class="size-4" aria-hidden="true" />
                </button>
              </div>

              <input
                v-model="composer.title"
                type="text"
                data-testid="forum-composer-title"
                placeholder="Judul singkat (opsional)"
                class="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-semibold text-slate-900 focus:border-[#0284C7] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />

              <textarea
                v-model="composer.body"
                rows="3"
                data-testid="forum-composer-body"
                placeholder="Tuliskan konteks teknis, langkah reproduksi bug/QA, atau tautan progres Anda..."
                class="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0284C7] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />

              <div v-if="showCodeField" class="space-y-1">
                <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Cuplikan Kode / Query SQL
                </label>
                <textarea
                  v-model="composer.codeSnippet"
                  rows="4"
                  placeholder="SELECT * FROM ... atau cuplikan kode yang ingin didiskusikan"
                  class="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 font-mono text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
                />
              </div>

              <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div class="flex flex-1 flex-wrap items-center gap-2">
                  <div class="relative min-w-[180px] flex-1">
                    <Hash
                      class="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      v-model="composer.tagsInput"
                      type="text"
                      placeholder="tagar: postgresql, qa-plan"
                      class="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-3 pl-8 text-xs text-slate-800 focus:border-[#0284C7] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <button
                    type="button"
                    class="inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition"
                    :class="
                      showCodeField
                        ? 'border-[#0284C7] bg-sky-50 text-[#0A5378] dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-200'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    "
                    @click="showCodeField = !showCodeField"
                  >
                    <Code2 class="size-3.5" aria-hidden="true" />
                    <span>Cuplikan Kode</span>
                  </button>
                </div>

                <button
                  type="submit"
                  data-testid="forum-composer-submit"
                  class="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0A5378] px-4 text-xs font-semibold text-white transition hover:bg-[#084260]"
                >
                  <Send class="size-3.5" aria-hidden="true" />
                  <span>Publikasikan</span>
                </button>
              </div>

              <p
                v-if="composerError"
                role="alert"
                class="text-xs font-medium text-rose-700 dark:text-rose-300"
              >
                {{ composerError }}
              </p>
            </form>
          </div>
        </section>

        <!-- FILTER, SEARCH & SORT BAR -->
        <section
          class="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-950"
        >
          <div
            class="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Filter kategori feed"
          >
            <button
              v-for="tab in FEED_TABS"
              :key="tab.id"
              type="button"
              role="tab"
              :aria-selected="filterTab === tab.id"
              :data-testid="`forum-tab-${tab.id}`"
              class="min-h-9 rounded-xl px-3 text-xs font-semibold transition"
              :class="
                filterTab === tab.id
                  ? 'bg-[#0A5378] text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
              "
              @click="filterTab = tab.id"
            >
              {{ tab.label }}
            </button>
          </div>

          <div class="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div class="relative flex-1">
              <Search
                class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                v-model="searchQuery"
                type="search"
                data-testid="forum-search-input"
                placeholder="Cari pengumuman, topik diskusi, atau #tagar..."
                class="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/80 pr-4 pl-10 text-sm text-slate-900 focus:border-[#0284C7] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div class="flex items-center gap-2">
              <button
                v-if="activeTag"
                type="button"
                class="inline-flex min-h-10 items-center gap-1 rounded-xl border border-sky-200 bg-[#F0F9FF] px-3 text-xs font-semibold text-[#0A5378] dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200"
                @click="activeTag = ''"
              >
                <span>#{{ activeTag }}</span>
                <X class="size-3.5" aria-hidden="true" />
              </button>

              <select
                v-model="sortBy"
                aria-label="Urutkan feed"
                class="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value="latest">Terbaru</option>
                <option value="popular">Terpopuler</option>
              </select>
            </div>
          </div>
        </section>

        <!-- FEED POSTS LIST -->
        <div
          v-if="filteredPosts.length === 0"
          class="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400"
        >
          Tidak ada kiriman yang sesuai filter atau kata kunci saat ini.
        </div>

        <div v-else class="space-y-4">
          <article
            v-for="post in filteredPosts"
            :id="`post-${post.id}`"
            :key="post.id"
            :data-testid="`forum-post-${post.id}`"
            class="overflow-hidden rounded-2xl border bg-white transition duration-150 dark:bg-slate-950"
            :class="
              post.isPinned
                ? 'border-sky-200/90 dark:border-sky-900/60'
                : 'border-slate-200/80 dark:border-slate-800'
            "
          >
            <!-- Subtle Top Ribbon for Mentor-Pinned Post -->
            <div
              v-if="post.isPinned"
              class="flex items-center gap-1.5 border-b border-sky-100 bg-[#F0F9FF]/80 px-5 py-2 text-[11px] font-bold text-[#0A5378] dark:border-sky-900/50 dark:bg-sky-950/40 dark:text-sky-300"
            >
              <Pin class="size-3.5" aria-hidden="true" />
              <span>Disematkan oleh Mentor</span>
            </div>

            <div class="p-5">
              <!-- Post Header -->
              <div class="flex items-start justify-between gap-3">
                <div class="flex min-w-0 items-center gap-3">
                  <span
                    class="grid size-10 shrink-0 place-items-center rounded-full text-xs font-bold"
                    :class="avatarTone(post.isMentor, post.authorRole)"
                  >
                    {{ initials(post.authorName) }}
                  </span>
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="text-sm font-bold text-slate-950 dark:text-white">
                        {{ post.authorName }}
                      </span>
                      <BadgeCheck
                        v-if="post.isMentor"
                        class="size-4 shrink-0 text-[#0284C7]"
                        aria-label="Mentor Terverifikasi"
                      />
                    </div>
                    <p
                      class="flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500 dark:text-slate-400"
                    >
                      <span>{{ post.authorRole }}</span>
                      <span aria-hidden="true">·</span>
                      <span class="tabular-nums">{{ post.createdAtLabel }}</span>
                      <span aria-hidden="true">·</span>
                      <span class="font-semibold" :class="categoryMeta(post.category).textClass">
                        {{ categoryMeta(post.category).label }}
                      </span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  :aria-label="post.bookmarked ? 'Hapus dari tersimpan' : 'Simpan kiriman'"
                  :aria-pressed="post.bookmarked"
                  class="grid size-9 shrink-0 place-items-center rounded-xl transition hover:bg-slate-100 dark:hover:bg-slate-800"
                  :class="post.bookmarked ? 'text-[#0A5378] dark:text-sky-300' : 'text-slate-400'"
                  @click="toggleBookmark(post.id)"
                >
                  <Bookmark
                    class="size-4"
                    :class="post.bookmarked ? 'fill-current' : ''"
                    aria-hidden="true"
                  />
                </button>
              </div>

              <!-- Post Content -->
              <div class="mt-3.5 space-y-3">
                <h2
                  v-if="post.title"
                  class="text-base font-bold leading-snug text-slate-950 dark:text-white"
                >
                  {{ post.title }}
                </h2>
                <p
                  class="text-sm leading-relaxed whitespace-pre-line text-slate-700 dark:text-slate-200"
                >
                  {{ post.body }}
                </p>

                <!-- Dark Monospace Code Block -->
                <div
                  v-if="post.codeSnippet"
                  class="overflow-hidden rounded-xl border border-slate-800 bg-[#0F172A]"
                >
                  <div
                    class="flex items-center justify-between border-b border-slate-800 px-3.5 py-2 text-[11px] font-semibold text-slate-400"
                  >
                    <span class="font-mono uppercase">{{ post.codeLang || 'code' }}</span>
                    <button
                      type="button"
                      class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-300 transition hover:bg-slate-800 hover:text-white"
                      @click="copyCode(post.id, post.codeSnippet)"
                    >
                      <Check
                        v-if="copiedCodeId === post.id"
                        class="size-3.5 text-teal-400"
                        aria-hidden="true"
                      />
                      <Copy v-else class="size-3.5" aria-hidden="true" />
                      <span>{{ copiedCodeId === post.id ? 'Tersalin' : 'Salin Kode' }}</span>
                    </button>
                  </div>
                  <pre
                    class="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-slate-100"
                  ><code>{{ post.codeSnippet }}</code></pre>
                </div>

                <!-- Internal Shortcut Card -->
                <RouterLink
                  v-if="post.shortcutLink"
                  :to="post.shortcutLink.to"
                  class="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/75 px-4 py-3 transition hover:border-sky-300 hover:bg-[#F0F9FF]/60 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-sky-800"
                >
                  <div class="min-w-0">
                    <p class="truncate text-xs font-bold text-[#0A5378] dark:text-sky-300">
                      {{ post.shortcutLink.label }}
                    </p>
                    <p class="truncate text-xs text-slate-500 dark:text-slate-400">
                      {{ post.shortcutLink.subtitle }}
                    </p>
                  </div>
                  <ArrowRight class="size-4 shrink-0 text-slate-400" aria-hidden="true" />
                </RouterLink>

                <!-- Clickable Hashtags -->
                <div v-if="post.tags.length > 0" class="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    v-for="tag in post.tags"
                    :key="tag"
                    type="button"
                    class="text-xs font-semibold text-[#0284C7] hover:underline dark:text-sky-300"
                    @click="activeTag = activeTag === tag ? '' : tag"
                  >
                    #{{ tag }}
                  </button>
                </div>
              </div>

              <!-- Social Action Bar -->
              <div
                class="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800"
              >
                <button
                  type="button"
                  :data-testid="`like-post-btn-${post.id}`"
                  :aria-pressed="post.likedByMe"
                  class="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition hover:bg-slate-100 dark:hover:bg-slate-800"
                  :class="
                    post.likedByMe
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-600 dark:text-slate-300'
                  "
                  @click="toggleLikePost(post.id)"
                >
                  <Heart
                    class="size-4"
                    :class="post.likedByMe ? 'fill-current' : ''"
                    aria-hidden="true"
                  />
                  <span class="tabular-nums">Suka ({{ post.likes }})</span>
                </button>

                <button
                  type="button"
                  class="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  @click="focusReplyInput(post.id)"
                >
                  <MessageCircle class="size-4" aria-hidden="true" />
                  <span class="tabular-nums">Komentar ({{ post.replies.length }})</span>
                </button>

                <button
                  type="button"
                  class="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  @click="sharePost(post.id)"
                >
                  <Share2 class="size-4" aria-hidden="true" />
                  <span>Bagikan</span>
                </button>
              </div>

              <!-- Threaded Replies Section -->
              <div
                v-if="post.replies.length > 0 || !isReadOnlyHistory"
                class="mt-3 space-y-3 border-t border-slate-100 pt-3.5 dark:border-slate-800"
              >
                <button
                  v-if="post.replies.length > 2 && !expandedReplies.has(post.id)"
                  type="button"
                  class="text-xs font-semibold text-[#0284C7] hover:underline dark:text-sky-300"
                  @click="expandAllReplies(post.id)"
                >
                  Lihat {{ post.replies.length - 2 }} komentar sebelumnya
                </button>

                <div
                  v-for="rep in visibleReplies(post)"
                  :key="rep.id"
                  class="flex items-start gap-2.5"
                >
                  <span
                    class="grid size-7 shrink-0 place-items-center rounded-full text-[10px] font-bold"
                    :class="avatarTone(rep.isMentor, rep.authorRole)"
                  >
                    {{ initials(rep.authorName) }}
                  </span>
                  <div
                    class="min-w-0 flex-1 rounded-xl bg-slate-50/90 px-3.5 py-2.5 dark:bg-slate-900/70"
                  >
                    <div class="flex flex-wrap items-center gap-x-1.5 text-xs">
                      <span class="font-bold text-slate-900 dark:text-white">{{
                        rep.authorName
                      }}</span>
                      <BadgeCheck
                        v-if="rep.isMentor"
                        class="size-3.5 text-[#0284C7]"
                        aria-hidden="true"
                      />
                      <span
                        v-if="rep.isMentor"
                        class="font-semibold text-[#0A5378] dark:text-sky-300"
                        >Mentor</span
                      >
                      <span class="text-slate-400">·</span>
                      <span class="text-slate-500 tabular-nums dark:text-slate-400">{{
                        rep.createdAtLabel
                      }}</span>
                    </div>
                    <p class="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                      {{ rep.body }}
                    </p>
                    <button
                      type="button"
                      class="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold transition"
                      :class="
                        rep.likedByMe
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                      "
                      @click="toggleLikeReply(rep.id)"
                    >
                      <Heart
                        class="size-3"
                        :class="rep.likedByMe ? 'fill-current' : ''"
                        aria-hidden="true"
                      />
                      <span class="tabular-nums">Suka ({{ rep.likes }})</span>
                    </button>
                  </div>
                </div>

                <!-- Capsule Quick Reply Input -->
                <form
                  v-if="!isReadOnlyHistory"
                  class="flex items-center gap-2.5 pt-1"
                  @submit.prevent="submitReply(post.id)"
                >
                  <span
                    class="grid size-8 shrink-0 place-items-center rounded-full text-[10px] font-bold"
                    :class="avatarTone(false, currentUserRole)"
                  >
                    {{ initials(currentUserName) }}
                  </span>
                  <div
                    class="flex flex-1 items-center rounded-full border border-slate-200 bg-slate-50/80 pr-1.5 pl-4 focus-within:border-[#0284C7] focus-within:bg-white dark:border-slate-700 dark:bg-slate-900"
                  >
                    <input
                      :id="`reply-input-${post.id}`"
                      v-model="replyDrafts[post.id]"
                      type="text"
                      placeholder="Tulis balasan cepat..."
                      class="h-9 w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
                    />
                    <button
                      type="submit"
                      aria-label="Kirim balasan"
                      class="grid size-7 shrink-0 place-items-center rounded-full bg-[#0A5378] text-white transition hover:bg-[#084260]"
                    >
                      <Send class="size-3" aria-hidden="true" />
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </article>
        </div>
      </div>

      <!-- RIGHT STICKY SIDEBAR RAIL (4 COLS) -->
      <aside class="min-w-0 space-y-5 xl:sticky xl:top-6 xl:col-span-4">
        <!-- 1. Pengumuman Disematkan -->
        <section
          class="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
        >
          <div class="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-white">
            <Pin class="size-4 text-[#0A5378] dark:text-sky-300" aria-hidden="true" />
            <span>Pengumuman Disematkan</span>
          </div>
          <div v-if="pinnedPosts.length > 0" class="mt-3 space-y-2.5">
            <button
              v-for="p in pinnedPosts"
              :key="`pin-${p.id}`"
              type="button"
              class="block w-full rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-left transition hover:border-sky-300 hover:bg-[#F0F9FF]/60 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-sky-800"
              @click="scrollToPost(p.id)"
            >
              <p class="text-[11px] font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                {{ p.createdAtLabel }}
              </p>
              <p class="mt-0.5 line-clamp-2 text-xs font-bold text-slate-900 dark:text-white">
                {{ p.title || p.body }}
              </p>
            </button>
          </div>
          <p v-else class="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Belum ada pengumuman disematkan untuk batch ini.
          </p>
        </section>

        <!-- 2. Topik Populer Batch -->
        <section
          class="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
        >
          <h2 class="text-sm font-bold text-slate-950 dark:text-white">Topik Populer Batch</h2>
          <div class="mt-3 space-y-1.5">
            <button
              v-for="item in trendingTags"
              :key="item.tag"
              type="button"
              class="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs transition"
              :class="
                activeTag === item.tag
                  ? 'bg-[#F0F9FF] font-bold text-[#0A5378] dark:bg-sky-950/60 dark:text-sky-300'
                  : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-900'
              "
              @click="activeTag = activeTag === item.tag ? '' : item.tag"
            >
              <span class="font-semibold">#{{ item.tag }}</span>
              <span class="text-slate-400 tabular-nums">{{ item.count }} kiriman</span>
            </button>
          </div>
        </section>

        <!-- 3. Aktif Berdiskusi Minggu Ini -->
        <section
          class="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
        >
          <h2 class="text-sm font-bold text-slate-950 dark:text-white">
            Aktif Berdiskusi Minggu Ini
          </h2>
          <div class="mt-3 space-y-3">
            <div
              v-for="person in activeContributors"
              :key="person.name"
              class="flex items-center justify-between gap-2.5"
            >
              <div class="flex min-w-0 items-center gap-2.5">
                <span
                  class="grid size-8 shrink-0 place-items-center rounded-full text-[11px] font-bold"
                  :class="avatarTone(person.isMentor, person.role)"
                >
                  {{ initials(person.name) }}
                </span>
                <div class="min-w-0">
                  <div class="flex items-center gap-1">
                    <p class="truncate text-xs font-bold text-slate-900 dark:text-white">
                      {{ person.name }}
                    </p>
                    <BadgeCheck
                      v-if="person.isMentor"
                      class="size-3.5 shrink-0 text-[#0284C7]"
                      aria-hidden="true"
                    />
                  </div>
                  <p class="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {{ person.role }}
                  </p>
                </div>
              </div>
              <span
                class="shrink-0 text-[11px] font-semibold text-slate-500 tabular-nums dark:text-slate-400"
              >
                {{ person.count }} kontribusi
              </span>
            </div>
          </div>
        </section>

        <!-- 4. Panduan Feed & Privasi -->
        <section
          class="rounded-2xl border border-slate-200/80 bg-slate-50/75 p-5 dark:border-slate-800 dark:bg-slate-900/60"
        >
          <div class="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
            <ShieldAlert class="size-4 text-[#0D7A70]" aria-hidden="true" />
            <span>Panduan Feed &amp; Privasi</span>
          </div>
          <ul class="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <li>
              Sertakan konteks modul, langkah reproduksi, atau skenario QA saat bertanya kendala
              teknis.
            </li>
            <li>
              Jangan mengunggah data privat (foto KTP, nomor rekening, kredensial server, atau
              ekspektasi rate pribadi) di forum.
            </li>
          </ul>
        </section>
      </aside>
    </div>
  </div>
</template>
