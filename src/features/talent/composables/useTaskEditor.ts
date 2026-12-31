import { computed, reactive, ref } from 'vue'

import {
  useCreateAdminBatchTaskMutation,
  useUpdateAdminBatchTaskMutation,
} from '../api/talent.queries'
import type { BatchTask } from '../types'
import { apiErrorMessage } from '../utils/api-error'
import { draftFromTask, draftToPayload, type TaskDraft } from '../utils/task-draft'

/** State dan penyimpanan yang dipakai ketiga editor (tugas, spec proyek, kuesioner). */
export function useTaskEditor(batchId: string, initial: TaskDraft) {
  const draft = reactive<TaskDraft>(JSON.parse(JSON.stringify(initial)) as TaskDraft)
  const createMutation = useCreateAdminBatchTaskMutation()
  const updateMutation = useUpdateAdminBatchTaskMutation()

  const snapshot = () => JSON.stringify(draftToPayload(draft))
  // Item baru yang belum disentuh boleh ditinggalkan; salinan tidak, karena belum tersimpan.
  const baseline = ref(initial.id || !initial.title ? snapshot() : '')
  const dirty = computed(() => snapshot() !== baseline.value)
  const saving = computed(() => createMutation.isPending.value || updateMutation.isPending.value)
  const error = ref('')

  async function save(change: Pick<Partial<TaskDraft>, 'is_published' | 'config'> = {}) {
    error.value = ''
    if (!draft.title.trim()) {
      error.value = 'Judul wajib diisi.'
      return null
    }
    const payload = draftToPayload({ ...draft, ...change })
    try {
      const saved: BatchTask = draft.id
        ? await updateMutation.mutateAsync({ batchId, taskId: draft.id, payload })
        : await createMutation.mutateAsync({ batchId, payload })
      Object.assign(draft, draftFromTask(saved))
      baseline.value = snapshot()
      return saved
    } catch (err) {
      error.value = apiErrorMessage(err, 'Gagal menyimpan. Coba lagi.')
      return null
    }
  }

  return { draft, dirty, saving, error, save }
}
