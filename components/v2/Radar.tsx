'use client'

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { LANGS, LINKS, type Lang } from '@/lib/copy'
import {
  COUNTRY_NAMES, PLATFORM_NAMES, RADAR, RADAR_API, RADAR_COUNTRIES, RADAR_DEFAULT, RADAR_EXAMPLES, RADAR_PATH, isRadarCountry, radarShareUrl,
  trendAnchor, type Metrics, type Movement, type Platform, type RadarCountry, type RadarData, type RadarItem, type RadarTrend, type TopData,
  type TopEntry, type TopPeriod,
} from '@/lib/radar'
import type { ShareRequest } from './RadarShare'
import { LinkedInIcon } from '../site/icons'
import { useReveal, Words } from '../site/motion'
import { Arrow, Dock, HeroHeader } from './Chrome'
import ui from './ui.module.css'
import s from './Radar.module.css'

const APP = 'https://work.stacbase.com'

// La fenêtre de partage et le dessin <canvas> ne se chargent qu'au premier partage.
const RadarShare = dynamic(() => import('./RadarShare'), { ssr: false })

/** Écoute limitée à un extrait. */
const SOUND_MAX_S = 30

type Status = 'loading' | 'ready' | 'empty' | 'error'

/* ─── Petits outils ─── */

const compact = (n: number, lang: Lang) =>
  new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n)

function countryName(code: string, lang: Lang): string {
  if (isRadarCountry(code)) return COUNTRY_NAMES[lang][code].name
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

/**
 * Un carrousel horizontal compact : défilement accroché (scroll-snap), flèches
 * précédent / suivant, clavier (← → Début Fin) sur la piste. Sans bibliothèque.
 */
function Rail({ id, title, lead, lang, width, children }: { id: string; title: string; lead: string; lang: Lang; width: string; children: ReactNode }) {
  const t = RADAR[lang].rail
  const track = useRef<HTMLUListElement>(null)
  const [edge, setEdge] = useState({ start: true, end: false })
  const update = useCallback(() => {
    const el = track.current
    if (!el) return
    setEdge({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 })
  }, [])
  useEffect(() => {
    const el = track.current
    if (!el) return
    update()
    el.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      el.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [update, children])
  const go = (dir: 1 | -1) => {
    const el = track.current
    if (!el) return
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ left: dir * Math.max(240, el.clientWidth * 0.85), behavior: smooth ? 'smooth' : 'auto' })
  }
  const onKey = (e: KeyboardEvent<HTMLUListElement>) => {
    const el = track.current
    if (!el || e.target !== el) return
    if (e.key === 'ArrowRight') go(1)
    else if (e.key === 'ArrowLeft') go(-1)
    else if (e.key === 'Home') el.scrollTo({ left: 0 })
    else if (e.key === 'End') el.scrollTo({ left: el.scrollWidth })
    else return
    e.preventDefault()
  }
  return (
    <section id={id} className={`${ui.wrap} ${s.rail}`} aria-labelledby={`${id}-title`} aria-roledescription='carousel'>
      <header className={s.railHead}>
        <div>
          <h2 id={`${id}-title`} className={s.railTitle}>
            {title}
          </h2>
          <p>{lead}</p>
        </div>
        <div className={s.arrows}>
          <button type='button' aria-controls={`${id}-track`} aria-label={`${t.prev} — ${title}`} disabled={edge.start} onClick={() => go(-1)}>
            <svg aria-hidden width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
              <path d='m15 6-6 6 6 6' />
            </svg>
          </button>
          <button type='button' aria-controls={`${id}-track`} aria-label={`${t.next} — ${title}`} disabled={edge.end} onClick={() => go(1)}>
            <svg aria-hidden width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
              <path d='m9 6 6 6-6 6' />
            </svg>
          </button>
        </div>
      </header>
      <ul
        id={`${id}-track`}
        ref={track}
        className={s.track}
        style={{ '--w': width } as CSSProperties}
        tabIndex={0}
        aria-label={`${title} — ${t.hint}`}
        onKeyDown={onKey}
      >
        {children}
      </ul>
    </section>
  )
}

