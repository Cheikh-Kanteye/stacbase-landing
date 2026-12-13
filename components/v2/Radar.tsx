'use client'

import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { LANGS, LINKS, type Lang } from '@/lib/copy'
import {
  PLATFORM_NAMES, RADAR, RADAR_API, RADAR_COUNTRIES, RADAR_DEFAULT, RADAR_EXAMPLES, RADAR_PATH,
  type Metrics, type Platform, type RadarData, type RadarItem, type RadarTrend,
} from '@/lib/radar'
import { LinkedInIcon } from '../site/icons'
import { useReveal, Words } from '../site/motion'
import { Arrow, Dock, HeroHeader } from './Chrome'
import ui from './ui.module.css'
import s from './Radar.module.css'

const SITE = 'https://stacbase.com'
const APP = 'https://work.stacbase.com'

type Status = 'loading' | 'ready' | 'empty' | 'error'

/* ─── Petits outils ─── */

const compact = (n: number, lang: Lang) =>
  new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n)

function countryName(code: string, lang: Lang): string {
  try {
    return new Intl.DisplayNames([lang], { type: 'region' }).of(code) ?? code
  } catch {
    return code
  }
}

function ago(iso: string, now: number, lang: Lang): string {
  const diff = Math.round((new Date(iso).getTime() - now) / 1000)
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' })
  const abs = Math.abs(diff)
  if (abs < 60) return rtf.format(0, 'minute')
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour')
  return rtf.format(Math.round(diff / 86400), 'day')
}

/** La mesure la plus parlante d'un élément, sans jamais inventer de chiffre. */
function mainMetric(m: Metrics, lang: Lang): string | null {
  const t = RADAR[lang].metrics
  const key = (['views', 'followers', 'posts', 'likes', 'comments'] as const).find((k) => typeof m[k] === 'number' && (m[k] as number) > 0)
  return key ? `${compact(m[key] as number, lang)} ${t[key]}` : null
}

function growthLabel(g: number | null, lang: Lang): string {
  if (g === null) return RADAR[lang].isNew
  const n = `${g > 0 ? '+' : ''}${Math.round(g).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')}`
  return lang === 'fr' ? `${n} %` : `${n}%`
}

