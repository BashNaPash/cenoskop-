import { categories, productUrl } from './marketplace-search'
import type { Category, Listing } from './marketplace-search'

export type BasketOffer = Pick<Listing, 'id' | 'title' | 'url' | 'price' | 'market'>
export type BasketLine = BasketOffer & { quantity: number }

export const basketKey = 'cenoscope:basket:v1'
export const compareKey = 'cenoscope:compare:v1'
export const maxQuantity = 99
export const maxPrice = 100_000_000

export function safePrice(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= maxPrice
    ? Math.round(value * 100) / 100 || null : null
}

export function readBasket(value: string | null): BasketLine[] {
  try {
    const rows: unknown = JSON.parse(value ?? '[]')
    if (!Array.isArray(rows)) return []
    const valid = new Map<string, BasketLine>()
    for (const row of rows) {
      if (!row || typeof row.title !== 'string' || !row.title.trim() || !Number.isInteger(row.quantity) || row.quantity < 1 || row.quantity > maxQuantity) continue
      const destination = productUrl(row.url)
      if (!destination) continue
      valid.set(destination.id, { ...destination, title: row.title.trim().slice(0, 200), price: safePrice(row.price), quantity: row.quantity })
    }
    return [...valid.values()]
  } catch {
    return []
  }
}

export function readComparison(value: string | null): Listing[] {
  try {
    const rows: unknown = JSON.parse(value ?? '[]')
    if (!Array.isArray(rows)) return []
    const valid = new Map<string, Listing>()
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue
      const item = row as Record<string, unknown>
      if (typeof item.title !== 'string' || !item.title.trim()) continue
      const destination = productUrl(typeof item.url === 'string' ? item.url : undefined)
      if (!destination) continue
      const category: Category = typeof item.category === 'string' && (categories as readonly string[]).includes(item.category)
        ? (item.category as Category)
        : 'Другое'
      const rating = typeof item.rating === 'number' && Number.isFinite(item.rating) && item.rating >= 1 && item.rating <= 5 ? item.rating : null
      const storage = typeof item.storage === 'number' && Number.isInteger(item.storage) && item.storage > 0 ? item.storage : null
      const image = typeof item.image === 'string' && item.image.startsWith('https://') ? item.image.slice(0, 2048) : null
      const brand = typeof item.brand === 'string' && item.brand.trim() ? item.brand.trim().slice(0, 60) : null
      valid.set(destination.id, {
        ...destination,
        title: item.title.trim().slice(0, 200),
        price: safePrice(item.price),
        category,
        rating,
        storage,
        image,
        brand,
      })
    }
    return [...valid.values()]
  } catch {
    return []
  }
}

export function basketTotals(lines: BasketLine[]) {
  return lines.reduce((total, line) => ({
    quantity: total.quantity + line.quantity,
    known: total.known + (line.price === null ? 0 : line.quantity),
    kopecks: total.kopecks + (line.price === null ? 0 : Math.round(line.price * 100) * line.quantity),
  }), { quantity: 0, known: 0, kopecks: 0 })
}
