'use client'

import dynamic from 'next/dynamic'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { LANGS, LINKS, type Lang } from '@/lib/copy'
import {
  COUNTRY_NAMES, COUNTRY_TZ, PLATFORM_NAMES, RADAR, RADAR_API, RADAR_COUNTRIES, RADAR_DEFAULT, RADAR_PATH, isRadarCountry, radarShareUrl,
  trendAnchor, type Movement, type Platform, type RadarCountry, type RadarData, type RadarItem, type RadarTrend, type Stage, type TopData,
  type TopEntry, type TopPeriod, type RadarIndustry,
} from '@/lib/radar'
import {
  BOARD, compactNum, daysBetween, fmt, formatWord, hourSlot, hourly, initials, interactionsOf, localHour, newSinceVisit, pctLabel, shortDay,
} from '@/lib/radar-board'
import type { ShareRequest } from './RadarShare'
import type { EmbedTarget } from './RadarEmbed'
import { Dock } from './Chrome'
import shareCss from './RadarShare.module.css'
import ui from './ui.module.css'
import s from './Radar.module.css'

/*
 * LA PAGE PUBLIQUE DU RADAR, mise en page de la maquette d'Abdou reprise
 * telle quelle (rail d'actions, carte pays, sections 1 à 5, palette et polices
 * de la maquette). Toutes les valeurs viennent de l'API : un élément de la
 * maquette sans donnée réelle est caché, jamais inventé.
 */

const APP = 'https://work.stacbase.com'
/** « Suivre ma marque » : inscription (ou connexion), puis le Radar de l'app, formulaire marque d'abord. */
const FOLLOW_URL = `${APP}/auth/signup?next=${encodeURIComponent('/marketing/radar?suivre=marque')}`
/** La veille dans l'app (connexion demandée si besoin). */
const WATCH_URL = `${APP}/marketing/radar`
/** Dernier secteur ouvert, pour l'étiquette « Votre dernier secteur consulté ». */
const LAST_SECTOR_KEY = 'stacbase.radar.lastSector'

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

/** « il y a 3 h » (pour « Live · mis à jour il y a … »). */
function since(iso: string, now: number, lang: Lang): string {
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000))
  if (lang === 'fr') return mins < 60 ? `il y a ${mins} min` : mins < 1440 ? `il y a ${Math.round(mins / 60)} h` : `il y a ${Math.round(mins / 1440)} j`
  return mins < 60 ? `${mins} min ago` : mins < 1440 ? `${Math.round(mins / 60)} h ago` : `${Math.round(mins / 1440)} d ago`
}

/** Une adresse sûre (http/https seulement) pour un lien ou une vignette venus de l'API. */
const safeUrl = (u: string | null | undefined): string | null => (u && /^https?:\/\//i.test(u) ? u : null)
const handleOf = (h: string | null | undefined) => (h ? `@${h.replace(/^@/, '')}` : null)

const dayLabel = (day: string | undefined, lang: Lang) =>
  new Date(`${day ?? new Date().toISOString().slice(0, 10)}T12:00:00Z`).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' })

/** Lit la réponse JSON ; certaines légendes arrivent avec des émojis échappés en texte (« \\ud83d\\udcf1 ») : on les rétablit. */
async function readJson(res: Response): Promise<unknown> {
  const fix = (v: string) => (v.includes('\\u') ? v.replace(/\\u([0-9a-fA-F]{4})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16))) : v)
  return JSON.parse(await res.text(), (_k, v: unknown) => (typeof v === 'string' ? fix(v) : v))
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Copie dans le presse-papiers avec un état « copié » de 2 s. */
function useCopy(): [boolean, (text: string, after?: () => void) => Promise<void>] {
  const [copied, setCopied] = useState(false)
  const copy = useCallback(async (text: string, after?: () => void) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
      after?.()
    } catch {
      setCopied(false)
    }
  }, [])
  return [copied, copy]
}

/* ─── Palette de la maquette ─── */

/** Avatars (fond, texte), stables pour un même pseudo. */
const AVC: Array<[string, string]> = [['#EDE7FE', '#5B2BE0'], ['#17112A', '#FFFFFF'], ['#F2ECE6', '#3B3548'], ['#E4DCFB', '#3E1BA8'], ['#E3F5EA', '#17703F'], ['#C4B5FD', '#1A1523']]
function avatarPair(seed: string): [string, string] {
  let h = 0
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return AVC[h % AVC.length]
}
/** Stade d'un sujet (« Ça monte »). */
const STAGE: Record<Stage, { fg: string; bg: string }> = {
  accelerating: { fg: '#5B2BE0', bg: '#EDE7FE' },
  emerging: { fg: '#3B3548', bg: '#F2ECE6' },
  peak: { fg: '#FFFFFF', bg: '#3E1BA8' },
  declining: { fg: '#5E5870', bg: '#F2EFF5' },
}
/** Lignes de la courbe : couleur du trait, couleur de l'étiquette. */
const CURVE_COLORS = [['#5B2BE0', '#5B2BE0'], ['#A78BFA', '#7C3AED'], ['#1A1523', '#3B3548']] as const
/** Nuage de hashtags : taille et couleur selon le rang. */
const CSZ = [40, 34, 30, 28, 26, 24, 22, 20, 19, 18, 17, 16]
const CCL = ['#5B2BE0', '#1A1523', '#7C3AED', '#3E1BA8', '#5E5870', '#5B2BE0', '#3B3548', '#7C3AED', '#3E1BA8', '#1A1523', '#5E5870', '#5B2BE0']

/* ─── Icônes ─── */

const ShareGlyph = ({ color = 'currentColor', size = 20 }: { color?: string; size?: number }) => (
  <svg width={size} height={size} viewBox='0 0 24 24' fill='none' stroke={color} strokeWidth='2' aria-hidden>
    <path d='M4 12v7h16v-7M12 3v12M7 8l5-5 5 5' />
  </svg>
)

/** Avatar : la photo publique si elle se charge, sinon les initiales sur une couleur de la palette. */
function Avatar({ handle, src, size = 30 }: { handle: string; src?: string | null; size?: number }) {
  const [bg, fg] = avatarPair(handle)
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

/** Vignette réelle d'une publication (image de l'API) ; sans image ou si elle ne se charge pas, un fond « nuit » neutre. */
function Thumb({ src, className }: { src?: string | null; className?: string }) {
  const [broken, setBroken] = useState(false)
  const url = safeUrl(src)
  return (
    <span className={`${s.thumb} ${className ?? ''}`} data-empty={!url || broken || undefined} aria-hidden>
      {url && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt='' loading='lazy' referrerPolicy='no-referrer' onError={() => setBroken(true)} />
      ) : null}
    </span>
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
      <a href={FOLLOW_URL}>{t.cta.follow}</a>
      <button type='button' onClick={onClose} aria-label={t.toast.close}>
        <svg aria-hidden width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
          <path d='M6 6l12 12M18 6 6 18' />
        </svg>
      </button>
    </div>
  )
}

/** Mouvement d'une ligne du Top 5 depuis la veille (↑ 2, ↓ 1, =, nouveau). */
function MovementMark({ movement, lang }: { movement: Movement | null; lang: Lang }) {
  const t = RADAR[lang].top
  if (!movement) return null
  if (movement.kind === 'new') return <span className={s.tpMove} data-dir='new'>{t.isNew}</span>
  if (movement.kind === 'same') return <span className={s.tpMove} data-dir='same' title={t.same}>=</span>
  const up = movement.kind === 'up'
  return (
    <span className={s.tpMove} data-dir={movement.kind} title={`${up ? t.up : t.down} ${movement.by}`}>
      {up ? '↑' : '↓'} {movement.by}
    </span>
  )
}

/* ─── Hero : radar animé et bandeau ─── */

// Positions, couleurs et étiquettes des points de la maquette.
const BLIPS = [
  { cx: 212, cy: 78, r: 5, color: '#C4B5FD', tx: 222, ty: 74, fill: '#fff', delay: '0s', ping: true },
  { cx: 96, cy: 112, r: 4, color: '#8B5CF6', tx: 40, ty: 100, fill: '#CFC6E6', delay: '.7s', ping: true },
  { cx: 196, cy: 204, r: 5, color: '#A78BFA', tx: 150, ty: 246, fill: '#fff', delay: '1.3s', ping: true },
  { cx: 84, cy: 206, r: 4, color: '#8B5CF6', tx: 20, ty: 196, fill: '#CFC6E6', delay: '0s', ping: false },
] as const

function RadarScope({ labels, label }: { labels: string[]; label: string }) {
  // Le premier point est près du bord droit : étiquette plus courte.
  const clip = (x: string, n: number) => (x.length > n ? `${x.slice(0, n - 1)}…` : x)
  return (
    <svg viewBox='0 0 300 300' className={s.scope} role='img' aria-label={labels.length ? `${label} : ${labels.join(', ')}` : label}>
      <circle cx='150' cy='150' r='140' fill='#211838' stroke='#3A2D5C' />
      <circle cx='150' cy='150' r='100' fill='none' stroke='#3A2D5C' />
      <circle cx='150' cy='150' r='60' fill='none' stroke='#3A2D5C' />
      <circle cx='150' cy='150' r='20' fill='none' stroke='#3A2D5C' />
      <path d='M150 10V290M10 150H290' stroke='#2E2348' />
      <g className={s.sweep}>
        <path d='M150 150 L150 10 A140 140 0 0 1 249 51 Z' fill='#A78BFA' opacity='.18' />
        <path d='M150 150 L150 10' stroke='#A78BFA' strokeWidth='2' />
      </g>
      {labels.slice(0, 4).map((text, i) => {
        const b = BLIPS[i]
        return (
          <g key={`${i}-${text}`}>
            {b.ping ? <circle className={s.ping} cx={b.cx} cy={b.cy} r={b.r + 1} fill={b.color} style={{ animationDelay: b.delay }} /> : null}
            <circle cx={b.cx} cy={b.cy} r={b.r} fill={b.color} />
            <text x={b.tx} y={b.ty} fill={b.fill} fontSize='11' className={s.svgText}>
              {clip(text, i === 0 ? 12 : 18)}
            </text>
          </g>
        )
      })}
      <circle cx='150' cy='150' r='4' fill='#fff' />
    </svg>
  )
}

