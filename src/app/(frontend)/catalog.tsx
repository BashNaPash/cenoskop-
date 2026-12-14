'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { categories, fallbackListings, formatPrice, markets, marketSearchUrl, productUrl } from '@/lib/marketplace-search'
import type { Category, Listing, MarketKey, SearchPage } from '@/lib/marketplace-search'
import { basketKey, basketTotals, compareKey, maxPrice, maxQuantity, readBasket, readComparison, safePrice } from '@/lib/basket'
import type { BasketLine, BasketOffer } from '@/lib/basket'

const icons = {
  chart: 'M5 19v-6m7 6V6m7 13V9',
  search: 'm21 21-4.3-4.3M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  external: 'M7 17 17 7M7 7h10v10',
  close: 'm6 6 12 12M18 6 6 18',
  check: 'm5 12 4 4L19 6',
  bolt: 'm13 2-9 12h7l-1 8 10-12h-7l1-8Z',
  image: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M15 8h.01',
  filter: 'M4 6h16M7 12h10m-7 6h4',
  down: 'm6 9 6 6 6-6',
  basket: 'M4 10h16l-2 10H6L4 10Zm3 0 4-6m6 6-4-6M9 14v2m6-2v2M3 10h18',
  phone: 'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm4 16h.01',
  headphones: 'M3 14v-3a9 9 0 0 1 18 0v3M3 14a2 2 0 0 1 2-2h1a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Zm18 0a2 2 0 0 0-2-2h-1a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2Z',
  vacuum: 'M12 3a9 9 0 1 0 9 9 9 9 0 0 0-9-9Zm0 5a4 4 0 1 1-4 4 4 4 0 0 1 4-4Zm0 4h.01M7 19l-2 2m12-2 2 2',
  watch: 'M9 6V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3m0 12v3a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-3M7 8a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2Zm5 2v2.5l1.5 1',
  laptop: 'M5 17V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v11M5 17h14l3 3H2l3-3Zm5 0h4',
  plug: 'M9 7V3m6 4V3M7 7h10v4a5 5 0 0 1-10 0V7Zm5 9v2a3 3 0 0 0 3 3h4',
  box: 'm3 7 9-4 9 4v10l-9 4-9-4V7Zm0 0 9 4 9-4m-9 4v10',
}

function Icon({ name, size = 20 }: { name: keyof typeof icons; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={icons[name]} /></svg>
}

const examples = [
  { query: 'Смартфон', label: 'Смартфоны', icon: 'phone' as const, color: 'bg-[#e8e2f6]' },
  { query: 'Беспроводные наушники', label: 'Аудио и видео', icon: 'headphones' as const, color: 'bg-[#f0e8da]' },
  { query: 'Робот-пылесос', label: 'Бытовая техника', icon: 'vacuum' as const, color: 'bg-[#e4eee3]' },
  { query: 'Смарт-часы', label: 'Смарт-часы', icon: 'watch' as const, color: 'bg-[#e2eaf4]' },
]

const demoArt: Partial<Record<Category, { icon: keyof typeof icons; color: string }>> = {
  ...Object.fromEntries(examples.map(({ label, icon, color }) => [label, { icon, color }])),
  'Компьютеры': { icon: 'laptop', color: 'bg-[#e2eaf4]' },
  'Аксессуары': { icon: 'plug', color: 'bg-[#f0e8da]' },
}
const demoById = new Map(fallbackListings.map((item) => [item.id, item]))
const isDemo = (item: Pick<Listing, 'id'>) => demoById.has(item.id)
const linkLabel = (item: Listing) => isDemo(item) ? 'Найти на площадке' : 'Открыть карточку'

function restoreOffers<T extends BasketOffer>(
  raw: string | null,
  read: (value: string | null) => T[],
  restoreDemo: (item: Listing, row: Record<string, unknown>) => T | null,
): T[] {
  try {
    const rows: unknown = JSON.parse(raw ?? '[]')
    if (!Array.isArray(rows)) return []
    const offers = new Map<string, T>()
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue
      // Match old demo snapshots without retaining their fabricated product URLs.
      const demo = (typeof row.id === 'string' ? demoById.get(row.id) : undefined)
        ?? fallbackListings.find((item) => item.market === row.market && item.title === row.title && item.price === row.price && !row.image && (row.rating === undefined || row.rating === item.rating))
      const offer = demo ? restoreDemo(demo, row) : read(JSON.stringify([row]))[0]
      if (offer) offers.set(offer.id, offer)
    }
    return [...offers.values()]
  } catch {
    return []
  }
}

