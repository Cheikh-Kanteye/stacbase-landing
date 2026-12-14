'use client'

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { LANGS, LINKS, type Lang } from '@/lib/copy'
import {
  COUNTRY_NAMES, COUNTRY_TZ, PLATFORM_NAMES, RADAR, RADAR_API, RADAR_COUNTRIES, RADAR_DEFAULT, RADAR_PATH, isRadarCountry, radarShareUrl,
  trendAnchor, type Movement, type Platform, type RadarCountry, type RadarData, type RadarItem, type RadarTrend, type TopData,
  type TopEntry, type TopPeriod,
} from '@/lib/radar'
import {
  BOARD, STAGE_STYLE, avatarColors, buildQuiz, compactNum, daysBetween, engagementBench, fmt, formatWord, hourSlot, hourly, initials,
  interactionsOf, localHour, newSinceVisit, pctLabel, quizStreak, shortDay, toldYou,
} from '@/lib/radar-board'
import type { ShareRequest } from './RadarShare'
import type { EmbedTarget } from './RadarEmbed'
import shareCss from './RadarShare.module.css'
import { useReveal, Words } from '../site/motion'
import { Arrow, Dock, HeroHeader } from './Chrome'
import ui from './ui.module.css'
import s from './Radar.module.css'

const APP = 'https://work.stacbase.com'

// La fenêtre de partage (dessin <canvas>) et le lecteur vidéo ne se chargent qu'à la première ouverture.
const RadarShare = dynamic(() => import('./RadarShare'), { ssr: false })
const RadarEmbed = dynamic(() => import('./RadarEmbed'), { ssr: false })

/** Écoute limitée à un extrait. */
const SOUND_MAX_S = 30

type Status = 'loading' | 'ready' | 'empty' | 'error'

/* ─── Petits outils ─── */

function countryName(code: string, lang: Lang): string {
  if (isRadarCountry(code)) return COUNTRY_NAMES[lang][code].name
  try {
    return new Intl.DisplayNames([lang], { type: 'region' }).of(code) ?? code
  } catch {
    return code
  }
}
const countryIn = (code: string, lang: Lang) => (isRadarCountry(code) ? COUNTRY_NAMES[lang][code].in : code)

function ago(iso: string, now: number, lang: Lang): string {
  const diff = Math.round((new Date(iso).getTime() - now) / 1000)
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' })
  const abs = Math.abs(diff)
  if (abs < 60) return rtf.format(0, 'minute')
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour')
  return rtf.format(Math.round(diff / 86400), 'day')
}

/** « il y a 3 h » sans le « il y a » (pour « mis à jour il y a … »). */
function since(iso: string, now: number, lang: Lang): string {
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000))
  if (lang === 'fr') return mins < 60 ? `il y a ${mins} min` : mins < 1440 ? `il y a ${Math.round(mins / 60)} h` : `il y a ${Math.round(mins / 1440)} j`
  return mins < 60 ? `${mins} min ago` : mins < 1440 ? `${Math.round(mins / 60)} h ago` : `${Math.round(mins / 1440)} d ago`
}

/** Une adresse sûre (http/https seulement) pour un lien ou une vignette venus de l'API. */
const safeUrl = (u: string | null | undefined): string | null => (u && /^https?:\/\//i.test(u) ? u : null)
const handleOf = (h: string | null | undefined) => (h ? `@${h.replace(/^@/, '')}` : null)
const tagLabel = (label: string) => (label.startsWith('#') ? label : label)

const dayLabel = (day: string | undefined, lang: Lang) =>
  new Date(`${day ?? new Date().toISOString().slice(0, 10)}T12:00:00Z`).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' })

/** Lit la réponse JSON ; certaines légendes arrivent avec des émojis échappés en texte (« \\ud83d\\udcf1 ») : on les rétablit. */
async function readJson(res: Response): Promise<unknown> {
  const fix = (v: string) => (v.includes('\\u') ? v.replace(/\\u([0-9a-fA-F]{4})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16))) : v)
  return JSON.parse(await res.text(), (_k, v: unknown) => (typeof v === 'string' ? fix(v) : v))
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Un nombre qui monte de 0 à sa valeur (1,4 s), sauf si l'animation est réduite. */
function useCountUp(target: number, key: string): number {
  const [value, setValue] = useState(target)
  useEffect(() => {
    if (reducedMotion()) return setValue(target)
    const t0 = performance.now()
    let raf = 0
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / 1400)
      setValue(Math.round(target * (1 - Math.pow(1 - k, 3))))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, key])
  return value
}

/* ─── Icônes ─── */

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

const ShareGlyph = ({ color = 'currentColor' }: { color?: string }) => (
  <svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke={color} strokeWidth='2' aria-hidden>
    <path d='M4 12v7h16v-7M12 3v12M7 8l5-5 5 5' />
  </svg>
)

/** Avatar : la photo publique si elle se charge, sinon les initiales sur une couleur de la palette. */
function Avatar({ handle, src, size = 34 }: { handle: string; src?: string | null; size?: number }) {
  const [bg, fg] = avatarColors(handle)
  const [broken, setBroken] = useState(false)
  const url = safeUrl(src)
  return (
    <span className={s.avatar} style={{ width: size, height: size, background: bg, color: fg, fontSize: size < 36 ? 11 : 13 } as CSSProperties}>
      {url && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt='' loading='lazy' referrerPolicy='no-referrer' onError={() => setBroken(true)} />
      ) : (
        initials(handle)
      )}
    </span>
  )
}

/** Vignette cliquable qui ouvre la vidéo sur la page. */
function Thumb({ item, onPlay, label }: { item: EmbedTarget; onPlay: (t: EmbedTarget) => void; label: string }) {
  const [broken, setBroken] = useState(false)
  const url = safeUrl(item.thumbnail)
  return (
    <button type='button' className={s.thumb} data-p={item.platform} aria-label={label} onClick={() => onPlay(item)}>
      {url && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt='' loading='lazy' decoding='async' referrerPolicy='no-referrer' onError={() => setBroken(true)} />
      ) : (
        <PlatformIcon platform={item.platform} size={18} />
      )}
      <span className={s.playMark} aria-hidden>
        ▶
      </span>
    </button>
  )
}

/* ─── Écoute des sons ─── */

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
  const r = 15
  const len = 2 * Math.PI * r
  return (
    <button type='button' className={s.play} data-on={on || undefined} aria-label={on ? t.pause(item.label) : t.play(item.label)} aria-pressed={on} onClick={() => player.toggle(item.id, url)}>
      <svg aria-hidden viewBox='0 0 36 36' className={s.ring}>
        <circle cx='18' cy='18' r={r} className={s.ringBack} />
        <circle cx='18' cy='18' r={r} className={s.ringFront} strokeDasharray={len} strokeDashoffset={len * (1 - (on ? player.progress : 0))} />
      </svg>
      <svg aria-hidden viewBox='0 0 24 24' className={s.playIcon}>
        {on ? <path d='M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' /> : <path d='M8.5 5.5v13l10-6.5z' />}
      </svg>
    </button>
  )
}

/* ─── Partage ─── */

/** La demande de partage d'une ligne du Top 5 (carte classique ou badge). */
function topRequest(entry: TopEntry, period: TopPeriod, country: string, day: string | undefined, lang: Lang, badge: boolean): ShareRequest {
  const t = RADAR[lang]
  const where = countryIn(country, lang)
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
      metrics: (['views', 'likes', 'comments', 'shares'] as const).filter((k) => (entry[k] ?? 0) > 0).map((k) => [m[k], compactNum(entry[k], lang)] as [string, string]),
      badgeLine: t.shareKit.badgeLine(countryName(country, lang)),
      thumbnail: safeUrl(entry.thumbnail) ?? safeUrl(entry.avatar),
    },
    text: badge ? t.shareKit.badgeText(entry.rank, where) : t.top.shareText(entry.rank, period, where, handle),
    country,
    target: { top: entry.rank },
    file: `stacbase-radar-${badge ? 'badge' : 'top'}${entry.rank}-${country.toLowerCase()}-${day ?? 'jour'}`,
  }
}

/** Le brief du jour en texte court : 3 tendances, le Top 5, le lien. */
function briefText(data: RadarData, lang: Lang, source: 'whatsapp' | 'linkedin' | 'copy'): string {
  const t = RADAR[lang]
  const lines = [t.brief.title(countryName(data.country, lang), dayLabel(data.day, lang))]
  const trends = data.trends.slice(0, 3)
  if (trends.length) lines.push('', t.brief.trends, ...trends.map((tr, i) => `${i + 1}. ${tr[lang].title}`))
  const handles = (data.top?.entries ?? []).slice(0, 5).map((e) => `@${e.handle.replace(/^@/, '')}`)
  if (handles.length) lines.push('', `${t.brief.top} ${handles.join(', ')}`)
  lines.push('', `${t.brief.more} ${radarShareUrl(lang, data.country, source)}`)
  return lines.join('\n')
}