/* ─── Top 5 du jour ─── */

function MovementChip({ movement, lang }: { movement: Movement | null; lang: Lang }) {
  const t = RADAR[lang].top
  if (!movement) return null
  if (movement.kind === 'new') return <span className={s.move} data-dir='new'>{t.isNew}</span>
  if (movement.kind === 'same') return <span className={s.move} data-dir='same' title={t.same}>=</span>
  const up = movement.kind === 'up'
  return (
    <span className={s.move} data-dir={movement.kind} title={`${up ? t.up : t.down} ${movement.by}`}>
      <span aria-hidden>{up ? '▲' : '▼'}</span>
      {movement.by}
      <span className={s.sr}> {up ? t.up : t.down} {movement.by}</span>
    </span>
  )
}

function ShareIcon() {
  return (
    <svg aria-hidden width='15' height='15' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
      <circle cx='18' cy='5' r='3' />
      <circle cx='6' cy='12' r='3' />
      <circle cx='18' cy='19' r='3' />
      <path d='m8.6 13.5 6.8 4M15.4 6.5l-6.8 4' />
    </svg>
  )
}

const dayLabel = (day: string | undefined, lang: Lang) =>
  new Date(`${day ?? new Date().toISOString().slice(0, 10)}T12:00:00Z`).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' })

/** La demande de partage d'une ligne du Top 5 (carte classique ou badge). */
function topRequest(entry: TopEntry, period: TopPeriod, country: string, day: string | undefined, lang: Lang, badge: boolean): ShareRequest {
  const t = RADAR[lang]
  const where = isRadarCountry(country) ? COUNTRY_NAMES[lang][country].in : country
  const handle = `@${entry.handle.replace(/^@/, '')}`
  const m = t.top.metrics
  return {
    layout: badge ? 'badge' : 'top',
    spec: {
      brand: t.shareKit.brand,
      kicker: t.shareKit.topLabel(badge ? 'day' : period),
      country: countryName(country, lang),
      date: dayLabel(day, lang),
      rank: entry.rank,
      handle,
      platform: PLATFORM_NAMES[entry.platform],
      metrics: (['views', 'likes', 'comments', 'shares'] as const).filter((k) => (entry[k] ?? 0) > 0).map((k) => [m[k], compact(entry[k], lang)] as [string, string]),
      badgeLine: t.shareKit.badgeLine(countryName(country, lang)),
      thumbnail: safeUrl(entry.thumbnail) ?? safeUrl(entry.avatar),
    },
    text: badge ? t.shareKit.badgeText(entry.rank, where) : t.top.shareText(entry.rank, period, where, handle),
    country,
    target: { top: entry.rank },
    file: `stacbase-radar-${badge ? 'badge' : 'top'}${entry.rank}-${country.toLowerCase()}-${day ?? 'jour'}`,
  }
}

