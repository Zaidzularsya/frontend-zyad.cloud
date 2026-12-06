import { describe, expect, it } from 'vitest'

import {
  CATEGORY_META,
  describeFile,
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

describe('validateUpload', () => {
  it('menolak ekstensi tak didukung', () => {
    expect(validateUpload(fakeFile('a.svg', 10))).toBeTruthy()
    expect(validateUpload(fakeFile('a.exe', 10))).toBeTruthy()
  })
  it('menolak file lebih dari 10 MB', () => {
    expect(validateUpload(fakeFile('a.pdf', MAX_UPLOAD_BYTES + 1))).toBeTruthy()
  })
  it('menolak file kosong', () => {
    expect(validateUpload(fakeFile('a.pdf', 0))).toBeTruthy()
  })
  it('menolak file tanpa ekstensi', () => {
    expect(validateUpload(fakeFile('noext', 10))).toBeTruthy()
  })
  it('menerima file tepat 10 MB', () => {
    expect(validateUpload(fakeFile('a.PDF', MAX_UPLOAD_BYTES))).toBeNull()
  })
})

describe('CATEGORY_META colours', () => {
  it('uses unique colours and no pink/magenta or indigo/purple for video', () => {
    const colors = Object.values(CATEGORY_META).map((c) => c.color)
    expect(new Set(colors).size).toBe(colors.length)
    expect(['#db2777', '#be185d', '#4f46e5', '#7c3aed']).not.toContain(CATEGORY_META.video.color)
  })
})