/** « Partager le brief du jour » : WhatsApp, LinkedIn, copie. */
function BriefShare({ data, lang, onShared }: { data: RadarData; lang: Lang; onShared: () => void }) {
  const t = RADAR[lang]
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(briefText(data, lang, 'copy'))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
      onShared()
    } catch {
      setCopied(false)
    }
  }
  return (
    <div className={s.briefShare}>
      <button type='button' className={`${ui.btn} ${ui.btnLine} ${s.btnXs}`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <ShareGlyph />
        {t.brief.button}
      </button>
      {open ? (
        <div className={s.briefMenu}>
          <a href={`https://wa.me/?text=${encodeURIComponent(briefText(data, lang, 'whatsapp'))}`} target='_blank' rel='noopener noreferrer' onClick={onShared}>
            WhatsApp
          </a>
          <a href={`https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(briefText(data, lang, 'linkedin'))}`} target='_blank' rel='noopener noreferrer' onClick={onShared}>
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
    <div className={shareCss.toast} role='status'>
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

/* ─── Hero : radar animé et bandeau ─── */

const BLIPS = [
  { cx: 212, cy: 78, r: 5, color: '#FFFFFF', tx: 222, ty: 74, anchor: 'start', delay: '0s', ping: true, bright: true },
  { cx: 96, cy: 112, r: 4, color: '#C4B5FD', tx: 88, ty: 100, anchor: 'end', delay: '.7s', ping: true, bright: false },
  { cx: 196, cy: 204, r: 5, color: '#A78BFA', tx: 196, ty: 226, anchor: 'middle', delay: '1.3s', ping: true, bright: true },
  { cx: 84, cy: 206, r: 4, color: '#C4B5FD', tx: 84, ty: 226, anchor: 'middle', delay: '0s', ping: false, bright: false },
] as const

function RadarScope({ labels, label }: { labels: string[]; label: string }) {
  const clip = (x: string) => (x.length > 18 ? `${x.slice(0, 17)}…` : x)
  return (
    <svg viewBox='0 0 300 300' className={s.scope} role='img' aria-label={labels.length ? `${label} : ${labels.join(', ')}` : label}>
      <circle cx='150' cy='150' r='140' fill='rgb(23 17 42 / 0.55)' stroke='rgb(255 255 255 / 0.22)' />
      <circle cx='150' cy='150' r='100' fill='none' stroke='rgb(255 255 255 / 0.16)' />
      <circle cx='150' cy='150' r='60' fill='none' stroke='rgb(255 255 255 / 0.16)' />
      <circle cx='150' cy='150' r='20' fill='none' stroke='rgb(255 255 255 / 0.16)' />
      <path d='M150 10V290M10 150H290' stroke='rgb(255 255 255 / 0.1)' />
      <g className={s.sweep}>
        <path d='M150 150 L150 10 A140 140 0 0 1 249 51 Z' fill='#A78BFA' opacity='.22' />
        <path d='M150 150 L150 10' stroke='#C4B5FD' strokeWidth='2' />
      </g>
      {labels.slice(0, 4).map((text, i) => {
        const b = BLIPS[i]
        return (
          <g key={`${i}-${text}`}>
            {b.ping ? <circle className={s.ping} cx={b.cx} cy={b.cy} r={b.r + 1} fill={b.color} style={{ animationDelay: b.delay }} /> : null}
            <circle cx={b.cx} cy={b.cy} r={b.r} fill={b.color} />
            <text x={b.tx} y={b.ty} fill={b.bright ? '#fff' : 'rgb(255 255 255 / 0.75)'} fontSize='11' className={s.svgText} textAnchor={b.anchor}>
              {clip(text)}
            </text>
          </g>
        )
      })}
      <circle cx='150' cy='150' r='4' fill='#fff' />
    </svg>
  )
}

function Marquee({ items, lang }: { items: Array<{ id: string; label: string; growth: number | null }>; lang: Lang }) {
  if (items.length < 3) return null
  const color = (g: number | null) => (g === null ? '#C4B5FD' : g < 0 ? 'rgb(255 255 255 / 0.55)' : g >= 300 ? '#F0ABFC' : '#86EFAC')
  return (
    <div className={s.marquee}>
      <div className={s.mq} aria-hidden>
        {[0, 1].map((copy) =>
          items.map((i) => (
            <span key={`${copy}-${i.id}`} className={s.mqItem}>
              {i.label} <b style={{ color: color(i.growth) }}>{i.growth === null ? BOARD[lang].isNew : pctLabel(i.growth, lang)}</b>
            </span>
          )),
        )}
      </div>
    </div>
  )
}

/* ─── La page ─── */

type HeroPeriod = 'live' | 'd1' | 'd7' | 'd30'
const HERO_TO_TOP: Record<HeroPeriod, TopPeriod> = { live: 'day', d1: 'day', d7: 'week', d30: 'month' }

export function Radar({ lang }: { lang: Lang }) {
  const t = RADAR[lang]
  const b = BOARD[lang]
  const [country, setCountry] = useState<RadarCountry>(RADAR_DEFAULT)
  const [heroPeriod, setHeroPeriod] = useState<HeroPeriod>('live')
  const period = HERO_TO_TOP[heroPeriod]
  const [periodTop, setPeriodTop] = useState<{ key: string; top: TopData | null } | null>(null)
  const [status, setStatus] = useState<Status>('loading')
  const [data, setData] = useState<RadarData | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [shareReq, setShareReq] = useState<ShareRequest | null>(null)
  const [embed, setEmbed] = useState<EmbedTarget | null>(null)
  const [toast, setToast] = useState(false)
  const [newCount, setNewCount] = useState<number | null>(null)
  const [focus, setFocus] = useState<{ top: number | null; trend: string | null }>({ top: null, trend: null })
  const [active, setActive] = useState<string>('idee')
  // Ordre des pays tiré au hasard à chaque visite (après le rendu, pour garder la page statique identique).
  const [order, setOrder] = useState<readonly RadarCountry[]>(RADAR_COUNTRIES)
  useEffect(() => {
    const list: RadarCountry[] = [...RADAR_COUNTRIES]
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[list[i], list[j]] = [list[j], list[i]]
    }
    setOrder(list)
  }, [])
  const deepLink = useRef<{ country: string | null; top: number | null; trend: string | null } | null>(null)
  const player = useSoundPlayer()
  useReveal(`${lang}-${status}-${country}`)

  // Le pays et la cible de l'adresse (?country=SN&top=2, #trend-…), pour les liens partagés.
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
    setHeroPeriod('live')
    setPeriodTop(null)
    setNewCount(null)
    fetch(`${RADAR_API}?country=${encodeURIComponent(country)}`, { signal: controller.signal, headers: { Accept: 'application/json' } })
      .then(async (res) => {
        if (res.status === 404) return setStatus('empty')
        if (!res.ok) return setStatus('error')
        const body = await readJson(res)
        const value = (body && typeof body === 'object' && 'data' in body ? body.data : body) as RadarData | null
        if (!value || !Array.isArray(value.trends)) return setStatus('empty')
        const list = (key: keyof RadarData) => (Array.isArray(value[key]) ? (value[key] as RadarItem[]) : [])
        const clean: RadarData = {
          ...value,
          countries: Array.isArray(value.countries) ? value.countries : [],
          hashtags: list('hashtags'), sounds: list('sounds'), videos: list('videos'), posts: list('posts'), creators: list('creators'),
          top: value.top && Array.isArray(value.top.entries) ? { ...value.top, availablePeriods: Array.isArray(value.top.availablePeriods) ? value.top.availablePeriods : [] } : null,
          stats: value.stats && typeof value.stats.postsRead === 'number' ? value.stats : null,
          series: value.series && Array.isArray(value.series.days) && Array.isArray(value.series.lines) && value.series.days.length >= 2 ? value.series : null,
          crossBorder: Array.isArray(value.crossBorder) ? value.crossBorder.filter((c) => Array.isArray(c.stops) && c.stops.length >= 2) : [],
        }
        const nothing = !clean.top?.entries.length && !clean.trends.length && !clean.hashtags.length && !clean.sounds.length && !clean.videos.length && !clean.posts.length && !clean.creators.length
        setData(clean)
        setStatus(nothing ? 'empty' : 'ready')
        if (!nothing) setNewCount(newSinceVisit(country, [...clean.hashtags, ...clean.sounds, ...clean.videos, ...clean.posts, ...clean.creators].map((i) => i.id)))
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
        const body = await readJson(res)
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
  const available = data?.top?.availablePeriods ?? []

  // « il y a … » reste juste sans recharger la page.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const openShare = useCallback((r: ShareRequest) => setShareReq(r), [])
  const shared = useCallback(() => setToast(true), [])
  const closeToast = useCallback(() => setToast(false), [])
  const play = useCallback((target: EmbedTarget) => setEmbed(target), [])

  /* ─── Données dérivées ─── */

  const byId = useMemo(() => {
    const map = new Map<string, RadarItem>()
    if (data) for (const item of [...data.hashtags, ...data.sounds, ...data.videos, ...data.posts, ...data.creators]) map.set(item.id, item)
    return map
  }, [data])

  const trendItems = useCallback((trend: RadarTrend) => trend.items.map((id) => byId.get(id)).filter((i): i is RadarItem => !!i), [byId])
  const trendGrowth = useCallback((trend: RadarTrend): number | null => {
    const g = trendItems(trend).map((i) => i.growth).filter((x): x is number => typeof x === 'number')
    return g.length ? Math.max(...g) : null
  }, [trendItems])

  const trends = data?.trends ?? []
  const idea = trends.find((tr) => tr.safety === 'safe') ?? trends[0] ?? null
  const media = useMemo(() => (data ? [...data.videos, ...data.posts] : []), [data])
  const tz = COUNTRY_TZ[country]

  const rising = useMemo(() => {
    if (!data) return []
    return [...data.hashtags, ...data.sounds].sort((a, b) => (b.growth ?? -Infinity) - (a.growth ?? -Infinity) || a.rank - b.rank)
  }, [data])

  const blipLabels = useMemo(() => {
    const fromItems = rising.filter((i) => i.growth !== null && i.growth > 0).map((i) => i.label)
    const fromTrends = trends.map((tr) => tr[lang].title)
    return Array.from(new Set([...fromItems, ...fromTrends, ...rising.map((i) => i.label)])).slice(0, 4)
  }, [rising, trends, lang])

  const ticker = useMemo(() => rising.slice(0, 12).map((i) => ({ id: i.id, label: i.type === 'sound' ? `♪ ${i.label}` : i.label, growth: i.growth })), [rising])

  const hours = useMemo(() => {
    const posts = [
      ...media.map((m) => ({ id: m.id, publishedAt: m.publishedAt, interactions: interactionsOf(m) })),
      ...(data?.top?.entries ?? []).map((e) => ({ id: e.id, publishedAt: e.publishedAt, interactions: e.interactions })),
    ]
    const seen = new Set<string>()
    return hourly(posts.filter((p) => !seen.has(p.id) && !!seen.add(p.id)), tz)
  }, [media, data, tz])

  const quiz = useMemo(() => (data ? buildQuiz(media, lang, data.day) : null), [media, lang, data])
  const bench = useMemo(() => (data ? engagementBench(data.videos, data.posts) : null), [data])
  const told = useMemo(() => toldYou(data?.series), [data])
  const curveLines = useMemo(() => {
    const series = data?.series
    if (!series) return []
    const last = series.days.length - 1
    return [...series.lines].sort((a, b) => b.values[last] - a.values[last]).slice(0, 3)
  }, [data])

  // Le lien profond : défiler jusqu'à la ligne du Top 5 ou à la tendance, et la mettre en valeur.
  useEffect(() => {
    const link = deepLink.current
    if (!link || status !== 'ready' || !data || country !== link.country) return
    deepLink.current = null
    if (!link.top && !link.trend) return
    const id = link.trend ?? `top-${link.top}`
    const frame = window.requestAnimationFrame(() => {
      const el = document.getElementById(id) ?? (link.trend ? document.getElementById('inspiration') : null)
      if (!el) return
      el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' })
      setFocus({ top: link.trend ? null : link.top, trend: link.trend })
    })
    const clear = window.setTimeout(() => setFocus({ top: null, trend: null }), 6000)
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(clear)
    }
  }, [status, data, country])

  const trendRequest = (trend: RadarTrend): ShareRequest => {
    const text = trend[lang]
    const items = trendItems(trend)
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
      text: t.shareKit.trendText(text.title, countryIn(country, lang)),
      country,
      target: { trend: trend.key },
      file: `stacbase-radar-${trendAnchor(trend.key)}-${country.toLowerCase()}-${data?.day ?? 'jour'}`,
    }
  }

  const whatsappBrief = data ? `https://wa.me/?text=${encodeURIComponent(briefText(data, lang, 'whatsapp'))}` : `https://wa.me/?text=${encodeURIComponent(`${t.cta.shareText} ${radarShareUrl(lang, country, 'whatsapp')}`)}`

  /* ─── Rubriques présentes ─── */

  const ready = status === 'ready' && !!data
  const blocks = {
    idee: ready && !!idea,
    'ca-monte': ready && rising.length + media.length > 0,
    inspiration: ready && trends.length > 1,
    mentions: ready && media.length >= 3,
    createurs: ready && (data?.creators.length ?? 0) > 0,
    frontieres: ready && (data?.crossBorder?.length ?? 0) > 0,
    chiffre: ready && !!bench,
    'quand-publier': ready && !!hours,
  }
  const rubrics: Array<[keyof typeof blocks, string]> = [
    ['idee', b.rubrics.idea], ['ca-monte', b.rubrics.up], ['inspiration', b.rubrics.formats], ['mentions', b.rubrics.brands],
    ['createurs', b.rubrics.creators], ['frontieres', b.rubrics.map], ['chiffre', b.rubrics.bench], ['quand-publier', b.rubrics.calendar],
  ]
  const shown = rubrics.filter(([id]) => blocks[id])

  // La rubrique en cours de lecture (pilule active).
  useEffect(() => {
    if (!ready || typeof IntersectionObserver === 'undefined') return
    const els = shown.map(([id]) => document.getElementById(id)).filter((el): el is HTMLElement => !!el)
    const obs = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b2) => a.boundingClientRect.top - b2.boundingClientRect.top)[0]
        if (hit) setActive(hit.target.id)
      },
      { rootMargin: '-20% 0px -60% 0px' },
    )
    els.forEach((el) => obs.observe(el))
    return () => obs.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, data])

  const brand = 'stacbase'
  const langSwitch = (
    <div className={ui.lang} role='group' aria-label={t.langLabel}>
      {LANGS.map((code) => (
        <a key={code} href={RADAR_PATH[code]} hrefLang={code} lang={code} aria-current={lang === code ? 'true' : undefined}>
          {code.toUpperCase()}
        </a>
      ))}
    </div>
  )

  return (
    <div id='top' className={`${ui.theme} ${s.radar}`}>
      <Dock
        brand={brand}
        navLabel={t.navLabel}
        links={t.nav}
        menu={t.menu}
        cta={
          <a href={LINKS.signup} className={`${ui.btn} ${ui.btnPop} ${ui.btnSm}`}>
            {t.cta.follow}
          </a>
        }
      />

      <main>
        {/* ── Hero : la photo du radar, comme les autres pages ─────────── */}
        <div className={ui.heroWrap}>
          <section className={`${ui.hero} ${s.hero}`} aria-labelledby='radar-title'>
            <HeroHeader
              brand={brand}
              navLabel={t.navLabel}
              links={t.nav}
              menu={t.menu}
              lang={langSwitch}
              cta={
                <a href={LINKS.login} className={`${ui.btn} ${ui.btnWhite} ${ui.btnSm}`}>
                  {t.signIn}
                </a>
              }
            />
            <div className={s.heroBody}>
              <div className={s.heroText}>
                <div className={s.heroChips}>
                  <span className={s.liveChip}>
                    <span className={s.liveDot} />
                    {status === 'loading' ? t.loading : data?.updatedAt ? `${b.live} ${since(data.updatedAt, now, lang)}` : data?.day ? `${t.updatedNever} ${dayLabel(data.day, lang)}` : countryName(country, lang)}
                  </span>
                  {newCount ? <span className={s.newChip}>{b.newSince(newCount)}</span> : null}
                </div>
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
                <div role='group' aria-label={b.periodLabel} className={s.periods}>
                  {(['live', 'd1', 'd7', 'd30'] as HeroPeriod[]).map((p) => {
                    const ok = HERO_TO_TOP[p] === 'day' || available.includes(HERO_TO_TOP[p])
                    return (
                      <button
                        key={p}
                        type='button'
                        className={s.dp}
                        aria-pressed={heroPeriod === p}
                        disabled={!ok}
                        title={ok ? undefined : b.periodSoon}
                        onClick={() => setHeroPeriod(p)}
                      >
                        {b.periods[p]}
                      </button>
                    )
                  })}
                </div>
              </div>
              <RadarScope labels={ready ? blipLabels : []} label={b.radarLabel} />
            </div>
            {ready ? <Marquee items={ticker} lang={lang} /> : null}
          </section>
        </div>

        {/* La barre des pays ne reste collée que sur le contenu : elle s'arrête avant l'appel à l'action. */}
        <div className={s.stickyScope}>
          <div className={`${ui.wrap} ${s.bar}`}>
            <CountryBar order={order} country={country} lang={lang} onPick={setCountry} />
            {shown.length > 0 ? (
              <div className={s.barRow}>
                <nav aria-label={b.rubrics.label} className={s.rubrics}>
                  {shown.map(([id, label]) => (
                    <a key={id} href={`#${id}`} aria-current={active === id ? 'true' : undefined}>
                      {label}
                    </a>
                  ))}
                </nav>
                <a href={whatsappBrief} target='_blank' rel='noopener noreferrer' className={`${ui.btn} ${ui.btnInk} ${s.btnXs}`} onClick={shared}>
                  {b.whatsapp}
                </a>
              </div>
            ) : null}
          </div>

          <div className={`${ui.wrap} ${s.board}`}>
            {status === 'loading' ? (
              <RadarSkeleton />
            ) : null}

            {status === 'empty' || status === 'error' ? (
              <section className={s.emptyCard} aria-labelledby='empty-title'>
                <h2 id='empty-title' className={s.h2}>
                  {t.empty.title}
                </h2>
                <p>{status === 'error' ? t.empty.error : t.empty.body}</p>
                {status === 'error' ? (
                  <button type='button' className={`${ui.btn} ${ui.btnInk} ${ui.btnSm}`} onClick={() => setAttempt((n) => n + 1)}>
                    {t.empty.retry}
                  </button>
                ) : null}
              </section>
            ) : null}

            {ready && data ? (
              <Board
                data={data}
                lang={lang}
                country={country}
                now={now}
                idea={idea}
                trendItems={trendItems}
                trendGrowth={trendGrowth}
                media={media}
                rising={rising}
                hours={hours}
                tz={tz}
                quiz={quiz}
                bench={bench}
                told={told}
                curveLines={curveLines}
                top={top}
                topLoading={topLoading}
                period={period}
                onPeriod={(p) => setHeroPeriod(p === 'day' ? 'live' : p === 'week' ? 'd7' : 'd30')}
                focus={focus}
                player={player}
                onPlay={play}
                onShare={openShare}
                onShared={shared}
                trendRequest={trendRequest}
              />
            ) : null}
          </div>
        </div>

        {/* ── Appel à l'action ─────────────────────────────────────────── */}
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
              <a href={whatsappBrief} target='_blank' rel='noopener noreferrer' className={s.shareBtn} onClick={data ? shared : undefined}>
                WhatsApp
              </a>
              <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(radarShareUrl(lang, country, 'linkedin'))}`} target='_blank' rel='noopener noreferrer' className={s.shareBtn}>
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
      {embed ? <RadarEmbed target={embed} lang={lang} onClose={() => setEmbed(null)} /> : null}
      {toast ? <Toast lang={lang} onClose={closeToast} /> : null}

      <footer className={`${ui.wrap} ${ui.footer}`}>
        <a href='/' className={ui.brand}>
          {brand}
        </a>
        <span className={s.footNote}>{t.footer}</span>
        <span className={s.langs} role='group' aria-label={t.langLabel}>
          {LANGS.map((code) => (
            <a key={code} href={RADAR_PATH[code]} hrefLang={code} lang={code} aria-current={lang === code ? 'true' : undefined}>
              {code.toUpperCase()}
            </a>
          ))}
        </span>
        <span className={ui.footMeta}>© {new Date().getFullYear()} Stacbase</span>
      </footer>
    </div>
  )
}

/* ─── Les blocs sous le hero ─── */

interface BoardProps {
  data: RadarData
  lang: Lang
  country: RadarCountry
  now: number
  idea: RadarTrend | null
  trendItems: (t: RadarTrend) => RadarItem[]
  trendGrowth: (t: RadarTrend) => number | null
  media: RadarItem[]
  rising: RadarItem[]
  hours: ReturnType<typeof hourly>
  tz: string
  quiz: ReturnType<typeof buildQuiz>
  bench: ReturnType<typeof engagementBench>
  told: ReturnType<typeof toldYou>
  curveLines: NonNullable<RadarData['series']>['lines']
  top: TopData | null
  topLoading: boolean
  period: TopPeriod
  onPeriod: (p: TopPeriod) => void
  focus: { top: number | null; trend: string | null }
  player: ReturnType<typeof useSoundPlayer>
  onPlay: (t: EmbedTarget) => void
  onShare: (r: ShareRequest) => void
  onShared: () => void
  trendRequest: (t: RadarTrend) => ShareRequest
}

const embedOf = (i: RadarItem): EmbedTarget => ({ id: i.id, platform: i.platform, url: i.url, label: i.label, thumbnail: i.thumbnail })

function Board(p: BoardProps) {
  const { data, lang } = p
  const b = BOARD[lang]
  return (
    <>
      <div className={s.rowWrap}>
        {p.idea ? <IdeaCard {...p} idea={p.idea} /> : null}
        {data.trends.length > 1 ? <Inspiration {...p} /> : null}
      </div>

      {p.media.length > 0 ? <Videos {...p} /> : null}

      <Kpis {...p} />

      <div className={s.grid3}>
        {data.trends.length > 0 ? <Signals {...p} /> : null}
        {p.media.length > 0 ? <LiveFeed {...p} /> : null}
        {p.quiz ? <Quiz {...p} quiz={p.quiz} /> : null}
      </div>

      {data.series || p.hours ? (
        <div className={s.rowWrap}>
          {data.series && p.curveLines.length > 0 ? <Curve {...p} /> : null}
          {p.hours ? <Hours {...p} hours={p.hours} /> : null}
        </div>
      ) : null}

      {(data.crossBorder?.length ?? 0) > 0 ? <CrossBorder {...p} /> : null}

      <div className={s.grid3b}>
        {p.media.length >= 3 ? <Wall {...p} /> : null}
        {data.hashtags.length > 0 ? <Cloud {...p} /> : null}
        <Top5 {...p} />
      </div>

      {p.rising.length + p.media.length > 0 ? <Rising {...p} /> : null}

      <div className={s.grid3c}>
        {data.creators.length > 0 ? <Creators {...p} /> : null}
        {p.bench ? <Bench {...p} bench={p.bench} /> : null}
        {p.told ? (
          <section aria-labelledby='told' className={s.told}>
            <h2 id='told'>{b.told.title}</h2>
            <p>{b.told.text(p.told.label, shortDay(p.told.day, lang), p.told.rank)}</p>
            <a
              className={`${ui.btn} ${ui.btnInk} ${s.btnXs} ${s.start}`}
              href={`https://wa.me/?text=${encodeURIComponent(`${b.told.text(p.told.label, shortDay(p.told.day, lang), p.told.rank)} ${radarShareUrl(lang, p.country, 'whatsapp')}`)}`}
              target='_blank'
              rel='noopener noreferrer'
              onClick={p.onShared}
            >
              {b.told.share}
            </a>
          </section>
        ) : null}
      </div>
    </>
  )
}