const wrap = 'mx-auto w-full max-w-[1344px] px-5 sm:px-8 lg:px-12'
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-white hover:bg-[#4d1ec6] disabled:cursor-not-allowed disabled:bg-[#7258ad]'
const mild = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#e8ddfd] bg-[#f5efff] px-3 text-sm font-bold text-[#5222c5] hover:bg-[#e9ddff]'
const field = 'min-h-11 w-full min-w-0 rounded-xl border border-[#ded9ec] bg-white px-2.5 text-sm text-ink focus-visible:outline-brand'
const marketFor = (key: MarketKey) => markets.find((market) => market.key === key)!
const emptyFilters = { category: '', brand: '', min: '', max: '', rating: '', storage: '', priced: false }
type Filters = typeof emptyFilters

function Mark({ market }: { market: ReturnType<typeof marketFor> }) {
  return <span aria-hidden="true" className={`grid size-8 shrink-0 place-items-center rounded-lg text-xs font-extrabold text-white ${market.color}`}>{market.mark}</span>
}

function Logo() {
  return <a href="#" className="inline-flex min-h-11 shrink-0 items-center gap-2.5 text-[23px] font-extrabold tracking-[-.05em]" aria-label="Ценоскоп — наверх"><span className="grid size-9 place-items-center rounded-[11px] bg-brand text-white"><Icon name="chart" size={24} /></span>Ценоскоп<span className="-ml-2 text-brand">.</span></a>
}

function HeroArt() {
  return <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 hidden w-[47%] md:block">
    <svg viewBox="0 0 570 350" className="absolute inset-0 size-full" preserveAspectRatio="xMidYMid slice" fill="none">
      <defs>
        <pattern id="grid" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M34 0H0V34" stroke="#f4eaff" strokeOpacity=".12" /></pattern>
        <radialGradient id="fade"><stop stopColor="white" /><stop offset="1" stopColor="white" stopOpacity="0" /></radialGradient>
        <mask id="grid-mask"><ellipse cx="305" cy="165" rx="305" ry="235" fill="url(#fade)" /></mask>
      </defs>
      <path d="M0 0h570v350H0z" fill="url(#grid)" mask="url(#grid-mask)" />
      <circle cx="305" cy="170" r="128" stroke="#eadbff" strokeOpacity=".24" />
      <circle cx="305" cy="170" r="169" stroke="#eadbff" strokeOpacity=".20" strokeDasharray="5 8" />
      <circle cx="305" cy="170" r="210" stroke="#eadbff" strokeOpacity=".14" />
      <path d="m20 262 78-22 58 15 62-75 60 6 57-45 54 7 88-60" stroke="#dfc4ff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" opacity=".75" />
      <circle cx="156" cy="255" r="6" fill="#e0c5ff" /><circle cx="389" cy="148" r="5" fill="#e0c5ff" />
      <path d="M94 102h16m-8-8v16m371 111h16m-8-8v16" stroke="#e0c5ff" strokeWidth="2" strokeLinecap="round" />
    </svg>
    <div className="absolute top-[20%] left-[27%] flex -rotate-8 items-center gap-3 rounded-2xl bg-[#f8f3ff] p-4 text-ink shadow-[0_15px_38px_#2b087a60]">
      <span className="grid size-11 place-items-center rounded-xl bg-[#e9ddff] text-brand"><Icon name="chart" size={23} /></span>
      <div><div className="text-sm font-semibold text-muted">В одном поиске</div><div className="text-xl font-extrabold tracking-tight">5 маркетплейсов</div></div>
    </div>
    <div className="absolute top-[58%] right-[9%] flex rotate-7 items-center gap-2 rounded-2xl bg-[#e6fbed] px-4 py-3 font-bold text-[#18573c] shadow-[0_15px_38px_#2b087a45]"><Icon name="external" /> Прямые ссылки</div>
  </div>
}

function Photo({ src, alt, catalog = false }: { src: string | null; alt: string; catalog?: boolean }) {
  const [failed, setFailed] = useState(false)
  return src && !failed
    ? <Image src={src} alt={alt} fill unoptimized referrerPolicy="no-referrer" className={catalog ? 'object-cover' : 'object-contain p-3'} onError={() => setFailed(true)} />
    : <div className="grid size-full content-center justify-items-center gap-1 text-sm text-muted"><Icon name="image" size={30} />{!catalog && 'Фото нет'}</div>
}

function ProductLink({ item, children, className }: { item: Listing; children: ReactNode; className?: string }) {
  return <a href={item.url} target="_blank" rel="noopener noreferrer" className={`${className ?? ''} focus-visible:outline-2 focus-visible:outline-brand`}>{children}</a>
}

function DemoArtwork({ category }: { category: Category }) {
  const { icon, color } = demoArt[category] ?? { icon: 'box', color: 'bg-[#e8e2f6]' }
  return <div aria-hidden="true" className={`relative grid size-full place-items-center overflow-hidden ${color}`}>
    <span className="absolute aspect-square w-3/4 max-w-56 rounded-full border border-white/75" />
    <span className="absolute aspect-square w-1/2 max-w-40 rounded-full border border-white/75" />
    <span className="relative grid size-20 max-h-[85%] place-items-center rounded-2xl border border-white bg-white/80 text-brand shadow-sm"><Icon name={icon} size={42} /></span>
  </div>
}

function EstimatedPrice() {
  return <span className="inline-block self-start rounded-full bg-[#f5efff] px-2.5 py-1 text-xs font-bold text-[#492699]">Ориентировочная цена</span>
}

function Card({ item, selected, onToggle, inBasket, onBasket }: { item: Listing; selected: boolean; onToggle: () => void; inBasket: boolean; onBasket: () => void }) {
  const market = marketFor(item.market)
  const demo = isDemo(item)
  return <article className="flex min-w-0 flex-col overflow-hidden rounded-[20px] border border-line bg-white shadow-[0_3px_8px_#2b174105]">
    <div className="relative aspect-[1.45] bg-[#f3f0fa]">
      <ProductLink item={item} className="absolute inset-0 z-0 focus-visible:-outline-offset-4"><span className="sr-only">{linkLabel(item)}: {item.title}</span>{demo ? <DemoArtwork category={item.category} /> : <Photo key={item.image} src={item.image} alt="" />}</ProductLink>
      <button type="button" aria-label={`${selected ? 'Убрать из сравнения' : 'Добавить к сравнению'}: ${item.title}`} aria-pressed={selected} onClick={onToggle} className={`absolute top-2.5 right-2.5 grid size-11 place-items-center rounded-xl border shadow-sm ${selected ? 'border-brand bg-brand text-white' : 'border-line bg-white text-brand hover:bg-[#f2ebff]'}`}><Icon name={selected ? 'check' : 'chart'} /></button>
    </div>
    <div className="flex flex-1 flex-col gap-2 p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1"><span className="flex items-center gap-1.5 text-sm font-bold"><Mark market={market} />{market.name}</span>{item.rating !== null && <span className="rounded-full bg-[#fff1d3] px-2 py-1 text-sm font-bold text-[#6b4511]">★ {item.rating.toLocaleString('ru-RU')}</span>}</div>
      <p className="text-sm text-muted">{item.category}{item.storage ? ` · ${item.storage} ГБ` : ''}</p>
      <h3 className="mb-1 text-base leading-snug font-extrabold"><ProductLink item={item} className="flex min-h-11 items-start wrap-anywhere hover:text-brand">{item.title}</ProductLink></h3>
      <div className="mt-auto border-t border-line pt-2.5">
        {demo && <EstimatedPrice />}
        <p className={item.price !== null ? 'text-[23px] font-extrabold tracking-tight' : 'text-sm font-semibold text-muted'}>{formatPrice(item.price)}</p>
      </div>
      <ProductLink item={item} className={`${mild} justify-between`}><span>{linkLabel(item)}</span><Icon name="external" size={17} /></ProductLink>
      <button type="button" onClick={onBasket} className={inBasket ? mild : button}><Icon name={inBasket ? 'check' : 'basket'} size={18} />{inBasket ? 'В корзине' : 'В корзину'}</button>
    </div>
  </article>
}

function OfferForm({ add, label }: { add: (item: BasketOffer) => void; label: string }) {
  const [error, setError] = useState('')

  function addLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const destination = productUrl(String(data.get('url') ?? '').trim())
    const title = String(data.get('title') ?? '').trim()
    const value = String(data.get('price') ?? '')
    const price = value ? safePrice(Number(value)) : null
    if (!destination || !title || (value && price === null)) {
      setError(!destination ? 'Вставьте прямую HTTPS-ссылку на карточку одной из пяти площадок, а не ссылку на поиск.' : !title ? 'Введите название товара.' : 'Укажите корректную цену в рублях.')
      return
    }
    add({ ...destination, title: title.slice(0, 200), price })
    setError('')
    form.reset()
  }

  return <form onSubmit={addLink} className="grid gap-3 border-t border-line py-3">
    <label className="grid gap-1 text-sm font-semibold">Ссылка на карточку<input name="url" type="url" required maxLength={1024} className={field} placeholder="https://…" /></label>
    <div className="grid gap-3 sm:grid-cols-[1fr_155px]">
      <label className="grid gap-1 text-sm font-semibold">Название<input name="title" required maxLength={200} className={field} placeholder="Название товара" /></label>
      <label className="grid gap-1 text-sm font-semibold">Цена, ₽ (необязательно)<input name="price" type="number" step="0.01" min="0.01" max={maxPrice} className={field} placeholder="Не указана" /></label>
    </div>
    {error && <p role="alert" className="text-sm font-semibold text-[#842b3b]">{error}</p>}
    <button type="submit" className={`${button} justify-self-start`}>{label}</button>
  </form>
}

