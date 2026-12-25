import { describe, expect, it } from 'vitest'

import {
  MAIL_CATEGORY_LABELS,
  mailApiErrorMessage,
  mailErrorMessage,
  mailFieldErrors,
  logSenderInfo,
  senderDisplay,
} from './mail-format'

describe('mailErrorMessage', () => {
  const cases: Array<[string, string]> = [
    ['host x bukan alamat publik', 'Host SMTP ditolak karena bukan alamat publik.'],
    [
      'smtp tls dial: dial tcp: lookup smtp.example.test on 10.0.0.1:53: no such host',
      'Host SMTP tidak ditemukan. Periksa penulisan host.',
    ],
    ['dial tcp 1.2.3.4:25: connection refused', 'Koneksi ditolak server. Periksa host dan port.'],
    [
      'i/o timeout',
      'Server tidak merespons. Periksa port dan jenis keamanan (465 = SSL, 587 = STARTTLS).',
    ],
    [
      'context deadline exceeded',
      'Server tidak merespons. Periksa port dan jenis keamanan (465 = SSL, 587 = STARTTLS).',
    ],
    ['535 5.7.8 Bad credentials', 'Login SMTP gagal. Periksa username dan password.'],
    ['smtp auth: failure', 'Login SMTP gagal. Periksa username dan password.'],
    ['x509: certificate signed by unknown authority', 'Sertifikat TLS server tidak valid.'],
    [
      '550 relay denied',
      'Server menolak alamat pengirim. Pastikan domain pengirim sudah diverifikasi di penyedia SMTP.',
    ],
    [
      'sender not allowed',
      'Server menolak alamat pengirim. Pastikan domain pengirim sudah diverifikasi di penyedia SMTP.',
    ],
    ['sesuatu yang aneh', 'Server SMTP menolak pengiriman.'],
  ]
  it.each(cases)('%s', (raw, msg) => {
    expect(mailErrorMessage(raw)).toBe(msg)
  })
})

describe('mailErrorMessage kode numerik', () => {
  it('angka di dalam IP/port bukan kode SMTP', () => {
    expect(mailErrorMessage('dial tcp 10.0.5.50:587: connection reset')).toBe(
      'Server SMTP menolak pengiriman.',
    )
    expect(mailErrorMessage('dial tcp 10.0.5.35:1550: connection reset')).toBe(
      'Server SMTP menolak pengiriman.',
    )
  })
})

describe('senderDisplay', () => {
  it('menggabungkan nama dan email', () => {
    expect(senderDisplay('Zyad Cloud', 'noreply@example.test')).toBe(
      'Zyad Cloud <noreply@example.test>',
    )
  })
  it('nama kosong memakai email saja', () => {
    expect(senderDisplay('', 'a@example.test')).toBe('a@example.test')
  })
})

describe('mailFieldErrors', () => {
  it('memetakan data.fields', () => {
    const err = {
      response: {
        status: 422,
        data: {
          code: 'MAIL_VALIDATION_FAILED',
          data: { fields: [{ field: 'port', message: 'port harus 25, 465, 587, atau 2525' }] },
        },
      },
    }
    expect(mailFieldErrors(err)).toEqual({ port: 'port harus 25, 465, 587, atau 2525' })
  })
  it('selain itu kosong', () => {
    expect(mailFieldErrors(new Error('x'))).toEqual({})
    expect(mailFieldErrors(null)).toEqual({})
  })
})

describe('mailApiErrorMessage', () => {
  it('429', () => {
    expect(mailApiErrorMessage({ response: { status: 429, data: {} } })).toBe(
      'Terlalu banyak uji. Coba lagi dalam beberapa menit.',
    )
  })
  it('message backend', () => {
    expect(
      mailApiErrorMessage({
        response: { status: 409, data: { message: 'Server SMTP sudah ada' } },
      }),
    ).toBe('Server SMTP sudah ada')
  })
  it('fallback', () => {
    expect(mailApiErrorMessage(new Error('x'))).toBe('Terjadi kesalahan. Coba lagi.')
  })
})

describe('MAIL_CATEGORY_LABELS', () => {
  it('sesuai label backend', () => {
    expect(MAIL_CATEGORY_LABELS).toEqual({
      account: 'Akun & keamanan',
      billing: 'Tagihan',
      support: 'Dukungan & operasional',
      info: 'Info & pengumuman',
    })
  })
})

describe('logSenderInfo', () => {
  const base = { channel: 'email' } as never
  it('maps db and env', () => {
    expect(
      logSenderInfo({
        ...(base as object),
        provider_response: { from_email: 'tagihan@example.test', sender_source: 'db' },
      } as never),
    ).toEqual({ from: 'tagihan@example.test', source: 'Pengaturan' })
    expect(
      logSenderInfo({
        ...(base as object),
        provider_response: { from_email: '', sender_source: 'env' },
      } as never),
    ).toEqual({ from: '-', source: 'Bawaan server' })
  })
  it('null for whatsapp and legacy logs', () => {
    expect(
      logSenderInfo({ channel: 'whatsapp', provider_response: { sender_source: 'db' } } as never),
    ).toBeNull()
    expect(logSenderInfo({ channel: 'email', provider_response: {} } as never)).toBeNull()
    expect(logSenderInfo({ channel: 'email' } as never)).toBeNull()
  })
})

describe('mailErrorMessage (pesan backend khusus)', () => {
  it('kredensial tidak bisa dibaca', () => {
    expect(mailErrorMessage('Kredensial tidak bisa dibaca')).toBe(
      'Password tersimpan tidak bisa dibaca. Simpan ulang password server SMTP.',
    )
  })
  it('atur pengirim kategori', () => {
    expect(
      mailErrorMessage('Isi alamat pengirim uji (From) atau atur pengirim kategori sebelum uji'),
    ).toBe('Isi alamat pengirim uji (From) atau atur pengirim kategori terlebih dahulu.')
  })
  it('gagal mengirim email uji tetap singkat, bukan penolakan SMTP', () => {
    expect(mailErrorMessage('Gagal mengirim email uji')).toBe('Gagal mengirim email uji.')
  })
})