/* Idée du jour (jaune) : la première tendance sûre pour une marque. */
function IdeaCard({ idea, lang, trendItems, trendGrowth, hours, onShare, trendRequest, focus }: BoardProps & { idea: RadarTrend }) {
  const b = BOARD[lang].idea
  const text = idea[lang]
  const [copied, setCopied] = useState(false)
  const items = trendItems(idea)
  const main = items[0]
  const growth = trendGrowth(idea)
  const format = formatWord(text.format, lang)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText([`« ${text.title} »`, text.what, `${RADAR[lang].trend.why} : ${text.why}`, `${RADAR[lang].trend.format} : ${text.format}`].join('\n'))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }
  return (
    <section id='idee' aria-labelledby='idea' className={s.idea} data-focus={focus.trend === trendAnchor(idea.key) || undefined}>
      <span id={trendAnchor(idea.key)} className={s.anchor} />
      <div className={s.chipsRow}>
        <span className={s.ideaTag}>
          <svg width='14' height='14' viewBox='0 0 24 24' fill='currentColor' aria-hidden>
            <path d='M12 2l3 7 7 .6-5.3 4.6 1.6 7.1L12 17.6 5.7 21.3l1.6-7.1L2 9.6 9 9z' />
          </svg>
          {b.tag}
        </span>
        {main ? (
          <span className={s.ideaChip}>
            {b.linked} {main.label}
            {growth !== null ? ` · ${pctLabel(growth, lang)}` : ''}
          </span>
        ) : null}
        <span className={s.ideaChip}>{idea.safety === 'safe' ? b.safe : b.sensitive}</span>
      </div>
      <h2 id='idea' className={s.ideaTitle}>
        « {text.title} »
      </h2>
      <p className={s.ideaLead}>
        {text.what} {text.why}
      </p>
      <div className={s.ideaTiles}>
        {format ? (
          <div>
            <span>{b.format}</span>
            <b>{format}</b>
          </div>
        ) : null}
        <div>
          <span>{b.platforms}</span>
          <b>{idea.platforms.map((x) => PLATFORM_NAMES[x]).join(' · ')}</b>
        </div>
        {hours ? (
          <div>
            <span>{b.slot}</span>
            <b>{hourSlot(hours.best, lang)}</b>
          </div>
        ) : null}
        {idea.category ? (
          <div>
            <span>{b.sector}</span>
            <b>{idea.category}</b>
          </div>
        ) : null}
      </div>
      {text.format ? (
        <p className={s.ideaTodo}>
          <b>{b.todo}</b> {text.format}
        </p>
      ) : null}
      <div className={s.ideaBtns}>
        <button type='button' className={`${ui.btn} ${ui.btnWhite} ${ui.btnSm}`} onClick={copy}>
          {copied ? b.copied : b.copy}
        </button>
        <button type='button' className={`${ui.btn} ${ui.btnLine} ${ui.btnSm}`} onClick={() => onShare(trendRequest(idea))}>
          {b.share}
        </button>
        <span className={s.sr} aria-live='polite'>
          {copied ? b.copied : ''}
        </span>
      </div>
    </section>
  )
}

