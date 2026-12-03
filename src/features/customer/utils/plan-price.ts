import { FREQUENCIES } from '@/features/catalog/utils/pricing'
import type { PublicListing, PublicListingVariant } from '@/features/public/api/public-catalog.api'
import { formatCurrency } from '@/lib/utils'

function money(value: string) {
  const parsed = Number(value)
  return Number.isNaN(parsed) ? value : formatCurrency(parsed)
}

export function purchasable(listing: PublicListing): PublicListingVariant[] {
  return listing.variants.filter((variant) => variant.checkout_enabled)
}

export function frequencyLabel(variant: PublicListingVariant): string {
  return FREQUENCIES.find((f) => f.value === variant.billing_frequency)?.label ?? 'Sekali bayar'
}

/** Harga varian terpilih; tanpa pilihan: bulanan, lalu varian pertama yang bisa dibeli. */
export function priceLabel(listing: PublicListing, preferredProductId = ''): string {
  const variants = purchasable(listing)
  const variant =
    variants.find((v) => v.product_id === preferredProductId) ??
    variants.find((v) => v.billing_frequency === 'monthly') ??
    variants[0]
  if (!variant) return '-'
  const suffix = FREQUENCIES.find((f) => f.value === variant.billing_frequency)?.suffix ?? ''
  return `${money(variant.price_with_tax)}${suffix}`
}
