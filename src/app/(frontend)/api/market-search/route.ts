import { markets, MAX_PAGE, productUrl } from '@/lib/marketplace-search'
import type { Category, Listing, MarketKey, SearchPage } from '@/lib/marketplace-search'

export const dynamic = 'force-dynamic'

type Hit = {
  title?: string
  link?: string
  snippet?: string
  price?: string
  rating?: number
  imageUrl?: string
  thumbnailUrl?: string
  attributes?: Record<string, unknown>
}
type ProviderPage = { organic?: Hit[]; shopping?: Hit[]; images?: Hit[] }
const cache = new Map<string, { expires: number; promise: Promise<SearchPage> }>()
const limits = new Map<string, { until: number; count: number }>()

function categoryOf(title: string): Category {
  const text = title.toLocaleLowerCase('ru')
  if (/пленк|плёнк|чехол|чехлы|накладка|защитное стекло|запчаст|ремешок|экран для|дисплей для|кабель|адаптер|зарядн|аккумулятор для|case for|screen protector/.test(text)) return 'Аксессуары'
  if (/смарт.?час|фитнес.?браслет|smartwatch|galaxy watch|apple watch|amazfit/.test(text)) return 'Смарт-часы'
  if (/планшет|ноутбук|компьютер|монитор|видеокарт|клавиатур|ssd|galaxy tab|macbook|ipad/.test(text)) return 'Компьютеры'
  if (/наушник|гарнитур|колонка|саундбар|телевизор|микрофон|headphones|galaxy buds|airpods/.test(text)) return 'Аудио и видео'
  if (/смартфон|телефон|galaxy|iphone|redmi|realme|oneplus|google pixel|\bpoco\b/.test(text)) return 'Смартфоны'
  if (/пылесос|блендер|чайник|кофемашин|холодильник|стиральная|сушильная|утюг/.test(text)) return 'Бытовая техника'
  if (/шампун|сыворот|крем|парфюм|косметик|макияж/.test(text)) return 'Красота и уход'
  if (/детск|игруш|конструктор|кукла|коляск/.test(text)) return 'Детские товары'
  if (/кроссов|футболк|куртк|плать|брюк|ботинк|кед|джинс|шорт/.test(text)) return 'Одежда и обувь'
  if (/тренаж|гантел|велосипед|спортивн|самокат|палатк/.test(text)) return 'Спорт'
  if (/авто|шин[аы]|видеорегистратор|моторное масло/.test(text)) return 'Автотовары'
  if (/садов|постель|горшок|сковород|стеллаж|полотенц|мебель|торшер|светильник|штор/.test(text)) return 'Дом и сад'
  return 'Другое'
}

function brandOf(title: string) {
  const known: [string, RegExp][] = [
    ['Samsung', /samsung|самсунг|galaxy/i], ['Apple', /\bapple\b|iphone|ipad|macbook|airpods/i],
    ['POCO', /\bpoco\b/i], ['Xiaomi', /xiaomi|redmi|сяоми/i], ['Honor', /\bhonor\b/i],
    ['Huawei', /huawei/i], ['Realme', /realme/i], ['OnePlus', /oneplus/i], ['Google', /google pixel/i],
    ['Motorola', /motorola/i], ['Tecno', /tecno/i], ['Infinix', /infinix/i], ['Vivo', /\bvivo\b/i], ['OPPO', /\boppo\b/i],
    ['Nothing', /nothing phone/i], ['Sony', /\bsony\b/i], ['JBL', /\bjbl\b/i], ['Roborock', /roborock/i],
    ['Amazfit', /amazfit/i], ['Dyson', /dyson/i], ['Philips', /philips/i], ['Bosch', /\bbosch\b/i],
  ]
  return known.find(([, match]) => match.test(title))?.[0] ?? null
}