/* Panne d'inspiration : les autres tendances, filtrées par secteur et plateforme. */
function Inspiration({ data, lang, idea, trendItems, focus }: BoardProps) {
  const b = BOARD[lang].muse
  const pool = data.trends.filter((tr) => tr !== idea)
  const sectors = Array.from(new Set(pool.map((tr) => tr.category).filter((c): c is string => !!c))).slice(0, 5)
  const platforms = Array.from(new Set(pool.flatMap((tr) => tr.platforms)))
  const [sector, setSector] = useState<string | null>(null)
  const [platform, setPlatform] = useState<Platform | null>(null)
  const linked = focus.trend ? pool.findIndex((tr) => trendAnchor(tr.key) === focus.trend) : -1
  const [ix, setIx] = useState(linked >= 0 ? linked : 0)
  const [flip, setFlip] = useState(0)
  const [copied, setCopied] = useState(false)
  if (pool.length === 0) return null
  let list = pool.filter((tr) => (!sector || tr.category === sector) && (!platform || tr.platforms.includes(platform)))
  const empty = list.length === 0
  if (empty) list = pool
  const pos = ix % list.length
  const cur = list[pos]
  const text = cur[lang]
  const items = trendItems(cur)
  const format = formatWord(text.format, lang)
  const pick = (fn: () => void) => {
    fn()
    setIx(0)
    setFlip((f) => f + 1)
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`« ${text.title} »\n${b.why} ${text.why}\n${text.format}`)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }
  return (
    <section id='inspiration' aria-labelledby='muse' className={s.muse}>
      <div className={s.cardHead}>
        <h2 id='muse' className={s.h2}>
          {b.title}
        </h2>
        <span className={s.sub}>{b.lead}</span>
      </div>
      {sectors.length > 1 ? (
        <div role='group' aria-label={b.sector} className={s.chipGroup}>
          <button type='button' className={s.ch} aria-pressed={!sector} onClick={() => pick(() => setSector(null))}>
            {b.all}
          </button>
          {sectors.map((c) => (
            <button key={c} type='button' className={s.ch} aria-pressed={sector === c} onClick={() => pick(() => setSector(c))}>
              {c}
            </button>
          ))}
        </div>
      ) : null}
      {platforms.length > 1 ? (
        <div role='group' aria-label={b.platform} className={s.chipGroup}>
          <button type='button' className={s.ch} aria-pressed={!platform} onClick={() => pick(() => setPlatform(null))}>
            {b.allP}
          </button>
          {platforms.map((x) => (
            <button key={x} type='button' className={s.ch} aria-pressed={platform === x} onClick={() => pick(() => setPlatform(x))}>
              {PLATFORM_NAMES[x]}
            </button>
          ))}
        </div>
      ) : null}
      <div key={`${flip}-${cur.key}`} id={trendAnchor(cur.key)} className={`${s.museCard} ${s.n0}`} data-focus={focus.trend === trendAnchor(cur.key) || undefined}>
        <div className={s.chipsRow}>
          {format ? <span className={s.tagDark}>{format}</span> : null}
          <span className={s.tagBlue}>{cur.platforms.map((x) => PLATFORM_NAMES[x]).join(' · ')}</span>
          {cur.category ? <span className={s.tagWhite}>{cur.category}</span> : null}
        </div>
        <span className={s.museHook}>« {text.title} »</span>
        <span className={s.museWhy}>
          <b>{b.why}</b> {text.why}
        </span>
        {items.length ? (
          <span className={s.museBase}>
            {b.base} {items.slice(0, 3).map((i) => i.label).join(', ')}
          </span>
        ) : null}
      </div>
      <div className={s.museBtns}>
        <button type='button' className={`${ui.btn} ${ui.btnInk} ${ui.btnSm} ${s.grow}`} onClick={() => { setIx((i) => i + 1); setFlip((f) => f + 1) }}>
          {b.next}
        </button>
        <button type='button' className={`${ui.btn} ${ui.btnLine} ${ui.btnSm}`} onClick={copy}>
          {copied ? b.copied : b.copy}
        </button>
      </div>
      <span className={s.sub} aria-live='polite'>
        {empty ? b.none : b.count(pos + 1, list.length)}
      </span>
    </section>
  )
}

function Kpi({ label, value, badge, tone, k, lang }: { label: string; value: number; badge?: string | null; tone?: 'green' | 'grey' | 'amber'; k: string; lang: Lang }) {
  const n = useCountUp(value, k)
  return (
    <div className={s.kpi}>
      <span className={s.kpiLabel}>{label}</span>
      <div className={s.kpiRow}>
        <span className={s.kpiValue}>{fmt(n, lang)}</span>
        {badge ? (
          <span className={s.kpiBadge} data-tone={tone ?? 'green'}>
            {badge}
          </span>
        ) : null}
      </div>
    </div>
  )
}

/* Les 4 chiffres : comptés dans la réponse, rien d'autre. */
function Kpis({ data, lang, media }: BoardProps) {
  const b = BOARD[lang].kpi
  const k = `${data.country}-${data.day}`
  const newTags = data.hashtags.filter((h) => h.growth === null).length
  const newCreators = data.creators.filter((c) => c.growth === null).length
  const rising = data.creators.filter((c) => c.growth === null || c.growth > 0).length
  return (
    <div className={s.kpis}>
      {data.stats ? (
        <Kpi lang={lang} k={k} label={b.posts} value={data.stats.postsKept} badge={b.postsOf(fmt(data.stats.postsRead, lang))} tone='grey' />
      ) : (
        <Kpi lang={lang} k={k} label={b.kept} value={media.length} />
      )}
      <Kpi lang={lang} k={k} label={b.trends} value={data.trends.length} badge={newTags > 0 ? b.newToday(newTags) : null} />
      {data.stats ? <Kpi lang={lang} k={k} label={b.brands} value={data.stats.brandPosts} badge={b.brandsNote} tone='grey' /> : null}
      <Kpi lang={lang} k={k} label={b.creators} value={rising} badge={newCreators > 0 ? b.newCreators(newCreators) : null} tone='amber' />
    </div>
  )
}