function Basket({ lines, add, adjust, clear, saved }: { lines: BasketLine[]; add: (item: BasketOffer) => void; adjust: (id: string, delta: number) => void; clear: () => void; saved: boolean }) {
  const total = basketTotals(lines)
  return <div className="grid gap-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-muted">Соберите покупки с разных площадок. Оплата и оформление происходят на каждой площадке отдельно.</p>
      {lines.length > 0 && <button type="button" onClick={clear} className={mild}>Очистить список</button>}
    </div>
    {lines.length === 0 && <p className="rounded-xl bg-[#f5efff] p-4 text-sm font-semibold text-[#492699]">Корзина пуста. Добавьте товар из выдачи или вставьте ссылку на карточку ниже.</p>}
    {markets.map((market) => {
      const group = lines.filter((item) => item.market === market.key)
      if (!group.length) return null
      const subtotal = basketTotals(group)
      return <section key={market.key} aria-label={market.name} className="overflow-hidden rounded-2xl border border-line">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#f8f5ff] px-3 py-2.5"><h3 className="flex items-center gap-2 font-extrabold"><Mark market={market} />{market.name}</h3><span className="text-sm font-bold text-[#492699]">{subtotal.known ? formatPrice(subtotal.kopecks / 100) : 'Нет известных цен'}{subtotal.known > 0 && subtotal.known < subtotal.quantity ? ' · частично' : ''}</span></div>
        <ul className="divide-y divide-line">{group.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
          <div className="min-w-0 flex-1 basis-40"><a href={item.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 wrap-anywhere text-sm font-bold hover:text-brand">{item.title}<Icon name="external" size={15} /></a>{isDemo(item) && <div><EstimatedPrice /></div>}<p className="text-sm text-muted">{formatPrice(item.price)}{item.price !== null ? ' за шт.' : ''}</p></div>
          <div className="flex items-center gap-1.5" role="group" aria-label={`Количество: ${item.title}`}>
            <button type="button" className={`${mild} size-11 p-0 disabled:opacity-50`} aria-label={`Уменьшить количество: ${item.title}`} onClick={() => adjust(item.id, -1)} disabled={item.quantity === 1}>−</button>
            <output className="min-w-6 text-center text-sm font-bold" aria-live="polite">{item.quantity}</output>
            <button type="button" className={`${mild} size-11 p-0 disabled:opacity-50`} aria-label={`Увеличить количество: ${item.title}`} onClick={() => adjust(item.id, 1)} disabled={item.quantity >= maxQuantity}>+</button>
            <button type="button" className="grid size-11 place-items-center rounded-xl text-muted hover:bg-[#f5efff] hover:text-brand" aria-label={`Удалить: ${item.title}`} onClick={(event) => { event.currentTarget.closest('dialog')?.querySelector<HTMLElement>('summary')?.focus(); adjust(item.id, -maxQuantity) }}><Icon name="close" size={18} /></button>
          </div>
        </li>)}</ul>
      </section>
    })}
    {lines.length > 0 && <div className="rounded-2xl bg-[#f5efff] p-4 text-[#492699]" aria-live="polite">
      <div className="flex flex-wrap items-baseline justify-between gap-1"><strong>{lines.some(isDemo) ? 'Ориентировочный итог' : 'Итого по известным ценам'}</strong><strong className="text-xl">{total.known ? formatPrice(total.kopecks / 100) : '—'}</strong></div>
      <p className="mt-1 text-sm">Единиц: {total.quantity}{total.quantity > total.known ? ` · без цены: ${total.quantity - total.known}` : ''}. Без доставки и скидок. Перед покупкой проверьте цены и наличие.</p>
    </div>}
    <details open={!lines.length} className="rounded-2xl border border-line px-3">
      <summary className="min-h-11 content-center rounded-lg text-sm font-bold text-brand">Добавить по ссылке</summary>
      <OfferForm add={add} label="Добавить в корзину" />
    </details>
    <p className="text-sm text-muted">{saved ? 'Корзина хранится в этом браузере и не отправляется на сервер.' : 'Хранилище браузера недоступно. Корзина сохранится только до закрытия или обновления страницы.'}</p>
  </div>
}

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog?.open) dialog?.showModal()
    return () => { if (dialog?.open) dialog.close() }
  }, [])
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={(event) => { event.preventDefault(); onClose() }} onClick={(event) => { if (event.target === event.currentTarget) onClose() }} className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-[750px] overflow-y-auto rounded-3xl border border-line bg-white text-ink shadow-2xl backdrop:bg-[#1a103a]/60">
    <div className="p-5 sm:p-7">
      <div className="mb-4 flex items-center justify-between gap-3"><h2 id="dialog-title" className="font-display text-2xl font-extrabold tracking-tight">{title}</h2><button type="button" aria-label="Закрыть" onClick={onClose} className={`${mild} size-11 shrink-0 p-0`}><Icon name="close" /></button></div>{children}
    </div>
  </dialog>
}