function Top5({
  top, period, onPeriod, country, lang, loading, day, onShare, focus, brief,
}: {
  top: TopData | null; period: TopPeriod; onPeriod: (p: TopPeriod) => void; country: string; lang: Lang; loading: boolean
  day: string | undefined; onShare: (r: ShareRequest) => void; focus: number | null; brief: ReactNode
}) {
  const t = RADAR[lang].top
  const m = t.metrics
  const periods = (top?.availablePeriods ?? []).filter((p) => p !== 'day')
  const entries = top?.entries.slice(0, 5) ?? []
  return (
    <section id='top5' className={`${ui.wrap} ${s.topWrap}`} aria-labelledby='top5-title'>
      <div className={s.topCard} aria-busy={loading || undefined}>
        <header className={s.topHead}>
          <div>
            <span className={s.topKicker}>
              <i aria-hidden />
              {countryName(country, lang)}
            </span>
            <h2 id='top5-title'>{t.titles[period]}</h2>
            <p>{t.lead}</p>
          </div>
          {periods.length > 0 ? (
            <div className={s.tabs} role='group' aria-label={t.periodLabel}>
              {(['day', ...periods] as TopPeriod[]).map((p) => (
                <button key={p} type='button' aria-pressed={period === p} onClick={() => onPeriod(p)}>
                  {t.periods[p]}
                </button>
              ))}
            </div>
          ) : null}
        </header>
        {entries.length === 0 ? (
          <p className={s.topEmpty}>{t.empty}</p>
        ) : (
          <ol className={s.topList}>
            {entries.map((e) => {
              const handle = e.handle.replace(/^@/, '')
              const avatar = safeUrl(e.avatar)
              const link = safeUrl(e.url)
              return (
                <li key={e.id} id={`top-${e.rank}`} className={s.topRow} data-rank={e.rank} data-focus={focus === e.rank || undefined}>
                  <span className={s.topRank}>#{e.rank}</span>
                  <span className={s.avatar} data-p={e.platform}>
                    {avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={avatar}
                        alt=''
                        loading='lazy'
                        referrerPolicy='no-referrer'
                        onError={(ev) => {
                          ev.currentTarget.style.display = 'none'
                        }}
                      />
                    ) : null}
                    <span aria-hidden>{handle.slice(0, 1).toUpperCase()}</span>
                  </span>
                  <span className={s.topWho}>
                    <b>@{handle}</b>
                    <small>
                      <PlatformIcon platform={e.platform} size={13} />
                      {PLATFORM_NAMES[e.platform]}
                      {e.category ? ` · ${e.category}` : ''}
                    </small>
                  </span>
                  <MovementChip movement={e.movement} lang={lang} />
                  <dl className={s.topMetrics}>
                    {(['likes', 'comments', 'shares', 'views'] as const).map((k) => (
                      <div key={k}>
                        <dt>{m[k]}</dt>
                        <dd>{compact(e[k] ?? 0, lang)}</dd>
                      </div>
                    ))}
                  </dl>
                  <span className={s.topActions}>
                    {link ? (
                      <a href={link} className={s.topBtn} data-main target='_blank' rel='noopener noreferrer nofollow'>
                        {t.view}
                        <Arrow />
                      </a>
                    ) : null}
                    <button type='button' className={s.topBtn} aria-label={t.shareLabel(`@${handle}`)} onClick={() => onShare(topRequest(e, period, country, day, lang, false))}>
                      <ShareIcon />
                      {t.share}
                    </button>
                    {period === 'day' ? (
                      <button type='button' className={s.topBtn} data-badge aria-label={t.badgeLabel(`@${handle}`)} onClick={() => onShare(topRequest(e, period, country, day, lang, true))}>
                        <svg aria-hidden width='15' height='15' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
                          <circle cx='12' cy='9' r='6' />
                          <path d='m8.5 14-1.5 7 5-3 5 3-1.5-7' />
                        </svg>
                        {t.badge}
                      </button>
                    ) : null}
                  </span>
                </li>
              )
            })}
          </ol>
        )}
        <footer className={s.topFoot}>
          {entries.length > 0 && period === 'day' ? <p>{t.badgeHint}</p> : <span />}
          {brief}
        </footer>
      </div>
    </section>
  )
}

function TrendCard({
  trend, byId, lang, index, example, onShare, focus,
}: { trend: RadarTrend | null; byId: Map<string, RadarItem>; lang: Lang; index: number; example?: boolean; onShare?: () => void; focus?: boolean }) {
  const t = RADAR[lang]
  const text = trend ? trend[lang] : (RADAR_EXAMPLES[index % RADAR_EXAMPLES.length] ?? RADAR_EXAMPLES[0])[lang]
  const items = trend ? trend.items.map((id) => byId.get(id)).filter((i): i is RadarItem => !!i).slice(0, 4) : []
  const platforms: Platform[] = trend ? trend.platforms : ['tiktok', 'instagram']
  return (
    <article
      id={trend ? trendAnchor(trend.key) : undefined}
      className={s.trend}
      data-example={example || undefined}
      data-focus={focus || undefined}
      data-reveal
      style={{ '--d': `${(index % 3) * 90}ms` } as CSSProperties}
    >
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
      {onShare && !example ? (
        <button type='button' className={`${s.topBtn} ${s.trendShare}`} aria-label={t.trend.shareLabel(text.title)} onClick={onShare}>
          <ShareIcon />
          {t.trend.share}
        </button>
      ) : null}
    </article>
  )
}

