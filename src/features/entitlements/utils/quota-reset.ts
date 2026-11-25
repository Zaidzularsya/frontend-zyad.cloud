const WIB_OFFSET_MS = 7 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

/** Reset kuota bulanan: tanggal 1 bulan berikutnya, zona Asia/Jakarta (WIB, tanpa DST). */
export function nextMonthlyReset(now: Date): { date: string; daysLeft: number } {
  const wib = new Date(now.getTime() + WIB_OFFSET_MS)
  const year = wib.getUTCFullYear()
  const month = wib.getUTCMonth()
  const todayUtc = Date.UTC(year, month, wib.getUTCDate())
  const reset = new Date(Date.UTC(year, month + 1, 1))
  return {
    date: `${reset.getUTCFullYear()}-${pad(reset.getUTCMonth() + 1)}-01`,
    daysLeft: Math.round((reset.getTime() - todayUtc) / DAY_MS),
  }
}