function FilterPanel({ filters, update, clear, rows }: { filters: Filters; update: (change: Partial<Filters>) => void; clear: () => void; rows: Listing[] }) {
  const brands = [...new Set([...rows.flatMap((item) => item.brand ? [item.brand] : []), ...(filters.brand ? [filters.brand] : [])])].sort()
  const capacities = [...new Set([...rows.flatMap((item) => item.storage ? [item.storage] : []), ...(filters.storage ? [Number(filters.storage)] : [])])].sort((a, b) => a - b)
  const counts = new Map<string, number>()
  rows.forEach((row) => counts.set(row.category, (counts.get(row.category) ?? 0) + 1))
  return <details open className="group self-start rounded-[20px] border border-line bg-white px-4 lg:sticky lg:top-4">
    <summary className="flex min-h-13 list-none items-center justify-between gap-2 font-extrabold"><span className="flex items-center gap-2"><Icon name="filter" size={18} />Фильтры</span><span className="text-brand group-open:rotate-180"><Icon name="down" size={16} /></span></summary>
    <div className="grid gap-4 border-t border-line pt-4 pb-3">
      <label className="grid gap-1.5 text-sm font-bold">Категория
        <select className={field} value={filters.category} onChange={(event) => update({ category: event.target.value, storage: '' })}><option value="">Все категории</option>{categories.map((value) => <option key={value} value={value}>{value}{counts.has(value) ? ` · ${counts.get(value)}` : ''}</option>)}</select>
      </label>
      <fieldset><legend className="mb-1.5 text-sm font-bold">Цена, ₽</legend><div className="grid grid-cols-2 gap-2">
        <input type="number" min={0} inputMode="numeric" aria-label="Цена от" placeholder="От" className={field} value={filters.min} onChange={(event) => update({ min: event.target.value })} />
        <input type="number" min={0} inputMode="numeric" aria-label="Цена до" placeholder="До" className={field} value={filters.max} onChange={(event) => update({ max: event.target.value })} />
      </div><label className="flex min-h-11 items-center gap-2 text-sm font-medium text-muted"><input type="checkbox" className="size-4 accent-brand" checked={filters.priced} onChange={(event) => update({ priced: event.target.checked })} /> Только с ценой</label></fieldset>
      <label className="grid gap-1.5 text-sm font-bold">Бренд
        <select className={field} value={filters.brand} onChange={(event) => update({ brand: event.target.value })}><option value="">Любой бренд</option>{brands.map((value) => <option key={value}>{value}</option>)}</select>
      </label>
      <label className="grid gap-1.5 text-sm font-bold">Рейтинг
        <select className={field} value={filters.rating} onChange={(event) => update({ rating: event.target.value })}><option value="">Любой рейтинг</option><option value="4">От 4,0</option><option value="4.5">От 4,5</option><option value="4.8">От 4,8</option></select>
      </label>
      {!!capacities.length && <label className="grid gap-1.5 text-sm font-bold">Память смартфона
        <select className={field} value={filters.storage} onChange={(event) => update({ storage: event.target.value })}><option value="">Любой объём</option>{capacities.map((value) => <option key={value} value={value}>{value} ГБ</option>)}</select>
      </label>}
      <button type="button" onClick={clear} className="min-h-11 rounded-xl border border-line text-sm font-bold text-brand hover:bg-[#f5efff]">Сбросить фильтры</button>
    </div>
  </details>
}