/** Petite courbe d'un élément (14 jours) si l'historique existe. */
function Spark({ values, color }: { values: number[]; color: string }) {
  const max = Math.max(...values, 1)
  const pts = values.map((v, i) => `${((i * 120) / (values.length - 1)).toFixed(1)},${(42 - (v / max) * 38).toFixed(1)}`).join(' ')
  return (
    <svg width='110' height='40' viewBox='0 0 120 44' aria-hidden>
      <polyline className={s.spark} points={pts} fill='none' stroke={color} strokeWidth='2.5' strokeLinecap='round' />
    </svg>
  )
}

/* Les 2 signaux à ne pas rater : les tendances qui montent le plus. */
function Signals({ data, lang, trendItems, trendGrowth, onShare, trendRequest }: BoardProps) {
  const b = BOARD[lang].signals
  const list = [...data.trends].sort((a, c) => (trendGrowth(c) ?? -Infinity) - (trendGrowth(a) ?? -Infinity)).slice(0, 2)
  const [open, setOpen] = useState<string | null>(list[0]?.key ?? null)
  return (
    <section id='signaux' aria-labelledby='sig' className={s.stack}>
      <div className={s.stackHead}>
        <h2 id='sig' className={s.h2s}>
          {b.title(list.length)}
        </h2>
      </div>
      {list.map((tr, i) => {
        const items = trendItems(tr)
        const main = items[0]
        const g = trendGrowth(tr)
        const line = main ? data.series?.lines.find((l) => l.id === main.id) : undefined
        const stage = main?.stage
        return (
          <article key={tr.key} className={s.card}>
            <div className={s.between}>
              {stage ? (
                <span className={s.stageChip} style={{ background: STAGE_STYLE[stage].bg, color: STAGE_STYLE[stage].fg }}>
                  {RADAR[lang].stage[stage]}
                </span>
              ) : (
                <span />
              )}
              <span className={s.safe} data-sensitive={tr.safety === 'sensitive' || undefined}>
                {tr.safety === 'safe' ? BOARD[lang].idea.safe : BOARD[lang].idea.sensitive}
              </span>
            </div>
            <span className={s.sigTitle}>{tr[lang].title}</span>
            <div className={s.sigRow}>
              <div className={s.col}>
                {g !== null ? <span className={s.bigNum}>{pctLabel(g, lang)}</span> : null}
                <span className={s.sub}>{g !== null ? `${main?.label ?? ''} · ${b.sub}` : tr.platforms.map((x) => PLATFORM_NAMES[x]).join(' · ')}</span>
              </div>
              {line ? <Spark values={line.values} color={i === 0 ? '#5B2BE0' : '#A78BFA'} /> : null}
            </div>
            <div className={s.sigBtns}>
              <button type='button' className={`${ui.btn} ${ui.btnInk} ${s.btnXs} ${s.grow}`} aria-expanded={open === tr.key} onClick={() => setOpen(open === tr.key ? null : tr.key)}>
                {b.what}
              </button>
              <button type='button' className={s.iconBtn} aria-label={b.share} onClick={() => onShare(trendRequest(tr))}>
                <ShareGlyph />
              </button>
            </div>
            {open === tr.key ? (
              <div className={`${s.soft} ${s.n0}`}>
                <div>
                  <b>{b.format}</b> {tr[lang].format}
                </div>
                <div>
                  <b>{b.why}</b> {tr[lang].why}
                </div>
              </div>
            ) : null}
          </article>
        )
      })}
    </section>
  )
}

/* En direct : les publications les plus récentes, une nouvelle entre toutes les 4 s. */
function LiveFeed({ media, lang, now, onPlay }: BoardProps) {
  const b = BOARD[lang].feed
  const [filter, setFilter] = useState<Platform | null>(null)
  const [tick, setTick] = useState(0)
  const platforms = Array.from(new Set(media.map((m) => m.platform)))
  const pool = useMemo(
    () => [...media].filter((m) => !filter || m.platform === filter).sort((a, c) => (c.publishedAt ?? '').localeCompare(a.publishedAt ?? '') || a.rank - c.rank),
    [media, filter],
  )
  useEffect(() => {
    if (pool.length <= 5 || reducedMotion()) return
    const id = window.setInterval(() => setTick((x) => x + 1), 4200)
    return () => window.clearInterval(id)
  }, [pool.length])
  const start = pool.length > 5 ? tick % pool.length : 0
  const list = Array.from({ length: Math.min(5, pool.length) }, (_, i) => pool[(start + pool.length - i) % pool.length]).filter(Boolean)
  const kw = (text: string) => {
    const m = text.match(/#[\p{L}\p{N}_]+/u)
    if (!m || m.index === undefined) return [text, '', '']
    return [text.slice(0, m.index), m[0], text.slice(m.index + m[0].length)]
  }
  return (
    <section aria-labelledby='feed' className={s.cardLg}>
      <div className={s.between}>
        <h2 id='feed' className={s.h2s}>
          {b.title}
        </h2>
        <span className={s.liveTag}>
          <span className={s.liveDotSm} />
          {b.live}
        </span>
      </div>
      {platforms.length > 1 ? (
        <div role='group' aria-label={b.filter} className={s.pillGroup}>
          <button type='button' className={s.pillBtn} aria-pressed={!filter} onClick={() => setFilter(null)}>
            {b.all}
          </button>
          {platforms.map((x) => (
            <button key={x} type='button' className={s.pillBtn} aria-pressed={filter === x} onClick={() => setFilter(x)}>
              {PLATFORM_NAMES[x]}
            </button>
          ))}
        </div>
      ) : null}
      <div className={s.feedList}>
        {list.map((it, i) => {
          const who = handleOf(it.handle) ?? PLATFORM_NAMES[it.platform]
          const [pre, k, post] = kw(it.label)
          return (
            <div key={`${it.id}-${i === 0 ? tick : 'x'}`} className={`${s.feedItem} ${i === 0 && tick > 0 ? s.n0 : ''}`}>
              <div className={s.feedHead}>
                <Avatar handle={who} src={it.avatar} />
                <div className={s.feedWho}>
                  <b>{who}</b>
                  <span>
                    {PLATFORM_NAMES[it.platform]}
                    {it.publishedAt ? ` · ${ago(it.publishedAt, now, lang)}` : ''}
                  </span>
                </div>
                <Thumb item={embedOf(it)} onPlay={onPlay} label={`${b.play} — ${who}`} />
              </div>
              <p className={s.feedText}>
                {pre}
                {k ? <mark>{k}</mark> : null}
                {post}
              </p>
            </div>
          )
        })}
      </div>
    </section>
  )
}

/* Quiz du jour : une question calculée sur les publications du relevé. */
function Quiz({ quiz, lang, data }: BoardProps & { quiz: NonNullable<BoardProps['quiz']> }) {
  const b = BOARD[lang].quiz
  const key = `stacbase-radar-quiz-${data.country}-${data.day}`
  const [answer, setAnswer] = useState<string | null>(null)
  const [streak, setStreak] = useState(0)
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(key)
      setAnswer(saved)
      setStreak(quizStreak(data.day, false))
    } catch {
      setAnswer(null)
    }
  }, [key, data.day])
  const pick = (k: string) => {
    if (answer) return
    setAnswer(k)
    try {
      window.localStorage.setItem(key, k)
    } catch {
      /* stockage refusé */
    }
    setStreak(quizStreak(data.day, true))
  }
  const right = quiz.options.find((o) => o.key === quiz.answer)
  const lines = [...quiz.options].sort((a, c) => c.value - a.value).map((o) => `${o.label} ${compactNum(o.value, lang)}`).join(', ')
  return (
    <div className={s.colStack}>
      <section aria-labelledby='quiz' className={s.quiz}>
        <div className={s.between}>
          <span className={s.quizKicker}>{b.kicker}</span>
          <span className={s.quizStreak}>{b.streak(streak)}</span>
        </div>
        <h2 id='quiz' className={s.quizQ}>
          {quiz.kind === 'format' ? b.formatQ : b.platformQ}
        </h2>
        {quiz.options.map((o, i) => (
          <button key={o.key} type='button' className={s.qo} aria-pressed={answer === o.key} onClick={() => pick(o.key)}>
            {String.fromCharCode(65 + i)} · {o.label}
          </button>
        ))}
        {answer && right ? (
          <div className={`${s.quizAnswer} ${s.n0}`} role='status'>
            <b>{answer === quiz.answer ? b.right : b.wrong(right.label)}</b>
            <span>{quiz.measure === 'median' ? b.explainMedian(lines) : b.explainTotal(lines)}</span>
          </div>
        ) : null}
      </section>
    </div>
  )
}

const CURVE_COLORS = [['#5B2BE0', '#5B2BE0'], ['#1A1523', '#1A1523'], ['#C084FC', '#9333EA']] as const

