export type FileCategory = 'document' | 'image' | 'video' | 'audio' | 'archive'
export type FileIconKey =
  | 'pdf'
  | 'doc'
  | 'xls'
  | 'ppt'
  | 'image'
  | 'video'
  | 'audio'
  | 'zip'
  | 'generic'
export type FileOrigin = 'manual' | 'crm_lead' | 'crm_contact' | 'mail' | 'quotation' | 'invoice'

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

interface TypeInfo {
  iconKey: FileIconKey
  category: FileCategory
  typeLabel: string
}

// Daftar sama dengan backend (jalur POST /admin/storage/objects); MIME ditentukan dari ekstensi.
const TYPES: Record<string, TypeInfo> = {
  pdf: { iconKey: 'pdf', category: 'document', typeLabel: 'PDF' },
  doc: { iconKey: 'doc', category: 'document', typeLabel: 'Word' },
  docx: { iconKey: 'doc', category: 'document', typeLabel: 'Word' },
  xls: { iconKey: 'xls', category: 'document', typeLabel: 'Excel' },
  xlsx: { iconKey: 'xls', category: 'document', typeLabel: 'Excel' },
  ppt: { iconKey: 'ppt', category: 'document', typeLabel: 'PowerPoint' },
  pptx: { iconKey: 'ppt', category: 'document', typeLabel: 'PowerPoint' },
  csv: { iconKey: 'generic', category: 'document', typeLabel: 'CSV' },
  txt: { iconKey: 'generic', category: 'document', typeLabel: 'Teks' },
  jpg: { iconKey: 'image', category: 'image', typeLabel: 'Gambar' },
  jpeg: { iconKey: 'image', category: 'image', typeLabel: 'Gambar' },
  png: { iconKey: 'image', category: 'image', typeLabel: 'Gambar' },
  webp: { iconKey: 'image', category: 'image', typeLabel: 'Gambar' },
  gif: { iconKey: 'image', category: 'image', typeLabel: 'Gambar' },
  mp4: { iconKey: 'video', category: 'video', typeLabel: 'Video' },
  mp3: { iconKey: 'audio', category: 'audio', typeLabel: 'Audio' },
  zip: { iconKey: 'zip', category: 'archive', typeLabel: 'Arsip ZIP' },
}

export const ALLOWED_EXTENSIONS: readonly string[] = Object.keys(TYPES)
export const UPLOAD_ACCEPT: string = ALLOWED_EXTENSIONS.map((ext) => `.${ext}`).join(',')

const GENERIC: TypeInfo = { iconKey: 'generic', category: 'document', typeLabel: 'File' }

function extensionOf(filename: string): string {
  const dot = filename.lastIndexOf('.')
  if (dot <= 0 || dot === filename.length - 1) return ''
  return filename.slice(dot + 1).toLowerCase()
}

// Ekstensi diutamakan; mimeType hanya cadangan kasar bila ekstensi tak dikenal.
export function describeFile(filename: string, mimeType?: string): TypeInfo {
  const byExt = TYPES[extensionOf(filename)]
  if (byExt) return { ...byExt }
  const mime = (mimeType ?? '').toLowerCase()
  if (mime.startsWith('image/')) return { iconKey: 'image', category: 'image', typeLabel: 'Gambar' }
  if (mime.startsWith('video/')) return { iconKey: 'video', category: 'video', typeLabel: 'Video' }
  if (mime.startsWith('audio/')) return { iconKey: 'audio', category: 'audio', typeLabel: 'Audio' }
  if (mime === 'application/pdf') return { iconKey: 'pdf', category: 'document', typeLabel: 'PDF' }
  return { ...GENERIC }
}

export function validateUpload(file: File): string | null {
  const ext = extensionOf(file.name)
  if (!ext) return 'File harus memiliki ekstensi.'
  if (!ALLOWED_EXTENSIONS.includes(ext)) return `Ekstensi .${ext} tidak didukung.`
  if (file.size === 0) return 'File kosong.'
  if (file.size > MAX_UPLOAD_BYTES) return 'Ukuran file melebihi 10 MB.'
  return null
}

export interface ColorPair {
  light: string
  dark: string
}

// Satu-satunya sumber warna tipe file: ikon, segmen bar komposisi, dan legenda memakainya.
// Pasangan gelap dipilih >= 3:1 terhadap gray-800 (#1f2937).
export const ICON_COLORS: Record<FileIconKey, { color: ColorPair; tint: ColorPair }> = {
  pdf: {
    color: { light: '#b91c1c', dark: '#fca5a5' },
    tint: { light: '#fee2e2', dark: '#450a0a' },
  },
  doc: {
    color: { light: '#0369a1', dark: '#7dd3fc' },
    tint: { light: '#e0f2fe', dark: '#082f49' },
  },
  xls: {
    color: { light: '#15803d', dark: '#86efac' },
    tint: { light: '#dcfce7', dark: '#052e16' },
  },
  ppt: {
    color: { light: '#c2410c', dark: '#fdba74' },
    tint: { light: '#ffedd5', dark: '#431407' },
  },
  image: {
    color: { light: '#0f766e', dark: '#5eead4' },
    tint: { light: '#ccfbf1', dark: '#042f2e' },
  },
  video: {
    color: { light: '#4d7c0f', dark: '#bef264' },
    tint: { light: '#ecfccb', dark: '#1a2e05' },
  },
  audio: {
    color: { light: '#b45309', dark: '#fcd34d' },
    tint: { light: '#fef3c7', dark: '#451a03' },
  },
  zip: {
    color: { light: '#475467', dark: '#cbd5e1' },
    tint: { light: '#eaecf0', dark: '#1e293b' },
  },
  generic: {
    color: { light: '#475467', dark: '#cbd5e1' },
    tint: { light: '#f2f4f7', dark: '#1e293b' },
  },
}

export const CATEGORY_META: Record<FileCategory, { label: string; color: ColorPair }> = {
  document: { label: 'Dokumen', color: ICON_COLORS.doc.color },
  image: { label: 'Gambar', color: ICON_COLORS.image.color },
  video: { label: 'Video', color: ICON_COLORS.video.color },
  audio: { label: 'Audio', color: ICON_COLORS.audio.color },
  archive: { label: 'Arsip', color: ICON_COLORS.zip.color },
}

export const LANDING_MEDIA_COLOR: ColorPair = { light: '#1d4ed8', dark: '#93c5fd' }

export const ORIGIN_LABEL: Record<FileOrigin, string> = {
  manual: 'Unggahan manual',
  crm_lead: 'Lead CRM',
  crm_contact: 'Kontak CRM',
  mail: 'Email',
  quotation: 'Penawaran',
  invoice: 'Invoice',
}