/**
 * Un seul lecteur audio pour toute la page : un son à la fois, extrait de
 * 30 s, `preload="none"`. Un lien qui ne se lit plus (CDN TikTok expiré) est
 * retenu et son bouton disparaît.
 */
function useSoundPlayer() {
  const audio = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set())
  const current = useRef<string | null>(null)

  const stop = useCallback(() => {
    const el = audio.current
    if (el) {
      el.pause()
      el.removeAttribute('src')
      el.load()
    }
    current.current = null
    setPlaying(null)
    setProgress(0)
  }, [])

  const fail = useCallback(
    (id: string) => {
      setFailed((prev) => new Set(prev).add(id))
      if (current.current === id) stop()
    },
    [stop],
  )

  useEffect(() => {
    const el = new Audio()
    el.preload = 'none'
    audio.current = el
    const onTime = () => {
      const limit = Math.min(Number.isFinite(el.duration) && el.duration > 0 ? el.duration : SOUND_MAX_S, SOUND_MAX_S)
      setProgress(Math.min(1, el.currentTime / limit))
      if (el.currentTime >= SOUND_MAX_S) stop()
    }
    const onEnd = () => stop()
    const onError = () => {
      if (current.current) fail(current.current)
    }
    el.addEventListener('timeupdate', onTime)
    el.addEventListener('ended', onEnd)
    el.addEventListener('error', onError)
    return () => {
      el.removeEventListener('timeupdate', onTime)
      el.removeEventListener('ended', onEnd)
      el.removeEventListener('error', onError)
      el.pause()
      audio.current = null
    }
  }, [stop, fail])

  const toggle = useCallback(
    (id: string, url: string) => {
      const el = audio.current
      if (!el) return
      if (current.current === id) return stop()
      el.pause()
      current.current = id
      setPlaying(id)
      setProgress(0)
      el.src = url
      el.play().catch((err: unknown) => {
        // Bloqué par le navigateur (pas d'interaction) : on arrête sans cacher le son.
        if ((err as Error)?.name === 'NotAllowedError' || (err as Error)?.name === 'AbortError') {
          if (current.current === id && (err as Error).name === 'NotAllowedError') stop()
          return
        }
        fail(id)
      })
    },
    [stop, fail],
  )

  return { playing, progress, failed, toggle }
}

function SoundButton({ item, player, lang }: { item: RadarItem; player: ReturnType<typeof useSoundPlayer>; lang: Lang }) {
  const t = RADAR[lang].sound
  const url = item.audioUrl && /^https:\/\//i.test(item.audioUrl) ? item.audioUrl : null
  if (!url || player.failed.has(item.id)) return null
  const on = player.playing === item.id
  const r = 20
  const len = 2 * Math.PI * r
  return (
    <button
      type='button'
      className={s.play}
      data-on={on || undefined}
      aria-label={on ? t.pause(item.label) : t.play(item.label)}
      aria-pressed={on}
      onClick={() => player.toggle(item.id, url)}
    >
      <svg aria-hidden viewBox='0 0 48 48' className={s.ring}>
        <circle cx='24' cy='24' r={r} className={s.ringBack} />
        <circle cx='24' cy='24' r={r} className={s.ringFront} strokeDasharray={len} strokeDashoffset={len * (1 - (on ? player.progress : 0))} />
      </svg>
      <span aria-hidden className={s.playIcon}>
        {on ? '❚❚' : '▶'}
      </span>
    </button>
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

/** « Partager le brief du jour » : les 3 tendances et le Top 5 en un texte court. */
function BriefShare({ data, lang, onShared }: { data: RadarData; lang: Lang; onShared: () => void }) {
  const t = RADAR[lang]
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const country = data.country
  const text = (source: 'whatsapp' | 'linkedin' | 'copy') => {
    const lines = [t.brief.title(countryName(country, lang), dayLabel(data.day, lang))]
    const trends = data.trends.slice(0, 3)
    if (trends.length) lines.push('', t.brief.trends, ...trends.map((tr, i) => `${i + 1}. ${tr[lang].title}`))
    const handles = (data.top?.entries ?? []).slice(0, 5).map((e) => `@${e.handle.replace(/^@/, '')}`)
    if (handles.length) lines.push('', `${t.brief.top} ${handles.join(', ')}`)
    lines.push('', `${t.brief.more} ${radarShareUrl(lang, country, source)}`)
    return lines.join('\n')
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text('copy'))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
      onShared()
    } catch {
      setCopied(false)
    }
  }
  return (
    <div className={s.shareEntry}>
      <button type='button' className={s.topBtn} data-main aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <ShareIcon />
        {t.brief.button}
      </button>
      {open ? (
        <div className={s.shareMenu}>
          <a href={`https://wa.me/?text=${encodeURIComponent(text('whatsapp'))}`} target='_blank' rel='noopener noreferrer' onClick={onShared}>
            WhatsApp
          </a>
          <a href={`https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text('linkedin'))}`} target='_blank' rel='noopener noreferrer' onClick={onShared}>
            LinkedIn
          </a>
          <button type='button' onClick={copy}>
            {copied ? t.top.copied : t.top.copy}
          </button>
          <span className={s.sr} aria-live='polite'>
            {copied ? t.top.copied : ''}
          </span>
        </div>
      ) : null}
    </div>
  )
}

