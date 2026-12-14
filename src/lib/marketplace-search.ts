export const markets = [
  { key: 'ozon', name: 'Ozon', mark: 'O', color: 'bg-[#0057ff]', query: 'site:ozon.ru/product' },
  { key: 'wb', name: 'Wildberries', mark: 'WB', color: 'bg-[#a318a5]', query: 'site:wildberries.ru/catalog inurl:detail.aspx' },
  { key: 'kazan', name: 'Магнит Маркет', mark: 'М', color: 'bg-[#d52a39]', query: '(site:magnitmarket.ru OR site:mm.ru OR site:kazanexpress.ru) inurl:product' },
  { key: 'ali', name: 'AliExpress', mark: 'A', color: 'bg-[#d63422]', query: 'site:aliexpress.ru/item' },
  { key: 'jom', name: 'Джум Маркет', mark: 'J', color: 'bg-[#14634f]', query: 'site:joom.com inurl:products' },
] as const

export type MarketKey = typeof markets[number]['key']
export const categories = [
  'Смартфоны', 'Аксессуары', 'Компьютеры', 'Аудио и видео', 'Смарт-часы', 'Бытовая техника',
  'Дом и сад', 'Красота и уход', 'Одежда и обувь', 'Спорт', 'Детские товары', 'Автотовары', 'Другое',
] as const
export type Category = typeof categories[number]

export type Listing = {
  id: string
  market: MarketKey
  url: string
  title: string
  image: string | null
  price: number | null
  rating: number | null
  category: Category
  brand: string | null
  storage: number | null
}

export type SearchPage = { listings: Listing[]; hasMore: boolean; unavailable: MarketKey[] }
export const MAX_PAGE = 4

const marketSearch: Record<MarketKey, string> = {
  ozon: 'https://www.ozon.ru/search/?text=',
  wb: 'https://www.wildberries.ru/catalog/0/search.aspx?search=',
  kazan: 'https://mm.ru/search?query=',
  ali: 'https://aliexpress.ru/wholesale?SearchText=',
  jom: 'https://www.joom.com/ru/search/q.',
}

export function marketSearchUrl(market: MarketKey, query: string) {
  return marketSearch[market] + encodeURIComponent(query)
}

export function productUrl(raw: string | undefined): { id: string; market: MarketKey; url: string } | null {
  if (typeof raw !== 'string') return null
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:' || url.port || url.username || url.password) return null
    const host = url.hostname.replace(/^www\./, '')
    const path = url.pathname.replace(/\/$/, '')
    let market: MarketKey | undefined
    let sku: string | undefined
    if (host === 'ozon.ru') {
      market = 'ozon'; sku = path.match(/^\/product\/(?:[^/]+-)?(\d+)$/i)?.[1]
    } else if (host === 'wildberries.ru') {
      market = 'wb'; sku = path.match(/^\/catalog\/(\d+)\/detail\.aspx$/i)?.[1]
    } else if (['magnitmarket.ru', 'mm.ru', 'kazanexpress.ru'].includes(host)) {
      market = 'kazan'; sku = path.match(/^\/(?:c\/)?product\/([a-z0-9][a-z0-9%_-]*)$/i)?.[1]?.match(/(\d{3,})$/)?.[1]
    } else if (['aliexpress.ru', 'aliexpress.com', 'm.aliexpress.com'].includes(host)) {
      market = 'ali'; sku = path.match(/^\/item\/(?:[^/]+\/)?(\d+)(?:\.html)?$/i)?.[1]
    } else if (host === 'joom.com') {
      market = 'jom'; sku = path.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?products\/([a-f0-9]{16,32})$/i)?.[1]
    }
    if (!market || !sku) return null
    const variantKey = market === 'ali' ? 'sku_id' : market === 'wb' ? 'size' : null
    const variant = variantKey ? url.searchParams.get(variantKey) : null
    const suffix = variant && /^\d{1,30}$/.test(variant) ? `?${variantKey}=${variant}` : ''
    return { market, id: `${market}:${sku}${suffix}`, url: `${url.origin}${url.pathname}${suffix}` }
  } catch {
    return null
  }
}

export function formatPrice(price: number | null) {
  return price === null ? 'Цена на площадке' : `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(price)} ₽`
}