/** Une adresse sûre (http/https seulement) pour un lien ou une vignette venus de l'API. */
const safeUrl = (u: string | null): string | null => (u && /^https?:\/\//i.test(u) ? u : null)

/* ─── Icônes des plateformes ─── */

function PlatformIcon({ platform, size = 16 }: { platform: Platform; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true as const }
  if (platform === 'tiktok')
    return (
      <svg {...common} fill='currentColor'>
        <path d='M16.6 3c.3 2.2 1.6 3.7 3.9 3.9v3a7 7 0 0 1-3.9-1.2v6.1a5.8 5.8 0 1 1-5.8-5.8c.3 0 .6 0 .9.1v3.1a2.8 2.8 0 1 0 1.9 2.6V3h3Z' />
      </svg>
    )
  if (platform === 'youtube')
    return (
      <svg {...common} fill='currentColor'>
        <path d='M21.6 7.2a2.6 2.6 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.6 2.6 0 0 0 2.4 7.2 27 27 0 0 0 2 12a27 27 0 0 0 .4 4.8 2.6 2.6 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.6 2.6 0 0 0 1.8-1.8A27 27 0 0 0 22 12a27 27 0 0 0-.4-4.8ZM10 15V9l5.2 3L10 15Z' />
      </svg>
    )
  return (
    <svg {...common} fill='none' stroke='currentColor' strokeWidth='2'>
      <rect x='3.5' y='3.5' width='17' height='17' rx='5' />
      <circle cx='12' cy='12' r='4' />
      <path d='M17.3 6.7h.01' strokeWidth='2.6' />
    </svg>
  )
}

function Platforms({ list }: { list: readonly Platform[] }) {
  return (
    <span className={s.platforms}>
      {list.map((p) => (
        <span key={p} className={s.platform} data-p={p} title={PLATFORM_NAMES[p]}>
          <PlatformIcon platform={p} size={14} />
          <span className={s.sr}>{PLATFORM_NAMES[p]}</span>
        </span>
      ))}
    </span>
  )
}

/** Un lien externe si l'API en donne un, sinon le contenu seul. */
function Out({ href, className, label, children }: { href: string | null; className?: string; label?: string; children: ReactNode }) {
  const url = safeUrl(href)
  if (!url) return <div className={className}>{children}</div>
  return (
    <a href={url} className={className} target='_blank' rel='noopener noreferrer nofollow' aria-label={label}>
      {children}
    </a>
  )
}

function Growth({ item, lang }: { item: RadarItem; lang: Lang }) {
  const t = RADAR[lang]
  return (
    <span className={s.chips}>
      <span className={s.growth} data-dir={item.growth === null ? 'new' : item.growth >= 0 ? 'up' : 'down'}>
        {growthLabel(item.growth, lang)}
      </span>
      <span className={s.stage} data-stage={item.stage}>
        {t.stage[item.stage]}
      </span>
    </span>
  )
}

/* ─── Le radar animé du hero ─── */

function RadarScope({ blips }: { blips: number }) {
  // Des points placés une fois pour toutes : décoratifs, ils ne portent aucune donnée.
  const dots = useMemo(
    () => Array.from({ length: Math.max(4, Math.min(blips, 9)) }, (_, i) => ({ a: (i * 137.5) % 360, r: 18 + ((i * 29) % 26) })),
    [blips],
  )
  return (
    <div className={s.scope} aria-hidden>
      <div className={s.rings} />
      <div className={s.sweep} />
      {dots.map((d, i) => (
        <i
          key={i}
          className={s.blip}
          style={{ '--x': `${50 + d.r * Math.cos((d.a * Math.PI) / 180)}%`, '--y': `${50 + d.r * Math.sin((d.a * Math.PI) / 180)}%`, '--delay': `${(d.a / 360) * 4}s` } as CSSProperties}
        />
      ))}
      <span className={s.core} />
    </div>
  )
}

function Ticker({ items, lang }: { items: RadarItem[]; lang: Lang }) {
  const t = RADAR[lang].hero
  const [paused, setPaused] = useState(false)
  if (items.length === 0) return null
  return (
    <div className={s.ticker}>
      <span className={s.tickerLabel}>{t.tickerLabel}</span>
      <div className={s.tickerWindow}>
        <ul data-paused={paused || undefined} aria-label={t.tickerLabel}>
          {[0, 1].map((copy) =>
            items.map((item) => (
              <li key={`${copy}-${item.id}`} aria-hidden={copy === 1 || undefined}>
                <b>{item.label.startsWith('#') ? item.label : `#${item.label}`}</b>
                <span>{growthLabel(item.growth, lang)}</span>
              </li>
            )),
          )}
        </ul>
      </div>
      <button type='button' className={s.tickerBtn} aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
        {paused ? t.play : t.pause}
      </button>
    </div>
  )
}

/* ─── Sections ─── */

function Section({ id, title, lead, children }: { id: string; title: string; lead: string; children: ReactNode }) {
  return (
    <section id={id} className={`${ui.wrap} ${s.section}`} aria-labelledby={`${id}-title`}>
      <header className={s.sectionHead}>
        <h2 id={`${id}-title`} className={`${ui.h2} ${s.h2}`}>
          <Words text={title} />
        </h2>
        <p className={ui.lead} data-reveal>
          {lead}
        </p>
      </header>
      {children}
    </section>
  )
}

function TrendCard({ trend, byId, lang, index, example }: { trend: RadarTrend | null; byId: Map<string, RadarItem>; lang: Lang; index: number; example?: boolean }) {
  const t = RADAR[lang]
  const text = trend ? trend[lang] : (RADAR_EXAMPLES[index % RADAR_EXAMPLES.length] ?? RADAR_EXAMPLES[0])[lang]
  const items = trend ? trend.items.map((id) => byId.get(id)).filter((i): i is RadarItem => !!i).slice(0, 4) : []
  const platforms: Platform[] = trend ? trend.platforms : ['tiktok', 'instagram']
  return (
    <article className={s.trend} data-example={example || undefined} data-reveal style={{ '--d': `${(index % 3) * 90}ms` } as CSSProperties}>
      <div className={s.trendTop}>
        {example ? (
          <span className={s.example}>{t.empty.example}</span>
        ) : (
          <span className={s.safety} data-safety={trend?.safety}>
            {trend?.safety === 'sensitive' ? t.trend.sensitive : t.trend.safe}
          </span>
        )}
        <Platforms list={platforms} />
      </div>
      <h3>{text.title}</h3>
      <dl>
        <div>
          <dt>{t.trend.what}</dt>
          <dd>{text.what}</dd>
        </div>
        <div>
          <dt>{t.trend.why}</dt>
          <dd>{text.why}</dd>
        </div>
      </dl>
      <div className={s.format}>
        <span>{t.trend.format}</span>
        <p>{text.format}</p>
      </div>
      {example ? <p className={s.exampleNote}>{t.empty.exampleNote}</p> : null}
      {items.length > 0 ? (
        <div className={s.trendItems}>
          <span>{t.trend.examples}</span>
          <ul>
            {items.map((item) => (
              <li key={item.id}>
                <Out href={item.url} className={s.itemLink} label={`${item.label} — ${t.open} ${PLATFORM_NAMES[item.platform]}`}>
                  <PlatformIcon platform={item.platform} size={13} />
                  <span>{item.label}</span>
                </Out>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </article>
  )
}

function Skeleton() {
  return (
    <div className={`${ui.wrap} ${s.section}`} aria-hidden>
      <div className={s.skelHead} />
      <div className={s.trends}>
        {[0, 1, 2].map((i) => (
          <div key={i} className={s.skelCard}>
            <i />
            <i />
            <i />
            <i />
          </div>
        ))}
      </div>
      <div className={s.skelRow}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <i key={i} />
        ))}
      </div>
    </div>
  )
}

/* ─── La page ─── */

export function Radar({ lang }: { lang: Lang }) {
  const t = RADAR[lang]
  const [country, setCountry] = useState<string>(RADAR_DEFAULT)
  const [status, setStatus] = useState<Status>('loading')
  const [data, setData] = useState<RadarData | null>(null)
  const [known, setKnown] = useState<string[]>([])
  const [attempt, setAttempt] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [pageUrl, setPageUrl] = useState(`${SITE}${RADAR_PATH[lang]}`)
  useReveal(`${lang}-${status}-${country}`)

  // Le pays de l'adresse (?country=SN), pour les liens partagés.
  useEffect(() => {
    document.documentElement.lang = lang
    const wanted = new URLSearchParams(window.location.search).get('country')?.toUpperCase()
    if (wanted && (RADAR_COUNTRIES as readonly string[]).includes(wanted)) setCountry(wanted)
  }, [lang])

  useEffect(() => {
    const url = new URL(window.location.href)
    if (country === RADAR_DEFAULT) url.searchParams.delete('country')
    else url.searchParams.set('country', country)
    window.history.replaceState(null, '', url.toString())
    setPageUrl(`${SITE}${RADAR_PATH[lang]}${country === RADAR_DEFAULT ? '' : `?country=${country}`}`)
  }, [country, lang])

  useEffect(() => {
    const controller = new AbortController()
    setStatus('loading')
    setData(null)
    fetch(`${RADAR_API}?country=${encodeURIComponent(country)}`, { signal: controller.signal, headers: { Accept: 'application/json' } })
      .then(async (res) => {
        if (res.status === 404) return setStatus('empty')
        if (!res.ok) return setStatus('error')
        const body = await res.json()
        const value = (body && typeof body === 'object' && 'data' in body ? body.data : body) as RadarData | null
        if (!value || !Array.isArray(value.trends)) return setStatus('empty')
        const list = (key: keyof RadarData) => (Array.isArray(value[key]) ? (value[key] as RadarItem[]) : [])
        const clean: RadarData = {
          ...value,
          countries: Array.isArray(value.countries) ? value.countries : [],
          hashtags: list('hashtags'), sounds: list('sounds'), videos: list('videos'), posts: list('posts'), creators: list('creators'),
        }
        const nothing = !clean.trends.length && !clean.hashtags.length && !clean.sounds.length && !clean.videos.length && !clean.posts.length && !clean.creators.length
        setKnown(clean.countries)
        setData(clean)
        setStatus(nothing ? 'empty' : 'ready')
      })
      .catch((err: unknown) => {
        if ((err as Error)?.name !== 'AbortError') setStatus('error')
      })
    return () => controller.abort()
  }, [country, attempt])

  // « il y a … » reste juste sans recharger la page.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(id)
  }, [])

  const byId = useMemo(() => {
    const map = new Map<string, RadarItem>()
    if (data) for (const item of [...data.hashtags, ...data.sounds, ...data.videos, ...data.posts, ...data.creators]) map.set(item.id, item)
    return map
  }, [data])

  const rising = useMemo(
    () => (data ? [...data.hashtags].sort((a, b) => (b.growth ?? -Infinity) - (a.growth ?? -Infinity) || a.rank - b.rank) : []),
    [data],
  )
  const media = useMemo(() => (data ? [...data.videos, ...data.posts].sort((a, b) => (b.metrics.views ?? 0) - (a.metrics.views ?? 0) || a.rank - b.rank).slice(0, 12) : []), [data])

  const pick = useCallback((code: string) => setCountry(code), [])
  const label = (code: string) => (code === 'US' ? t.countries.world : countryName(code, lang))

  const brand = 'stacbase'
  const cta = (
    <a href={LINKS.signup} className={`${ui.btn} ${ui.btnPop} ${ui.btnSm}`}>
      {t.cta.follow}
    </a>
  )
  const share = encodeURIComponent(pageUrl)
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${t.cta.shareText} ${pageUrl}`)}`
  const linkedin = `https://www.linkedin.com/sharing/share-offsite/?url=${share}`

  return (
    <div id='top' className={`${ui.theme} ${s.radar}`}>
      <Dock brand={brand} navLabel={t.navLabel} links={t.nav} menu={t.menu} cta={cta} />

      <main>
        {/* ── Hero sombre ─────────────────────────────────────────────── */}
        <div className={ui.heroWrap}>
          <section className={`${ui.hero} ${s.hero}`} aria-labelledby='radar-title'>
            <div className={s.glow} aria-hidden />
            <HeroHeader
              brand={brand}
              navLabel={t.navLabel}
              links={t.nav}
              menu={t.menu}
              lang={
                <div className={ui.lang} role='group' aria-label={t.langLabel}>
                  {LANGS.map((code) => (
                    <a key={code} href={RADAR_PATH[code]} hrefLang={code} lang={code} aria-current={lang === code ? 'true' : undefined}>
                      {code.toUpperCase()}
                    </a>
                  ))}
                </div>
              }
              cta={
                <a href={LINKS.login} className={`${ui.btn} ${ui.btnWhite} ${ui.btnSm}`}>
                  {t.signIn}
                </a>
              }
            />
            <div className={s.heroBody}>
              <div className={s.heroText}>
                <span className={s.tag}>
                  <i aria-hidden />
                  {t.hero.tag}
                </span>
                <h1 id='radar-title' className={`${ui.h1} ${s.h1}`}>
                  <Words text={t.hero.title} delay={120} />
                </h1>
                <p className={ui.heroLead} data-reveal style={{ '--d': '420ms' } as CSSProperties}>
                  {t.hero.lead}
                </p>
                <div className={s.heroCta} data-reveal style={{ '--d': '560ms' } as CSSProperties}>
                  <a href={LINKS.signup} className={`${ui.btn} ${ui.btnPop}`}>
                    {t.cta.follow}
                    <Arrow />
                  </a>
                  <a href='#tendances' className={`${ui.btn} ${ui.btnLine}`}>
                    {t.sections.trends[0]}
                  </a>
                </div>
              </div>
              <figure className={s.heroPhoto}>
                <img
                  src='/media/radar/createur-studio-nuit.webp'
                  alt={lang === 'fr' ? 'Une créatrice regarde une vidéo tendance sur son téléphone, ses statistiques ouvertes sur son ordinateur' : 'A creator watching a trending video on her phone, with her analytics open on her laptop'}
                  width={1600}
                  height={1067}
                  fetchPriority='high'
                />
              </figure>
            </div>
            {status === 'ready' ? <Ticker items={rising.slice(0, 16)} lang={lang} /> : null}
          </section>
        </div>

        {/* ── Pays ────────────────────────────────────────────────────── */}
        <div className={`${ui.wrap} ${s.bar}`}>
          <div className={s.countries} role='group' aria-label={t.countries.label}>
            {RADAR_COUNTRIES.map((code) => (
              <button
                key={code}
                type='button'
                aria-pressed={country === code}
                onClick={() => pick(code)}
                title={code === 'US' ? t.countries.worldHint : undefined}
                data-ready={known.includes(code) || undefined}
              >
                <span className={s.code} aria-hidden>
                  {code === 'US' ? '🌍' : code}
                </span>
                {label(code)}
                {known.includes(code) ? <span className={s.sr}> ({t.countries.ready})</span> : null}
              </button>
            ))}
          </div>
          <p className={s.updated} aria-live='polite'>
            {status === 'loading' ? (
              t.loading
            ) : data?.updatedAt ? (
              <>
                <span className={s.live} aria-hidden />
                {t.updated} {ago(data.updatedAt, now, lang)} · {label(data.country)}
              </>
            ) : data?.day ? (
              `${t.updatedNever} ${new Date(`${data.day}T12:00:00Z`).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', { day: 'numeric', month: 'long' })}`
            ) : null}
          </p>
        </div>

        {status === 'loading' ? <Skeleton /> : null}

        {status === 'empty' || status === 'error' ? (
          <section id='tendances' className={`${ui.wrap} ${s.section}`} aria-labelledby='empty-title'>
            <div className={s.empty}>
              <RadarScope blips={0} />
              <div>
                <h2 id='empty-title' className={`${ui.h2} ${s.h2}`}>
                  {t.empty.title}
                </h2>
                <p className={ui.lead}>{status === 'error' ? t.empty.error : t.empty.body}</p>
                {status === 'error' ? (
                  <button type='button' className={`${ui.btn} ${ui.btnInk} ${ui.btnSm}`} onClick={() => setAttempt((n) => n + 1)}>
                    {t.empty.retry}
                  </button>
                ) : null}
              </div>
            </div>
            <div className={s.trends}>
              {RADAR_EXAMPLES.map((_, i) => (
                <TrendCard key={i} trend={null} byId={byId} lang={lang} index={i} example />
              ))}
            </div>
          </section>
        ) : null}

        {status === 'ready' && data ? (
          <>
            {data.trends.length > 0 ? (
              <Section id='tendances' title={t.sections.trends[0]} lead={t.sections.trends[1]}>
                <div className={s.trends}>
                  {data.trends.map((trend, i) => (
                    <TrendCard key={trend.key} trend={trend} byId={byId} lang={lang} index={i} />
                  ))}
                </div>
              </Section>
            ) : null}

            {rising.length > 0 ? (
              <Section id='hashtags' title={t.sections.hashtags[0]} lead={t.sections.hashtags[1]}>
                <ol className={s.tags}>
                  {rising.slice(0, 16).map((item, i) => (
                    <li key={item.id} data-reveal style={{ '--d': `${(i % 4) * 60}ms` } as CSSProperties}>
                      <Out href={item.url} className={s.tagCard} label={`${item.label} — ${t.open} ${PLATFORM_NAMES[item.platform]}`}>
                        <span className={s.tagTop}>
                          <PlatformIcon platform={item.platform} size={14} />
                          <b>{item.label.startsWith('#') ? item.label : `#${item.label}`}</b>
                        </span>
                        <Growth item={item} lang={lang} />
                        {mainMetric(item.metrics, lang) ? <small>{mainMetric(item.metrics, lang)}</small> : null}
                      </Out>
                    </li>
                  ))}
                </ol>
              </Section>
            ) : null}

            {data.sounds.length > 0 ? (
              <Section id='sons' title={t.sections.sounds[0]} lead={t.sections.sounds[1]}>
                <ol className={s.sounds}>
                  {data.sounds.slice(0, 10).map((item, i) => (
                    <li key={item.id} data-reveal style={{ '--d': `${(i % 2) * 70}ms` } as CSSProperties}>
                      <Out href={item.url} className={s.sound} label={`${item.label} — ${t.open} ${PLATFORM_NAMES[item.platform]}`}>
                        <span className={s.rank}>{String(i + 1).padStart(2, '0')}</span>
                        <span className={s.wave} aria-hidden>
                          <i />
                          <i />
                          <i />
                          <i />
                        </span>
                        <span className={s.soundText}>
                          <b>{item.label}</b>
                          <small>
                            {item.author ? `${t.by} ${item.author}` : PLATFORM_NAMES[item.platform]}
                            {mainMetric(item.metrics, lang) ? ` · ${mainMetric(item.metrics, lang)}` : ''}
                          </small>
                        </span>
                        <Growth item={item} lang={lang} />
                      </Out>
                    </li>
                  ))}
                </ol>
              </Section>
            ) : null}

            {media.length > 0 ? (
              <Section id='videos' title={t.sections.videos[0]} lead={t.sections.videos[1]}>
                <ul className={s.media}>
                  {media.map((item, i) => (
                    <li key={item.id} data-reveal style={{ '--d': `${(i % 4) * 70}ms` } as CSSProperties}>
                      <Out href={item.url} className={s.mediaCard} label={`${item.label} — ${t.open} ${PLATFORM_NAMES[item.platform]}`}>
                        <span className={s.thumb} data-p={item.platform}>
                          {safeUrl(item.thumbnail) ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={safeUrl(item.thumbnail) as string}
                              alt={item.label}
                              loading='lazy'
                              decoding='async'
                              referrerPolicy='no-referrer'
                              onError={(e) => {
                                e.currentTarget.style.display = 'none'
                              }}
                            />
                          ) : null}
                          <span className={s.thumbIcon}>
                            <PlatformIcon platform={item.platform} size={18} />
                          </span>
                          {mainMetric(item.metrics, lang) ? <span className={s.views}>{mainMetric(item.metrics, lang)}</span> : null}
                        </span>
                        <b>{item.label}</b>
                        {item.handle ? <small>@{item.handle.replace(/^@/, '')}</small> : null}
                      </Out>
                    </li>
                  ))}
                </ul>
              </Section>
            ) : null}

            {data.creators.length > 0 ? (
              <Section id='createurs' title={t.sections.creators[0]} lead={t.sections.creators[1]}>
                <ul className={s.creators}>
                  {data.creators.slice(0, 12).map((item, i) => {
                    const handle = (item.handle ?? item.label).replace(/^@/, '')
                    return (
                      <li key={item.id} data-reveal style={{ '--d': `${(i % 4) * 60}ms` } as CSSProperties}>
                        <Out href={item.url} className={s.creator} label={`@${handle} — ${t.open} ${PLATFORM_NAMES[item.platform]}`}>
                          <span className={s.avatar} data-p={item.platform}>
                            {safeUrl(item.thumbnail) ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={safeUrl(item.thumbnail) as string}
                                alt=''
                                loading='lazy'
                                referrerPolicy='no-referrer'
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none'
                                }}
                              />
                            ) : null}
                            <span aria-hidden>{handle.slice(0, 1).toUpperCase()}</span>
                          </span>
                          <span className={s.creatorText}>
                            <b>@{handle}</b>
                            <small>
                              {PLATFORM_NAMES[item.platform]}
                              {mainMetric(item.metrics, lang) ? ` · ${mainMetric(item.metrics, lang)}` : ''}
                            </small>
                          </span>
                          <Growth item={item} lang={lang} />
                        </Out>
                      </li>
                    )
                  })}
                </ul>
              </Section>
            ) : null}
          </>
        ) : null}

        {/* ── Appel à l'action ────────────────────────────────────────── */}
        <div className={s.ctaWrap}>
          <section className={s.cta} aria-labelledby='radar-cta'>
            <h2 id='radar-cta'>
              <Words text={t.cta.title} />
            </h2>
            <p data-reveal>{t.cta.lead}</p>
            <div className={s.ctaBtns} data-reveal>
              <a href={LINKS.signup} className={`${ui.btn} ${ui.btnPop}`}>
                {t.cta.follow}
                <Arrow />
              </a>
              <a href={APP} className={`${ui.btn} ${ui.btnLine}`}>
                {t.cta.discover}
              </a>
            </div>
            <div className={s.share} data-reveal>
              <span>{t.cta.share}</span>
              <a href={whatsapp} target='_blank' rel='noopener noreferrer' className={s.shareBtn}>
                <svg aria-hidden width='16' height='16' viewBox='0 0 24 24' fill='currentColor'>
                  <path d='M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3Z' />
                </svg>
                WhatsApp
              </a>
              <a href={linkedin} target='_blank' rel='noopener noreferrer' className={s.shareBtn}>
                <LinkedInIcon size={16} />
                LinkedIn
              </a>
            </div>
          </section>
        </div>
      </main>

      <footer className={`${ui.wrap} ${ui.footer}`}>
        <a href='/' className={ui.brand}>
          {brand}
        </a>
        <span className={s.footNote}>{t.footer}</span>
        <span className={ui.footMeta}>© {new Date().getFullYear()} Stacbase</span>
      </footer>
    </div>
  )
}
