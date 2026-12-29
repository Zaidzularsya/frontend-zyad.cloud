<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowRight, Check, Plus, Trash2, Wrench } from 'lucide-vue-next'

import { useToast } from '@/components/ui/toast'
import { useAuthStore } from '@/stores/auth.store'

import { useTalentBatchContext } from '../composables/useTalentBatchContext'
import {
  RECOMMENDED_ZYAD_STACK,
  type SkillCategory,
  type SkillMastery,
  type TalentSkillItem,
  careerState,
  ensureCareerStateLoaded,
  persistCareerState,
} from '../utils/talent-career-state'

const auth = useAuthStore()
const toast = useToast()
const { masterProfile } = useTalentBatchContext()

watch(
  () => [auth.user?.id, masterProfile.value?.full_name] as const,
  ([uid, name]) => ensureCareerStateLoaded(uid, name),
  { immediate: true },
)

const MASTERY_LEVELS: readonly SkillMastery[] = ['Dasar', 'Menengah', 'Mahir']

const engineeringSkills = computed(() =>
  careerState.skills.filter((s) => s.category === 'engineering'),
)
const qaOpsSkills = computed(() => careerState.skills.filter((s) => s.category === 'qa_ops'))

const existingLowerNames = computed(
  () => new Set(careerState.skills.map((s) => s.name.trim().toLowerCase())),
)

const newSkill = reactive({
  name: '',
  category: 'engineering' as SkillCategory,
  mastery: 'Menengah' as SkillMastery,
})
const formError = ref('')

function masteryBarWidth(level: SkillMastery): string {
  if (level === 'Mahir') return '100%'
  if (level === 'Menengah') return '66%'
  return '33%'
}

function masteryBarColor(level: SkillMastery): string {
  if (level === 'Mahir') return 'bg-[#0D7A70]'
  if (level === 'Menengah') return 'bg-[#0284C7]'
  return 'bg-slate-400'
}

function setMastery(item: TalentSkillItem, level: SkillMastery) {
  if (item.mastery === level) return
  item.mastery = level
  persistCareerState(auth.user?.id)
  toast.success(`Tingkat penguasaan "${item.name}" diperbarui ke ${level}.`)
}

function removeSkill(item: TalentSkillItem) {
  const idx = careerState.skills.findIndex((s) => s.id === item.id)
  if (idx >= 0) {
    careerState.skills.splice(idx, 1)
    persistCareerState(auth.user?.id)
    toast.success(`"${item.name}" dihapus dari profil keahlian.`)
  }
}

function addSkillFromForm() {
  formError.value = ''
  const trimmed = newSkill.name.trim()
  if (trimmed.length < 2) {
    formError.value = 'Masukkan nama keahlian atau tools minimal 2 karakter.'
    return
  }
  if (existingLowerNames.value.has(trimmed.toLowerCase())) {
    formError.value = `"${trimmed}" sudah ada dalam daftar keahlian Anda.`
    return
  }
  careerState.skills.push({
    id: `sk-${Date.now()}`,
    name: trimmed,
    category: newSkill.category,
    mastery: newSkill.mastery,
  })
  persistCareerState(auth.user?.id)
  newSkill.name = ''
  toast.success(`"${trimmed}" ditambahkan dan langsung tampil di Portofolio Talent.`)
}