/* Courbe des tendances : 14 jours, 3 lignes, celle qu'on met en avant. */
function Curve({ data, lang, curveLines }: BoardProps) {
  const b = BOARD[lang].curve
  const series = data.series as NonNullable<RadarData['series']>
  const [hl, setHl] = useState(0)
  const n = series.days.length
  const last = n - 1
  const max = Math.max(...curveLines.flatMap((l) => l.values), 1)
  const X = (i: number) => 50 + (i * 850) / (n - 1)
  const Y = (v: number) => 260 - (v / max) * 240
  const pts = (vals: number[]) => vals.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')
  const ticks = [0, Math.round(last / 3), Math.round((2 * last) / 3)]
  // Étiquettes de fin espacées d'au moins 16 px.
  const ends = curveLines.map((l, i) => ({ i, y: Y(l.values[last]) })).sort((a, c) => a.y - c.y)
  for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 16) ends[k].y = ends[k - 1].y + 16
  const endY = new Map(ends.map((e) => [e.i, e.y]))
  const dayPct = (l: (typeof curveLines)[number]) => (l.values[last - 1] > 0 ? ((l.values[last] - l.values[last - 1]) / l.values[last - 1]) * 100 : null)
  const peakOf = (l: (typeof curveLines)[number]) => {
    const m = Math.max(...l.values)
    const at = l.values.indexOf(m)
    return at < last && m > l.values[last] * 1.2 ? at : null
  }
  const up = [...curveLines].sort((a, c) => (dayPct(c) ?? -Infinity) - (dayPct(a) ?? -Infinity))[0]
  const down = curveLines.find((l) => peakOf(l) !== null)
  let title: string = b.read
  let body: string = b.readAll(up.label, down && down !== up ? down.label : null)
  if (hl > 0) {
    const l = curveLines[hl - 1]
    const pct = dayPct(l)
    title = ''
    body = b.text(l.label, compactNum(l.values[last], lang), pct !== null ? pctLabel(pct, lang) : null)
  }
  return (
    <section aria-labelledby='curve' className={s.curve}>
      <div className={s.betweenWrap}>
        <div className={s.cardHead}>
          <h2 id='curve' className={s.h2s}>
            {b.title}
          </h2>
          <span className={s.sub}>{b.lead}</span>
        </div>
        <div role='group' aria-label={b.highlight} className={s.pillGroup}>
          <button type='button' className={s.pillBtn} aria-pressed={hl === 0} onClick={() => setHl(0)}>
            {b.all}
          </button>
          {curveLines.map((l, i) => (
            <button key={l.id} type='button' className={s.pillBtn} aria-pressed={hl === i + 1} onClick={() => setHl(i + 1)}>
              {l.label.length > 22 ? `${l.label.slice(0, 21)}…` : l.label}
            </button>
          ))}
        </div>
      </div>
      <svg viewBox='0 0 1000 300' className={s.curveSvg} role='img' aria-label={`${b.title} : ${curveLines.map((l) => l.label).join(', ')}`}>
        <path d='M50 20H900M50 80H900M50 140H900M50 200H900M50 260H900' stroke='#EDE7E0' />
        <text x='42' y='24' textAnchor='end' className={s.axis}>
          {compactNum(max, lang)}
        </text>
        <text x='42' y='144' textAnchor='end' className={s.axis}>
          {compactNum(max / 2, lang)}
        </text>
        <text x='42' y='264' textAnchor='end' className={s.axis}>
          0
        </text>
        {ticks.map((i) => (
          <text key={i} x={X(i)} y='288' textAnchor={i === 0 ? 'start' : 'middle'} className={s.axis}>
            {shortDay(series.days[i], lang)}
          </text>
        ))}
        <path d='M900 14V260' stroke='#1A1523' strokeDasharray='4 4' />
        <text x='900' y='288' textAnchor='middle' className={s.axisStrong}>
          {b.today}
        </text>
        {curveLines.map((l, i) => {
          const on = hl === 0 || hl === i + 1
          const peak = peakOf(l)
          return (
            <g key={l.id} opacity={on ? 1 : 0.15}>
              <polyline className={s.ln} points={pts(l.values)} fill='none' stroke={CURVE_COLORS[i][0]} strokeWidth={hl === i + 1 ? 4 : 3} strokeLinejoin='round' strokeLinecap='round' />
              {peak !== null ? (
                <>
                  <circle cx={X(peak)} cy={Y(l.values[peak])} r='5' fill={CURVE_COLORS[i][0]} />
                  <text x={X(peak)} y={Math.max(12, Y(l.values[peak]) - 12)} textAnchor='middle' className={s.axis} style={{ fill: CURVE_COLORS[i][0] }}>
                    {b.peak(shortDay(series.days[peak], lang))}
                  </text>
                </>
              ) : null}
              <circle cx='900' cy={Y(l.values[last])} r='5' fill={CURVE_COLORS[i][0]} />
              <text x='910' y={(endY.get(i) ?? Y(l.values[last])) + 4} className={s.endLabel} fill={CURVE_COLORS[i][1]}>
                {l.label.length > 12 ? `${l.label.slice(0, 11)}…` : l.label}
              </text>
            </g>
          )
        })}
      </svg>
      <p className={s.curveText}>
        {title ? <b>{title}</b> : null} {body}
      </p>
    </section>
  )
}

/* Quand publier : interactions moyennes par heure de publication (heure du pays). */
function Hours({ hours, lang, tz, now }: BoardProps & { hours: NonNullable<BoardProps['hours']> }) {
  const b = BOARD[lang].hour
  const max = Math.max(...hours.values, 1)
  // Le tracé s'étire en largeur (viewBox 0-230 × 0-100, sans garder les proportions) ; textes et points sont en HTML.
  const x = (i: number) => (i * 230) / 23
  const y = (v: number) => 100 - (v / max) * 92
  const pct = (i: number) => (i * 100) / 23
  const line = hours.values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const area = `M0 100 L${hours.values.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' L')} L230 100 Z`
  const hr = localHour(new Date(now).toISOString(), tz) ?? new Date(now).getHours()
  const [sel, setSel] = useState<number | null>(null)
  const cur = sel ?? hr
  const slot = (h: number) => hourSlot(h, lang)
  const worst = lang === 'fr' ? `${hours.worst} h – ${(hours.worst + 3) % 24} h` : `${hours.worst}:00 – ${(hours.worst + 3) % 24}:00`
  const wait = (hours.best - hr + 24) % 24
  const nowPct = Math.round((hours.values[hr] / max) * 100)
  return (
    <section id='quand-publier' aria-labelledby='hour' className={s.hours}>
      <div className={s.cardHead}>
        <h2 id='hour' className={s.h2s}>
          {b.title}
        </h2>
        <span className={s.subDark}>{b.lead(hours.count)}</span>
      </div>
      <div className={s.hourBest}>
        <span>{slot(hours.best)}</span>
        <small>{b.best}</small>
      </div>
      <p className={s.hourNow}>
        {wait === 0 ? b.nowBest : `${b.wait(wait, slot(hours.best))} ${b.vsBest(nowPct)}`}
      </p>
      <div className={s.hourChart} onMouseLeave={() => setSel(null)}>
        <svg viewBox='0 0 230 100' preserveAspectRatio='none' className={s.hourSvg} role='img' aria-label={b.label(slot(hours.best))}>
          <path d='M0 100H230' stroke='rgb(255 255 255 / 0.16)' vectorEffect='non-scaling-stroke' />
          <path d={area} fill='#A78BFA' fillOpacity='.2' />
          <polyline className={s.ln} points={line} fill='none' stroke='#C4B5FD' strokeWidth='2' strokeLinejoin='round' vectorEffect='non-scaling-stroke' />
        </svg>
        <span className={s.hourNowLine} style={{ left: `${pct(hr)}%` }} aria-hidden>
          <small>{b.now}</small>
        </span>
        <span className={s.hourDot} style={{ left: `${pct(cur)}%`, top: `${y(hours.values[cur])}%` }} aria-hidden />
        <div className={s.hourHits}>
          {hours.values.map((v, i) => (
            <button
              key={i}
              type='button'
              aria-label={b.tip(slot(i), compactNum(Math.round(v), lang), hours.perHour[i])}
              aria-pressed={cur === i}
              onMouseEnter={() => setSel(i)}
              onFocus={() => setSel(i)}
              onClick={() => setSel(i)}
            />
          ))}
        </div>
      </div>
      <div className={s.hourAxis} aria-hidden>
        {[0, 6, 12, 18, 23].map((h) => (
          <span key={h} style={{ left: `${pct(h)}%` }}>
            {lang === 'fr' ? `${h} h` : `${h}:00`}
          </span>
        ))}
      </div>
      <p className={s.hourTip} aria-live='polite'>
        {b.tip(slot(cur), compactNum(Math.round(hours.values[cur]), lang), hours.perHour[cur])}
      </p>
      <p className={s.hourText}>
        {hours.second !== null ? b.second(slot(hours.second)) : ''}
        {b.avoid(worst, hours.ratio)}
      </p>
    </section>
  )
}