/** Le merci après un partage, avec l'appel à suivre sa marque. */
function Toast({ lang, onClose }: { lang: Lang; onClose: () => void }) {
  const t = RADAR[lang]
  useEffect(() => {
    const id = window.setTimeout(onClose, 9000)
    return () => window.clearTimeout(id)
  }, [onClose])
  return (
    <div className={s.toast} role='status'>
      <span>{t.toast.thanks}</span>
      <a href={LINKS.signup}>{t.cta.follow}</a>
      <button type='button' onClick={onClose} aria-label={t.toast.close}>
        <svg aria-hidden width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
          <path d='M6 6l12 12M18 6 6 18' />
        </svg>
      </button>
    </div>
  )
}

/* ─── La page ─── */

export function Radar({ lang }: { lang: Lang }) {
  const t = RADAR[lang]
  const [country, setCountry] = useState<RadarCountry>(RADAR_DEFAULT)
  const [period, setPeriod] = useState<TopPeriod>('day')
  const [periodTop, setPeriodTop] = useState<{ key: string; top: TopData | null } | null>(null)
  const [status, setStatus] = useState<Status>('loading')
  const [data, setData] = useState<RadarData | null>(null)
  const [known, setKnown] = useState<string[]>([])
  const [attempt, setAttempt] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [shareReq, setShareReq] = useState<ShareRequest | null>(null)
  const [toast, setToast] = useState(false)
  const [focus, setFocus] = useState<{ top: number | null; trend: string | null }>({ top: null, trend: null })
  // Lien profond à ouvrir une fois les données arrivées (?country=SN&top=2, #trend-…).
  const deepLink = useRef<{ country: string | null; top: number | null; trend: string | null } | null>(null)
  const player = useSoundPlayer()
  useReveal(`${lang}-${status}-${country}`)

  // Le pays de l'adresse (?country=SN), pour les liens partagés.
  useEffect(() => {
    document.documentElement.lang = lang
    const params = new URLSearchParams(window.location.search)
    const wanted = params.get('country')?.toUpperCase()
    if (wanted && isRadarCountry(wanted)) setCountry(wanted)
    const top = Number(params.get('top'))
    const hash = decodeURIComponent(window.location.hash.slice(1))
    deepLink.current = {
      country: wanted && isRadarCountry(wanted) ? wanted : RADAR_DEFAULT,
      top: Number.isInteger(top) && top >= 1 && top <= 5 ? top : null,
      trend: hash.startsWith('trend-') ? hash : null,
    }
  }, [lang])

  useEffect(() => {
    const url = new URL(window.location.href)
    if (country === RADAR_DEFAULT) url.searchParams.delete('country')
    else url.searchParams.set('country', country)
    window.history.replaceState(null, '', url.toString())
  }, [country, lang])

  useEffect(() => {
    const controller = new AbortController()
    setStatus('loading')
    setData(null)
    setPeriod('day')
    setPeriodTop(null)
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
          top: value.top && Array.isArray(value.top.entries) ? { ...value.top, availablePeriods: Array.isArray(value.top.availablePeriods) ? value.top.availablePeriods : [] } : null,
        }
        const nothing = !clean.top?.entries.length && !clean.trends.length && !clean.hashtags.length && !clean.sounds.length && !clean.videos.length && !clean.posts.length && !clean.creators.length
        setKnown(clean.countries)
        setData(clean)
        setStatus(nothing ? 'empty' : 'ready')
      })
      .catch((err: unknown) => {
        if ((err as Error)?.name !== 'AbortError') setStatus('error')
      })
    return () => controller.abort()
  }, [country, attempt])

  // Semaine / mois : seul le classement est relu (l'API le calcule depuis les classements du jour gardés).
  useEffect(() => {
    if (period === 'day') return
    const controller = new AbortController()
    const key = `${country}:${period}`
    fetch(`${RADAR_API}?country=${encodeURIComponent(country)}&period=${period}`, { signal: controller.signal, headers: { Accept: 'application/json' } })
      .then(async (res) => {
        if (!res.ok) return setPeriodTop({ key, top: null })
        const body = await res.json()
        const value = (body && typeof body === 'object' && 'data' in body ? body.data : body) as RadarData | null
        setPeriodTop({ key, top: value?.top && Array.isArray(value.top.entries) ? value.top : null })
      })
      .catch((err: unknown) => {
        if ((err as Error)?.name !== 'AbortError') setPeriodTop({ key, top: null })
      })
    return () => controller.abort()
  }, [country, period])

  const top: TopData | null = period === 'day' ? data?.top ?? null : periodTop?.key === `${country}:${period}` ? periodTop.top : data?.top ?? null
  const topLoading = period !== 'day' && periodTop?.key !== `${country}:${period}`

  // Le lien profond : défiler jusqu'à la ligne du Top 5 ou à la tendance, et la mettre en valeur.
  useEffect(() => {
    const link = deepLink.current
    if (!link || status !== 'ready' || !data || country !== link.country) return
    deepLink.current = null
    if (!link.top && !link.trend) return
    const id = link.trend ?? `top-${link.top}`
    const frame = window.requestAnimationFrame(() => {
      const el = document.getElementById(id)
      if (!el) return
      const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'center', inline: 'center' })
      setFocus({ top: link.trend ? null : link.top, trend: link.trend })
    })
    const clear = window.setTimeout(() => setFocus({ top: null, trend: null }), 6000)
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(clear)
    }
  }, [status, data, country])

  const openShare = useCallback((r: ShareRequest) => setShareReq(r), [])
  const shared = useCallback(() => setToast(true), [])
  const closeToast = useCallback(() => setToast(false), [])

  const trendRequest = (trend: RadarTrend): ShareRequest => {
    const text = trend[lang]
    const where = isRadarCountry(country) ? COUNTRY_NAMES[lang][country].in : country
    const items = trend.items.map((id) => byId.get(id)).filter((i): i is RadarItem => !!i)
    return {
      layout: 'trend',
      spec: {
        brand: t.shareKit.brand,
        kicker: t.shareKit.trendLabel,
        country: countryName(country, lang),
        date: dayLabel(data?.day, lang),
        title: text.title,
        body: text.why,
        boxLabel: t.trend.format,
        box: text.format,
        thumbnail: safeUrl(items.find((i) => safeUrl(i.thumbnail))?.thumbnail ?? null),
      },
      text: t.shareKit.trendText(text.title, where),
      country,
      target: { trend: trend.key },
      file: `stacbase-radar-${trendAnchor(trend.key)}-${country.toLowerCase()}-${data?.day ?? 'jour'}`,
    }
  }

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

  const pick = useCallback((code: RadarCountry) => setCountry(code), [])
  const label = (code: string) => countryName(code, lang)

  const brand = 'stacbase'
  const cta = (
    <a href={LINKS.signup} className={`${ui.btn} ${ui.btnPop} ${ui.btnSm}`}>
      {t.cta.follow}
    </a>
  )
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${t.cta.shareText} ${radarShareUrl(lang, country, 'whatsapp')}`)}`
  const linkedin = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(radarShareUrl(lang, country, 'linkedin'))}`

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
                  <a href='#top5' className={`${ui.btn} ${ui.btnLine}`}>
                    {t.top.title}
                  </a>
                </div>
              </div>
            </div>
            {status === 'ready' ? <Ticker items={rising.slice(0, 16)} lang={lang} /> : null}
          </section>
        </div>

        {/* La barre des pays ne reste collée que sur le contenu : elle s'arrête avant l'appel à l'action. */}
        <div className={s.stickyScope}>
        {/* ── Pays ────────────────────────────────────────────────────── */}
        <div className={`${ui.wrap} ${s.bar}`}>
          <div className={s.countries} role='group' aria-label={t.countries.label}>
            {RADAR_COUNTRIES.map((code) => (
              <button
                key={code}
                type='button'
                aria-pressed={country === code}
                onClick={() => pick(code)}
                data-ready={known.includes(code) || undefined}
              >
                <span className={s.code} aria-hidden>
                  {code}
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
          </section>
        ) : null}

        {status === 'ready' && data ? (
          <>
            <Top5
              top={top}
              period={period}
              onPeriod={setPeriod}
              country={country}
              lang={lang}
              loading={topLoading}
              day={data.day}
              onShare={openShare}
              focus={focus.top}
              brief={<BriefShare data={data} lang={lang} onShared={shared} />}
            />

            {data.trends.length > 0 ? (
              <Rail id='tendances' title={t.sections.trends[0]} lead={t.sections.trends[1]} lang={lang} width='min(84vw, 360px)'>
                {data.trends.map((trend, i) => (
                  <li key={trend.key}>
                    <TrendCard
                      trend={trend}
                      byId={byId}
                      lang={lang}
                      index={i}
                      onShare={() => openShare(trendRequest(trend))}
                      focus={focus.trend === trendAnchor(trend.key)}
                    />
                  </li>
                ))}
              </Rail>
            ) : null}

            {rising.length > 0 ? (
              <Rail id='hashtags' title={t.sections.hashtags[0]} lead={t.sections.hashtags[1]} lang={lang} width='220px'>
                {rising.slice(0, 16).map((item) => (
                  <li key={item.id}>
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
              </Rail>
            ) : null}

            {data.sounds.length > 0 ? (
              <Rail id='sons' title={t.sections.sounds[0]} lead={t.sections.sounds[1]} lang={lang} width='min(84vw, 340px)'>
                {data.sounds.slice(0, 10).map((item, i) => (
                  <li key={item.id} className={s.soundItem}>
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
                    </Out>
                    <SoundButton item={item} player={player} lang={lang} />
                  </li>
                ))}
              </Rail>
            ) : null}

            {media.length > 0 ? (
              <Rail id='videos' title={t.sections.videos[0]} lead={t.sections.videos[1]} lang={lang} width='190px'>
                {media.map((item) => (
                  <li key={item.id}>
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
              </Rail>
            ) : null}

            {data.creators.length > 0 ? (
              <Rail id='createurs' title={t.sections.creators[0]} lead={t.sections.creators[1]} lang={lang} width='min(84vw, 300px)'>
                {data.creators.slice(0, 12).map((item) => {
                  const handle = (item.handle ?? item.label).replace(/^@/, '')
                  return (
                    <li key={item.id}>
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
              </Rail>
            ) : null}
          </>
        ) : null}

        </div>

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

      {shareReq ? (
        <RadarShare
          request={shareReq}
          lang={lang}
          onClose={(done) => {
            setShareReq(null)
            if (done) setToast(true)
          }}
        />
      ) : null}
      {toast ? <Toast lang={lang} onClose={closeToast} /> : null}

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