function quickAddRecommended(rec: (typeof RECOMMENDED_ZYAD_STACK)[number]) {
  if (existingLowerNames.value.has(rec.name.toLowerCase())) return
  careerState.skills.push({
    id: `sk-rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: rec.name,
    category: rec.category,
    mastery: rec.defaultMastery,
  })
  persistCareerState(auth.user?.id)
  toast.success(`"${rec.name}" ditambahkan ke profil keahlian Anda.`)
}
</script>

<template>
  <div class="w-full space-y-6 pb-14" data-testid="talent-skills-page">
    <!-- LIGHT ARCHITECTURAL SKY-MINT HERO -->
    <section
      class="rounded-2xl border border-sky-200/70 bg-gradient-to-br from-[#F0F9FF] via-[#F8FCFE] to-[#ECFDF5] p-6 shadow-2xs sm:p-7 dark:border-sky-900/50 dark:from-[#0E1E36] dark:via-[#0F2335] dark:to-[#0C292A]"
    >
      <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div class="min-w-0 space-y-1.5">
          <p class="text-xs font-bold tracking-wide text-[#0A5378] uppercase dark:text-sky-300">
            Profil Talent Global · Lintas Batch
          </p>
          <h1 class="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
            Keahlian &amp; Tools
          </h1>
          <p class="max-w-2xl text-sm text-slate-600 dark:text-slate-300">
            Kelola matriks kompetensi Solution Engineer (SA &amp; Builder) dan QA (Quality
            Assurance). Perubahan otomatis tersinkronisasi ke Portofolio Publik Anda.
          </p>
        </div>

        <div
          class="flex shrink-0 items-center gap-3 text-xs font-semibold text-slate-600 tabular-nums dark:text-slate-300"
        >
          <span
            ><strong class="text-slate-950 dark:text-white">{{ careerState.skills.length }}</strong>
            keahlian tercatat</span
          >
          <span aria-hidden="true">·</span>
          <RouterLink
            :to="{ name: 'talent-portfolio' }"
            class="inline-flex items-center gap-1 text-[#0284C7] hover:underline dark:text-sky-300"
          >
            <span>Lihat di Portofolio</span>
            <ArrowRight class="size-3.5" aria-hidden="true" />
          </RouterLink>
        </div>
      </div>
    </section>

    <!-- WIDE 7/5 GRID -->
    <div class="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
      <!-- LEFT (7 COLS): GROUPED SKILL MATRIX -->
      <div class="min-w-0 space-y-6 xl:col-span-7">
        <!-- Group 1: Teknis & Solution Engineering -->
        <section
          class="rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-950"
        >
          <div
            class="flex items-center justify-between border-b border-slate-100 pb-3.5 dark:border-slate-800"
          >
            <div>
              <h2 class="text-base font-bold text-slate-950 dark:text-white">
                Teknis &amp; Solution Engineering
              </h2>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                Arsitektur sistem, pemrograman web, database, dan integrasi API.
              </p>
            </div>
            <span class="text-xs font-semibold text-slate-500 tabular-nums dark:text-slate-400">
              {{ engineeringSkills.length }} item
            </span>
          </div>

          <div
            v-if="engineeringSkills.length === 0"
            class="py-6 text-center text-xs text-slate-500"
          >
            Belum ada keahlian di kategori ini. Tambahkan dari form di panel kanan.
          </div>

          <div v-else class="mt-4 divide-y divide-slate-100 dark:divide-slate-800/80">
            <div
              v-for="item in engineeringSkills"
              :key="item.id"
              :data-testid="`skill-row-${item.id}`"
              class="flex flex-col justify-between gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
            >
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-2">
                  <p class="truncate text-sm font-semibold text-slate-950 dark:text-white">
                    {{ item.name }}
                  </p>
                  <span class="text-xs font-semibold text-slate-500 sm:hidden dark:text-slate-400">
                    {{ item.mastery }}
                  </span>
                </div>
                <div
                  class="mt-2 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                >
                  <div
                    class="h-full rounded-full transition-all duration-200"
                    :class="masteryBarColor(item.mastery)"
                    :style="{ width: masteryBarWidth(item.mastery) }"
                  />
                </div>
              </div>

              <div class="flex shrink-0 items-center gap-2">
                <div
                  class="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-900"
                  role="group"
                  :aria-label="`Tingkat penguasaan ${item.name}`"
                >
                  <button
                    v-for="lvl in MASTERY_LEVELS"
                    :key="lvl"
                    type="button"
                    class="min-h-8 rounded-lg px-2.5 text-[11px] font-semibold transition"
                    :class="
                      item.mastery === lvl
                        ? 'bg-white text-[#0A5378] shadow-2xs dark:bg-slate-800 dark:text-sky-300'
                        : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    "
                    @click="setMastery(item, lvl)"
                  >
                    {{ lvl }}
                  </button>
                </div>

                <button
                  type="button"
                  :aria-label="`Hapus ${item.name}`"
                  class="grid size-8 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/50 dark:hover:text-rose-300"
                  @click="removeSkill(item)"
                >
                  <Trash2 class="size-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>

        <!-- Group 2: QA, Testing & Deployment Tools -->
        <section
          class="rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-950"
        >
          <div
            class="flex items-center justify-between border-b border-slate-100 pb-3.5 dark:border-slate-800"
          >
            <div>
              <h2 class="text-base font-bold text-slate-950 dark:text-white">
                QA, Testing &amp; Deployment Tools
              </h2>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                Pengujian otomatis/manual, bug triage, observability, dan infrastruktur deploy.
              </p>
            </div>
            <span class="text-xs font-semibold text-slate-500 tabular-nums dark:text-slate-400">
              {{ qaOpsSkills.length }} item
            </span>
          </div>

          <div v-if="qaOpsSkills.length === 0" class="py-6 text-center text-xs text-slate-500">
            Belum ada keahlian di kategori ini. Tambahkan dari form atau rekomendasi di kanan.
          </div>

          <div v-else class="mt-4 divide-y divide-slate-100 dark:divide-slate-800/80">
            <div
              v-for="item in qaOpsSkills"
              :key="item.id"
              :data-testid="`skill-row-${item.id}`"
              class="flex flex-col justify-between gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
            >
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-semibold text-slate-950 dark:text-white">
                  {{ item.name }}
                </p>
                <div
                  class="mt-2 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                >
                  <div
                    class="h-full rounded-full transition-all duration-200"
                    :class="masteryBarColor(item.mastery)"
                    :style="{ width: masteryBarWidth(item.mastery) }"
                  />
                </div>
              </div>

              <div class="flex shrink-0 items-center gap-2">
                <div
                  class="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-900"
                  role="group"
                  :aria-label="`Tingkat penguasaan ${item.name}`"
                >
                  <button
                    v-for="lvl in MASTERY_LEVELS"
                    :key="lvl"
                    type="button"
                    class="min-h-8 rounded-lg px-2.5 text-[11px] font-semibold transition"
                    :class="
                      item.mastery === lvl
                        ? 'bg-white text-[#0D7A70] shadow-2xs dark:bg-slate-800 dark:text-teal-300'
                        : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    "
                    @click="setMastery(item, lvl)"
                  >
                    {{ lvl }}
                  </button>
                </div>

                <button
                  type="button"
                  :aria-label="`Hapus ${item.name}`"
                  class="grid size-8 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/50 dark:hover:text-rose-300"
                  @click="removeSkill(item)"
                >
                  <Trash2 class="size-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      <!-- RIGHT (5 COLS): ADD SKILL FORM + RECOMMENDED ZYAD STACK -->
      <aside class="min-w-0 space-y-5 xl:col-span-5">
        <form
          class="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-950"
          @submit.prevent="addSkillFromForm"
        >
          <div class="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-white">
            <Wrench class="size-4 text-[#0A5378] dark:text-sky-300" aria-hidden="true" />
            <span>Tambah Keahlian / Tools</span>
          </div>

          <p
            v-if="formError"
            role="alert"
            class="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
          >
            {{ formError }}
          </p>

          <div class="space-y-1.5">
            <label
              for="skill-name"
              class="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Nama Keahlian / Tool
            </label>
            <input
              id="skill-name"
              v-model="newSkill.name"
              type="text"
              data-testid="add-skill-input"
              placeholder="Contoh: Go (Golang), Redis, K6 Load Testing"
              class="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          <div class="space-y-1.5">
            <label
              for="skill-cat"
              class="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Kategori
            </label>
            <select
              id="skill-cat"
              v-model="newSkill.category"
              class="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="engineering">Teknis &amp; Solution Engineering</option>
              <option value="qa_ops">QA, Testing &amp; Deployment Tools</option>
            </select>
          </div>

          <div class="space-y-1.5">
            <span class="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Tingkat Penguasaan
            </span>
            <div class="grid grid-cols-3 gap-2">
              <button
                v-for="lvl in MASTERY_LEVELS"
                :key="`add-${lvl}`"
                type="button"
                class="min-h-10 rounded-xl border text-xs font-semibold transition"
                :class="
                  newSkill.mastery === lvl
                    ? 'border-[#0A5378] bg-[#0A5378] text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                "
                @click="newSkill.mastery = lvl"
              >
                {{ lvl }}
              </button>
            </div>
          </div>

          <button
            type="submit"
            data-testid="add-skill-submit-btn"
            class="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0A5378] px-4 text-sm font-semibold text-white transition hover:bg-[#084260]"
          >
            <Plus class="size-4" aria-hidden="true" />
            <span>Tambahkan ke Profil</span>
          </button>
        </form>

        <!-- Recommended Zyad Stack -->
        <section
          class="rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-950"
        >
          <h2 class="text-sm font-bold text-slate-950 dark:text-white">
            Rekomendasi Stack Proyek Zyad
          </h2>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Klik `+` untuk langsung menambahkan stack yang sering digunakan di proyek internal dan
            klien.
          </p>

          <div class="mt-4 space-y-2">
            <div
              v-for="rec in RECOMMENDED_ZYAD_STACK"
              :key="rec.name"
              class="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/75 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div class="min-w-0">
                <p class="truncate text-xs font-bold text-slate-900 dark:text-white">
                  {{ rec.name }}
                </p>
                <p class="text-[11px] text-slate-500 dark:text-slate-400">
                  {{ rec.category === 'engineering' ? 'Solution Engineering' : 'QA & Deployment' }}
                </p>
              </div>
              <button
                type="button"
                :disabled="existingLowerNames.has(rec.name.toLowerCase())"
                :data-testid="`quick-add-skill-${rec.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`"
                class="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition"
                :class="
                  existingLowerNames.has(rec.name.toLowerCase())
                    ? 'border-teal-200 bg-teal-50 text-[#0D7A70] dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-[#0A5378] hover:text-[#0A5378] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                "
                @click="quickAddRecommended(rec)"
              >
                <Check
                  v-if="existingLowerNames.has(rec.name.toLowerCase())"
                  class="size-3.5"
                  aria-hidden="true"
                />
                <Plus v-else class="size-3.5" aria-hidden="true" />
                <span>{{ existingLowerNames.has(rec.name.toLowerCase()) ? 'Ada' : 'Tambah' }}</span>
              </button>
            </div>
          </div>
        </section>
      </aside>
    </div>
  </div>
</template>