function Marquee({ items, lang }: { items: Array<{ id: string; label: string; growth: number | null; stage: Stage }>; lang: Lang }) {
  if (items.length < 3) return null
  const color = (i: { growth: number | null; stage: Stage }) => (i.growth !== null && i.growth < 0 ? '#A79FBF' : i.stage === 'peak' ? '#C4B5FD' : '#6EE7A0')
  return (
    <div className={s.marquee}>
      <div className={s.mq} aria-hidden>
        {[0, 1].map((copy) =>
          items.map((i) => (
            <span key={`${copy}-${i.id}`} className={s.mqItem}>
              {i.label} <b style={{ color: color(i) }}>{i.growth === null ? BOARD[lang].isNew : pctLabel(i.growth, lang)}</b>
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
  const mk = b.mock
  const [country, setCountry] = useState<RadarCountry>(RADAR_DEFAULT)
  const loadedCountry = useRef<string | null>(null)
  // Secteur filtré (null : tous) et la liste des secteurs, gardée pendant le rechargement.
  const [industry, setIndustry] = useState<string | null>(null)
  const [industries, setIndustries] = useState<RadarIndustry[]>([])
  const [lastSector, setLastSector] = useState<string | null>(null)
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
  // Le bouton « Rechercher » du rail ouvre le menu des pays.
  const [menuSignal, setMenuSignal] = useState(0)
  // Ordre des pays tiré au hasard à chaque visite (après le rendu, pour garder la page statique identique).
  const [order, setOrder] = useState<readonly RadarCountry[]>(RADAR_COUNTRIES)
  // Les pays proposés sont ceux que l'API lit (RADAR_PUBLIC_COUNTRIES) ; sinon la liste par défaut.
  const [apiCountries, setApiCountries] = useState<RadarCountry[] | null>(null)
  useEffect(() => {
    const list: RadarCountry[] = [...(apiCountries ?? RADAR_COUNTRIES)]
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[list[i], list[j]] = [list[j], list[i]]
    }
    setOrder(list)
  }, [apiCountries])
  const deepLink = useRef<{ country: string | null; top: number | null; trend: string | null } | null>(null)
  const player = useSoundPlayer()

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
    try {
      setLastSector(window.localStorage.getItem(LAST_SECTOR_KEY))
    } catch {
      /* stockage refusé */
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
    // Changement d'industrie dans le même pays : on garde la page affichée pendant le chargement
    // (sinon elle se vide et la fenêtre tombe sur le pied de page).
    const sameCountry = loadedCountry.current === country
    loadedCountry.current = country
    if (!sameCountry) {
      setStatus('loading')
      setData(null)
    }
    setHeroPeriod('live')
    setPeriodTop(null)
    setNewCount(null)
    fetch(`${RADAR_API}?country=${encodeURIComponent(country)}${industry ? `&industry=${encodeURIComponent(industry)}` : ''}`, { signal: controller.signal, headers: { Accept: 'application/json' } })
      .then(async (res) => {
        if (res.status === 404) return setStatus('empty')
        if (!res.ok) return setStatus('error')
        const body = await readJson(res)
        const value = (body && typeof body === 'object' && 'data' in body ? body.data : body) as RadarData | null
        if (!value || !Array.isArray(value.trends)) return setStatus('empty')
        const clean = cleanData(value)
        const nothing = !clean.top?.entries.length && !clean.trends.length && !clean.hashtags.length && !clean.sounds.length && !clean.videos.length && !clean.posts.length && !clean.creators.length
        setData(clean)
        const known = clean.countries.filter(isRadarCountry)
        if (known.length) setApiCountries((prev) => (prev && prev.join() === known.join() ? prev : known))
        if (Array.isArray(value.industries)) setIndustries(value.industries.filter((x) => x && typeof x.key === 'string'))
        setStatus(nothing ? 'empty' : 'ready')
        if (!nothing) setNewCount(newSinceVisit(country, [...clean.hashtags, ...clean.sounds, ...clean.videos, ...clean.posts, ...clean.creators].map((i) => i.id)))
      })
      .catch((err: unknown) => {
        if ((err as Error)?.name !== 'AbortError') setStatus('error')
      })
    return () => controller.abort()
  }, [country, attempt, industry])

  // Semaine / mois : seul le classement est relu (l'API le calcule depuis les classements du jour gardés).
  useEffect(() => {
    if (period === 'day') return
    const controller = new AbortController()
    const key = `${country}:${period}`
    fetch(`${RADAR_API}?country=${encodeURIComponent(country)}&period=${period}${industry ? `&industry=${encodeURIComponent(industry)}` : ''}`, { signal: controller.signal, headers: { Accept: 'application/json' } })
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
  }, [country, period, industry])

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

  const pickSector = useCallback((key: string | null) => {
    setIndustry(key)
    if (key) {
      setLastSector(key)
      try {
        window.localStorage.setItem(LAST_SECTOR_KEY, key)
      } catch {
        /* stockage refusé */
      }
    }
    window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' })
  }, [])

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
    return [...data.hashtags, ...data.sounds].sort((a, c) => (c.growth ?? -Infinity) - (a.growth ?? -Infinity) || a.rank - c.rank)
  }, [data])

  const blipLabels = useMemo(() => {
    const fromItems = rising.filter((i) => i.growth !== null && i.growth > 0).map((i) => i.label)
    const fromTrends = trends.map((tr) => tr[lang].title)
    return Array.from(new Set([...fromItems, ...fromTrends, ...rising.map((i) => i.label)])).slice(0, 4)
  }, [rising, trends, lang])

  const ticker = useMemo(() => rising.slice(0, 12).map((i) => ({ id: i.id, label: i.type === 'sound' ? `♪ ${i.label}` : i.label, growth: i.growth, stage: i.stage })), [rising])

  const hours = useMemo(() => {
    const posts = [
      ...media.map((m) => ({ id: m.id, publishedAt: m.publishedAt, interactions: interactionsOf(m) })),
      ...(data?.top?.entries ?? []).map((e) => ({ id: e.id, publishedAt: e.publishedAt, interactions: e.interactions })),
    ]
    const seen = new Set<string>()
    return hourly(posts.filter((p) => !seen.has(p.id) && !!seen.add(p.id)), tz)
  }, [media, data, tz])

  const curveLines = useMemo(() => {
    const series = data?.series
    if (!series) return []
    const last = series.days.length - 1
    return [...series.lines].sort((a, c) => c.values[last] - a.values[last]).slice(0, 3)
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

  const ready = status === 'ready' && !!data
  const industryName = industry ? industries.find((x) => x.key === industry)?.label[lang] ?? null : null

  // Résumé de la carte pays : hashtag qui monte, format qui marche, meilleure heure.
  const summary = useMemo(() => {
    const out: Array<[string, string]> = []
    if (!data || !ready) return out
    const tag = [...data.hashtags].sort((a, c) => (c.growth ?? -1) - (a.growth ?? -1))[0]
    if (tag) out.push([b.summary.tag, tag.label])
    const word = idea ? formatWord(idea[lang].format, lang) ?? b.summary.shortVideo : null
    if (word) out.push([b.summary.format, word])
    if (hours) out.push([b.summary.hour, hourSlot(hours.best, lang)])
    return out
  }, [data, ready, idea, hours, lang, b])

  const brand = 'stacbase'
  // Même seuil que le menu flottant (Dock) : quand il descend, la carte pays et le rail se rangent dessous.
  const [docked, setDocked] = useState(false)
  useEffect(() => {
    const onScroll = () => setDocked(window.scrollY > window.innerHeight * 0.85)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return (
    <div id='top' className={`${ui.theme} ${s.radar}`} data-docked={docked || undefined}>
      <Dock
        brand={brand}
        navLabel={t.navLabel}
        links={t.nav}
        menu={t.menu}
        cta={
          <a href={FOLLOW_URL} className={`${ui.btn} ${ui.btnPop} ${ui.btnSm}`}>
            {t.cta.follow}
          </a>
        }
      />
      <div className={s.page}>
        <Rail
          lang={lang}
          data={data}
          country={country}
          alerts={!!newCount}
          onSearch={() => setMenuSignal((n) => n + 1)}
          onShared={shared}
        />

        <main className={s.main}>
          <section aria-label={t.countries.label} className={s.filterCard}>
            <div className={s.filterRow}>
              <span className={s.filterLabel} id='country-label'>
                {mk.country}
              </span>
              <CountryMenu order={order} country={country} lang={lang} onPick={setCountry} openSignal={menuSignal} />
              {industry ? (
                <span className={s.sectorChip}>
                  {mk.sector} {industryName ?? industry}
                  <button type='button' onClick={() => pickSector(null)} aria-label={mk.clearSectorLabel}>
                    {mk.clearSector}
                  </button>
                </span>
              ) : null}
              {summary.length ? (
                <div className={s.summary}>
                  {summary.map(([label, value]) => (
                    <span key={label} className={s.summaryChip}>
                      <span>{label}</span>
                      <b>{value}</b>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </section>

          <SectionHead n={1} title={mk.sections.works[0]} lead={mk.sections.works[1]} />
          <section className={s.hero} aria-labelledby='radar-title'>
            <div className={s.heroBody}>
              <div className={s.heroText}>
                <div className={s.heroChips}>
                  <span className={s.liveChip}>
                    <span className={s.liveDot} />
                    {status === 'loading' ? t.loading : data?.updatedAt ? `${b.live} ${since(data.updatedAt, now, lang)}` : data?.day ? `${t.updatedNever} ${dayLabel(data.day, lang)}` : countryName(country, lang)}
                  </span>
                  {newCount ? <span className={s.newChip}>{b.newSince(newCount)}</span> : null}
                </div>
                <h1 id='radar-title' className={s.h1}>
                  {mk.heroTitle[0]}
                  <br />
                  {mk.heroTitle[1]}
                </h1>
                <p className={s.heroSub}>{mk.heroSub(countryIn(country, lang), industryName)}</p>
                <div role='group' aria-label={b.periodLabel} className={s.periods}>
                  {(['live', 'd1', 'd7', 'd30'] as HeroPeriod[]).map((p) => {
                    const ok = HERO_TO_TOP[p] === 'day' || available.includes(HERO_TO_TOP[p])
                    return (
                      <button key={p} type='button' className={s.dp} aria-pressed={heroPeriod === p} disabled={!ok} title={ok ? undefined : b.periodSoon} onClick={() => setHeroPeriod(p)}>
                        {b.periods[p]}
                      </button>
                    )
                  })}
                </div>
              </div>
              <div className={s.scopeWrap}>
                <RadarScope labels={ready ? blipLabels : []} label={b.radarLabel} />
              </div>
            </div>
            {ready ? <Marquee items={ticker} lang={lang} /> : null}
          </section>

          {status === 'loading' ? <RadarSkeleton /> : null}

          {status === 'empty' || status === 'error' ? (
            <section className={s.waitBox} aria-labelledby='empty-title'>
              <h2 id='empty-title' className={s.waitTitle}>
                {t.empty.title}
              </h2>
              <p>{status === 'error' ? t.empty.error : t.empty.body}</p>
              {status === 'error' ? (
                <button type='button' className={s.btnInk} onClick={() => setAttempt((n) => n + 1)}>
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
              curveLines={curveLines}
              top={top}
              topLoading={topLoading}
              period={period}
              focus={focus}
              player={player}
              onPlay={play}
              onShare={openShare}
              onShared={shared}
              trendRequest={trendRequest}
              industry={industry}
              industryName={industryName}
              industries={industries}
              lastSector={lastSector}
              onSector={pickSector}
            />
          ) : null}

          {/* ── Appel à l'action ─────────────────────────────────────────── */}
          <section className={s.cta} aria-labelledby='radar-cta'>
            <div className={s.ctaText}>
              <h2 id='radar-cta'>{t.cta.title}</h2>
              <p>{t.cta.lead}</p>
            </div>
            <div className={s.ctaBtns}>
              <a href={FOLLOW_URL} className={`${ui.btn} ${ui.btnPop}`}>
                {t.cta.follow}
              </a>
              <a href={APP} className={s.btnGhostDark}>
                {t.cta.discover}
              </a>
            </div>
          </section>

          <footer className={s.footer}>
            <a href='/' className={s.footBrand}>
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
            <span className={s.langs}>
              <a href={LINKS.instagram} target='_blank' rel='noreferrer'>
                Instagram
              </a>
              <a href={LINKS.facebook} target='_blank' rel='noreferrer'>
                Facebook
              </a>
              <a href={LINKS.tiktok} target='_blank' rel='noreferrer'>
                TikTok
              </a>
            </span>
            <span className={s.footNote}>© {new Date().getFullYear()} Stacbase</span>
          </footer>
        </main>
      </div>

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
    </div>
  )
}

/** La réponse de l'API, avec des listes toujours présentes. */
function cleanData(value: RadarData): RadarData {
  const list = (key: keyof RadarData) => (Array.isArray(value[key]) ? (value[key] as RadarItem[]) : [])
  return {
    ...value,
    countries: Array.isArray(value.countries) ? value.countries : [],
    hashtags: list('hashtags'), sounds: list('sounds'), videos: list('videos'), posts: list('posts'), creators: list('creators'),
    top: value.top && Array.isArray(value.top.entries) ? { ...value.top, availablePeriods: Array.isArray(value.top.availablePeriods) ? value.top.availablePeriods : [] } : null,
    stats: value.stats && typeof value.stats.postsRead === 'number' ? value.stats : null,
    series: value.series && Array.isArray(value.series.days) && Array.isArray(value.series.lines) && value.series.days.length >= 2 ? value.series : null,
    crossBorder: Array.isArray(value.crossBorder) ? value.crossBorder.filter((c) => Array.isArray(c.stops) && c.stops.length >= 2) : [],
  }
}

/* ─── Rail « Actions rapides » ─── */

function Rail({ lang, data, country, alerts, onSearch, onShared }: { lang: Lang; data: RadarData | null; country: RadarCountry; alerts: boolean; onSearch: () => void; onShared: () => void }) {
  const t = RADAR[lang]
  const r = BOARD[lang].mock.rail
  const [open, setOpen] = useState(false)
  const [copied, copy] = useCopy()
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  const text = (source: 'whatsapp' | 'linkedin' | 'copy') => (data ? briefText(data, lang, source) : `${t.cta.shareText} ${radarShareUrl(lang, country, source)}`)
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' })
  return (
    <nav aria-label={r.label} className={s.rail}>
      <button type='button' className={s.railBtn} aria-label={r.search} title={r.search} onClick={onSearch}>
        <svg width='20' height='20' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' aria-hidden>
          <circle cx='11' cy='11' r='7' />
          <path d='M20 20l-3.5-3.5' />
        </svg>
      </button>
      <a href={FOLLOW_URL} className={s.railBtn} data-pop aria-label={r.pin} title={r.pin}>
        <svg width='20' height='20' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2.4' aria-hidden>
          <path d='M12 5v14M5 12h14' />
        </svg>
      </a>
      <a href={WATCH_URL} className={s.railBtn} aria-label={r.saved} title={r.saved}>
        <svg width='20' height='20' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' aria-hidden>
          <path d='M6 3h12v18l-6-4-6 4z' />
        </svg>
      </a>
      <button type='button' className={s.railBtn} aria-label={r.alerts} title={r.alerts} onClick={() => go('ca-monte')}>
        <svg width='20' height='20' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' aria-hidden>
          <path d='M6 16V11a6 6 0 0112 0v5l2 2H4z' />
          <path d='M10 21h4' />
        </svg>
        {alerts ? <span className={s.railDot} /> : null}
      </button>
      <span className={s.railSep} aria-hidden />
      <div ref={box} className={s.railShare}>
        <button type='button' className={s.railBtn} aria-label={r.share} title={r.share} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <ShareGlyph />
        </button>
        {open ? (
          <div className={s.railMenu}>
            <a href={`https://wa.me/?text=${encodeURIComponent(text('whatsapp'))}`} target='_blank' rel='noopener noreferrer' onClick={onShared}>
              WhatsApp
            </a>
            <a href={`https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text('linkedin'))}`} target='_blank' rel='noopener noreferrer' onClick={onShared}>
              LinkedIn
            </a>
            <button type='button' onClick={() => copy(text('copy'), onShared)}>
              {copied ? t.top.copied : t.top.copy}
            </button>
            <span className={s.sr} aria-live='polite'>
              {copied ? t.top.copied : ''}
            </span>
          </div>
        ) : null}
      </div>
    </nav>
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
  curveLines: NonNullable<RadarData['series']>['lines']
  top: TopData | null
  topLoading: boolean
  period: TopPeriod
  focus: { top: number | null; trend: string | null }
  player: ReturnType<typeof useSoundPlayer>
  onPlay: (t: EmbedTarget) => void
  onShare: (r: ShareRequest) => void
  onShared: () => void
  trendRequest: (t: RadarTrend) => ShareRequest
  industry: string | null
  industryName: string | null
  industries: RadarIndustry[]
  lastSector: string | null
  onSector: (key: string | null) => void
}

/** Un même hashtag peut venir de deux plateformes : on le montre une fois. */
const uniqueByLabel = (items: RadarItem[]) => {
  const seen = new Set<string>()
  return items.filter((i) => {
    const k = i.label.toLowerCase()
    return !seen.has(k) && !!seen.add(k)
  })
}

const embedOf = (i: RadarItem): EmbedTarget => ({ id: i.id, platform: i.platform, url: i.url, label: i.label, thumbnail: i.thumbnail })

/** Les publications réelles sur lesquelles s'appuie l'idée du jour (vidéos et posts du relevé), à lire sur la page. */
const ideaProofs = (idea: RadarTrend, trendItems: (t: RadarTrend) => RadarItem[]) =>
  trendItems(idea)
    .filter((i) => (i.type === 'video' || i.type === 'post') && (safeUrl(i.url) || safeUrl(i.thumbnail)))
    .slice(0, 4)

/** Titre de section numéroté de la maquette (carré sombre, chiffre jaune, filet). */
function SectionHead({ n, title, lead }: { n: number; title: string; lead: string }) {
  return (
    <div className={s.sectionHead}>
      <span className={s.sectionNum}>{n}</span>
      <div className={s.sectionText}>
        <h2 className={s.sectionTitle}>{title}</h2>
        <span className={s.sectionLead}>{lead}</span>
      </div>
      <span className={s.sectionRule} aria-hidden />
    </div>
  )
}

function Board(p: BoardProps) {
  const { data, lang, country } = p
  const mk = BOARD[lang].mock
  const sectors = p.industries.filter((x) => x.count > 0)
  const who = p.industryName ?? mk.allIndustries
  // Sans publication à montrer sous l'idée, « Quand publier » passe sous l'idée : les deux colonnes gardent la même hauteur.
  const hoursUnderIdea = !!p.idea && !!p.hours && data.trends.length > 1 && ideaProofs(p.idea, p.trendItems).length === 0
  return (
    <>
      <div className={s.row}>
        <div className={s.col1}>
          <Top5 {...p} />
        </div>
        {p.rising.length + data.trends.length > 0 ? (
          <div className={s.col2}>
            <Rising {...p} />
          </div>
        ) : null}
      </div>
      {p.media.length > 0 ? <Videos {...p} /> : null}

      <SectionHead n={2} title={mk.sections.post[0]} lead={mk.sections.post[1]} />
      <div className={s.row}>
        {p.idea ? (
          <div className={s.colIdea}>
            <IdeaCard {...p} idea={p.idea} />
            {hoursUnderIdea && p.hours ? <Hours {...p} hours={p.hours} /> : null}
          </div>
        ) : null}
        {data.trends.length > 1 || (p.hours && !hoursUnderIdea) ? (
          <div className={s.colSide}>
            {data.trends.length > 1 ? <Inspiration {...p} /> : null}
            {p.hours && !hoursUnderIdea ? <Hours {...p} hours={p.hours} /> : null}
          </div>
        ) : null}
      </div>
      <ShareBand {...p} />

      {sectors.length > 1 ? (
        <>
          <SectionHead n={3} title={mk.sections.sectors[0]} lead={mk.sections.sectors[1](Math.min(6, sectors.length), countryIn(country, lang))} />
          <SectorCards {...p} sectors={sectors} />
        </>
      ) : null}

      <SectionHead n={sectors.length > 1 ? 4 : 3} title={mk.sections.deeper[0]} lead={mk.sections.deeper[1]} />
      {(data.series && p.curveLines.length > 0) || data.hashtags.length > 0 ? (
        <div className={s.row}>
          {data.series && p.curveLines.length > 0 ? (
            <div className={s.colCurve}>
              <Curve {...p} />
            </div>
          ) : null}
          {data.hashtags.length > 0 ? (
            <div className={s.colCloud}>
              <Cloud {...p} />
            </div>
          ) : null}
        </div>
      ) : null}
      {p.media.length > 0 ? (
        <div className={s.row}>
          <div className={s.colHalf}>
            <TopPosts {...p} />
          </div>
          {p.media.length >= 3 ? (
            <div className={s.colHalf}>
              <Wall {...p} />
            </div>
          ) : null}
        </div>
      ) : null}
      {(data.crossBorder?.length ?? 0) > 0 ? <CrossBorder {...p} /> : null}

      <SectionHead n={sectors.length > 1 ? 5 : 4} title={mk.sections.actions[0]} lead={mk.sections.actions[1](who, countryIn(country, lang))} />
      <div className={s.row}>
        {data.creators.length > 0 ? <ActionCreators {...p} /> : null}
        {p.media.length > 0 ? <ActionFormats {...p} /> : null}
        <ActionTarget {...p} />
      </div>
    </>
  )
}

/* Top 5 du jour (jaune) : créateurs et freelances, par interactions. */
function Top5({ top, topLoading, period, data, lang, country, onShare, onPlay, focus, industryName }: BoardProps) {
  const mk = BOARD[lang].mock
  const t = RADAR[lang].top
  const entries = top?.entries.slice(0, 5) ?? []
  const [picking, setPicking] = useState(false)
  return (
    <section id='top5' aria-labelledby='tp' className={s.topCard} aria-busy={topLoading || undefined}>
      <div className={s.between}>
        <span className={s.tpKicker}>
          {industryName ?? mk.allIndustries} · {countryName(country, lang)} · {mk.onAir}
        </span>
        <span className={s.tpLive}>
          <span className={s.liveDot} />
          {mk.live}
        </span>
      </div>
      <div className={s.stack2}>
        <h2 id='tp' className={s.tpTitle}>
          {mk.topTitle[period]}
        </h2>
        <span className={s.tpLead}>{mk.topLead}</span>
      </div>
      {entries.length === 0 ? (
        <p className={s.tpLead}>{t.empty}</p>
      ) : (
        <ol className={s.tpList} data-busy={topLoading || undefined}>
          {entries.map((e, i) => {
            const handle = `@${e.handle.replace(/^@/, '')}`
            const target: EmbedTarget = { id: e.id, platform: e.platform, url: e.url, label: e.caption || handle, thumbnail: e.thumbnail }
            return (
              <li key={e.id} id={`top-${e.rank}`} className={s.tpRow} data-first={i === 0 || undefined} data-focus={focus.top === e.rank || undefined}>
                <span className={s.tpRank}>#{e.rank}</span>
                <Thumb src={e.thumbnail} className={s.tpThumb} />
                <div className={s.tpText}>
                  <b>{handle}</b>
                  <span>
                    {PLATFORM_NAMES[e.platform]} · {e.category || e.caption}
                  </span>
                </div>
                <div className={s.tpNums}>
                  <span title={`${fmt(e.likes, lang)} ${t.metrics.likes} · ${fmt(e.comments, lang)} ${t.metrics.comments} · ${fmt(e.shares, lang)} ${t.metrics.shares}`}>{fmt(e.interactions, lang)}</span>
                  <MovementMark movement={e.movement} lang={lang} />
                </div>
                <button type='button' className={s.tpGo} aria-label={mk.viewPost(handle)} onClick={() => onPlay(target)}>
                  ↗
                </button>
              </li>
            )
          })}
        </ol>
      )}
      {entries.length > 0 ? (
        <div className={s.tpFoot}>
          <span>{mk.topBadge}</span>
          <button type='button' className={s.btnInkSm} aria-expanded={picking} onClick={() => setPicking((x) => !x)}>
            {mk.topShare}
          </button>
        </div>
      ) : null}
      {picking ? (
        <div className={s.tpPick} role='group' aria-label={mk.topPick}>
          <span>{mk.topPick}</span>
          {entries.map((e) => (
            <button
              key={e.id}
              type='button'
              onClick={() => {
                setPicking(false)
                onShare(topRequest(e, period, country, data.day, lang, period === 'day'))
              }}
            >
              #{e.rank} @{e.handle.replace(/^@/, '')}
            </button>
          ))}
        </div>
      ) : null}
    </section>
  )
}

/* Ça monte : sujets, hashtags et sons (à écouter), par évolution depuis la veille. */
function Rising({ rising, data, lang, player, trendItems, trendGrowth }: BoardProps) {
  const b = BOARD[lang].up
  const [all, setAll] = useState(false)
  // Les sujets de l'IA (tendances) avec la croissance et le stade de leur élément principal.
  const topics: RadarItem[] = data.trends.map((tr, n) => {
    const main = trendItems(tr)[0]
    return {
      id: `topic:${tr.key}`, platform: tr.platforms[0] ?? main?.platform ?? 'tiktok', type: 'topic' as unknown as RadarItem['type'], label: tr[lang].title, url: null,
      rank: n + 1, metrics: {}, growth: trendGrowth(tr), stage: main?.stage ?? 'emerging', handle: null, author: null, thumbnail: null,
    }
  })
  const rows = [...topics, ...rising.filter((i) => i.type === 'hashtag' || i.type === 'sound')].sort((a, c) => (c.growth ?? -Infinity) - (a.growth ?? -Infinity) || a.rank - c.rank)
  // Jusqu'à 15 lignes : sur ordinateur la liste prend la hauteur du Top 5 et défile ; « Voir tout » la déplie en entier.
  const shown = rows.slice(0, 15)
  return (
    <section id='ca-monte' aria-labelledby='up' className={s.card}>
      <div className={s.betweenBase}>
        <h2 id='up' className={s.h2}>
          {b.title}
        </h2>
        {rows.length > 6 ? (
          <button type='button' className={s.linkBtn} aria-expanded={all} onClick={() => setAll((x) => !x)}>
            {all ? b.less : b.all}
          </button>
        ) : null}
      </div>
      <div className={s.tableWrap} data-all={all || undefined}>
        <table className={s.table}>
          <thead>
            <tr>
              {b.cols.map((c, i) => (
                <th key={c} scope='col' style={{ width: ['6%', '40%', '18%', '14%', '22%'][i] }}>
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
                    {i.url && safeUrl(i.url) ? (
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
                  <span className={s.stageChip} style={{ background: STAGE[i.stage].bg, color: STAGE[i.stage].fg }}>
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

/* Vidéos et posts qui cartonnent : carrousel de cartes verticales, lecture sur la page. */
function Videos({ media, lang, onPlay }: BoardProps) {
  const b = BOARD[lang].videos
  const mk = BOARD[lang].mock
  const m = RADAR[lang].metrics
  const list = [...media].sort((a, c) => (c.metrics.views ?? c.metrics.likes ?? 0) - (a.metrics.views ?? a.metrics.likes ?? 0)).slice(0, 12)
  const [vi, setVi] = useState(0)
  const [paused, setPaused] = useState(false)
  const n = list.length
  useEffect(() => {
    if (paused || n < 2 || reducedMotion()) return
    const id = window.setInterval(() => setVi((x) => (x + 1) % n), 5000)
    return () => window.clearInterval(id)
  }, [paused, n])
  const pos = n ? vi % n : 0
  return (
    <section id='videos' aria-labelledby='vid' className={s.card} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div className={s.vidHead}>
        <div className={s.stack2}>
          <h2 id='vid' className={s.h2}>
            {b.title}
          </h2>
          <span className={s.lead}>{mk.videosLead}</span>
        </div>
        {n > 1 ? (
          <div className={s.vidNav}>
            <span className={s.small}>
              {pos + 1} / {n}
            </span>
            <button type='button' className={s.vidPrev} aria-label={mk.vidPrev} onClick={() => setVi((pos - 1 + n) % n)}>
              ‹
            </button>
            <button type='button' className={s.vidNext} aria-label={mk.vidNext} onClick={() => setVi((pos + 1) % n)}>
              ›
            </button>
          </div>
        ) : null}
      </div>
      <div className={s.vidWindow}>
        <div className={s.vidTrack} style={{ transform: `translateX(-${pos * 212}px)` }}>
          {[0, 1].map((copy) =>
            list.map((v, i) => {
              const who = handleOf(v.handle) ?? v.author ?? PLATFORM_NAMES[v.platform]
              const metric = v.metrics.views ? `${compactNum(v.metrics.views, lang)} ${m.views}` : v.metrics.likes ? `${compactNum(v.metrics.likes, lang)} ${m.likes}` : null
              return (
                <button
                  key={`${copy}-${v.id}`}
                  type='button'
                  className={s.vidCard}
                  aria-label={`${b.play} — ${who}`}
                  aria-hidden={copy === 1 || undefined}
                  tabIndex={copy === 1 ? -1 : undefined}
                  onClick={() => onPlay(embedOf(v))}
                >
                  <Thumb src={v.thumbnail} className={s.vidImg} />
                  <span className={s.vidTop}>
                    <span className={s.vidRank}>#{i + 1}</span>
                    <span className={s.vidPlatform}>{PLATFORM_NAMES[v.platform]}</span>
                  </span>
                  <span className={s.vidPlay} aria-hidden>
                    <svg width='20' height='20' viewBox='0 0 24 24' fill='currentColor'>
                      <path d='M8 5v14l11-7z' />
                    </svg>
                  </span>
                  <span className={s.vidBottom}>
                    {metric ? <span className={s.vidViews}>{metric}</span> : null}
                    <span className={s.vidText}>{v.label}</span>
                    <b className={s.vidWho}>{who}</b>
                  </span>
                </button>
              )
            }),
          )}
        </div>
      </div>
    </section>
  )
}

/* Idée du jour (jaune) : le post prêt à publier de la première tendance sûre pour une marque. */
function IdeaCard({ idea, lang, hours, onShare, onPlay, trendRequest, trendItems, focus, trendGrowth, country, industryName }: BoardProps & { idea: RadarTrend }) {
  const b = BOARD[lang].idea
  const m = RADAR[lang].metrics
  const proofs = ideaProofs(idea, trendItems)
  const mk = BOARD[lang].mock
  const text = idea[lang]
  const [copied, copy] = useCopy()
  const format = formatWord(text.format, lang)
  const post = text.post || text.format || text.title
  const growth = trendGrowth(idea)
  const platforms = idea.platforms.map((x) => PLATFORM_NAMES[x]).join(' · ')
  const slot = hours ? hourSlot(hours.best, lang) : null
  const zone = `${industryName ?? mk.allShort} · ${countryName(country, lang)}`
  const brief = [post, '', format ? `${b.format} : ${format}` : null, platforms ? `${b.platforms} : ${platforms}` : null, slot ? `${b.slot} : ${slot}` : null, `${mk.ideaFor} : ${zone}`]
    .filter((x) => x !== null)
    .join('\n')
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
        <span className={s.ideaChip}>{mk.ideaLinked(text.title, growth !== null ? pctLabel(growth, lang) : null)}</span>
      </div>
      <h2 id='idea' className={s.ideaTitle} data-size={post.length > 160 ? 's' : post.length > 80 ? 'm' : undefined}>
        {post}
      </h2>
      {text.why ? <p className={s.ideaHook}>{text.why}</p> : null}
      <div className={s.ideaTiles}>
        {format ? (
          <div>
            <span>{b.format}</span>
            <b>{format}</b>
          </div>
        ) : null}
        {platforms ? (
          <div>
            <span>{b.platforms}</span>
            <b>{platforms}</b>
          </div>
        ) : null}
        {slot ? (
          <div>
            <span>{b.slot}</span>
            <b>{slot}</b>
          </div>
        ) : null}
        <div>
          <span>{mk.ideaFor}</span>
          <b>{zone}</b>
        </div>
      </div>
      {proofs.length ? (
        <div className={s.ideaProofs}>
          <span className={s.ideaProofsLabel}>{BOARD[lang].muse.base}</span>
          <div className={s.ideaProofRow}>
            {proofs.map((i) => {
              const who = handleOf(i.handle) ?? i.author ?? PLATFORM_NAMES[i.platform]
              const metric = i.metrics.views ? `${compactNum(i.metrics.views, lang)} ${m.views}` : i.metrics.likes ? `${compactNum(i.metrics.likes, lang)} ${m.likes}` : null
              return (
                <button key={i.id} type='button' className={s.ideaProof} aria-label={`${BOARD[lang].videos.play} — ${who}`} onClick={() => onPlay(embedOf(i))}>
                  <Thumb src={i.thumbnail} className={s.vidImg} />
                  <span className={s.vidPlay} aria-hidden>
                    <svg width='16' height='16' viewBox='0 0 24 24' fill='currentColor'>
                      <path d='M8 5v14l11-7z' />
                    </svg>
                  </span>
                  <span className={s.ideaProofMeta}>
                    {metric ? <b>{metric}</b> : null}
                    <span>{who}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      ) : null}
      <div className={s.ideaBtns}>
        <button type='button' className={s.btnInkLg} onClick={() => copy(brief)}>
          {copied ? b.copied : b.copy}
        </button>
        <button type='button' className={s.btnLineLg} onClick={() => onShare(trendRequest(idea))}>
          {b.share}
        </button>
        <span className={s.sr} aria-live='polite'>
          {copied ? b.copied : ''}
        </span>
      </div>
    </section>
  )
}

/* Panne d'inspiration : les autres tendances, filtrées par format. */
function Inspiration({ data, lang, idea, focus, industryName }: BoardProps) {
  const b = BOARD[lang].muse
  const mk = BOARD[lang].mock
  const pool = data.trends.filter((tr) => tr !== idea)
  const fmtOf = (tr: RadarTrend) => formatWord(tr[lang].format, lang)
  const formats = Array.from(new Set(pool.map(fmtOf).filter((x): x is string => !!x))).slice(0, 5)
  const [format, setFormat] = useState<string | null>(null)
  const linked = focus.trend ? pool.findIndex((tr) => trendAnchor(tr.key) === focus.trend) : -1
  const [ix, setIx] = useState(linked >= 0 ? linked : 0)
  const [flip, setFlip] = useState(0)
  const [copied, copy] = useCopy()
  if (pool.length === 0) return null
  let list = pool.filter((tr) => !format || fmtOf(tr) === format)
  const empty = list.length === 0
  if (empty) list = pool
  const pos = ix % list.length
  const cur = list[pos]
  const text = cur[lang]
  const word = fmtOf(cur)
  const post = text.post || text.format || text.title
  const pick = (f: string | null) => {
    setFormat(f)
    setIx(0)
    setFlip((x) => x + 1)
  }
  return (
    <section id='inspiration' aria-labelledby='muse' className={s.muse}>
      <div className={s.stack4}>
        <h2 id='muse' className={s.h2lg}>
          {b.title}
        </h2>
        <span className={s.leadLg}>{mk.museLead}</span>
      </div>
      {formats.length > 1 ? (
        <div role='group' aria-label={mk.museFormat} className={s.chipGroup}>
          <button type='button' className={s.ch} aria-pressed={!format} onClick={() => pick(null)}>
            {b.allP}
          </button>
          {formats.map((f) => (
            <button key={f} type='button' className={s.ch} aria-pressed={format === f} onClick={() => pick(f)}>
              {f}
            </button>
          ))}
        </div>
      ) : null}
      <div key={`${flip}-${cur.key}`} id={trendAnchor(cur.key)} className={`${s.museCard} ${s.n0}`} data-focus={focus.trend === trendAnchor(cur.key) || undefined}>
        <div className={s.chipsRow}>
          {word ? <span className={s.tagDark}>{word}</span> : null}
          {cur.platforms.length ? <span className={s.tagBlue}>{cur.platforms.map((x) => PLATFORM_NAMES[x]).join(' · ')}</span> : null}
          <span className={s.tagWhite}>{industryName ?? mk.allIndustries}</span>
        </div>
        <span className={s.museHook}>« {post} »</span>
        {text.why ? (
          <span className={s.museWhy}>
            <b>{b.why}</b> {text.why}
          </span>
        ) : null}
        {post !== text.title ? (
          <span className={s.small}>
            {b.base} {text.title}
          </span>
        ) : null}
      </div>
      <div className={s.museBtns}>
        <button type='button' className={`${s.btnInkLg} ${s.grow}`} onClick={() => { setIx((i) => i + 1); setFlip((f) => f + 1) }}>
          {b.next}
        </button>
        <button type='button' className={s.btnSoftLg} onClick={() => copy(post)}>
          {copied ? b.copied : b.copy}
        </button>
      </div>
      <span className={s.small} aria-live='polite'>
        {empty ? b.none : b.count(pos + 1, list.length)}
      </span>
    </section>
  )
}

/* Quand publier : interactions moyennes par heure de publication (heure du pays). */
function Hours({ hours, lang, tz, now }: BoardProps & { hours: NonNullable<BoardProps['hours']> }) {
  const b = BOARD[lang].hour
  const mk = BOARD[lang].mock
  const max = Math.max(...hours.values, 1)
  const hx = (i: number) => 10 + (i * 340) / 23
  const hy = (v: number) => 130 - (v / max) * 100 * 1.15
  const line = hours.values.map((v, i) => `${hx(i).toFixed(1)},${hy(v).toFixed(1)}`).join(' ')
  const area = `M10 130 L${hours.values.map((v, i) => `${hx(i).toFixed(1)} ${hy(v).toFixed(1)}`).join(' L')} L350 130 Z`
  const hr = localHour(new Date(now).toISOString(), tz) ?? new Date(now).getHours()
  const worst = lang === 'fr' ? `${hours.worst} h – ${(hours.worst + 3) % 24} h` : `${hours.worst}:00 – ${(hours.worst + 3) % 24}:00`
  const nowX = hx(hr)
  return (
    <section id='quand-publier' aria-labelledby='hour' className={s.hours}>
      <div className={s.stack2}>
        <h2 id='hour' className={s.h2}>
          {b.title}
        </h2>
        <span className={s.leadDark}>{mk.hourLead(hours.count)}</span>
      </div>
      <div className={s.hourBest}>
        <span>{hourSlot(hours.best, lang)}</span>
        <small>{b.best}</small>
      </div>
      <svg viewBox='0 0 360 170' className={s.hourSvg} role='img' aria-label={b.label(hourSlot(hours.best, lang))}>
        <path d='M10 130H350' stroke='#3A2D5C' />
        <path d={area} fill='#A78BFA' fillOpacity='.18' />
        <polyline className={s.ln} pathLength={1400} points={line} fill='none' stroke='#C4B5FD' strokeWidth='2.5' strokeLinejoin='round' />
        <path d={`M${nowX.toFixed(1)} 10V130`} stroke='#fff' strokeDasharray='3 4' />
        <circle cx={nowX} cy={hy(hours.values[hr])} r='5' fill='#fff' />
        <text x={Math.min(330, Math.max(30, nowX))} y='150' fontSize='11' fill='#fff' className={s.svgText} textAnchor='middle'>
          {b.now}
        </text>
        {[0, 6, 12, 18].map((h, i) => (
          <text key={h} x={[10, 96, 180, 268][i]} y='166' fontSize='11' fill='#A79FBF' className={s.svgText}>
            {lang === 'fr' ? `${h} h` : `${h}:00`}
          </text>
        ))}
      </svg>
      <p className={s.hourTip}>
        {hours.second !== null ? b.second(hourSlot(hours.second, lang)) : ''}
        {b.avoid(worst, hours.ratio)}
      </p>
    </section>
  )
}

/* « Ce radar vous a été utile ? » : le lien du pays à copier ou à envoyer. */
function ShareBand({ data, lang, country, onShared, industryName }: BoardProps) {
  const b = BOARD[lang].shareBand
  const mk = BOARD[lang].mock
  const link = radarShareUrl(lang, country, 'copy')
  const [copied, copy] = useCopy()
  return (
    <section aria-labelledby='share-band' className={s.shareBand}>
      <div className={s.shareText}>
        <h2 id='share-band' className={s.h2}>
          {b.title}
        </h2>
        <span>
          {mk.shareBefore} <b>{`${industryName ?? mk.allIndustries} · ${countryName(country, lang)}`}</b>
          {mk.shareAfter}
        </span>
      </div>
      <div className={s.shareActions}>
        <input className={s.shareLink} readOnly value={link.replace(/^https:\/\//, '')} aria-label={b.linkLabel} onFocus={(e) => e.currentTarget.select()} />
        <button type='button' className={s.shareCopy} data-done={copied || undefined} onClick={() => copy(link, onShared)}>
          {copied ? mk.copiedTick : b.copy}
        </button>
        <a href={`https://wa.me/?text=${encodeURIComponent(briefText(data, lang, 'whatsapp'))}`} target='_blank' rel='noopener noreferrer' className={s.waBtn} onClick={onShared}>
          WhatsApp
        </a>
      </div>
    </section>
  )
}

/* ─── Secteur par secteur ─── */

interface SectorDigest {
  trend: string | null
  growth: number | null
  post: string | null
  by: string | null
  idea: string | null
}

/** Ce qu'une carte de secteur montre, tiré de la réponse de l'API pour ce secteur. */
function digestOf(raw: RadarData, lang: Lang): SectorDigest {
  const v = cleanData(raw)
  const items = new Map<string, RadarItem>()
  for (const i of [...v.hashtags, ...v.sounds, ...v.videos, ...v.posts, ...v.creators]) items.set(i.id, i)
  const tr = v.trends[0] ?? null
  const growths = tr ? tr.items.map((id) => items.get(id)?.growth).filter((x): x is number => typeof x === 'number') : []
  const safe = v.trends.find((x) => x.safety === 'safe') ?? tr
  const entry = v.top?.entries[0]
  const best = [...v.videos, ...v.posts].sort((a, c) => interactionsOf(c) - interactionsOf(a))[0]
  return {
    trend: tr ? tr[lang].title : null,
    growth: growths.length ? Math.max(...growths) : null,
    post: entry ? entry.caption || `@${entry.handle.replace(/^@/, '')}` : best ? best.label : null,
    by: entry ? `@${entry.handle.replace(/^@/, '')} · ${PLATFORM_NAMES[entry.platform]}` : best ? `${handleOf(best.handle) ?? best.author ?? ''} · ${PLATFORM_NAMES[best.platform]}` : null,
    idea: safe ? safe[lang].post || safe[lang].format || null : null,
  }
}

/**
 * Les secteurs les plus actifs du pays. Le détail de chaque carte (tendance
 * n°1, post, idée) est lu à l'API seulement quand la section approche de
 * l'écran, un secteur à la fois.
 */
function SectorCards({ lang, country, industry, lastSector, onSector, sectors }: BoardProps & { sectors: RadarIndustry[] }) {
  const mk = BOARD[lang].mock.sectors
  const box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  const [digests, setDigests] = useState<Record<string, SectorDigest | null>>({})
  const byCount = [...sectors].sort((a, c) => c.count - a.count).slice(0, 6)
  const rankOf = new Map(byCount.map((x, i) => [x.key, i]))
  const cards = [...byCount].sort((a, c) => Number(c.key === lastSector) - Number(a.key === lastSector))
  const keys = byCount.map((x) => x.key).join(',')

  useEffect(() => {
    const el = box.current
    if (!el || near) return
    if (typeof IntersectionObserver === 'undefined') return setNear(true)
    const obs = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setNear(true), { rootMargin: '400px 0px' })
    obs.observe(el)
    return () => obs.disconnect()
  }, [near])

  useEffect(() => {
    setDigests({})
  }, [country])

  useEffect(() => {
    if (!near) return
    const controller = new AbortController()
    ;(async () => {
      for (const key of keys.split(',').filter(Boolean)) {
        if (controller.signal.aborted) return
        try {
          const res = await fetch(`${RADAR_API}?country=${encodeURIComponent(country)}&industry=${encodeURIComponent(key)}`, { signal: controller.signal, headers: { Accept: 'application/json' } })
          const body = res.ok ? await readJson(res) : null
          const value = (body && typeof body === 'object' && 'data' in body ? body.data : body) as RadarData | null
          const digest = value && Array.isArray(value.trends) ? digestOf(value, lang) : null
          setDigests((d) => ({ ...d, [key]: digest }))
        } catch (err) {
          if ((err as Error)?.name === 'AbortError') return
          setDigests((d) => ({ ...d, [key]: null }))
        }
      }
    })()
    return () => controller.abort()
  }, [near, keys, country, lang])

  return (
    <div ref={box} className={s.sectorGrid} aria-label={BOARD[lang].mock.sections.sectors[0]}>
      {cards.map((x) => {
        const r = rankOf.get(x.key) ?? 0
        const cur = industry === x.key
        const mine = x.key === lastSector
        const d = digests[x.key]
        const act = r < 2 ? 0 : r < 4 ? 1 : 2
        return (
          <section key={x.key} className={s.sectorCard} data-cur={cur || undefined} data-mine={(mine && !cur) || undefined} data-calm={act === 2 || undefined}>
            <div className={s.sectorHead}>
              <div className={s.sectorName}>
                {mine ? <span className={s.sectorMine}>{mk.mine}</span> : null}
                <h3>{x.label[lang]}</h3>
                <span className={s.small}>{mk.count(x.count)}</span>
              </div>
              <span className={s.sectorAct} data-act={act}>
                {mk.act[act]}
              </span>
            </div>
            {d === undefined ? (
              <div className={s.sectorWait} aria-hidden>
                <i />
                <i />
                <i />
              </div>
            ) : d ? (
              <>
                {d.trend ? (
                  <div className={s.sectorTrend}>
                    <span className={s.small}>{mk.trend}</span>
                    <div className={s.betweenBase}>
                      <b>{d.trend}</b>
                      {d.growth !== null ? (
                        <span className={s.growthCell} data-down={d.growth < 0 || undefined}>
                          {pctLabel(d.growth, lang)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                ) : null}
                {d.post ? (
                  <div className={s.sectorPost}>
                    <span className={s.small}>{mk.post}</span>
                    <b>{d.post}</b>
                    {d.by ? <span className={s.small}>{d.by}</span> : null}
                  </div>
                ) : null}
                {d.idea ? (
                  <div className={s.sectorIdea}>
                    <span>{mk.idea}</span>
                    <b>{d.idea}</b>
                  </div>
                ) : null}
              </>
            ) : null}
            <button type='button' className={s.sectorBtn} data-cur={cur || undefined} onClick={() => onSector(x.key)}>
              {cur ? mk.current : mk.open}
            </button>
          </section>
        )
      })}
    </div>
  )
}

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
    <section aria-labelledby='curve' className={s.card}>
      <div className={s.betweenWrap}>
        <div className={s.stack2}>
          <h2 id='curve' className={s.h2}>
            {b.title}
          </h2>
          <span className={s.lead}>{b.lead}</span>
        </div>
        <div role='group' aria-label={b.highlight} className={s.pillGroup}>
          <button type='button' className={s.pill} aria-pressed={hl === 0} onClick={() => setHl(0)}>
            {b.all}
          </button>
          {curveLines.map((l, i) => (
            <button key={l.id} type='button' className={s.pill} aria-pressed={hl === i + 1} onClick={() => setHl(i + 1)}>
              {l.label.length > 22 ? `${l.label.slice(0, 21)}…` : l.label}
            </button>
          ))}
        </div>
      </div>
      <svg viewBox='0 0 1000 300' className={s.curveSvg} role='img' aria-label={`${b.title} : ${curveLines.map((l) => l.label).join(', ')}`}>
        <path d='M50 20H900M50 80H900M50 140H900M50 200H900M50 260H900' stroke='#EFE9E3' />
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
              <polyline className={s.ln} pathLength={1400} points={pts(l.values)} fill='none' stroke={CURVE_COLORS[i][0]} strokeWidth={hl === i + 1 ? 4 : 3} strokeLinejoin='round' strokeLinecap='round' />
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

/* Hashtags en trend : la taille suit le rang. */
function Cloud({ data, lang }: BoardProps) {
  const b = BOARD[lang].cloud
  const mk = BOARD[lang].mock
  const m = RADAR[lang].metrics
  const list = uniqueByLabel(data.hashtags).slice(0, 12)
  const [sel, setSel] = useState(0)
  const cur = list[Math.min(sel, list.length - 1)]
  return (
    <section id='hashtags' aria-labelledby='cloud' className={s.card}>
      <div className={s.between}>
        <h2 id='cloud' className={s.h2}>
          {b.title}
        </h2>
        <span className={s.small}>{mk.week}</span>
      </div>
      <div className={s.cloud}>
        {list.map((h, i) => (
          <button
            key={h.id}
            type='button'
            className={s.tg}
            aria-pressed={sel === i}
            onClick={() => setSel(i)}
            style={{ fontSize: `${Math.min(CSZ[i] ?? 16, Math.max(16, Math.round(560 / h.label.length)))}px`, color: CCL[i % CCL.length] }}
          >
            {h.label}
          </button>
        ))}
      </div>
      <div className={s.tagInfo}>
        <div className={s.stack2}>
          <b>{cur.label}</b>
          <span className={s.lead}>{b.info(cur.metrics.posts ? `${fmt(cur.metrics.posts, lang)} ${m.posts}` : null, cur.metrics.views ? `${compactNum(cur.metrics.views, lang)} ${m.views}` : null)}</span>
        </div>
        <span className={s.tagDelta} data-down={(cur.growth ?? 0) < 0 || undefined}>
          {cur.growth === null ? RADAR[lang].isNew : pctLabel(cur.growth, lang)}
        </span>
      </div>
    </section>
  )
}

/* Top 10 des posts : classés par commentaires, likes ou partages. */
function TopPosts({ media, lang, onPlay }: BoardProps) {
  const b = BOARD[lang].topPosts
  const mk = BOARD[lang].mock
  const [by, setBy] = useState<'comments' | 'likes' | 'shares'>('comments')
  const list = [...media].filter((m) => (m.metrics[by] ?? 0) > 0).sort((a, c) => (c.metrics[by] ?? 0) - (a.metrics[by] ?? 0)).slice(0, 10)
  return (
    <section aria-labelledby='top-posts' className={s.card}>
      <div className={s.between}>
        <h2 id='top-posts' className={s.h2}>
          {b.title}
        </h2>
        <span className={s.small}>{mk.week}</span>
      </div>
      <div role='group' aria-label={b.by} className={`${s.pillGroup} ${s.selfStart}`}>
        {(['comments', 'likes', 'shares'] as const).map((k) => (
          <button key={k} type='button' className={s.pill} aria-pressed={by === k} onClick={() => setBy(k)}>
            {b.tabs[k]}
          </button>
        ))}
      </div>
      <ol className={s.topList}>
        {list.map((m, i) => (
          <li key={m.id} className={s.topRow}>
            <span className={s.rankBadge} data-top={i < 3 || undefined}>
              {i + 1}
            </span>
            <Thumb src={m.thumbnail} className={s.topThumb} />
            <div className={s.topText}>
              <span className={s.topCaption}>{m.label}</span>
              <span className={s.small}>
                {handleOf(m.handle) ?? m.author ?? ''} · {PLATFORM_NAMES[m.platform]}
              </span>
            </div>
            <span className={s.topVal}>{compactNum(m.metrics[by] ?? 0, lang)}</span>
            <button type='button' className={s.linkBtnSm} onClick={() => onPlay(embedOf(m))}>
              {b.see}
            </button>
          </li>
        ))}
      </ol>
      <span className={s.small}>{list.length === 0 ? b.none : b.note(b.tabs[by].toLowerCase())}</span>
    </section>
  )
}

/* Mur des mentions : les légendes des publications, en défilement vertical. */
function Wall({ media, lang, onPlay }: BoardProps) {
  const b = BOARD[lang].wall
  const m = RADAR[lang].metrics
  const list = media.slice(0, 10)
  return (
    <section id='mentions' aria-labelledby='wall' className={s.card}>
      <div className={s.between}>
        <h2 id='wall' className={s.h2}>
          {b.title}
        </h2>
        <span className={s.small}>{b.hint}</span>
      </div>
      <div className={s.wallWindow}>
        <div className={s.vq}>
          {[0, 1].map((copy) =>
            list.map((w) => {
              const who = handleOf(w.handle) ?? w.author ?? PLATFORM_NAMES[w.platform]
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
                    <span className={s.small}>{PLATFORM_NAMES[w.platform]}</span>
                  </div>
                  <p>{w.label}</p>
                  <div className={s.between}>
                    <span className={s.small}>{stats.join(' · ')}</span>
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

/* Ce qui traverse les frontières : un hashtag vu dans plusieurs pays, du premier au dernier. */
function CrossBorder({ data, lang, country }: BoardProps) {
  const b = BOARD[lang].cross
  const mk = BOARD[lang].mock.cross
  const list = (data.crossBorder ?? []).slice(0, 3)
  const [xh, setXh] = useState(0)
  const cur = list[Math.min(xh, list.length - 1)]
  const first = cur.stops[0]
  const lastDay = cur.stops.reduce((d, st) => (st.lastDay > d ? st.lastDay : d), first.lastDay)
  const span = Math.max(1, daysBetween(first.firstDay, lastDay))
  const total = cur.stops.reduce((n, st) => n + (st.weight > 0 ? st.weight : 0), 0)
  const later = cur.stops.slice(1).map((st) => `${countryIn(st.country, lang)} J+${daysBetween(first.firstDay, st.firstDay)}`).join(', ')
  const here = cur.stops.find((st) => st.country === country)
  const facts = [mk.first(countryIn(first.country, lang), shortDay(first.firstDay, lang)), mk.countries(cur.stops.length), mk.days(span), total > 0 ? mk.views(compactNum(total, lang)) : null].filter(
    (x): x is string => !!x,
  )
  return (
    <section id='frontieres' aria-labelledby='cross' className={s.cross}>
      <div className={s.stack4}>
        <h2 id='cross' className={s.h2}>
          {b.title}
        </h2>
        <span className={s.leadLg}>{b.lead}</span>
      </div>
      {list.length > 1 ? (
        <div className={s.crossPick}>
          <span>{mk.follow}</span>
          <div role='group' aria-label={b.pick} className={s.pillGroup}>
            {list.map((c, i) => (
              <button key={c.key} type='button' className={s.pill} aria-pressed={xh === i} onClick={() => setXh(i)}>
                {c.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <div className={s.crossBody}>
        <div key={cur.key} className={`${s.crossMain} ${s.n0}`}>
          <div className={s.crossHero}>
            <span className={s.crossKind}>{mk.kind}</span>
            <span className={s.crossBig}>{cur.label}</span>
            <div className={s.chipsRow}>
              {facts.map((f) => (
                <span key={f} className={s.crossFact}>
                  {f}
                </span>
              ))}
            </div>
          </div>
          <div className={s.stack8}>
            <span className={s.crossKicker}>{mk.route}</span>
            <div className={s.route}>
              {cur.stops.map((st, i) => {
                const active = st.lastDay === data.day
                return (
                  <Fragment key={st.country}>
                    <div className={s.routeStop} data-kind={i === 0 ? 'origin' : active ? 'active' : 'seen'}>
                      <span className={s.routeCode}>{st.country}</span>
                      <span className={s.routeText}>
                        <b>{countryName(st.country, lang)}</b>
                        <span>
                          J{i === 0 ? '0' : `+${daysBetween(first.firstDay, st.firstDay)}`} · {shortDay(st.firstDay, lang)}
                        </span>
                      </span>
                    </div>
                    {i < cur.stops.length - 1 ? (
                      <span className={s.routeArrow} aria-hidden>
                        →
                      </span>
                    ) : null}
                  </Fragment>
                )
              })}
            </div>
            <div className={s.track}>
              <span className={s.dot} />
            </div>
          </div>
          <div className={s.stops}>
            {cur.stops.map((st, i) => {
              const active = st.lastDay === data.day
              const kind = i === 0 ? 'origin' : active ? 'active' : 'seen'
              return (
                <div key={st.country} className={s.stop} data-origin={i === 0 || undefined}>
                  <div className={s.between}>
                    <span className={s.stopCode}>{st.country}</span>
                    <span className={s.stopStatus} data-s={kind}>
                      {i === 0 ? b.origin : active ? mk.active : mk.seen(shortDay(st.lastDay, lang))}
                    </span>
                  </div>
                  <b>{countryName(st.country, lang)}</b>
                  <span className={s.small}>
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

/* Action A : les créateurs avec qui travailler (en croissance, pages de marques écartées par l'API). */
function ActionCreators({ data, lang, country }: BoardProps) {
  const b = BOARD[lang].actions
  const mk = BOARD[lang].mock.actions
  const list = [...data.creators].sort((a, c) => (c.growth ?? -Infinity) - (a.growth ?? -Infinity) || a.rank - c.rank).slice(0, 3)
  const [copied, copy] = useCopy()
  const nf = (x: number) => x.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US', { maximumFractionDigits: 1 })
  return (
    <section id='createurs' aria-labelledby='act-a' className={s.action}>
      <span className={s.actionKicker} data-k='a'>
        A · {b.creators.kicker}
      </span>
      <h2 id='act-a' className={s.actionTitle}>
        {mk.creators}
      </h2>
      <span className={s.lead}>{b.creators.lead}</span>
      {list.map((c) => {
        const handle = handleOf(c.handle ?? c.label) ?? c.label
        const link = safeUrl(c.url)
        const views = c.metrics.views ?? 0
        const rate = views > 0 && interactionsOf(c) > 0 ? (interactionsOf(c) / views) * 100 : null
        return (
          <div key={c.id} className={s.creator}>
            <div className={s.creatorHead}>
              <Avatar handle={handle} src={c.avatar ?? c.thumbnail} size={38} />
              <div className={s.topText}>
                {link ? (
                  <a href={link} target='_blank' rel='noopener noreferrer nofollow' className={s.creatorName}>
                    {handle}
                  </a>
                ) : (
                  <b className={s.creatorName}>{handle}</b>
                )}
                <span className={s.small}>
                  {PLATFORM_NAMES[c.platform]}
                  {c.metrics.followers ? ` · ${compactNum(c.metrics.followers, lang)} ${b.creators.followers}` : ''}
                </span>
              </div>
              <span className={s.creatorGrowth}>{c.growth === null ? RADAR[lang].isNew : pctLabel(c.growth, lang)}</span>
            </div>
            {rate !== null ? (
              <div className={s.creatorChips}>
                <span>
                  {mk.engagement} <b>{nf(rate)} %</b>
                </span>
              </div>
            ) : null}
          </div>
        )
      })}
      <button type='button' className={`${s.btnInkMd} ${s.pushDown}`} onClick={() => copy(b.creators.message(countryName(country, lang)))}>
        {copied ? b.copied : b.creators.cta}
      </button>
    </section>
  )
}

/* Action B : les formats qui engagent le plus (interactions ÷ vues, médiane du relevé). */
function ActionFormats({ media, lang }: BoardProps) {
  const b = BOARD[lang].actions
  const mk = BOARD[lang].mock.actions
  const groups = new Map<string, number[]>()
  for (const m of media) {
    if (!m.metrics.views || m.metrics.views < 500) continue
    const key = `${PLATFORM_NAMES[m.platform]} · ${b.formats.names[m.format ?? (m.type === 'post' ? 'image' : 'video')] ?? b.formats.names.video}`
    groups.set(key, [...(groups.get(key) ?? []), interactionsOf(m) / m.metrics.views])
  }
  const med = (xs: number[]) => {
    const a = [...xs].sort((x, y) => x - y)
    return a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2
  }
  const rows = [...groups.entries()].map(([k, xs]) => ({ k, rate: med(xs), n: xs.length })).sort((a, c) => c.rate - a.rate).slice(0, 3)
  if (rows.length === 0) return null
  const top = rows[0].rate || 1
  return (
    <section aria-labelledby='act-b' className={s.action}>
      <span className={s.actionKicker} data-k='b'>
        B · {mk.formatsKicker}
      </span>
      <h2 id='act-b' className={s.actionTitle}>
        {b.formats.title}
      </h2>
      <span className={s.lead}>{b.formats.lead}</span>
      {rows.map((r, i) => (
        <div key={r.k} className={s.channel} data-first={i === 0 || undefined}>
          <div className={s.betweenBase}>
            <b>
              {i + 1}. {r.k}
            </b>
            <span className={s.channelRate}>{(r.rate * 100).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US', { maximumFractionDigits: 1 })} %</span>
          </div>
          <div className={s.channelBar}>
            <div style={{ width: `${Math.round((r.rate / top) * 100)}%` }} />
          </div>
          <span className={s.channelNote}>{b.formats.count(r.n)}</span>
        </div>
      ))}
      <span className={`${s.small} ${s.pushDown}`}>{b.formats.note}</span>
    </section>
  )
}

/* Action C : la cible à viser, d'après le relevé (moment, plateforme, centres d'intérêt, zone). */
function ActionTarget({ data, lang, country, hours, media }: BoardProps) {
  const b = BOARD[lang].actions
  const mk = BOARD[lang].mock.actions
  const views = new Map<string, number>()
  for (const m of media) views.set(m.platform, (views.get(m.platform) ?? 0) + (m.metrics.views ?? 0))
  const platform = [...views.entries()].sort((a, c) => c[1] - a[1])[0]?.[0] as Platform | undefined
  const interests = uniqueByLabel(data.hashtags).slice(0, 5).map((h) => h.label)
  const moment = hours ? hourSlot(hours.best, lang) : null
  const lines = [
    moment ? `${b.target.moment} : ${moment}` : null,
    platform ? `${b.target.platform} : ${PLATFORM_NAMES[platform]}` : null,
    interests.length ? `${b.target.interests} : ${interests.join(', ')}` : null,
    `${b.target.zone} : ${countryName(country, lang)}`,
  ].filter(Boolean) as string[]
  const [copied, copy] = useCopy()
  return (
    <section aria-labelledby='act-c' className={s.action}>
      <span className={s.actionKicker} data-k='c'>
        C · {b.target.kicker}
      </span>
      <h2 id='act-c' className={s.actionTitle}>
        {mk.target}
      </h2>
      <span className={s.lead}>{b.target.lead}</span>
      {moment || platform ? (
        <div className={s.targetGrid}>
          {moment ? (
            <div>
              <span>{b.target.moment}</span>
              <b>{moment}</b>
            </div>
          ) : null}
          {platform ? (
            <div>
              <span>{b.target.platform}</span>
              <b>{PLATFORM_NAMES[platform]}</b>
            </div>
          ) : null}
        </div>
      ) : null}
      {interests.length ? (
        <div className={s.stack6}>
          <span className={s.small}>{b.target.interests}</span>
          <div className={s.chipsRow}>
            {interests.map((x) => (
              <span key={x} className={s.chipGreen}>
                {x}
              </span>
            ))}
          </div>
        </div>
      ) : null}
      <div className={s.stack6}>
        <span className={s.small}>{b.target.zone}</span>
        <div className={s.chipsRow}>
          <span className={s.chipGrey}>{countryName(country, lang)}</span>
        </div>
      </div>
      <button type='button' className={`${s.btnLineMd} ${s.pushDown}`} onClick={() => copy(lines.join('\n'))}>
        {copied ? b.copied : b.target.cta}
      </button>
    </section>
  )
}

/** Choix du pays : bouton + liste de la maquette (code, nom, coche). */
function CountryMenu({ order, country, lang, onPick, openSignal }: { order: readonly RadarCountry[]; country: RadarCountry; lang: Lang; onPick: (c: RadarCountry) => void; openSignal: number }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!openSignal) return
    setOpen(true)
    btn.current?.focus()
    box.current?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' })
  }, [openSignal])
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  return (
    <div ref={box} className={s.countryMenu}>
      <button ref={btn} type='button' className={s.countrySelect} aria-haspopup='listbox' aria-expanded={open} aria-labelledby='country-label country-current' onClick={() => setOpen((x) => !x)}>
        <span id='country-current'>{countryName(country, lang)}</span>
        <span aria-hidden className={s.countryArrow}>
          {open ? '▲' : '▼'}
        </span>
      </button>
      {open ? (
        <ul role='listbox' aria-labelledby='country-label' className={`${s.countryList} ${s.n0}`}>
          {order.map((code) => (
            <li key={code} role='option' aria-selected={country === code}>
              <button
                type='button'
                onClick={() => {
                  onPick(code)
                  setOpen(false)
                }}
              >
                <span className={s.countryCode} aria-hidden>
                  {code}
                </span>
                <span className={s.grow}>{countryName(code, lang)}</span>
                <span aria-hidden>{country === code ? '✓' : ''}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

/** Squelette de chargement : le même plan que la page (Top 5 + Ça monte, vidéos, Idée du jour). */
function RadarSkeleton() {
  const lines = (n: number) => Array.from({ length: n }, (_, i) => <i key={i} className={s.skLine} style={{ width: `${92 - i * 14}%` }} />)
  return (
    <div className={s.skeleton} aria-hidden>
      <div className={s.row}>
        <div className={`${s.skCard} ${s.skYellow} ${s.col1}`}>
          <i className={s.skTitle} />
          {lines(5)}
        </div>
        <div className={`${s.skCard} ${s.col2}`}>
          <i className={s.skTitle} style={{ width: '30%' }} />
          {lines(5)}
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
    </div>
  )
}
