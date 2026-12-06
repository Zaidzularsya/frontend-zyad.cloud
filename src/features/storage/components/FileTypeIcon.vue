<script setup lang="ts">
import { computed } from 'vue'
import type { FileIconKey } from '../utils/fileTypes'

const props = withDefaults(
  defineProps<{ iconKey: FileIconKey; size?: number; showLabel?: boolean }>(),
  {
    size: 24,
    showLabel: false,
  },
)

// Warna per tipe membawa makna (kategori). Pasangan terang/gelap diatur lewat CSS variable;
// string kelas ditulis utuh supaya terdeteksi Tailwind.
const PALETTE: Record<FileIconKey, string> = {
  pdf: '[--ft-color:#b91c1c] [--ft-tint:#fee2e2] dark:[--ft-color:#fca5a5] dark:[--ft-tint:#450a0a]',
  doc: '[--ft-color:#0369a1] [--ft-tint:#e0f2fe] dark:[--ft-color:#7dd3fc] dark:[--ft-tint:#082f49]',
  xls: '[--ft-color:#047857] [--ft-tint:#d1fae5] dark:[--ft-color:#6ee7b7] dark:[--ft-tint:#022c22]',
  ppt: '[--ft-color:#c2410c] [--ft-tint:#ffedd5] dark:[--ft-color:#fdba74] dark:[--ft-tint:#431407]',
  image:
    '[--ft-color:#0f766e] [--ft-tint:#ccfbf1] dark:[--ft-color:#5eead4] dark:[--ft-tint:#042f2e]',
  video:
    '[--ft-color:#4d7c0f] [--ft-tint:#ecfccb] dark:[--ft-color:#bef264] dark:[--ft-tint:#1a2e05]',
  audio:
    '[--ft-color:#b45309] [--ft-tint:#fef3c7] dark:[--ft-color:#fcd34d] dark:[--ft-tint:#451a03]',
  zip: '[--ft-color:#475467] [--ft-tint:#eaecf0] dark:[--ft-color:#cbd5e1] dark:[--ft-tint:#1e293b]',
  generic:
    '[--ft-color:#475467] [--ft-tint:#f2f4f7] dark:[--ft-color:#cbd5e1] dark:[--ft-tint:#1e293b]',
}

const LABELS: Record<FileIconKey, string> = {
  pdf: 'PDF',
  doc: 'DOC',
  xls: 'XLS',
  ppt: 'PPT',
  image: 'IMG',
  video: 'VID',
  audio: 'AUD',
  zip: 'ZIP',
  generic: 'FILE',
}

const paletteClass = computed(() => PALETTE[props.iconKey])
const label = computed(() => LABELS[props.iconKey])
</script>

<template>
  <span class="inline-flex shrink-0 flex-col items-center gap-1" :class="paletteClass">
    <svg
      :width="size"
      :height="size"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M6.5 2h7.6a2 2 0 0 1 1.4.6l3.9 3.9a2 2 0 0 1 .6 1.4v11.6a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"
        fill="var(--ft-tint)"
        stroke="var(--ft-color)"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <path
        d="M14 2.4v3.6a2 2 0 0 0 2 2h3.6"
        stroke="var(--ft-color)"
        stroke-width="1.4"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <g
        data-glyph
        stroke="var(--ft-color)"
        stroke-width="1.4"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <template v-if="iconKey === 'pdf'">
          <rect
            x="4.7"
            y="13"
            width="14.6"
            height="6.6"
            rx="1.2"
            fill="var(--ft-color)"
            stroke="none"
          />
          <text
            x="12"
            y="18.2"
            text-anchor="middle"
            font-size="5.6"
            font-weight="800"
            font-family="Inter, system-ui, sans-serif"
            fill="var(--ft-tint)"
            stroke="none"
          >
            PDF
          </text>
        </template>
        <template v-else-if="iconKey === 'doc'">
          <path d="M8 12h7M8 15h7M8 18h4.5" />
        </template>
        <template v-else-if="iconKey === 'xls'">
          <rect x="7.5" y="11.5" width="9" height="7.5" rx="1" />
          <path d="M7.5 15.2h9M12 11.5V19" />
        </template>
        <template v-else-if="iconKey === 'ppt'">
          <circle cx="12" cy="15.2" r="3.7" />
          <path d="M12 15.2V11.5" />
          <path d="M12 15.2h3.7" fill="none" />
          <path d="M12 15.2l2.6 2.6" />
        </template>
        <template v-else-if="iconKey === 'image'">
          <path d="M7.5 19l3.4-4.6 2.3 3 1.6-2 2.3 3.6" />
          <circle cx="14.8" cy="12" r="1.2" fill="var(--ft-color)" stroke="none" />
        </template>
        <template v-else-if="iconKey === 'video'">
          <path d="M10 11.8v6.8l5.6-3.4z" fill="var(--ft-color)" />
        </template>
        <template v-else-if="iconKey === 'audio'">
          <path d="M11 17.5v-6l5-1v5.6" />
          <circle cx="9.6" cy="17.6" r="1.5" fill="var(--ft-color)" />
          <circle cx="14.6" cy="16.1" r="1.5" fill="var(--ft-color)" />
        </template>
        <template v-else-if="iconKey === 'zip'">
          <path d="M12 3.2v1.6M12 6.2v1.6M12 9.2v1.6" stroke-width="1.8" />
          <rect x="10.4" y="12.4" width="3.2" height="4.6" rx="1" fill="var(--ft-tint)" />
          <path d="M12 14.4v.8" />
        </template>
        <template v-else>
          <circle cx="12" cy="15.4" r="1.7" fill="var(--ft-color)" stroke="none" />
        </template>
      </g>
    </svg>
    <span
      v-if="showLabel"
      class="text-[10px] font-semibold tracking-wide"
      style="color: var(--ft-color)"
    >
      {{ label }}
    </span>
  </span>
</template>
