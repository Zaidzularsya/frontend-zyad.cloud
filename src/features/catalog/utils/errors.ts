// Backend errors are {success, code, message}; some shared types nest the
// code under error.code, so both are read.
interface ErrorBody {
  code?: string
  message?: string
  error?: { code?: string }
}

const messages: Record<string, string> = {
  PRODUCT_SKU_EXISTS: 'SKU sudah dipakai produk lain.',
  PRODUCT_LISTING_EXISTS: 'Kode listing sudah punya produk publik dengan frekuensi ini.',
  CATEGORY_NAME_EXISTS: 'Nama kategori sudah ada.',
  PRODUCT_NOT_FOUND: 'Produk tidak ditemukan atau sudah dihapus.',
  CATEGORY_NOT_FOUND: 'Kategori tidak ditemukan atau sudah dihapus.',
  VALIDATION_ERROR: 'Data belum valid. Periksa kembali isian Anda.',
}

export function errorCode(error: unknown): string | undefined {
  const body = (error as { response?: { data?: ErrorBody } } | null)?.response?.data
  return body?.code ?? body?.error?.code
}

export function catalogErrorMessage(error: unknown): string {
  const code = errorCode(error)
  if (code && messages[code]) return messages[code]
  return 'Terjadi kesalahan, silakan coba lagi.'
}

// API paket menulis alasan penolakan 422 dalam bahasa Indonesia yang bisa langsung dibaca admin.
export function packageErrorMessage(error: unknown): string {
  const response = (error as { response?: { status?: number; data?: ErrorBody } } | null)?.response
  if (response?.status === 422 && response.data?.message) return response.data.message
  if (errorCode(error) === 'PRODUCT_NOT_FOUND') return 'Paket tidak ditemukan atau sudah dihapus.'
  return 'Server tidak menjawab. Isian Anda masih ada, coba simpan lagi.'
}
