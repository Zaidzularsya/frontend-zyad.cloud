import { describe, expect, it } from 'vitest'

import {
  CATEGORY_META,
  describeFile,
  ICON_COLORS,
  MAX_UPLOAD_BYTES,
  validateUpload,
} from '@/features/storage/utils/fileTypes'

function fakeFile(name: string, size: number): File {
  const file = new File(['x'], name)
  Object.defineProperty(file, 'size', { value: size })
  return file
}

describe('describeFile', () => {
  it.each([
    ['Laporan.PDF', 'pdf', 'document'],
    ['a.docx', 'doc', 'document'],
    ['a.xlsx', 'xls', 'document'],
    ['a.pptx', 'ppt', 'document'],
    ['a.jpg', 'image', 'image'],
    ['a.png', 'image', 'image'],
    ['a.webp', 'image', 'image'],
    ['a.gif', 'image', 'image'],
    ['a.mp4', 'video', 'video'],
    ['a.mp3', 'audio', 'audio'],
    ['a.zip', 'zip', 'archive'],
    ['a.csv', 'generic', 'document'],
    ['a.txt', 'generic', 'document'],
    ['x.bin', 'generic', 'document'],
  ])('%s -> %s/%s', (name, iconKey, category) => {
    const result = describeFile(name)
    expect(result.iconKey).toBe(iconKey)
    expect(result.category).toBe(category)
  })

  it('memberi label File untuk tipe tak dikenal', () => {
    expect(describeFile('x.bin').typeLabel).toBe('File')
  })
})

describe('describeFile MIME fallback', () => {
  it.each([
    ['x.bin', 'image/svg+xml', 'image', 'image', 'Gambar'],
    ['x.bin', 'video/webm', 'video', 'video', 'Video'],
    ['x.bin', 'audio/ogg', 'audio', 'audio', 'Audio'],
    ['x.bin', 'application/pdf', 'pdf', 'document', 'PDF'],
    ['x.bin', 'IMAGE/PNG', 'image', 'image', 'Gambar'],
  ])('%s + %s -> %s', (name, mime, iconKey, category, typeLabel) => {
    expect(describeFile(name, mime)).toEqual({ iconKey, category, typeLabel })
  })

  it('falls back to generic for unknown or missing MIME', () => {
    expect(describeFile('x.bin', 'application/octet-stream').iconKey).toBe('generic')
    expect(describeFile('noext').iconKey).toBe('generic')
  })

  it('prefers the extension over a conflicting MIME', () => {
    expect(describeFile('a.pdf', 'image/png').iconKey).toBe('pdf')
  })
})

describe('validateUpload', () => {
  it('menolak ekstensi tak didukung', () => {
    expect(validateUpload(fakeFile('a.svg', 10))).toBe('Ekstensi .svg tidak didukung.')
    expect(validateUpload(fakeFile('a.exe', 10))).toBe('Ekstensi .exe tidak didukung.')
  })
  it('menolak file lebih dari 10 MB', () => {
    expect(validateUpload(fakeFile('a.pdf', MAX_UPLOAD_BYTES + 1))).toBe(
      'Ukuran file melebihi 10 MB.',
    )
  })
  it('menolak file kosong', () => {
    expect(validateUpload(fakeFile('a.pdf', 0))).toBe('File kosong.')
  })
  it('menolak file tanpa ekstensi', () => {
    expect(validateUpload(fakeFile('noext', 10))).toBe('File harus memiliki ekstensi.')
    expect(validateUpload(fakeFile('trailingdot.', 10))).toBe('File harus memiliki ekstensi.')
  })
  it('menerima file tepat 10 MB', () => {
    expect(validateUpload(fakeFile('a.PDF', MAX_UPLOAD_BYTES))).toBeNull()
  })
  it('memeriksa ekstensi sebelum kosong dan ukuran', () => {
    expect(validateUpload(fakeFile('a.svg', 0))).toBe('Ekstensi .svg tidak didukung.')
    expect(validateUpload(fakeFile('a.svg', MAX_UPLOAD_BYTES + 1))).toBe(
      'Ekstensi .svg tidak didukung.',
    )
    expect(validateUpload(fakeFile('noext', 0))).toBe('File harus memiliki ekstensi.')
  })
  it('memeriksa kosong sebelum ukuran (ukuran 0 tidak melebihi batas)', () => {
    expect(validateUpload(fakeFile('a.pdf', 0))).toBe('File kosong.')
  })
})

describe('CATEGORY_META colours', () => {
  it('uses unique colours and no pink/magenta or indigo/purple for video', () => {
    const light = Object.values(CATEGORY_META).map((c) => c.color.light)
    const dark = Object.values(CATEGORY_META).map((c) => c.color.dark)
    expect(new Set(light).size).toBe(light.length)
    expect(new Set(dark).size).toBe(dark.length)
    expect(['#db2777', '#be185d', '#4f46e5', '#7c3aed']).not.toContain(
      CATEGORY_META.video.color.light,
    )
  })

  it('keeps xls clearly green and distinct from the teal image colour', () => {
    expect(ICON_COLORS.xls.color).toEqual({ light: '#15803d', dark: '#86efac' })
    expect(ICON_COLORS.xls.color.dark).not.toBe(ICON_COLORS.image.color.dark)
  })

  it('shares one colour source between categories and icons', () => {
    expect(CATEGORY_META.image.color).toBe(ICON_COLORS.image.color)
    expect(CATEGORY_META.document.color).toBe(ICON_COLORS.doc.color)
  })
})
