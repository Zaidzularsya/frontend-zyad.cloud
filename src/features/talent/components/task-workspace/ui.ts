// Kelas bersama untuk workspace tugas supaya tinggi dan fokus kontrol seragam.
export const fieldClass =
  'w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 placeholder:text-gray-500 focus:border-[#0369A1] focus:ring-2 focus:ring-sky-500/20 focus:outline-none disabled:bg-gray-100 disabled:text-gray-600 dark:border-gray-700 dark:bg-gray-950 dark:text-white dark:placeholder:text-gray-400 dark:disabled:bg-gray-900 dark:disabled:text-gray-400'
export const labelClass = 'block text-sm font-semibold text-gray-900 dark:text-gray-100'
export const mutedClass = 'text-sm text-gray-600 dark:text-gray-300'
export const panelClass =
  'rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900'
export const iconButtonClass =
  'grid size-9 shrink-0 place-items-center rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-950 focus-visible:outline-2 focus-visible:outline-[#0369A1] disabled:cursor-not-allowed disabled:opacity-40 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-white'
export const segmentClass = (active: boolean) =>
  `inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#0369A1] ${
    active
      ? 'bg-white text-gray-950 shadow-xs dark:bg-gray-700 dark:text-white'
      : 'text-gray-600 hover:text-gray-950 dark:text-gray-300 dark:hover:text-white'
  }`
export const segmentGroupClass =
  'inline-flex max-w-full gap-1 overflow-x-auto rounded-xl bg-gray-100 p-1 dark:bg-gray-800'
