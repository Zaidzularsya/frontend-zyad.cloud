export function apiErrorMessage(err: unknown, fallback: string): string {
  const maybe = err as { response?: { data?: { message?: string } } }
  return maybe?.response?.data?.message || fallback
}