function numericPrice(value: unknown) {
  if (typeof value !== 'string') return null
  const amount = '\\d+(?:(?:[\\s.,])\\d{3})*(?:[.,]\\d{1,2})?'
  const match = value.match(new RegExp(`(?:₽|RUB)\\s*(${amount})(?!\\d)|(${amount})\\s*(?:₽|RUB|руб(?:лей|ля|\\.)?(?!\\p{L}))`, 'iu'))
  const raw = (match?.[1] ?? match?.[2])?.replace(/\s/gu, '')
  if (!raw) return null
  const index = Math.max(raw.lastIndexOf(','), raw.lastIndexOf('.'))
  const number = index >= 0 && raw.length - index <= 3
    ? Number(`${raw.slice(0, index).replace(/[.,]/g, '')}.${raw.slice(index + 1)}`)
    : Number(raw.replace(/[.,]/g, ''))
  return Number.isFinite(number) && number > 0 ? number : null
}

function imageUrl(value: unknown) {
  if (typeof value !== 'string' || value.length > 2048) return null
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password && !parsed.port ? parsed.toString() : null
  } catch {
    return null
  }
}

function toListing(hit: Hit, expected?: MarketKey): Listing | null {
  const dest = productUrl(hit.link)
  if (!dest || (expected && dest.market !== expected) || typeof hit.title !== 'string' || !hit.title.trim()) return null
  const title = hit.title.replace(/\s+[|–—]\s+(?:Ozon|Wildberries|AliExpress|Joom|Магнит Маркет).*$/i, '').trim().slice(0, 200)
  const category = categoryOf(title)
  const storage = category === 'Смартфоны' ? Number(title.match(/(?:^|[^\d])(?:(?:[1-9]|1[026])\s*[/+]\s*)?(32|64|128|256|512|1024)\s*(?:гб|gb)/i)?.[1]) || null : null
  const rating = typeof hit.rating === 'number' && hit.rating >= 1 && hit.rating <= 5 ? hit.rating : null
  const structuredPrice = Object.entries(hit.attributes ?? {}).find(([key]) => /^(price|цена)$/i.test(key))?.[1]
  return {
    ...dest, title, category, storage, rating,
    brand: category === 'Аксессуары' ? null : brandOf(title),
    image: imageUrl(hit.imageUrl) ?? imageUrl(hit.thumbnailUrl),
    price: numericPrice(hit.price) ?? numericPrice(structuredPrice) ?? numericPrice(hit.snippet),
  }
}

async function provider(key: string, endpoint: 'search' | 'shopping' | 'images', q: string, page: number): Promise<ProviderPage> {
  const response = await fetch(`https://google.serper.dev/${endpoint}`, {
    method: 'POST',
    headers: { 'X-API-KEY': key, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ q, gl: 'ru', hl: 'ru', page, num: 20 }),
    cache: 'no-store',
    signal: AbortSignal.timeout(8500),
  })
  if (response.status === 520 && (await response.text()).trim() === 'Origin is disallowed') throw new Error('provider blocked')
  if (!response.ok) throw new Error(`provider:${response.status}`)
  return await response.json() as ProviderPage
}