const demoProducts: Omit<Listing, 'id' | 'url' | 'image'>[] = [
  {
    market: 'ozon',
    title: 'Смартфон Samsung Galaxy A55 5G 8/256 ГБ',
    price: 33490,
    rating: 4.9,
    category: 'Смартфоны',
    brand: 'Samsung',
    storage: 256,
  },
  {
    market: 'wb',
    title: 'Смартфон Apple iPhone 15 128 ГБ',
    price: 68990,
    rating: 4.9,
    category: 'Смартфоны',
    brand: 'Apple',
    storage: 128,
  },
  {
    market: 'kazan',
    title: 'Смартфон Xiaomi Redmi Note 13 Pro 8/256 ГБ',
    price: 24990,
    rating: 4.8,
    category: 'Смартфоны',
    brand: 'Xiaomi',
    storage: 256,
  },
  {
    market: 'ali',
    title: 'Смартфон POCO X6 Pro 5G 12/512 ГБ Global',
    price: 29490,
    rating: 4.8,
    category: 'Смартфоны',
    brand: 'POCO',
    storage: 512,
  },
  {
    market: 'jom',
    title: 'Смартфон Samsung Galaxy S24 8/256 ГБ',
    price: 61900,
    rating: 4.9,
    category: 'Смартфоны',
    brand: 'Samsung',
    storage: 256,
  },
  {
    market: 'ozon',
    title: 'Смартфон Apple iPhone 16 Pro 256 ГБ',
    price: 112990,
    rating: 4.9,
    category: 'Смартфоны',
    brand: 'Apple',
    storage: 256,
  },
  {
    market: 'wb',
    title: 'Беспроводные наушники Sony WH-1000XM5',
    price: 28490,
    rating: 4.9,
    category: 'Аудио и видео',
    brand: 'Sony',
    storage: null,
  },
  {
    market: 'kazan',
    title: 'Беспроводные наушники Apple AirPods Pro 2 USB-C',
    price: 21490,
    rating: 4.9,
    category: 'Аудио и видео',
    brand: 'Apple',
    storage: null,
  },
  {
    market: 'ali',
    title: 'Портативная колонка JBL Charge 5',
    price: 11990,
    rating: 4.8,
    category: 'Аудио и видео',
    brand: 'JBL',
    storage: null,
  },
  {
    market: 'jom',
    title: 'Беспроводные наушники JBL Tune 720BT',
    price: 4990,
    rating: 4.7,
    category: 'Аудио и видео',
    brand: 'JBL',
    storage: null,
  },
  {
    market: 'ozon',
    title: 'Робот-пылесос Roborock Q7 Max',
    price: 27490,
    rating: 4.9,
    category: 'Бытовая техника',
    brand: 'Roborock',
    storage: null,
  },
  {
    market: 'wb',
    title: 'Беспроводной пылесос Dyson V12 Detect Slim',
    price: 58990,
    rating: 4.9,
    category: 'Бытовая техника',
    brand: 'Dyson',
    storage: null,
  },
  {
    market: 'kazan',
    title: 'Робот-пылесос Roborock S8',
    price: 41990,
    rating: 4.8,
    category: 'Бытовая техника',
    brand: 'Roborock',
    storage: null,
  },
  {
    market: 'ali',
    title: 'Смарт-часы Amazfit Bip 5 46 мм',
    price: 6290,
    rating: 4.7,
    category: 'Смарт-часы',
    brand: 'Amazfit',
    storage: null,
  },
  {
    market: 'ozon',
    title: 'Смарт-часы Apple Watch Series 9 45 мм',
    price: 38990,
    rating: 4.9,
    category: 'Смарт-часы',
    brand: 'Apple',
    storage: null,
  },
  {
    market: 'wb',
    title: 'Смарт-часы Amazfit GTS 4',
    price: 14490,
    rating: 4.8,
    category: 'Смарт-часы',
    brand: 'Amazfit',
    storage: null,
  },
  {
    market: 'jom',
    title: 'Ноутбук Apple MacBook Air 13 M2 8/256 ГБ',
    price: 94990,
    rating: 4.9,
    category: 'Компьютеры',
    brand: 'Apple',
    storage: null,
  },
  {
    market: 'ozon',
    title: 'Ноутбук Xiaomi RedmiBook 15 16/512 ГБ',
    price: 49990,
    rating: 4.7,
    category: 'Компьютеры',
    brand: 'Xiaomi',
    storage: null,
  },
  {
    market: 'kazan',
    title: 'Планшет Apple iPad 10.9 64 ГБ Wi-Fi',
    price: 36990,
    rating: 4.9,
    category: 'Компьютеры',
    brand: 'Apple',
    storage: null,
  },
  {
    market: 'ali',
    title: 'Ноутбук ASUS VivoBook 15 16/512 ГБ',
    price: 46490,
    rating: 4.6,
    category: 'Компьютеры',
    brand: 'ASUS',
    storage: null,
  },
  {
    market: 'wb',
    title: 'Чехол MagSafe для Samsung Galaxy A55',
    price: 690,
    rating: 4.7,
    category: 'Аксессуары',
    brand: null,
    storage: null,
  },
  {
    market: 'kazan',
    title: 'Сетевое зарядное устройство Xiaomi 67W USB-C',
    price: 1490,
    rating: 4.8,
    category: 'Аксессуары',
    brand: null,
    storage: null,
  },
  {
    market: 'ali',
    title: 'Защитное стекло для iPhone 15 (2 шт.)',
    price: 390,
    rating: 4.6,
    category: 'Аксессуары',
    brand: null,
    storage: null,
  },
  {
    market: 'jom',
    title: 'Кабель USB-C 100W 2 м в нейлоновой оплётке',
    price: 450,
    rating: 4.8,
    category: 'Аксессуары',
    brand: null,
    storage: null,
  },
]

export const fallbackListings: Listing[] = demoProducts.map((item) => ({
  ...item,
  id: `demo:${item.market}:${item.title}`,
  url: marketSearchUrl(item.market, item.title),
  image: null,
}))
