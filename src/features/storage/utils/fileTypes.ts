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

export const CATEGORY_META: Record<FileCategory, { label: string; color: string }> = {
  document: { label: 'Dokumen', color: '#0369a1' },
  image: { label: 'Gambar', color: '#0d9488' },
  video: { label: 'Video', color: '#db2777' },
  audio: { label: 'Audio', color: '#d97706' },
  archive: { label: 'Arsip', color: '#667085' },
}

export const LANDING_MEDIA_COLOR = '#7dd3fc'

export const ORIGIN_LABEL: Record<FileOrigin, string> = {
  manual: 'Unggahan manual',
  crm_lead: 'Lead CRM',
  crm_contact: 'Kontak CRM',
  mail: 'Email',
  quotation: 'Penawaran',
  invoice: 'Invoice',
}
