import { toTypedSchema } from '@vee-validate/zod'
import { z } from 'zod'

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024
export const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp']

const optionalText = (max: number, label: string) =>
  z.string().max(max, `${label} maksimal ${max} karakter`)

export const profileSchema = toTypedSchema(
  z.object({
    name: z.string().trim().min(1, 'Nama wajib diisi').max(150, 'Nama maksimal 150 karakter'),
    phone: optionalText(30, 'Nomor telepon'),
    jobTitle: optionalText(100, 'Jabatan'),
    department: optionalText(100, 'Departemen'),
    company: optionalText(150, 'Perusahaan'),
    bio: optionalText(500, 'Bio'),
    address: optionalText(500, 'Alamat'),
    timezone: optionalText(64, 'Zona waktu'),
    language: optionalText(16, 'Bahasa'),
  }),
)

/** Mengembalikan pesan error, atau null bila file avatar valid. */
export function validateAvatarFile(file: File): string | null {
  if (!AVATAR_TYPES.includes(file.type)) return 'Format avatar harus JPEG, PNG, atau WebP.'
  if (file.size > AVATAR_MAX_BYTES) return 'Ukuran avatar maksimal 2 MB.'
  return null
}