export default function Catalog() {
  const [input, setInput] = useState('')
  const [query, setQuery] = useState('')
  const [listings, setListings] = useState<Listing[]>([])
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [unavailable, setUnavailable] = useState<MarketKey[]>([])
  const [isDemoFallback, setIsDemoFallback] = useState(false)
  const [market, setMarket] = useState<MarketKey | ''>('')
  const [filters, setFilters] = useState<Filters>(emptyFilters)
  const [sort, setSort] = useState('relevant')
  const [visible, setVisible] = useState(12)
  const [selected, setSelected] = useState<Listing[]>([])
  const [dialog, setDialog] = useState<'help' | 'compare' | 'basket' | null>(null)
  const [basket, setBasket] = useState<BasketLine[]>([])
  const [storage, setStorage] = useState<'loading' | 'ready' | 'unavailable'>('loading')
  const area = useRef<HTMLElement>(null)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => {
    try {
      setBasket(restoreOffers(localStorage.getItem(basketKey), readBasket, (item, { quantity }) =>
        typeof quantity === 'number' && Number.isInteger(quantity) && quantity >= 1 && quantity <= maxQuantity ? { ...item, quantity } : null))
      setSelected(restoreOffers(localStorage.getItem(compareKey), readComparison, (item) => item))
      setStorage('ready')
    } catch {
      setStorage('unavailable')
    }
  }, [])
  useEffect(() => {
    if (storage !== 'ready') return
    try {
      localStorage.setItem(basketKey, JSON.stringify(basket))
      localStorage.setItem(compareKey, JSON.stringify(selected))
    } catch {
      setStorage('unavailable')
    }
  }, [basket, selected, storage])

  function addToBasket(item: BasketOffer) {
    const demo = demoById.get(item.id)
    const destination = demo ?? productUrl(item.url)
    if (!destination) return
    setBasket((previous) => {
      const row = previous.find(({ id }) => id === destination.id)
      const { id, market, url } = destination
      const newOffer = { id, market, url, title: demo?.title ?? item.title, price: safePrice(demo?.price ?? item.price) }
      return row
        ? previous.map((entry) => entry.id === row.id ? { ...entry, ...newOffer, price: newOffer.price ?? row.price, quantity: Math.min(maxQuantity, row.quantity + 1) } : entry)
        : [...previous, { ...newOffer, quantity: 1 }]
    })
  }

  function adjustBasket(id: string, delta: number) {
    setBasket((previous) => previous.flatMap((line) => line.id !== id ? [line]
      : line.quantity + delta < 1 ? [] : [{ ...line, quantity: Math.min(maxQuantity, line.quantity + delta) }]))
  }

  function inBasket(item: Listing) { return basket.some(({ id }) => id === item.id) }
  function openOrAdd(item: Listing) { if (!inBasket(item)) addToBasket(item); setDialog('basket') }
  const basketCount = basketTotals(basket).quantity

  function focusResults() {
    requestAnimationFrame(() => { area.current?.scrollIntoView({ block: 'start' }); area.current?.focus({ preventScroll: true }) })
  }

  function clearFilters() {
    setMarket(''); setFilters(emptyFilters); setSort('relevant'); setVisible(12)
  }

  function applyDemoFallback(term: string) {
    const words = term.toLocaleLowerCase('ru').split(/\s+/).filter(Boolean)
    const matched = fallbackListings.filter((item) => {
      const text = `${item.title} ${item.category} ${item.brand ?? ''} ${item.storage ?? ''}`.toLocaleLowerCase('ru')
      return words.every((word) => text.includes(word))
    })
    setListings(matched.length >= 3 ? matched : fallbackListings)
    setIsDemoFallback(true)
    setPage(1)
    setHasMore(false)
    setUnavailable([])
    setError('')
  }

  async function load(term: string, next: number) {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setBusy(true); setError('')
    try {
      const response = await fetch(`/api/market-search?${new URLSearchParams({ q: term, page: String(next) })}`, { signal: controller.signal })
      const data = await response.json() as SearchPage & { error?: string }
      if (!response.ok) {
        if (!controller.signal.aborted) applyDemoFallback(term)
        return
      }
      if (controller.signal.aborted) return
      setIsDemoFallback(false)
      setListings((previous) => next === 1 ? data.listings : [...new Map([...previous, ...data.listings].map((item) => [item.id, item])).values()])
      setPage(next)
      setHasMore(data.hasMore)
      setUnavailable(data.unavailable)
      if (next > 1) setVisible((count) => count + 12)
    } catch {
      if (!controller.signal.aborted) applyDemoFallback(term)
    } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  function search(value: string) {
    const term = value.trim()
    if (term.length < 2) return
    clearFilters()
    setInput(term); setQuery(term); setListings([]); setPage(0); setHasMore(false); setUnavailable([]); setIsDemoFallback(false)
    void load(term, 1)
    focusResults()
  }

  function submit(event: FormEvent) { event.preventDefault(); search(input) }
  function resetSearch() {
    request.current?.abort()
    setBusy(false); setInput(''); setQuery(''); setListings([]); setPage(0); setHasMore(false); setUnavailable([]); setError(''); setIsDemoFallback(false)
    clearFilters()
  }
  function toggle(item: Listing) {
    setSelected((previous) => previous.some(({ id }) => id === item.id) ? previous.filter(({ id }) => id !== item.id) : [...previous, item])
  }
  function addComparison(offer: BasketOffer) {
    setSelected((previous) => {
      const existing = previous.find(({ id }) => id === offer.id)
      return existing
        ? previous.map((item) => item.id === offer.id ? { ...item, ...offer, price: offer.price ?? item.price } : item)
        : [...previous, { ...offer, category: 'Другое', image: null, rating: null, brand: null, storage: null }]
    })
  }

  const knownPrices = selected.flatMap(({ price }) => price === null ? [] : [price])
  const lowest = knownPrices.length ? Math.min(...knownPrices) : null
  const difference = lowest !== null ? (Math.round(Math.max(...knownPrices) * 100) - Math.round(lowest * 100)) / 100 : 0
  const storeCounts = new Map<MarketKey, number>()
  for (const item of listings) storeCounts.set(item.market, (storeCounts.get(item.market) ?? 0) + 1)
  const inMarket = listings.filter((item) => !market || item.market === market)
  const filtered = inMarket.filter((item) => (!filters.category || filters.category === item.category)
    && (!filters.brand || filters.brand === item.brand)
    && (!filters.storage || Number(filters.storage) === item.storage)
    && (!filters.rating || (item.rating !== null && item.rating >= Number(filters.rating)))
    && (!(filters.priced || filters.min || filters.max) || (item.price !== null
      && (!filters.min || item.price >= Number(filters.min)) && (!filters.max || item.price <= Number(filters.max)))))
  if (sort !== 'relevant') filtered.sort((a, b) => {
    const first = sort === 'rating' ? a.rating : a.price
    const second = sort === 'rating' ? b.rating : b.price
    if (first === null) return second === null ? 0 : 1
    if (second === null) return -1
    return sort === 'low' ? first - second : second - first
  })

  return <>
    <header className="border-b border-line bg-white"><div className={`${wrap} flex min-h-[72px] items-center justify-between gap-3`}>
      <Logo />
      <nav aria-label="Основная навигация" className="hidden items-center gap-7 md:flex"><a href="#catalog" className="inline-flex min-h-11 items-center text-sm font-bold hover:text-brand">Каталог</a><button type="button" onClick={() => setDialog('help')} className="min-h-11 text-sm font-semibold text-muted hover:text-brand">Как это работает</button></nav>
      <div className="flex items-center gap-1.5 sm:gap-2">
        <button type="button" aria-label={`Моё сравнение${selected.length ? `: ${selected.length}` : ''}`} onClick={() => setDialog('compare')} className={mild}><Icon name="chart" size={18} /><span className="hidden lg:inline">Моё сравнение</span>{selected.length > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-brand px-1 text-xs text-white">{selected.length}</span>}</button>
        <button type="button" aria-label={`Корзина${basketCount ? `: ${basketCount}` : ''}`} onClick={() => setDialog('basket')} className={button}><Icon name="basket" size={18} /><span className="hidden sm:inline">Корзина</span>{basketCount > 0 && <span className="rounded-full bg-white px-1.5 text-xs text-brand">{basketCount > 999 ? '999+' : basketCount}</span>}</button>
      </div>
    </div></header>
    <main className={`${wrap} pt-6 sm:pt-7`}>
      <section aria-labelledby="hero-title" className={`relative isolate overflow-hidden rounded-[26px] bg-[linear-gradient(110deg,#39108d_0%,#5120bd_49%,#7133eb_100%)] px-5 text-white sm:rounded-[30px] sm:px-10 lg:px-12 ${query ? 'py-5 sm:py-6' : 'py-7 sm:py-9'}`}>
        {!query && <HeroArt />}
        <div className={`relative z-10 ${query ? 'mx-auto max-w-[650px]' : 'max-w-[600px] md:w-[59%]'}`}>
          {query ? <h1 id="hero-title" className="text-xl font-extrabold tracking-tight">Поиск по маркетплейсам</h1> : <>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#b997ff]/55 bg-white/10 px-3 py-1.5 text-sm font-semibold text-[#f4eaff]"><Icon name="bolt" size={15} /> Сравнение цен на маркетплейсах</div>
            <h1 id="hero-title" className="mt-4 font-display text-[clamp(2.35rem,5vw,4rem)] leading-[1.02] font-extrabold tracking-[-.062em]">Один запрос.<br /><span className="text-[#e0c9ff]">Пять маркетплейсов.</span></h1>
            <p className="mt-4 max-w-[510px] text-base leading-relaxed text-[#f0e6ff]">Найдите нужный товар, сравните предложения и откройте карточку на выбранной площадке.</p>
          </>}
          <form onSubmit={submit} role="search" className={`${query ? 'mt-3' : 'mt-5 max-w-[550px]'} flex min-h-[56px] items-center gap-2 rounded-[15px] bg-white p-1.5 pl-3 text-ink shadow-[0_12px_32px_#27075b35] sm:gap-3 sm:pl-4`}>
            <span className="text-[#735c95]"><Icon name="search" size={21} /></span><input type="search" required minLength={2} maxLength={100} aria-label="Название товара" value={input} onChange={(event) => setInput(event.target.value)} placeholder="Введите название товара" className="min-h-11 w-full min-w-0 rounded-md text-sm placeholder:text-[#655e76] focus-visible:outline-brand sm:text-base" />
            <button type="submit" className={`${button} shrink-0`}>Найти <Icon name="arrow" size={16} /></button>
          </form>
          {!query && <div className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-[#f0e6ff]"><span>Например:</span>{['Galaxy', 'Телефон', 'Робот-пылесос'].map((term) => <button type="button" key={term} onClick={() => search(term)} className="min-h-11 rounded-md font-semibold underline decoration-white/45 underline-offset-[5px] hover:decoration-white">{term}</button>)}</div>}
        </div>
      </section>

      <section aria-label="Маркетплейсы" className="mt-5 grid items-center gap-2 rounded-[20px] border border-line bg-white p-3 lg:grid-cols-[auto_1fr] lg:gap-5 lg:px-4">
        <h2 className="px-1 text-sm font-extrabold">Маркетплейсы <span className="ml-1 rounded-full bg-[#f1ebff] px-2 py-1 text-xs text-[#5222c5]">5</span></h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">{markets.map((item) => {
          const label = <><Mark market={item} /><span className="min-w-0 wrap-anywhere">{item.name}</span>{page > 0 && <span className="ml-auto text-xs text-muted" aria-label={`${storeCounts.get(item.key) ?? 0} предложений`}>{storeCounts.get(item.key) ?? 0}</span>}</>
          const style = `flex min-h-12 min-w-0 items-center gap-2 rounded-xl border px-2 text-left text-sm font-extrabold ${market === item.key ? 'border-brand bg-[#f1ebff] text-[#5222c5]' : 'border-[#f0edf5] bg-[#faf9fd]'}`
          return query ? <button type="button" key={item.key} title={item.key === 'kazan' ? 'Бывший KazanExpress' : undefined} onClick={() => { setMarket(market === item.key ? '' : item.key); setVisible(12) }} aria-pressed={market === item.key} className={`${style} hover:border-brand`}>{label}</button>
            : <div key={item.key} title={item.key === 'kazan' ? 'Бывший KazanExpress' : undefined} className={style}>{label}</div>
        })}</div>
      </section>

      <section id="catalog" ref={area} tabIndex={-1} aria-labelledby="catalog-title" className="mt-7 scroll-mt-5 pb-10 focus:outline-none">
        <div className="flex flex-wrap items-end justify-between gap-3"><div className="min-w-0"><p className="mb-1 flex items-center gap-1.5 text-sm font-bold text-[#5526c1]"><Icon name="bolt" size={15} /> Каталог</p>
          <h2 id="catalog-title" className="font-display text-[clamp(1.9rem,4vw,2.55rem)] leading-tight font-extrabold tracking-[-.055em]">{query ? 'Результаты поиска' : 'Популярные категории'}</h2>
          <p className="mt-1 text-sm wrap-anywhere text-muted sm:text-base">{query ? `По запросу «${query}»` : 'Выберите категорию, чтобы найти предложения на площадках.'}</p>
        </div>{query && <button type="button" className={mild} onClick={resetSearch}>Очистить поиск</button>}</div>

        {!query ? <>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{examples.map((item) => <button type="button" key={item.query} onClick={() => search(item.query)} className="group overflow-hidden rounded-[20px] border border-line bg-white text-left hover:border-brand">
            <div className={`grid aspect-[1.6] place-items-center ${item.color}`}><span className="grid size-20 place-items-center rounded-2xl bg-white/75 text-brand shadow-sm transition-transform duration-200 group-hover:scale-105"><Icon name={item.icon} size={46} /></span></div>
            <div className="flex min-h-14 items-center justify-between gap-2 px-4 py-3 text-base font-extrabold"><span>{item.label}</span><span className="text-brand"><Icon name="arrow" size={18} /></span></div>
          </button>)}</div>
          <div className="mt-3 flex flex-wrap gap-2">{categories.filter((category) => category !== 'Другое' && !examples.some((item) => item.label === category)).map((category) => <button type="button" key={category} className={mild} onClick={() => search(category)}>{category}</button>)}</div>
        </> : <div className="mt-4 grid gap-4 lg:grid-cols-[215px_minmax(0,1fr)]">
          <FilterPanel filters={filters} update={(change) => { setFilters((value) => ({ ...value, ...change })); setVisible(12) }} clear={clearFilters} rows={inMarket} />
          <div className="min-w-0" aria-busy={busy}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white p-2 pl-3">
              <p className="text-sm font-semibold text-muted" aria-live="polite">{busy && !page ? 'Ищем на площадках…' : `Предложений: ${filtered.length}${filtered.length !== listings.length ? ` из ${listings.length}` : ''}`}{market && ` · ${marketFor(market).name}`}</p>
              <select aria-label="Сортировка предложений" value={sort} onChange={(event) => { setSort(event.target.value); setVisible(12) }} className={`${field} w-auto max-w-full font-semibold`}><option value="relevant">По совпадению</option><option value="low">Сначала дешевле</option><option value="high">Сначала дороже</option><option value="rating">По рейтингу</option></select>
            </div>
            {isDemoFallback && <div role="status" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-muted">
              <span>Живой поиск сейчас недоступен. Показан демонстрационный каталог.</span>
              <div className="flex flex-wrap items-center gap-1.5">{markets.map((m) => <a key={m.key} href={marketSearchUrl(m.key, query)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-line bg-[#faf9fd] px-2.5 py-1 text-xs font-bold text-ink hover:border-brand hover:text-brand">{m.name}<Icon name="external" size={12} /></a>)}</div>
            </div>}
            {unavailable.length > 0 && <p role="status" className="mb-3 rounded-xl bg-[#fff5db] p-3 text-sm text-[#614108]">Не удалось получить выдачу: {unavailable.map((key) => marketFor(key).name).join(', ')}. Результаты могут быть неполными.</p>}
            {error && <div className="mb-3 rounded-xl border border-[#f2d8dc] bg-[#fff4f5] p-4"><p role="alert" className="mb-2 text-sm font-semibold text-[#842b3b]">{error}</p><div className="flex flex-wrap gap-2"><button type="button" onClick={() => void load(query, page + 1)} className={mild}>Повторить поиск</button><button type="button" onClick={() => setDialog('basket')} className={mild}>Добавить товар по ссылке</button></div></div>}
            {busy && !page && <div role="status" className="rounded-[20px] border border-line bg-white p-8 text-center font-semibold text-muted">Загружаем карточки товаров…</div>}
            {!!filtered.length && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{filtered.slice(0, visible).map((item) => <Card key={item.id} item={item} selected={selected.some(({ id }) => id === item.id)} onToggle={() => toggle(item)} inBasket={inBasket(item)} onBasket={() => openOrAdd(item)} />)}</div>}
            {!!page && !busy && !filtered.length && <div className="rounded-[20px] border border-line bg-white p-7 text-center"><h3 className="text-lg font-extrabold">{listings.length ? 'Нет предложений с такими фильтрами' : 'Карточки не найдены'}</h3><p className="mt-1 text-sm text-muted">{listings.length ? 'Измените фильтры или загрузите следующую страницу.' : 'Попробуйте уточнить название или модель товара.'}</p>{listings.length > 0 && <button type="button" onClick={clearFilters} className={`${mild} mt-3`}>Сбросить фильтры</button>}</div>}
            {(filtered.length > visible || (hasMore && !error)) && <div className="mt-4 text-center"><button type="button" className={button} disabled={busy} onClick={() => filtered.length > visible ? setVisible((value) => value + 12) : void load(query, page + 1)}>{busy ? 'Загружаем…' : 'Показать ещё'}</button></div>}
            {!!page && <p className="mt-4 text-sm text-muted">{isDemoFallback ? 'Актуальные цены, комплектацию и наличие уточняйте на площадке.' : 'Источник — поисковый индекс. Он не охватывает полные каталоги. Сверяйте цену, комплектацию и наличие в карточке товара.'}</p>}
          </div>
        </div>}
      </section>
    </main>
    <footer className="border-t border-line bg-white"><div className={`${wrap} flex flex-wrap items-center justify-between gap-2 py-3`}><Logo /><button type="button" onClick={() => setDialog('help')} className="min-h-11 rounded-md text-sm font-semibold text-muted hover:text-brand">Как это работает</button></div></footer>
    {dialog === 'basket' && <Dialog title="Единая корзина" onClose={() => setDialog(null)}><Basket lines={basket} add={addToBasket} adjust={adjustBasket} clear={() => setBasket([])} saved={storage !== 'unavailable'} /></Dialog>}
    {dialog === 'help' && <Dialog title="Как это работает" onClose={() => setDialog(null)}><ol className="list-decimal space-y-2 pl-5 text-muted"><li>Введите модель или общий запрос, например «Galaxy» или «Телефон».</li><li>Фильтруйте выдачу по площадке, категории, бренду, цене, рейтингу и памяти смартфона.</li><li>Откройте карточку по прямой ссылке либо добавьте товары в сравнение или в единую корзину. Оплачивайте покупку на площадке.</li></ol><p className="mt-4 rounded-xl bg-[#f5efff] p-4 text-sm text-[#492699]">Поиск работает по индексу, а не по полным каталогам. Расчёты выполняются в браузере, а список сравнения и корзина сохраняются на этом устройстве и не сбрасываются при обновлении страницы. KazanExpress теперь называется «Магнит Маркет»; Джум Маркет представлен карточками Joom.</p></Dialog>}
    {dialog === 'compare' && <Dialog title="Моё сравнение" onClose={() => setDialog(null)}>
      {!selected.length ? <p className="text-muted">Добавьте предложения из выдачи или вставьте прямые ссылки на карточки ниже.</p> : <>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted">Сверяйте модель и комплектацию: в списке могут быть разные версии товара.</p>
          <button type="button" onClick={() => setSelected([])} className={mild}>Очистить список</button>
        </div>
        {knownPrices.length >= 2 && <div aria-live="polite" className="mb-3 flex flex-wrap justify-between gap-2 rounded-xl bg-[#eaf9ef] p-3 text-sm font-bold text-[#195536]"><span>Минимум среди указанных: {formatPrice(lowest)}</span><span>Разница цен: {formatPrice(difference)}</span></div>}
        <div className="grid auto-rows-fr gap-3 sm:grid-cols-2">{selected.map((item) => <article key={item.id} className="flex min-w-0 flex-col gap-2 rounded-xl border border-line p-3">
          <div className="flex items-center justify-between gap-2"><span className="flex items-center gap-2 text-sm font-bold"><Mark market={marketFor(item.market)} />{marketFor(item.market).name}</span><button type="button" aria-label={`Убрать из сравнения: ${item.title}`} onClick={(event) => { event.currentTarget.closest('dialog')?.querySelector<HTMLElement>('summary')?.focus(); toggle(item) }} className={`${mild} size-11 shrink-0 p-0`}><Icon name="close" size={17} /></button></div>
          <h3 className="mb-auto font-extrabold wrap-anywhere">{item.title}</h3>
          {item.category !== 'Другое' && <p className="text-sm text-muted">{item.category}{item.storage ? ` · ${item.storage} ГБ` : ''}{item.rating ? ` · ★ ${item.rating.toLocaleString('ru-RU')}` : ''}</p>}
          {isDemo(item) && <EstimatedPrice />}
          <p className="text-lg font-extrabold">{formatPrice(item.price)}</p>
          <ProductLink item={item} className={mild}>{linkLabel(item)} <Icon name="external" size={16} /></ProductLink>
          <button type="button" onClick={() => openOrAdd(item)} className={button}><Icon name={inBasket(item) ? 'check' : 'basket'} size={16} />{inBasket(item) ? 'В корзине' : 'В корзину'}</button>
        </article>)}</div>
      </>}
      <details open className="mt-4 rounded-xl border border-line px-3">
        <summary className="min-h-11 content-center text-sm font-bold text-brand">Добавить по прямой ссылке</summary>
        <OfferForm add={addComparison} label="Добавить в сравнение" />
      </details>
    </Dialog>}
  </>
}