async function searchPage(key: string, q: string, page: number): Promise<SearchPage> {
  const [sites, shopping, images] = await Promise.all([
    Promise.allSettled(markets.map(async (market) => {
      const res = await provider(key, 'search', `${q} ${market.query}`, page)
      return (res.organic ?? []).flatMap((hit) => toListing(hit, market.key) ?? [])
    })),
    provider(key, 'shopping', q, page).catch((): ProviderPage => ({})),
    provider(key, 'images', `${q} (site:ozon.ru OR site:wildberries.ru OR site:aliexpress.ru OR site:mm.ru OR site:joom.com)`, page).catch((): ProviderPage => ({})),
  ])
  const thumbnails = new Map<string, string>()
  for (const image of images.images ?? []) {
    const dest = productUrl(image.link)
    const src = imageUrl(image.thumbnailUrl) ?? imageUrl(image.imageUrl)
    if (dest && src && !thumbnails.has(dest.id)) thumbnails.set(dest.id, src)
  }
  const unavailable = markets.filter((_, index) => sites[index].status === 'rejected').map(({ key }) => key)
  const storeResults = sites.map((site) => site.status === 'fulfilled' ? site.value : [])
  const withShopping = (shopping.shopping ?? []).flatMap((hit) => toListing(hit) ?? [])
  if (unavailable.length === markets.length && !withShopping.length) {
    const failures = sites.flatMap((site) => {
      if (site.status !== 'rejected') return []
      const reason: unknown = site.reason
      return [reason instanceof Error && (/^provider:\d{3}$/.test(reason.message) || reason.message === 'provider blocked') ? reason.message : 'network']
    })
    console.warn('Marketplace search unavailable', [...new Set(failures)].join(', '))
    if (failures.every((value) => value === 'provider blocked')) throw new Error('provider blocked')
    if (failures.every((value) => value === 'provider:401' || value === 'provider:403')) throw new Error('provider authorization')
    if (failures.every((value) => value === 'provider:429' || value === 'provider:402')) throw new Error('provider quota')
    throw new Error('provider unavailable')
  }
  const combined = new Map<string, Listing>()
  const add = (listing: Listing) => {
    const previous = combined.get(listing.id)
    combined.set(listing.id, {
      ...listing,
      image: listing.image ?? previous?.image ?? thumbnails.get(listing.id) ?? null,
      price: listing.price ?? previous?.price ?? null,
      rating: listing.rating ?? previous?.rating ?? null,
    })
  }
  for (let i = 0; i < Math.max(0, ...storeResults.map((results) => results.length)); i++) {
    for (const results of storeResults) if (results[i]) add(results[i])
  }
  withShopping.forEach(add)
  return { listings: [...combined.values()], unavailable, hasMore: page < MAX_PAGE && (combined.size > 0 || page === 1) }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const q = (searchParams.get('q') ?? '').normalize('NFKC').replace(/[^\p{L}\p{N}\s./+-]/gu, ' ').replace(/\s+/gu, ' ').trim().toLocaleLowerCase('ru')
  const page = Number(searchParams.get('page') ?? '1')
  const error = (message: string, status: number) => Response.json({ error: message }, { status })
  if (q.length < 2 || q.length > 100 || !/[\p{L}\p{N}]/u.test(q) || !Number.isInteger(page) || page < 1 || page > MAX_PAGE) {
    return error('Введите от 2 до 100 символов для поиска.', 400)
  }
  const key = process.env.SERPER_API_KEY?.trim()
  if (!key) return error('Источник товаров ещё не подключён.', 503)

  const now = Date.now()
  const cacheKey = `${page}:${q}`
  let result = cache.get(cacheKey)
  if (!result || result.expires <= now) {
    const ip = request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? 'preview'
    const limit = limits.get(ip)
    if (limit && limit.until > now && limit.count >= 10) return error('Слишком много запросов. Попробуйте через минуту.', 429)
    if (limits.size >= 512) for (const [ip, value] of limits) if (value.until <= now) limits.delete(ip)
    if (limits.size >= 1024) return error('Поиск временно перегружен. Попробуйте позже.', 429)
    limits.set(ip, limit && limit.until > now ? { ...limit, count: limit.count + 1 } : { until: now + 60000, count: 1 })
    if (cache.size >= 128) cache.delete(cache.keys().next().value!)
    const promise = searchPage(key, q, page)
    result = { expires: now + 120000, promise }
    cache.set(cacheKey, result)
  }
  try {
    return Response.json(await result.promise, { headers: { 'Cache-Control': 'no-store' } })
  } catch (reason) {
    if (cache.get(cacheKey) === result) cache.delete(cacheKey)
    if (reason instanceof Error && reason.message === 'provider blocked') return error('Среда сайта блокирует запросы к Serper. Показать реальные предложения пока не получится.', 502)
    if (reason instanceof Error && reason.message === 'provider authorization') return error('Serper отклонил доступ. Проверьте ключ API и доступ к поиску в личном кабинете.', 502)
    if (reason instanceof Error && reason.message === 'provider quota') return error('Лимит поискового источника исчерпан. Попробуйте позже.', 503)
    return error('Источник товаров не ответил. Повторите поиск чуть позже.', 502)
  }
}
