import { z } from 'zod'

/** Hapus spasi dan strip; sisanya divalidasi sebagai digit. */
export function normalizeAccountNumber(raw: string): string {
  return raw.replace(/[\s-]/g, '')
}

export function maskAccountNumber(n: string): string {
  return `••••${n.slice(-4)}`
}

export const payoutAccountSchema = z.object({
  bank_code: z.string().min(1, 'Bank wajib dipilih'),
  account_number: z
    .string()
    .transform(normalizeAccountNumber)
    .pipe(
      z
        .string()
        .regex(/^\d*$/, 'Nomor rekening hanya boleh berisi angka')
        .min(5, 'Nomor rekening minimal 5 digit')
        .max(34, 'Nomor rekening maksimal 34 digit'),
    ),
  account_holder_name: z
    .string()
    .trim()
    .min(3, 'Nama pemilik minimal 3 karakter')
    .max(150, 'Nama pemilik maksimal 150 karakter'),
})

export type PayoutAccountFormValues = z.output<typeof payoutAccountSchema>