/* Ce qui traverse les frontières : un hashtag vu dans plusieurs pays, du premier au dernier. */
function CrossBorder({ data, lang, country }: BoardProps) {
  const b = BOARD[lang].cross
  const list = (data.crossBorder ?? []).slice(0, 3)
  const [xh, setXh] = useState(0)
  const cur = list[Math.min(xh, list.length - 1)]
  const first = cur.stops[0]
  const later = cur.stops.slice(1).map((st) => `${countryIn(st.country, lang)} J+${daysBetween(first.firstDay, st.firstDay)}`).join(', ')
  const here = cur.stops.find((st) => st.country === country)
  return (
    <section id='frontieres' aria-labelledby='cross' className={s.cross}>
      <div className={s.betweenWrap}>
        <div className={s.cardHead}>
          <h2 id='cross' className={s.h2s}>
            {b.title}
          </h2>
          <span className={s.sub}>{b.lead}</span>
        </div>
        {list.length > 1 ? (
          <div role='group' aria-label={b.pick} className={s.pillGroup}>
            {list.map((c, i) => (
              <button key={c.key} type='button' className={s.pillBtn} aria-pressed={xh === i} onClick={() => setXh(i)}>
                {c.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <div key={cur.key} className={`${s.crossBody} ${s.n0}`}>
        <div className={s.crossMain}>
          <div className={s.track}>
            <span className={s.dot} />
          </div>
          <div className={s.stops}>
            {cur.stops.map((st, i) => {
              const today = st.lastDay === data.day
              const status = i === 0 ? ['origin', b.origin] : today ? ['here', b.here] : ['seen', `${b.seen} ${shortDay(st.lastDay, lang)}`]
              return (
                <div key={st.country} className={s.stop} data-origin={i === 0 || undefined}>
                  <div className={s.between}>
                    <span className={s.code}>{st.country}</span>
                    <span className={s.stopStatus} data-s={status[0]}>
                      {status[1]}
                    </span>
                  </div>
                  <b>{countryName(st.country, lang)}</b>
                  <span className={s.sub}>
                    J{i === 0 ? '0' : `+${daysBetween(first.firstDay, st.firstDay)}`} · {shortDay(st.firstDay, lang)}
                  </span>
                  {st.weight > 0 ? (
                    <span className={s.stopVol}>
                      {compactNum(st.weight, lang)} <small>{b.views}</small>
                    </span>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>
        <div className={s.reading}>
          <span className={s.readingKicker}>{b.reading}</span>
          <span className={s.readingTitle}>{b.titleText(countryIn(first.country, lang), shortDay(first.firstDay, lang), cur.stops.length)}</span>
          {later ? <span className={s.readingText}>{b.body(later)}</span> : null}
          <span className={s.readingTip}>
            <b>{b.tip}</b> {here && here.country === first.country ? b.tipFirst : b.tipLater(countryIn(first.country, lang))}
          </span>
        </div>
      </div>
    </section>
  )
}

/* Mur des mentions : les légendes des publications, en défilement vertical. */
function Wall({ media, lang, onPlay }: BoardProps) {
  const b = BOARD[lang].wall
  const m = RADAR[lang].metrics
  const list = media.slice(0, 10)
  return (
    <section id='mentions' aria-labelledby='wall' className={s.cardLg}>
      <div className={s.between}>
        <h2 id='wall' className={s.h2s}>
          {b.title}
        </h2>
        <span className={s.sub}>{b.hint}</span>
      </div>
      <div className={s.wallWindow}>
        <div className={s.vq}>
          {[0, 1].map((copy) =>
            list.map((w) => {
              const who = handleOf(w.handle) ?? PLATFORM_NAMES[w.platform]
              const stats = [
                w.metrics.comments ? `${compactNum(w.metrics.comments, lang)} ${m.comments}` : null,
                w.metrics.likes ? `${compactNum(w.metrics.likes, lang)} ${m.likes}` : null,
                !w.metrics.likes && w.metrics.views ? `${compactNum(w.metrics.views, lang)} ${m.views}` : null,
              ].filter(Boolean)
              return (
                <div key={`${copy}-${w.id}`} className={s.wallItem} aria-hidden={copy === 1 || undefined}>
                  <div className={s.wallHead}>
                    <Avatar handle={who} src={w.avatar} size={30} />
                    <b>{who}</b>
                    <span className={s.sub}>{PLATFORM_NAMES[w.platform]}</span>
                  </div>
                  <p>{w.label}</p>
                  <div className={s.between}>
                    <span className={s.sub}>{stats.join(' · ')}</span>
                    <button type='button' className={s.linkBtn} tabIndex={copy === 1 ? -1 : undefined} onClick={() => onPlay(embedOf(w))}>
                      {b.source}
                    </button>
                  </div>
                </div>
              )
            }),
          )}
        </div>
      </div>
    </section>
  )
}

const CLOUD_COLORS = ['#5B2BE0', '#1A1523', '#7C3AED', '#3E1BA8', '#5E5870', '#5B2BE0', '#3B3548', '#7C3AED']

/* Hashtags en trend : la taille suit le poids du jour. */
function Cloud({ data, lang }: BoardProps) {
  const b = BOARD[lang].cloud
  const m = RADAR[lang].metrics
  const list = data.hashtags.slice(0, 16)
  const [sel, setSel] = useState(0)
  const weights = list.map((h) => h.metrics.views ?? h.metrics.posts ?? 0)
  const max = Math.max(...weights, 1)
  const cur = list[Math.min(sel, list.length - 1)]
  return (
    <section id='hashtags' aria-labelledby='cloud' className={s.cardLg}>
      <div className={s.between}>
        <h2 id='cloud' className={s.h2s}>
          {b.title}
        </h2>
        <span className={s.sub}>{b.when}</span>
      </div>
      <div className={s.cloud}>
        {list.map((h, i) => (
          <button
            key={h.id}
            type='button'
            className={s.tg}
            aria-pressed={sel === i}
            onClick={() => setSel(i)}
            style={{ fontSize: `${Math.min(Math.round(15 + Math.sqrt(weights[i] / max) * 25), Math.max(15, Math.round(560 / tagLabel(h.label).length)))}px`, color: CLOUD_COLORS[i % CLOUD_COLORS.length] }}
          >
            {tagLabel(h.label)}
          </button>
        ))}
      </div>
      <div className={s.tagInfo}>
        <div className={s.col}>
          <b>{cur.label}</b>
          <span className={s.sub}>
            {b.info(cur.metrics.posts ? `${fmt(cur.metrics.posts, lang)} ${m.posts}` : null, cur.metrics.views ? `${compactNum(cur.metrics.views, lang)} ${m.views}` : null)}
          </span>
        </div>
        <span className={s.tagDelta} data-down={(cur.growth ?? 0) < 0 || undefined}>
          {cur.growth === null ? RADAR[lang].isNew : pctLabel(cur.growth, lang)}
        </span>
      </div>
    </section>
  )
}

/* Top 5 du jour (à la place du « Top 10 des posts ») : créateurs et freelances, par interactions. */
function Top5({ top, topLoading, period, onPeriod, data, lang, country, onShare, onShared, onPlay, focus }: BoardProps) {
  const b = BOARD[lang].top
  const t = RADAR[lang].top
  const periods = (data.top?.availablePeriods ?? []).filter((x) => x !== 'day')
  const entries = top?.entries.slice(0, 5) ?? []
  return (
    <section id='top5' aria-labelledby='top' className={s.cardLg} aria-busy={topLoading || undefined}>
      <div className={s.between}>
        <h2 id='top' className={s.h2s}>
          {t.titles[period]}
        </h2>
        <span className={s.sub}>{b.when[period]}</span>
      </div>
      {periods.length > 0 ? (
        <div role='group' aria-label={t.periodLabel} className={s.pillGroup}>
          {(['day', ...periods] as TopPeriod[]).map((x) => (
            <button key={x} type='button' className={s.pillBtn} aria-pressed={period === x} onClick={() => onPeriod(x)}>
              {t.periods[x]}
            </button>
          ))}
        </div>
      ) : null}
      {entries.length === 0 ? (
        <p className={s.sub}>{t.empty}</p>
      ) : (
        <ol className={s.topList}>
          {entries.map((e, i) => {
            const handle = `@${e.handle.replace(/^@/, '')}`
            const target: EmbedTarget = { id: e.id, platform: e.platform, url: e.url, label: e.caption || handle, thumbnail: e.thumbnail }
            return (
              <li key={e.id} id={`top-${e.rank}`} className={s.topRow} data-focus={focus.top === e.rank || undefined}>
                <span className={s.rankBadge} data-top={i < 3 || undefined}>
                  {e.rank}
                </span>
                <Thumb item={target} onPlay={onPlay} label={`${t.view} — ${handle}`} />
                <div className={s.topText}>
                  <span className={s.topCaption}>{e.caption || handle}</span>
                  <span className={s.sub}>
                    {handle} · {PLATFORM_NAMES[e.platform]} <MovementChip movement={e.movement} lang={lang} />
                  </span>
                </div>
                <span className={s.topVal} title={`${fmt(e.likes, lang)} ${t.metrics.likes} · ${fmt(e.comments, lang)} ${t.metrics.comments} · ${fmt(e.shares, lang)} ${t.metrics.shares}`}>
                  {compactNum(e.interactions, lang)}
                </span>
                <span className={s.topActions}>
                  <button type='button' className={s.linkBtn} onClick={() => onPlay(target)}>
                    {b.see}
                  </button>
                  <button type='button' className={s.miniBtn} aria-label={t.shareLabel(handle)} onClick={() => onShare(topRequest(e, period, country, data.day, lang, false))}>
                    <ShareGlyph />
                  </button>
                  {period === 'day' ? (
                    <button type='button' className={s.miniBtn} data-badge aria-label={t.badgeLabel(handle)} onClick={() => onShare(topRequest(e, period, country, data.day, lang, true))}>
                      <svg aria-hidden width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
                        <circle cx='12' cy='9' r='6' />
                        <path d='m8.5 14-1.5 7 5-3 5 3-1.5-7' />
                      </svg>
                    </button>
                  ) : null}
                </span>
              </li>
            )
          })}
        </ol>
      )}
      <span className={s.sub}>{b.foot}</span>
      {entries.length > 0 && period === 'day' ? <span className={s.sub}>{t.badgeHint}</span> : null}
      <BriefShare data={data} lang={lang} onShared={onShared} />
    </section>
  )
}

/* Ça monte : hashtags, sons (à écouter) et vidéos, par évolution depuis la veille. */
function Rising({ rising, media, lang, player, onPlay }: BoardProps) {
  const b = BOARD[lang].up
  const [filter, setFilter] = useState<'all' | 'hashtag' | 'sound' | 'video'>('all')
  const [all, setAll] = useState(false)
  const rows = [...rising, ...media]
    .filter((i) => filter === 'all' || (filter === 'video' ? i.type === 'video' || i.type === 'post' : i.type === filter))
    .sort((a, c) => (c.growth ?? -Infinity) - (a.growth ?? -Infinity) || a.rank - c.rank)
  const shown = rows.slice(0, all ? 15 : 5)
  const kinds = (['hashtag', 'sound', 'video'] as const).filter((k) => [...rising, ...media].some((i) => (k === 'video' ? i.type === 'video' || i.type === 'post' : i.type === k)))
  return (
    <section id='ca-monte' aria-labelledby='up' className={s.cardLg}>
      <div className={s.betweenWrap}>
        <h2 id='up' className={s.h2s}>
          {b.title}
        </h2>
        <div className={s.upTools}>
          {kinds.length > 1 ? (
            <div role='group' aria-label={b.filter} className={s.pillGroup}>
              <button type='button' className={s.pillBtn} aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
                {b.any}
              </button>
              {kinds.map((k) => (
                <button key={k} type='button' className={s.pillBtn} aria-pressed={filter === k} onClick={() => setFilter(k)}>
                  {k === 'hashtag' ? b.tags : k === 'sound' ? b.sounds : b.videos}
                </button>
              ))}
            </div>
          ) : null}
          {rows.length > 5 ? (
            <button type='button' className={s.linkBtn} aria-expanded={all} onClick={() => setAll((x) => !x)}>
              {all ? b.less : b.all}
            </button>
          ) : null}
        </div>
      </div>
      <div className={s.tableWrap}>
        <table className={s.table}>
          <thead>
            <tr>
              {b.cols.map((c, i) => (
                <th key={c} scope='col' style={{ width: ['6%', '44%', '18%', '14%', '18%'][i] }}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((i, n) => (
              <tr key={i.id}>
                <td className={s.muted}>{n + 1}</td>
                <th scope='row'>
                  <span className={s.subject}>
                    {i.type === 'sound' ? <SoundButton item={i} player={player} lang={lang} /> : null}
                    {i.type === 'video' || i.type === 'post' ? (
                      <button type='button' className={s.subjectBtn} onClick={() => onPlay(embedOf(i))}>
                        ▶ {i.label}
                      </button>
                    ) : i.url && safeUrl(i.url) ? (
                      <a href={safeUrl(i.url) as string} target='_blank' rel='noopener noreferrer nofollow'>
                        {i.type === 'sound' ? `♪ ${i.label}` : i.label}
                      </a>
                    ) : (
                      <span>{i.type === 'sound' ? `♪ ${i.label}` : i.label}</span>
                    )}
                  </span>
                </th>
                <td>{PLATFORM_NAMES[i.platform]}</td>
                <td className={s.growthCell} data-down={(i.growth ?? 0) < 0 || undefined}>
                  {i.growth === null ? RADAR[lang].isNew : pctLabel(i.growth, lang)}
                </td>
                <td>
                  <span className={s.stageChip} style={{ background: STAGE_STYLE[i.stage].bg, color: STAGE_STYLE[i.stage].fg }}>
                    {RADAR[lang].stage[i.stage]}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/**
 * Carrousel compact des longues listes : piste sans barre de défilement visible,
 * flèches précédent / suivant, clavier (← → Début Fin) sur la piste.
 */
function Carousel({ id, title, lang, children }: { id: string; title: string; lang: Lang; children: ReactNode }) {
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
    if (el) el.scrollBy({ left: dir * Math.max(200, el.clientWidth * 0.85), behavior: reducedMotion() ? 'auto' : 'smooth' })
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
  const arrows = (
    <div className={s.arrows}>
      <button type='button' aria-controls={`${id}-track`} aria-label={`${t.prev} — ${title}`} disabled={edge.start} onClick={() => go(-1)}>
        <svg aria-hidden width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
          <path d='m15 6-6 6 6 6' />
        </svg>
      </button>
      <button type='button' aria-controls={`${id}-track`} aria-label={`${t.next} — ${title}`} disabled={edge.end} onClick={() => go(1)}>
        <svg aria-hidden width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
          <path d='m9 6 6 6-6 6' />
        </svg>
      </button>
    </div>
  )
  return (
    <>
      <div className={s.between}>
        <h2 id={id} className={s.h2xs}>
          {title}
        </h2>
        {edge.start && edge.end ? null : arrows}
      </div>
      <ul id={`${id}-track`} ref={track} className={s.slides} tabIndex={0} aria-roledescription='carousel' aria-label={`${title} — ${t.hint}`} onKeyDown={onKey}>
        {children}
      </ul>
    </>
  )
}

/** Barre des pays : défilement horizontal avec flèches ; le pays choisi reste visible. */
function CountryBar({ order, country, lang, onPick }: { order: readonly RadarCountry[]; country: RadarCountry; lang: Lang; onPick: (c: RadarCountry) => void }) {
  const t = RADAR[lang]
  const track = useRef<HTMLDivElement>(null)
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
  }, [update, order])
  useEffect(() => {
    const el = track.current
    const btn = el?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')
    if (!el || !btn) return
    const left = btn.offsetLeft - el.offsetLeft
    if (left < el.scrollLeft || left + btn.offsetWidth > el.scrollLeft + el.clientWidth) el.scrollTo({ left: Math.max(0, left - 40), behavior: reducedMotion() ? 'auto' : 'smooth' })
  }, [country, order])
  const go = (dir: 1 | -1) => {
    const el = track.current
    if (el) el.scrollBy({ left: dir * Math.max(200, el.clientWidth * 0.7), behavior: reducedMotion() ? 'auto' : 'smooth' })
  }
  return (
    <div className={s.countryRow}>
      <div ref={track} id='radar-countries' className={s.countries} role='group' aria-label={t.countries.label}>
        {order.map((code) => (
          <button key={code} type='button' aria-pressed={country === code} onClick={() => onPick(code)}>
            <span className={s.code} aria-hidden>
              {code}
            </span>
            {countryName(code, lang)}
          </button>
        ))}
      </div>
      {edge.start && edge.end ? null : (
        <div className={s.arrows}>
          <button type='button' aria-controls='radar-countries' aria-label={`${t.rail.prev} — ${t.countries.label}`} disabled={edge.start} onClick={() => go(-1)}>
            <svg aria-hidden width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
              <path d='m15 6-6 6 6 6' />
            </svg>
          </button>
          <button type='button' aria-controls='radar-countries' aria-label={`${t.rail.next} — ${t.countries.label}`} disabled={edge.end} onClick={() => go(1)}>
            <svg aria-hidden width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
              <path d='m9 6 6 6-6 6' />
            </svg>
          </button>
        </div>
      )}
    </div>
  )
}

/** Squelette de chargement : le même plan que la page (Idée du jour, vidéos, chiffres, trois colonnes). */
function RadarSkeleton() {
  const lines = (n: number) => Array.from({ length: n }, (_, i) => <i key={i} className={s.skLine} style={{ width: `${92 - i * 14}%` }} />)
  return (
    <div className={s.skeleton} aria-hidden>
      <div className={s.skRow}>
        <div className={`${s.skCard} ${s.skIdea}`}>
          <i className={s.skPill} />
          <i className={s.skTitle} />
          {lines(3)}
          <div className={s.skInline}>
            <i className={s.skBtn} />
            <i className={s.skBtn} />
          </div>
        </div>
        <div className={s.skCard}>
          <i className={s.skTitle} style={{ width: '55%' }} />
          {lines(2)}
          <i className={s.skBlock} />
        </div>
      </div>
      <div className={s.skCard}>
        <i className={s.skTitle} style={{ width: '30%' }} />
        <div className={s.skVideos}>
          {Array.from({ length: 6 }, (_, i) => (
            <i key={i} className={s.skVideo} />
          ))}
        </div>
      </div>
      <div className={s.skKpis}>
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className={s.skCard}>
            {lines(1)}
            <i className={s.skTitle} style={{ width: '30%' }} />
          </div>
        ))}
      </div>
      <div className={s.skKpis}>
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className={s.skCard}>
            <i className={s.skTitle} style={{ width: '50%' }} />
            {lines(4)}
          </div>
        ))}
      </div>
    </div>
  )
}

/* Vidéos du jour : les TikTok, Reels et Shorts du relevé, en grandes cartes verticales lisibles sur la page. */
function Videos({ media, lang, onPlay }: BoardProps) {
  const b = BOARD[lang].videos
  const m = RADAR[lang].metrics
  const list = [...media].sort((a, c) => (c.metrics.views ?? c.metrics.likes ?? 0) - (a.metrics.views ?? a.metrics.likes ?? 0)).slice(0, 12)
  return (
    <section id='videos' aria-labelledby='videos-title' className={s.cardLg}>
      <p className={s.sub}>{b.lead}</p>
      <Carousel id='videos-title' title={b.title} lang={lang}>
        {list.map((v) => {
          const who = handleOf(v.handle) ?? PLATFORM_NAMES[v.platform]
          const url = safeUrl(v.thumbnail)
          const metric = v.metrics.views ? `${compactNum(v.metrics.views, lang)} ${m.views}` : v.metrics.likes ? `${compactNum(v.metrics.likes, lang)} ${m.likes}` : null
          return (
            <li key={v.id} className={s.videoSlide}>
              <button type='button' className={s.videoCard} aria-label={`${b.play} — ${who}`} onClick={() => onPlay(embedOf(v))}>
                <span className={s.videoThumb} data-p={v.platform}>
                  {url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={url} alt='' loading='lazy' decoding='async' referrerPolicy='no-referrer' onError={(e) => (e.currentTarget.style.display = 'none')} />
                  ) : null}
                  <span className={s.videoPlatform}>
                    <PlatformIcon platform={v.platform} size={14} />
                    {PLATFORM_NAMES[v.platform]}
                  </span>
                  <span className={s.videoPlay} aria-hidden>
                    ▶
                  </span>
                  {metric ? <span className={s.videoMetric}>{metric}</span> : null}
                </span>
                <span className={s.videoCaption}>{v.label}</span>
                <span className={s.sub}>{who}</span>
              </button>
            </li>
          )
        })}
      </Carousel>
    </section>
  )
}

/* Creator Radar : les créateurs du jour (pages de marques écartées par l'API), en carrousel. */
function Creators({ data, lang }: BoardProps) {
  const b = BOARD[lang].creators
  const list = [...data.creators].sort((a, c) => (c.growth ?? -Infinity) - (a.growth ?? -Infinity) || a.rank - c.rank).slice(0, 10)
  return (
    <section id='createurs' aria-labelledby='creators' className={s.cardLg}>
      <Carousel id='creators' title={b.title} lang={lang}>
        {list.map((c) => {
          const handle = handleOf(c.handle ?? c.label) ?? c.label
          const link = safeUrl(c.url)
          const inner = (
            <>
              <Avatar handle={handle} src={c.avatar ?? c.thumbnail} size={44} />
              <div className={s.creatorText}>
                <b>{handle}</b>
                <span className={s.sub}>
                  {PLATFORM_NAMES[c.platform]}
                  {c.metrics.followers ? ` · ${compactNum(c.metrics.followers, lang)} ${b.followers}` : ''}
                </span>
              </div>
              <span className={s.creatorGrowth}>{c.growth === null ? RADAR[lang].isNew : pctLabel(c.growth, lang)}</span>
            </>
          )
          return (
            <li key={c.id}>
              {link ? (
                <a href={link} target='_blank' rel='noopener noreferrer nofollow' className={s.creatorCard}>
                  {inner}
                </a>
              ) : (
                <div className={s.creatorCard}>{inner}</div>
              )}
            </li>
          )
        })}
      </Carousel>
    </section>
  )
}

/* Le chiffre à citer : l'engagement médian des vidéos TikTok du relevé. */
function Bench({ bench, lang, country }: BoardProps & { bench: NonNullable<BoardProps['bench']> }) {
  const b = BOARD[lang].bench
  const [copied, setCopied] = useState(false)
  const pct = (x: number) => new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-US', { style: 'percent', maximumFractionDigits: 1 }).format(x)
  const text = b.text(bench.n, countryIn(country, lang), bench.instagram !== null ? pct(bench.instagram) : null)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${pct(bench.tiktok)} : ${text}\n${b.source} — ${radarShareUrl(lang, country, 'copy')}`)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }
  return (
    <section id='chiffre' aria-labelledby='bench' className={s.cardLg}>
      <h2 id='bench' className={s.h2xs}>
        {b.title}
      </h2>
      <span className={s.benchNum}>{pct(bench.tiktok)}</span>
      <p className={s.benchText}>{text}</p>
      <button type='button' className={`${ui.btn} ${ui.btnLine} ${s.btnXs} ${s.start}`} onClick={copy}>
        {copied ? b.copied : b.copy}
      </button>
    </section>
  )
}
