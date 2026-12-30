<script setup lang="ts">
import { computed, nextTick, reactive, ref } from 'vue'
import {
  AlertCircle,
  BadgeCheck,
  Bookmark,
  Check,
  Code2,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  Hash,
  Heart,
  History,
  MessageCircle,
  Pin,
  PinOff,
  Search,
  Send,
  Share2,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-vue-next'

import { useToast } from '@/components/ui/toast'

import {
  useCreateAdminBatchAnnouncementMutation,
  useCreateAdminForumCommentMutation,
  useCreateMyForumCommentMutation,
  useCreateMyForumPostMutation,
  useDeleteAdminBatchAnnouncementMutation,
  useDeleteAdminForumCommentMutation,
  useDeleteMyForumCommentMutation,
  useDeleteMyForumPostMutation,
  useToggleAdminAnnouncementBookmarkMutation,
  useToggleAdminAnnouncementLikeMutation,
  useToggleAdminCommentLikeMutation,
  useToggleMyForumCommentLikeMutation,
  useToggleMyForumPostBookmarkMutation,
  useToggleMyForumPostLikeMutation,
  useUpdateAdminBatchAnnouncementMutation,
} from '../api/talent.queries'
import type { BatchAnnouncement, BatchAnnouncementComment, ForumPostCategory } from '../types'
import { formatDateShort } from '../utils/format'

type FeedFilterTab = 'all' | ForumPostCategory | 'drafts' | 'saved'
type FeedSort = 'latest' | 'popular'

const props = withDefaults(
  defineProps<{
    batchId: string
    posts: BatchAnnouncement[]
    mode: 'admin' | 'talent'
    currentUserId?: string
    currentUserName: string
    currentUserRole: string
    canManage?: boolean
    isReadOnly?: boolean
    readOnlyNotice?: string
    loading?: boolean
    errorMessage?: string
  }>(),
  {
    currentUserId: '',
    canManage: false,
    isReadOnly: false,
    readOnlyNotice: '',
    loading: false,
    errorMessage: '',
  },
)

const toast = useToast()

// Admin mutations
const adminCreatePost = useCreateAdminBatchAnnouncementMutation()
const adminUpdatePost = useUpdateAdminBatchAnnouncementMutation()
const adminDeletePost = useDeleteAdminBatchAnnouncementMutation()
const adminCreateComment = useCreateAdminForumCommentMutation()
const adminDeleteComment = useDeleteAdminForumCommentMutation()
const adminToggleLike = useToggleAdminAnnouncementLikeMutation()
const adminToggleBookmark = useToggleAdminAnnouncementBookmarkMutation()
const adminToggleCommentLike = useToggleAdminCommentLikeMutation()

// Talent mutations
const talentCreatePost = useCreateMyForumPostMutation()
const talentDeletePost = useDeleteMyForumPostMutation()
const talentCreateComment = useCreateMyForumCommentMutation()
const talentDeleteComment = useDeleteMyForumCommentMutation()
const talentToggleLike = useToggleMyForumPostLikeMutation()
const talentToggleBookmark = useToggleMyForumPostBookmarkMutation()
const talentToggleCommentLike = useToggleMyForumCommentLikeMutation()

const isAdmin = computed(() => props.mode === 'admin')
const canCreatePost = computed(() => (isAdmin.value ? Boolean(props.canManage) : !props.isReadOnly))
const canReply = computed(() => (isAdmin.value ? Boolean(props.canManage) : !props.isReadOnly))

const COMPOSER_CATEGORIES = computed(() => {
  if (isAdmin.value) {
    return [
      { id: 'pengumuman' as ForumPostCategory, label: 'Pengumuman Resmi' },
      { id: 'diskusi' as ForumPostCategory, label: 'Diskusi Teknis' },
      { id: 'tanya_qa' as ForumPostCategory, label: 'Tanya QA' },
      { id: 'showcase' as ForumPostCategory, label: 'Showcase Progres' },
    ]
  }
  return [
    { id: 'diskusi' as ForumPostCategory, label: 'Diskusi Teknis' },
    { id: 'tanya_qa' as ForumPostCategory, label: 'Tanya QA' },
    { id: 'showcase' as ForumPostCategory, label: 'Showcase Progres' },
  ]
})

const FEED_TABS = computed(() => {
  const base: Array<{ id: FeedFilterTab; label: string }> = [
    { id: 'all', label: 'Semua Feed' },
    { id: 'pengumuman', label: 'Pengumuman' },
    { id: 'diskusi', label: 'Diskusi' },
    { id: 'tanya_qa', label: 'Tanya QA' },
    { id: 'showcase', label: 'Showcase' },
  ]
  if (isAdmin.value) {
    base.push({ id: 'drafts', label: 'Draf' })
  }
  base.push({ id: 'saved', label: 'Tersimpan' })
  return base
})

const CODE_LANG_OPTIONS = [
  { value: 'sql', label: 'SQL' },
  { value: 'ts', label: 'TypeScript' },
  { value: 'bash', label: 'Bash' },
  { value: 'json', label: 'JSON' },
  { value: 'code', label: 'Kode Umum' },
] as const

function extractErr(err: unknown, fallback: string): string {
  const maybe = err as { response?: { data?: { message?: string } } }
  return maybe?.response?.data?.message || fallback
}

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

function normalizedCategory(post: BatchAnnouncement): ForumPostCategory {
  if (
    post.category === 'pengumuman' ||
    post.category === 'diskusi' ||
    post.category === 'tanya_qa' ||
    post.category === 'showcase'
  ) {
    return post.category
  }
  return 'pengumuman'
}

function categoryMeta(cat: ForumPostCategory): { label: string; textClass: string } {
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

function parseTagsInput(raw: string): string[] {
  return raw
    .split(/[\s,]+/)
    .map((t) => t.replace(/^#/, '').trim().toLowerCase())
    .filter((t) => t.length >= 2)
    .slice(0, 6)
}

function postTags(post: BatchAnnouncement): string[] {
  if (Array.isArray(post.tags) && post.tags.length > 0) return post.tags
  const cat = normalizedCategory(post)
  if (cat === 'pengumuman') {
    return post.is_pinned ? ['pengumuman', 'wajib-baca'] : ['pengumuman']
  }
  return [cat.replace('_', '-')]
}

function postComments(post: BatchAnnouncement): BatchAnnouncementComment[] {
  return Array.isArray(post.comments) ? post.comments : []
}

function postAuthorName(post: BatchAnnouncement): string {
  return post.author_name?.trim() || 'Tim Mentor Zyad Talent'
}

function postAuthorRole(post: BatchAnnouncement): string {
  if (post.author_role?.trim()) return post.author_role
  return post.is_mentor !== false ? 'Super Admin & Mentor' : 'Peserta Bootcamp'
}

function postIsMentor(post: BatchAnnouncement): boolean {
  return post.is_mentor !== false
}

// =========================================================================
// COMPOSER (INLINE EXPAND, NO MODAL)
// =========================================================================
const composerExpanded = ref(false)
const showCodeField = ref(false)
const composerError = ref('')
const composer = reactive({
  category: (props.mode === 'admin' ? 'pengumuman' : 'diskusi') as ForumPostCategory,
  title: '',
  body: '',
  tagsInput: '',
  codeSnippet: '',
  codeLang: 'sql',
  isPinned: false,
  isPublished: true,
})

const isSubmittingPost = computed(
  () => adminCreatePost.isPending.value || talentCreatePost.isPending.value,
)

function openComposer() {
  composerError.value = ''
  composerExpanded.value = true
}

function resetComposer() {
  composer.category = isAdmin.value ? 'pengumuman' : 'diskusi'
  composer.title = ''
  composer.body = ''
  composer.tagsInput = ''
  composer.codeSnippet = ''
  composer.codeLang = 'sql'
  composer.isPinned = false
  composer.isPublished = true
  showCodeField.value = false
  composerError.value = ''
  composerExpanded.value = false
}

async function submitNewPost() {
  if (!canCreatePost.value || !props.batchId) return
  composerError.value = ''
  const cleanBody = composer.body.trim()
  const cleanTitle = composer.title.trim()

  if (composer.category === 'pengumuman' && !cleanTitle) {
    composerError.value = 'Judul pengumuman resmi wajib diisi.'
    return
  }
  if (cleanBody.length < 10) {
    composerError.value = 'Tuliskan isi kiriman minimal 10 karakter.'
    return
  }

  const tags = parseTagsInput(composer.tagsInput)
  const codeSnippet = showCodeField.value ? composer.codeSnippet.trim() : ''
  const codeLang = codeSnippet ? composer.codeLang : ''

  try {
    if (isAdmin.value) {
      await adminCreatePost.mutateAsync({
        batchId: props.batchId,
        payload: {
          category: composer.category,
          title: cleanTitle,
          body: cleanBody,
          code_snippet: codeSnippet,
          code_lang: codeLang,
          tags,
          is_pinned: composer.isPinned,
          is_published: composer.isPublished,
        },
      })
      toast.success(
        composer.isPublished
          ? 'Kiriman berhasil dipublikasikan ke Feed Batch.'
          : 'Draf kiriman berhasil disimpan.',
      )
    } else {
      const talentCat = composer.category === 'pengumuman' ? 'diskusi' : composer.category
      await talentCreatePost.mutateAsync({
        batchId: props.batchId,
        payload: {
          category: talentCat,
          title: cleanTitle,
          body: cleanBody,
          code_snippet: codeSnippet,
          code_lang: codeLang,
          tags,
        },
      })
      toast.success('Kiriman Anda berhasil dipublikasikan ke Feed Batch.')
    }
    resetComposer()
  } catch (err) {
    composerError.value = extractErr(err, 'Gagal mempublikasikan kiriman.')
  }
}

// =========================================================================
// ADMIN INLINE EDIT & DELETE CONFIRMATION (NO MODAL)
// =========================================================================
const editingPostId = ref<string | null>(null)
const editError = ref('')
const editForm = reactive({
  category: 'pengumuman' as ForumPostCategory,
  title: '',
  body: '',
  tagsInput: '',
  codeSnippet: '',
  codeLang: 'sql',
  isPinned: false,
  isPublished: true,
})
const confirmDeletePostId = ref<string | null>(null)

function startEditPost(post: BatchAnnouncement) {
  editingPostId.value = post.id
  confirmDeletePostId.value = null
  editError.value = ''
  editForm.category = normalizedCategory(post)
  editForm.title = post.title
  editForm.body = post.body
  editForm.tagsInput = (post.tags ?? []).join(', ')
  editForm.codeSnippet = post.code_snippet ?? ''
  editForm.codeLang = post.code_lang || 'sql'
  editForm.isPinned = post.is_pinned
  editForm.isPublished = post.is_published
}

function cancelEditPost() {
  editingPostId.value = null
  editError.value = ''
}

async function saveEditPost(post: BatchAnnouncement) {
  editError.value = ''
  if (editForm.category === 'pengumuman' && !editForm.title.trim()) {
    editError.value = 'Judul pengumuman wajib diisi.'
    return
  }
  if (!editForm.body.trim()) {
    editError.value = 'Isi kiriman tidak boleh kosong.'
    return
  }
  try {
    await adminUpdatePost.mutateAsync({
      batchId: props.batchId,
      announcementId: post.id,
      payload: {
        category: editForm.category,
        title: editForm.title.trim(),
        body: editForm.body.trim(),
        code_snippet: editForm.codeSnippet.trim(),
        code_lang: editForm.codeSnippet.trim() ? editForm.codeLang : '',
        tags: parseTagsInput(editForm.tagsInput),
        is_pinned: editForm.isPinned,
        is_published: editForm.isPublished,
      },
    })
    editingPostId.value = null
    toast.success('Perubahan kiriman berhasil disimpan.')
  } catch (err) {
    editError.value = extractErr(err, 'Gagal menyimpan perubahan kiriman.')
  }
}

async function quickTogglePin(post: BatchAnnouncement) {
  if (!isAdmin.value || !props.canManage) return
  try {
    await adminUpdatePost.mutateAsync({
      batchId: props.batchId,
      announcementId: post.id,
      payload: {
        category: normalizedCategory(post),
        title: post.title,
        body: post.body,
        code_snippet: post.code_snippet ?? '',
        code_lang: post.code_lang ?? '',
        tags: post.tags ?? [],
        is_pinned: !post.is_pinned,
        is_published: post.is_published,
      },
    })
    toast.success(
      post.is_pinned ? 'Sematkan dilepas dari bagian atas.' : 'Kiriman disematkan di paling atas.',
    )
  } catch (err) {
    toast.error(extractErr(err, 'Gagal mengubah status sematkan.'))
  }
}

async function quickTogglePublish(post: BatchAnnouncement) {
  if (!isAdmin.value || !props.canManage) return
  try {
    await adminUpdatePost.mutateAsync({
      batchId: props.batchId,
      announcementId: post.id,
      payload: {
        category: normalizedCategory(post),
        title: post.title,
        body: post.body,
        code_snippet: post.code_snippet ?? '',
        code_lang: post.code_lang ?? '',
        tags: post.tags ?? [],
        is_pinned: post.is_pinned,
        is_published: !post.is_published,
      },
    })
    toast.success(
      post.is_published
        ? 'Kiriman dipindahkan ke Draf.'
        : 'Kiriman sekarang tayang untuk peserta batch.',
    )
  } catch (err) {
    toast.error(extractErr(err, 'Gagal mengubah status tayang.'))
  }
}

function canDeletePost(post: BatchAnnouncement): boolean {
  if (isAdmin.value) return Boolean(props.canManage)
  if (props.isReadOnly) return false
  return Boolean(
    props.currentUserId && post.created_by === props.currentUserId && !postIsMentor(post),
  )
}

async function confirmDeletePost(post: BatchAnnouncement) {
  try {
    if (isAdmin.value) {
      await adminDeletePost.mutateAsync({ batchId: props.batchId, announcementId: post.id })
    } else {
      await talentDeletePost.mutateAsync({ batchId: props.batchId, postId: post.id })
    }
    confirmDeletePostId.value = null
    toast.success('Kiriman berhasil dihapus.')
  } catch (err) {
    toast.error(extractErr(err, 'Gagal menghapus kiriman.'))
  }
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
  const list = props.posts.filter((p) => {
    const cat = normalizedCategory(p)
    if (filterTab.value === 'saved' && !p.bookmarked_by_me) return false
    if (filterTab.value === 'drafts' && p.is_published) return false
    if (
      filterTab.value !== 'all' &&
      filterTab.value !== 'saved' &&
      filterTab.value !== 'drafts' &&
      cat !== filterTab.value
    ) {
      return false
    }
    if (activeTag.value && !postTags(p).includes(activeTag.value)) return false
    if (q) {
      const hay = `${p.title} ${p.body} ${postAuthorName(p)} ${postTags(p).join(' ')}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })

  return [...list].sort((a, b) => {
    if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1
    if (sortBy.value === 'popular') {
      const scoreA = (a.likes_count ?? 0) + postComments(a).length * 2
      const scoreB = (b.likes_count ?? 0) + postComments(b).length * 2
      if (scoreB !== scoreA) return scoreB - scoreA
    }
    return Date.parse(b.created_at) - Date.parse(a.created_at)
  })
})

const pinnedPosts = computed(() =>
  props.posts.filter((p) => p.is_pinned && p.is_published).slice(0, 4),
)

const adminModerationStats = computed(() => {
  const total = props.posts.length
  const officialPublished = props.posts.filter(
    (p) => normalizedCategory(p) === 'pengumuman' && p.is_published,
  ).length
  const drafts = props.posts.filter((p) => !p.is_published).length
  const totalComments = props.posts.reduce((sum, p) => sum + postComments(p).length, 0)
  return { total, officialPublished, drafts, totalComments }
})

const trendingTags = computed(() => {
  const counts = new Map<string, number>()
  for (const post of props.posts) {
    for (const tag of postTags(post)) {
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
  for (const p of props.posts) {
    const name = postAuthorName(p)
    const existing = map.get(name)
    if (existing) existing.count += 1
    else
      map.set(name, {
        name,
        role: postAuthorRole(p),
        isMentor: postIsMentor(p),
        count: 1,
      })
    for (const c of postComments(p)) {
      const ex = map.get(c.author_name)
      if (ex) ex.count += 1
      else
        map.set(c.author_name, {
          name: c.author_name,
          role: c.author_role || (c.is_mentor ? 'Super Admin & Mentor' : 'Peserta Bootcamp'),
          isMentor: c.is_mentor,
          count: 1,
        })
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
})

// =========================================================================
// INTERACTIONS: LIKE, BOOKMARK, COPY, SHARE, THREADED COMMENTS
// =========================================================================
const replyDrafts = reactive<Record<string, string>>({})
const expandedReplies = ref<Set<string>>(new Set())
const copiedCodeId = ref<string | null>(null)
const replyingPostId = ref<string | null>(null)

async function toggleLikePost(postId: string) {
  try {
    if (isAdmin.value) {
      await adminToggleLike.mutateAsync({ batchId: props.batchId, announcementId: postId })
    } else {
      await talentToggleLike.mutateAsync({ batchId: props.batchId, postId })
    }
  } catch (err) {
    toast.error(extractErr(err, 'Gagal memperbarui status suka.'))
  }
}

async function toggleBookmark(post: BatchAnnouncement) {
  try {
    const res = isAdmin.value
      ? await adminToggleBookmark.mutateAsync({ batchId: props.batchId, announcementId: post.id })
      : await talentToggleBookmark.mutateAsync({ batchId: props.batchId, postId: post.id })
    toast.success(
      res.active ? 'Kiriman disimpan ke tab Tersimpan.' : 'Kiriman dihapus dari daftar Tersimpan.',
    )
  } catch (err) {
    toast.error(extractErr(err, 'Gagal memperbarui simpanan.'))
  }
}

async function toggleLikeComment(commentId: string) {
  try {
    if (isAdmin.value) {
      await adminToggleCommentLike.mutateAsync({ batchId: props.batchId, commentId })
    } else {
      await talentToggleCommentLike.mutateAsync({ batchId: props.batchId, commentId })
    }
  } catch (err) {
    toast.error(extractErr(err, 'Gagal menyukai komentar.'))
  }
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
  const url = `${window.location.origin}${window.location.pathname}${window.location.search}#post-${postId}`
  try {
    await navigator.clipboard.writeText(url)
    toast.success('Tautan kiriman berhasil disalin.')
  } catch {
    toast.success('Tautan kiriman siap dibagikan.')
  }
}

async function focusReplyInput(postId: string) {
  await nextTick()
  const el = document.getElementById(`reply-input-${props.mode}-${postId}`)
  el?.focus()
}

async function submitReply(postId: string) {
  if (!canReply.value) return
  const text = (replyDrafts[postId] ?? '').trim()
  if (!text) return
  replyingPostId.value = postId
  try {
    if (isAdmin.value) {
      await adminCreateComment.mutateAsync({
        batchId: props.batchId,
        announcementId: postId,
        payload: { body: text },
      })
    } else {
      await talentCreateComment.mutateAsync({
        batchId: props.batchId,
        postId,
        payload: { body: text },
      })
    }
    replyDrafts[postId] = ''
    toast.success(
      isAdmin.value ? 'Balasan mentor berhasil dikirim.' : 'Komentar berhasil ditambahkan.',
    )
  } catch (err) {
    toast.error(extractErr(err, 'Gagal mengirim komentar.'))
  } finally {
    replyingPostId.value = null
  }
}

function canDeleteComment(cm: BatchAnnouncementComment): boolean {
  if (isAdmin.value) return Boolean(props.canManage)
  if (props.isReadOnly) return false
  return Boolean(props.currentUserId && cm.user_id === props.currentUserId)
}

async function handleDeleteComment(commentId: string) {
  try {
    if (isAdmin.value) {
      await adminDeleteComment.mutateAsync({ batchId: props.batchId, commentId })
    } else {
      await talentDeleteComment.mutateAsync({ batchId: props.batchId, commentId })
    }
    toast.success('Komentar berhasil dihapus.')
  } catch (err) {
    toast.error(extractErr(err, 'Gagal menghapus komentar.'))
  }
}

function visibleReplies(post: BatchAnnouncement): BatchAnnouncementComment[] {
  const list = postComments(post)
  if (expandedReplies.value.has(post.id) || list.length <= 2) {
    return list
  }
  return list.slice(-2)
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
    const el = document.getElementById(`post-${props.mode}-${postId}`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  })
}
</script>

<template>
  <div class="grid grid-cols-1 items-start gap-6 xl:grid-cols-12" data-testid="batch-social-feed">
    <!-- LEFT MAIN COLUMN (8 COLS): COMPOSER + FILTER + SOCIAL FEED -->
    <div class="min-w-0 space-y-5 xl:col-span-8">
      <!-- Read-Only History Banner -->
      <div
        v-if="!isAdmin && isReadOnly && readOnlyNotice"
        class="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
      >
        <History class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>{{ readOnlyNotice }}</span>
      </div>

      <!-- INTERACTIVE EXPANDING COMPOSER BOX -->
      <section
        v-if="canCreatePost"
        data-testid="forum-composer"
        class="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-950"
      >
        <div class="flex items-start gap-3">
          <span
            class="grid size-10 shrink-0 place-items-center rounded-full text-xs font-bold"
            :class="avatarTone(isAdmin, currentUserRole)"
          >
            {{ initials(currentUserName) }}
          </span>

          <button
            v-if="!composerExpanded"
            type="button"
            data-testid="forum-composer-trigger"
            class="min-h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50/80 px-4 text-left text-sm text-slate-500 transition hover:border-sky-300 hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-sky-800"
            @click="openComposer"
          >
            {{
              isAdmin
                ? 'Tulis pengumuman resmi, mulai diskusi teknis, atau bagikan informasi batch...'
                : 'Mulai diskusi, tanya kendala QA, atau bagikan progres...'
            }}
          </button>

          <form v-else class="min-w-0 flex-1 space-y-3" @submit.prevent="submitNewPost">
            <!-- Category selector -->
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <button
                  v-for="opt in COMPOSER_CATEGORIES"
                  :key="opt.id"
                  type="button"
                  :data-testid="`composer-cat-${opt.id}`"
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
              :placeholder="
                composer.category === 'pengumuman'
                  ? 'Judul pengumuman resmi *'
                  : 'Judul singkat (opsional)'
              "
              class="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-semibold text-slate-900 focus:border-[#0284C7] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />

            <textarea
              v-model="composer.body"
              rows="3"
              data-testid="forum-composer-body"
              :placeholder="
                isAdmin
                  ? 'Tulis pengumuman, jadwal sesi live, panduan tugas, atau pembaruan untuk peserta batch...'
                  : 'Tuliskan konteks teknis, langkah reproduksi bug/QA, atau tautan progres Anda...'
              "
              class="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0284C7] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />

            <div v-if="showCodeField" class="space-y-2">
              <div class="flex items-center justify-between gap-2">
                <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Cuplikan Kode / Query SQL
                </label>
                <select
                  v-model="composer.codeLang"
                  aria-label="Bahasa kode"
                  class="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <option v-for="lang in CODE_LANG_OPTIONS" :key="lang.value" :value="lang.value">
                    {{ lang.label }}
                  </option>
                </select>
              </div>
              <textarea
                v-model="composer.codeSnippet"
                rows="4"
                data-testid="forum-composer-code"
                placeholder="SELECT * FROM ... atau cuplikan kode yang ingin dibagikan"
                class="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 font-mono text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <!-- Admin Pin & Publish Controls -->
            <div
              v-if="isAdmin"
              class="flex flex-wrap items-center gap-4 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-200"
            >
              <label class="inline-flex cursor-pointer items-center gap-2">
                <input
                  v-model="composer.isPinned"
                  type="checkbox"
                  data-testid="forum-composer-pin"
                  class="size-4 rounded border-slate-300 text-[#0A5378] focus:ring-[#0284C7]"
                />
                <span>Sematkan di paling atas (Pin)</span>
              </label>
              <label class="inline-flex cursor-pointer items-center gap-2">
                <input
                  v-model="composer.isPublished"
                  type="checkbox"
                  data-testid="forum-composer-publish"
                  class="size-4 rounded border-slate-300 text-[#0A5378] focus:ring-[#0284C7]"
                />
                <span>Tayangkan langsung ke peserta</span>
              </label>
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
                    data-testid="forum-composer-tags"
                    placeholder="tagar: pengumuman, jadwal-live, qa-plan"
                    class="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-3 pl-8 text-xs text-slate-800 focus:border-[#0284C7] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <button
                  type="button"
                  data-testid="forum-composer-code-toggle"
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
                :disabled="isSubmittingPost"
                data-testid="forum-composer-submit"
                class="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0A5378] px-4 text-xs font-semibold text-white transition hover:bg-[#084260] disabled:opacity-60"
              >
                <Send class="size-3.5" aria-hidden="true" />
                <span>
                  {{
                    isSubmittingPost
                      ? 'Menyimpan...'
                      : isAdmin && !composer.isPublished
                        ? 'Simpan Draf'
                        : 'Publikasikan'
                  }}
                </span>
              </button>
            </div>

            <p
              v-if="composerError"
              role="alert"
              class="flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              <AlertCircle class="size-3.5 shrink-0" aria-hidden="true" />
              <span>{{ composerError }}</span>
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
              placeholder="Cari pengumuman, topik diskusi, penulis, atau #tagar..."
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

      <!-- LOADING / ERROR / EMPTY STATES -->
      <div
        v-if="loading"
        class="space-y-4"
        aria-busy="true"
        aria-label="Memuat feed forum dan pengumuman"
      >
        <div
          v-for="i in 2"
          :key="i"
          class="h-44 animate-pulse rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
        />
      </div>

      <div
        v-else-if="errorMessage"
        role="alert"
        class="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
      >
        <AlertCircle class="size-4 shrink-0" aria-hidden="true" />
        <span>{{ errorMessage }}</span>
      </div>

      <div
        v-else-if="filteredPosts.length === 0"
        class="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400"
      >
        <p class="font-semibold text-slate-700 dark:text-slate-200">
          Belum ada kiriman yang sesuai filter saat ini.
        </p>
        <p class="mt-1 text-xs">
          {{
            isAdmin
              ? 'Klik kotak editor di atas untuk mempublikasikan pengumuman resmi atau diskusi pertama.'
              : 'Mulai diskusi teknis atau pertanyaan QA pertama Anda di kolom atas.'
          }}
        </p>
      </div>

      <!-- FEED POSTS LIST -->
      <div v-else class="space-y-4">
        <article
          v-for="post in filteredPosts"
          :id="`post-${mode}-${post.id}`"
          :key="post.id"
          :data-testid="`forum-post-${post.id}`"
          class="overflow-hidden rounded-2xl border bg-white transition duration-150 dark:bg-slate-950"
          :class="
            post.is_pinned
              ? 'border-sky-200/90 dark:border-sky-900/60'
              : 'border-slate-200/80 dark:border-slate-800'
          "
        >
          <!-- Subtle Top Ribbon for Pinned / Draft / Admin Moderation Bar -->
          <div
            v-if="post.is_pinned || (isAdmin && (canManage || !post.is_published))"
            class="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-2 text-[11px] font-semibold"
            :class="
              post.is_pinned
                ? 'border-sky-100 bg-[#F0F9FF]/85 text-[#0A5378] dark:border-sky-900/50 dark:bg-sky-950/40 dark:text-sky-300'
                : 'border-slate-100 bg-slate-50/80 text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300'
            "
          >
            <div class="flex flex-wrap items-center gap-2.5">
              <span v-if="post.is_pinned" class="inline-flex items-center gap-1.5 font-bold">
                <Pin class="size-3.5" aria-hidden="true" />
                <span>Disematkan oleh Mentor</span>
              </span>
              <span
                v-if="isAdmin && !post.is_published"
                class="inline-flex items-center gap-1 font-bold text-slate-600 dark:text-slate-300"
              >
                <EyeOff class="size-3.5" aria-hidden="true" />
                <span>Draf · Belum terlihat peserta</span>
              </span>
              <span
                v-else-if="isAdmin && !post.is_pinned"
                class="inline-flex items-center gap-1 text-[#0D7A70] dark:text-teal-300"
              >
                <Eye class="size-3.5" aria-hidden="true" />
                <span>Tayang di Portal Talent</span>
              </span>
            </div>

            <div v-if="isAdmin && canManage" class="flex flex-wrap items-center gap-1">
              <button
                type="button"
                :title="post.is_pinned ? 'Lepas sematkan' : 'Sematkan di atas'"
                :aria-label="post.is_pinned ? 'Lepas sematkan' : 'Sematkan di atas'"
                :data-testid="`admin-pin-btn-${post.id}`"
                class="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold transition hover:bg-white/80 dark:hover:bg-slate-800"
                :class="
                  post.is_pinned
                    ? 'text-[#0A5378] dark:text-sky-300'
                    : 'text-slate-600 dark:text-slate-300'
                "
                @click="quickTogglePin(post)"
              >
                <PinOff v-if="post.is_pinned" class="size-3.5" aria-hidden="true" />
                <Pin v-else class="size-3.5" aria-hidden="true" />
                <span>{{ post.is_pinned ? 'Lepas Pin' : 'Pin' }}</span>
              </button>

              <button
                type="button"
                :title="post.is_published ? 'Jadikan Draf' : 'Tayangkan ke peserta'"
                :aria-label="post.is_published ? 'Jadikan Draf' : 'Tayangkan ke peserta'"
                :data-testid="`admin-publish-btn-${post.id}`"
                class="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold transition hover:bg-white/80 dark:hover:bg-slate-800"
                :class="
                  post.is_published
                    ? 'text-[#0D7A70] dark:text-teal-300'
                    : 'text-slate-600 dark:text-slate-300'
                "
                @click="quickTogglePublish(post)"
              >
                <Eye v-if="post.is_published" class="size-3.5" aria-hidden="true" />
                <EyeOff v-else class="size-3.5" aria-hidden="true" />
                <span>{{ post.is_published ? 'Tayang' : 'Draf' }}</span>
              </button>

              <button
                type="button"
                title="Ubah kiriman"
                aria-label="Ubah kiriman"
                :data-testid="`admin-edit-btn-${post.id}`"
                class="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-slate-600 transition hover:bg-white/80 dark:text-slate-300 dark:hover:bg-slate-800"
                @click="startEditPost(post)"
              >
                <Edit3 class="size-3.5" aria-hidden="true" />
                <span>Ubah</span>
              </button>

              <div v-if="confirmDeletePostId === post.id" class="flex items-center gap-1">
                <button
                  type="button"
                  :data-testid="`confirm-delete-btn-${post.id}`"
                  class="min-h-8 rounded-lg bg-rose-600 px-2.5 text-[11px] font-semibold text-white transition hover:bg-rose-700"
                  @click="confirmDeletePost(post)"
                >
                  Hapus?
                </button>
                <button
                  type="button"
                  class="min-h-8 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  @click="confirmDeletePostId = null"
                >
                  Batal
                </button>
              </div>
              <button
                v-else
                type="button"
                title="Hapus kiriman"
                aria-label="Hapus kiriman"
                :data-testid="`delete-post-btn-${post.id}`"
                class="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                @click="confirmDeletePostId = post.id"
              >
                <Trash2 class="size-3.5" aria-hidden="true" />
                <span>Hapus</span>
              </button>
            </div>
          </div>

          <div class="p-5">
            <!-- Post Header -->
            <div class="flex items-start justify-between gap-3">
              <div class="flex min-w-0 items-center gap-3">
                <span
                  class="grid size-10 shrink-0 place-items-center rounded-full text-xs font-bold"
                  :class="avatarTone(postIsMentor(post), postAuthorRole(post))"
                >
                  {{ initials(postAuthorName(post)) }}
                </span>
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="text-sm font-bold text-slate-950 dark:text-white">
                      {{ postAuthorName(post) }}
                    </span>
                    <BadgeCheck
                      v-if="postIsMentor(post)"
                      class="size-4 shrink-0 text-[#0284C7]"
                      aria-label="Mentor Terverifikasi"
                    />
                  </div>
                  <p
                    class="flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500 dark:text-slate-400"
                  >
                    <span>{{ postAuthorRole(post) }}</span>
                    <span aria-hidden="true">·</span>
                    <span class="tabular-nums">{{ formatDateShort(post.created_at) }}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      class="font-semibold"
                      :class="categoryMeta(normalizedCategory(post)).textClass"
                    >
                      {{ categoryMeta(normalizedCategory(post)).label }}
                    </span>
                  </p>
                </div>
              </div>

              <!-- Header Right Controls: Talent Own-Post Delete + Bookmark -->
              <div class="flex shrink-0 items-center gap-1">
                <template v-if="!isAdmin && canDeletePost(post)">
                  <div v-if="confirmDeletePostId === post.id" class="flex items-center gap-1">
                    <button
                      type="button"
                      :data-testid="`confirm-delete-btn-${post.id}`"
                      class="min-h-9 rounded-xl bg-rose-600 px-2.5 text-xs font-semibold text-white transition hover:bg-rose-700"
                      @click="confirmDeletePost(post)"
                    >
                      Hapus?
                    </button>
                    <button
                      type="button"
                      class="min-h-9 rounded-xl border border-slate-200 px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                      @click="confirmDeletePostId = null"
                    >
                      Batal
                    </button>
                  </div>
                  <button
                    v-else
                    type="button"
                    title="Hapus kiriman"
                    aria-label="Hapus kiriman"
                    :data-testid="`delete-post-btn-${post.id}`"
                    class="grid size-9 place-items-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                    @click="confirmDeletePostId = post.id"
                  >
                    <Trash2 class="size-4" aria-hidden="true" />
                  </button>
                </template>

                <button
                  type="button"
                  :aria-label="post.bookmarked_by_me ? 'Hapus dari tersimpan' : 'Simpan kiriman'"
                  :aria-pressed="Boolean(post.bookmarked_by_me)"
                  :data-testid="`bookmark-post-btn-${post.id}`"
                  class="grid size-9 shrink-0 place-items-center rounded-xl transition hover:bg-slate-100 dark:hover:bg-slate-800"
                  :class="
                    post.bookmarked_by_me ? 'text-[#0A5378] dark:text-sky-300' : 'text-slate-400'
                  "
                  @click="toggleBookmark(post)"
                >
                  <Bookmark
                    class="size-4"
                    :class="post.bookmarked_by_me ? 'fill-current' : ''"
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>

            <!-- INLINE EDIT FORM (ADMIN) -->
            <form
              v-if="editingPostId === post.id"
              class="mt-4 space-y-3 rounded-xl border border-sky-200/80 bg-slate-50/70 p-4 dark:border-sky-900/60 dark:bg-slate-900/60"
              @submit.prevent="saveEditPost(post)"
            >
              <div class="flex flex-wrap items-center gap-1.5">
                <button
                  v-for="opt in COMPOSER_CATEGORIES"
                  :key="opt.id"
                  type="button"
                  class="min-h-8 rounded-lg border px-2.5 text-xs font-semibold transition"
                  :class="
                    editForm.category === opt.id
                      ? 'border-[#0A5378] bg-[#0A5378] text-white'
                      : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                  "
                  @click="editForm.category = opt.id"
                >
                  {{ opt.label }}
                </button>
              </div>

              <input
                v-model="editForm.title"
                type="text"
                placeholder="Judul kiriman"
                class="h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-900 focus:border-[#0284C7] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />

              <textarea
                v-model="editForm.body"
                rows="4"
                class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0284C7] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />

              <textarea
                v-model="editForm.codeSnippet"
                rows="3"
                placeholder="Cuplikan kode opsional..."
                class="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 font-mono text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
              />

              <input
                v-model="editForm.tagsInput"
                type="text"
                placeholder="tagar: pengumuman, jadwal-live"
                class="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 focus:border-[#0284C7] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />

              <div class="flex flex-wrap items-center justify-between gap-3">
                <div
                  class="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <label class="inline-flex items-center gap-2">
                    <input v-model="editForm.isPinned" type="checkbox" class="size-4 rounded" />
                    <span>Sematkan</span>
                  </label>
                  <label class="inline-flex items-center gap-2">
                    <input v-model="editForm.isPublished" type="checkbox" class="size-4 rounded" />
                    <span>Tayang</span>
                  </label>
                </div>

                <div class="flex items-center gap-2">
                  <button
                    type="button"
                    class="min-h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                    @click="cancelEditPost"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    :disabled="adminUpdatePost.isPending.value"
                    class="min-h-9 rounded-xl bg-[#0A5378] px-4 text-xs font-semibold text-white hover:bg-[#084260] disabled:opacity-60"
                  >
                    Simpan Perubahan
                  </button>
                </div>
              </div>

              <p
                v-if="editError"
                role="alert"
                class="text-xs font-semibold text-rose-700 dark:text-rose-300"
              >
                {{ editError }}
              </p>
            </form>

            <!-- Post Content -->
            <div v-else class="mt-3.5 space-y-3">
              <h3
                v-if="post.title"
                class="text-base font-bold leading-snug text-slate-950 dark:text-white"
              >
                {{ post.title }}
              </h3>
              <p
                class="text-sm leading-relaxed whitespace-pre-line text-slate-700 dark:text-slate-200"
              >
                {{ post.body }}
              </p>

              <!-- Dark Monospace Code Block -->
              <div
                v-if="post.code_snippet"
                class="overflow-hidden rounded-xl border border-slate-800 bg-[#0F172A]"
              >
                <div
                  class="flex items-center justify-between border-b border-slate-800 px-3.5 py-2 text-[11px] font-semibold text-slate-400"
                >
                  <span class="font-mono uppercase">{{ post.code_lang || 'code' }}</span>
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-300 transition hover:bg-slate-800 hover:text-white"
                    @click="copyCode(post.id, post.code_snippet)"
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
                ><code>{{ post.code_snippet }}</code></pre>
              </div>

              <!-- Clickable Hashtags -->
              <div
                v-if="postTags(post).length > 0"
                class="flex flex-wrap items-center gap-2 pt-0.5"
              >
                <button
                  v-for="tag in postTags(post)"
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
              class="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800"
            >
              <button
                type="button"
                :data-testid="`like-post-btn-${post.id}`"
                :aria-pressed="Boolean(post.liked_by_me)"
                class="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition hover:bg-slate-100 dark:hover:bg-slate-800"
                :class="
                  post.liked_by_me
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-600 dark:text-slate-300'
                "
                @click="toggleLikePost(post.id)"
              >
                <Heart
                  class="size-4"
                  :class="post.liked_by_me ? 'fill-current' : ''"
                  aria-hidden="true"
                />
                <span class="tabular-nums">Suka ({{ post.likes_count ?? 0 }})</span>
              </button>

              <button
                type="button"
                class="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                @click="focusReplyInput(post.id)"
              >
                <MessageCircle class="size-4" aria-hidden="true" />
                <span class="tabular-nums">Komentar ({{ postComments(post).length }})</span>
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
              v-if="postComments(post).length > 0 || canReply"
              class="mt-3 space-y-3 border-t border-slate-100 pt-3.5 dark:border-slate-800"
            >
              <button
                v-if="postComments(post).length > 2 && !expandedReplies.has(post.id)"
                type="button"
                class="text-xs font-semibold text-[#0284C7] hover:underline dark:text-sky-300"
                @click="expandAllReplies(post.id)"
              >
                Lihat {{ postComments(post).length - 2 }} komentar sebelumnya
              </button>

              <div
                v-for="rep in visibleReplies(post)"
                :key="rep.id"
                class="flex items-start gap-2.5"
              >
                <span
                  class="grid size-7 shrink-0 place-items-center rounded-full text-[10px] font-bold"
                  :class="avatarTone(rep.is_mentor, rep.author_role)"
                >
                  {{ initials(rep.author_name) }}
                </span>
                <div
                  class="min-w-0 flex-1 rounded-xl bg-slate-50/90 px-3.5 py-2.5 dark:bg-slate-900/70"
                >
                  <div class="flex items-start justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-x-1.5 text-xs">
                      <span class="font-bold text-slate-900 dark:text-white">
                        {{ rep.author_name }}
                      </span>
                      <BadgeCheck
                        v-if="rep.is_mentor"
                        class="size-3.5 text-[#0284C7]"
                        aria-hidden="true"
                      />
                      <span
                        v-if="rep.is_mentor"
                        class="font-semibold text-[#0A5378] dark:text-sky-300"
                      >
                        Mentor
                      </span>
                      <span class="text-slate-400">·</span>
                      <span class="text-slate-500 tabular-nums dark:text-slate-400">
                        {{ formatDateShort(rep.created_at) }}
                      </span>
                    </div>

                    <button
                      v-if="canDeleteComment(rep)"
                      type="button"
                      aria-label="Hapus komentar"
                      class="rounded p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                      @click="handleDeleteComment(rep.id)"
                    >
                      <Trash2 class="size-3" aria-hidden="true" />
                    </button>
                  </div>
                  <p class="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                    {{ rep.body }}
                  </p>
                  <button
                    type="button"
                    class="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold transition"
                    :class="
                      rep.liked_by_me
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                    "
                    @click="toggleLikeComment(rep.id)"
                  >
                    <Heart
                      class="size-3"
                      :class="rep.liked_by_me ? 'fill-current' : ''"
                      aria-hidden="true"
                    />
                    <span class="tabular-nums">Suka ({{ rep.likes_count }})</span>
                  </button>
                </div>
              </div>

              <!-- Capsule Quick Reply Input -->
              <form
                v-if="canReply"
                class="flex items-center gap-2.5 pt-1"
                @submit.prevent="submitReply(post.id)"
              >
                <span
                  class="grid size-8 shrink-0 place-items-center rounded-full text-[10px] font-bold"
                  :class="avatarTone(isAdmin, currentUserRole)"
                >
                  {{ initials(currentUserName) }}
                </span>
                <div
                  class="flex flex-1 items-center rounded-full border border-slate-200 bg-slate-50/80 pr-1.5 pl-4 focus-within:border-[#0284C7] focus-within:bg-white dark:border-slate-700 dark:bg-slate-900"
                >
                  <input
                    :id="`reply-input-${mode}-${post.id}`"
                    v-model="replyDrafts[post.id]"
                    type="text"
                    :data-testid="`reply-input-${post.id}`"
                    :placeholder="
                      isAdmin ? 'Balas sebagai Mentor / Super Admin...' : 'Tulis balasan cepat...'
                    "
                    class="h-9 w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
                  />
                  <button
                    type="submit"
                    :disabled="replyingPostId === post.id"
                    :data-testid="`reply-submit-${post.id}`"
                    aria-label="Kirim balasan"
                    class="grid size-7 shrink-0 place-items-center rounded-full bg-[#0A5378] text-white transition hover:bg-[#084260] disabled:opacity-50"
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
      <!-- Admin Moderation Overview -->
      <section
        v-if="isAdmin"
        class="rounded-2xl border border-sky-200/70 bg-gradient-to-br from-[#F0F9FF] via-[#F8FCFE] to-[#ECFDF5] p-5 dark:border-sky-900/50 dark:from-[#0F1D32] dark:via-[#102238] dark:to-[#0D252C]"
      >
        <p class="text-[11px] font-bold tracking-wide text-[#0A5378] uppercase dark:text-sky-300">
          Ringkasan Feed Batch
        </p>
        <dl class="mt-3 grid grid-cols-2 gap-3 text-xs tabular-nums">
          <div
            class="rounded-xl border border-white/80 bg-white/80 p-3 dark:border-slate-800 dark:bg-slate-950/70"
          >
            <dt class="text-slate-500 dark:text-slate-400">Total Kiriman</dt>
            <dd class="mt-0.5 text-lg font-bold text-slate-950 dark:text-white">
              {{ adminModerationStats.total }}
            </dd>
          </div>
          <div
            class="rounded-xl border border-white/80 bg-white/80 p-3 dark:border-slate-800 dark:bg-slate-950/70"
          >
            <dt class="text-slate-500 dark:text-slate-400">Pengumuman Tayang</dt>
            <dd class="mt-0.5 text-lg font-bold text-[#0A5378] dark:text-sky-300">
              {{ adminModerationStats.officialPublished }}
            </dd>
          </div>
          <div
            class="rounded-xl border border-white/80 bg-white/80 p-3 dark:border-slate-800 dark:bg-slate-950/70"
          >
            <dt class="text-slate-500 dark:text-slate-400">Draf Tersimpan</dt>
            <dd class="mt-0.5 text-lg font-bold text-slate-900 dark:text-slate-100">
              {{ adminModerationStats.drafts }}
            </dd>
          </div>
          <div
            class="rounded-xl border border-white/80 bg-white/80 p-3 dark:border-slate-800 dark:bg-slate-950/70"
          >
            <dt class="text-slate-500 dark:text-slate-400">Total Komentar</dt>
            <dd class="mt-0.5 text-lg font-bold text-[#0D7A70] dark:text-teal-300">
              {{ adminModerationStats.totalComments }}
            </dd>
          </div>
        </dl>
      </section>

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
              {{ formatDateShort(p.created_at) }}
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
        <div v-if="trendingTags.length > 0" class="mt-3 space-y-1.5">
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
        <p v-else class="mt-3 text-xs text-slate-500 dark:text-slate-400">
          Tambahkan #tagar pada kiriman agar topik mudah ditelusuri.
        </p>
      </section>

      <!-- 3. Aktif Berdiskusi -->
      <section
        class="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
      >
        <h2 class="text-sm font-bold text-slate-950 dark:text-white">Aktif Berdiskusi</h2>
        <div v-if="activeContributors.length > 0" class="mt-3 space-y-3">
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
        <p v-else class="mt-3 text-xs text-slate-500 dark:text-slate-400">
          Belum ada aktivitas diskusi pada batch ini.
        </p>
      </section>

      <!-- 4. Panduan Feed & Privasi -->
      <section
        class="rounded-2xl border border-slate-200/80 bg-slate-50/75 p-5 dark:border-slate-800 dark:bg-slate-900/60"
      >
        <div class="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
          <ShieldAlert class="size-4 text-[#0D7A70]" aria-hidden="true" />
          <span>{{ isAdmin ? 'Sinkronisasi Langsung ke Talent' : 'Panduan Feed & Privasi' }}</span>
        </div>
        <ul
          v-if="isAdmin"
          class="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300"
        >
          <li>
            Semua pengumuman berstatus <strong>Tayang</strong> langsung muncul di halaman Forum
            &amp; Pengumuman Portal Talent.
          </li>
          <li>
            Pertanyaan peserta (Diskusi, Tanya QA, Showcase) tampil di feed ini dan dapat langsung
            Anda balas sebagai Mentor terverifikasi.
          </li>
        </ul>
        <ul
          v-else
          class="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300"
        >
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
</template>
