/**
 * Images de partage du radar, dessinées dans le navigateur avec <canvas>
 * (aucune dépendance). Chargé seulement quand quelqu'un ouvre un partage.
 * Une vignette distante n'est dessinée que si son serveur autorise CORS ;
 * sinon, fond de marque seul : la génération n'échoue jamais pour ça.
 */

export type CardFormat = 'story' | 'wide'
export type CardLayout = 'top' | 'trend' | 'badge'

export interface CardSpec {
  layout: CardLayout
  /** « Radar social Stacbase ». */
  brand: string
  /** « Top 5 marketing du jour », « Tendance du jour »… */
  kicker: string
  country: string
  date: string
  url: string
  rank?: number
  handle?: string
  platform?: string
  /** Libellé → valeur déjà formatée (« 12,4 k »). */
  metrics?: Array<[string, string]>
  title?: string
  body?: string
  /** Petit titre au-dessus du bloc mis en avant (« Format à copier »). */
  boxLabel?: string
  box?: string
  /** Ligne du badge : « Top 5 marketing du jour · Sénégal · Radar Stacbase ». */
  badgeLine?: string
  thumbnail?: string | null
}

export const CARD_SIZES: Record<CardFormat, { w: number; h: number }> = {
  story: { w: 1080, h: 1920 },
  wide: { w: 1200, h: 630 },
}

const C = {
  night: '#17112a',
  night2: '#2b1866',
  signal: '#3ef0a6',
  pop: '#ffc531',
  ink: '#1a1523',
  white: '#ffffff',
  dim: 'rgba(255,255,255,0.72)',
  faint: 'rgba(255,255,255,0.12)',
}

function fontVar(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback
  const v = getComputedStyle(document.body).getPropertyValue(name).trim()
  return v ? `${v}, ${fallback}` : fallback
}

/** Une image distante, seulement si CORS le permet (sinon `null`, sans erreur). */
function loadImage(src: string | null | undefined, timeout = 2500): Promise<HTMLImageElement | null> {
  if (!src || !/^https:\/\//i.test(src)) return Promise.resolve(null)
  return new Promise((resolve) => {
    const img = new Image()
    const timer = window.setTimeout(() => resolve(null), timeout)
    img.crossOrigin = 'anonymous'
    img.referrerPolicy = 'no-referrer'
    img.onload = () => {
      window.clearTimeout(timer)
      resolve(img)
    }
    img.onerror = () => {
      window.clearTimeout(timer)
      resolve(null)
    }
    img.src = src
  })
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number, lines: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ')
  const out: string[] = []
  let line = ''
  for (let i = 0; i < words.length; i++) {
    const next = line ? `${line} ${words[i]}` : words[i]
    if (ctx.measureText(next).width <= max || !line) {
      line = next
      continue
    }
    out.push(line)
    line = words[i]
    if (out.length === lines) break
  }
  if (out.length < lines && line) out.push(line)
  const used = out.join(' ').split(' ').length
  if (used < words.length && out.length) {
    let last = out[out.length - 1]
    while (last && ctx.measureText(`${last}…`).width > max) last = last.slice(0, -1)
    out[out.length - 1] = `${last.trimEnd()}…`
  }
  // Un seul mot trop long : coupé.
  return out.map((l) => {
    if (ctx.measureText(l).width <= max) return l
    let cut = l
    while (cut && ctx.measureText(`${cut}…`).width > max) cut = cut.slice(0, -1)
    return `${cut}…`
  })
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function background(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, C.night)
  g.addColorStop(1, C.night2)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  // Anneaux de radar, décoratifs.
  const cx = w * 0.86
  const cy = h * 0.14
  const base = Math.max(w, h) * 0.12
  ctx.strokeStyle = 'rgba(62,240,166,0.16)'
  ctx.lineWidth = Math.max(2, w / 500)
  for (let i = 1; i <= 5; i++) {
    ctx.beginPath()
    ctx.arc(cx, cy, base * i, 0, Math.PI * 2)
    ctx.stroke()
  }
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, base * 3)
  glow.addColorStop(0, 'rgba(62,240,166,0.28)')
  glow.addColorStop(1, 'rgba(62,240,166,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)
}

function header(ctx: CanvasRenderingContext2D, spec: CardSpec, x: number, y: number, w: number, size: number, sans: string, stack: boolean) {
  ctx.textBaseline = 'middle'
  ctx.fillStyle = C.signal
  ctx.beginPath()
  ctx.arc(x + size * 0.35, y, size * 0.35, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = C.white
  ctx.font = `700 ${size}px ${sans}`
  ctx.textAlign = 'left'
  ctx.fillText(spec.brand, x + size * 1.1, y)
  ctx.fillStyle = C.dim
  ctx.font = `500 ${size * 0.9}px ${sans}`
  // Story : la date sous la marque (sinon les deux se chevauchent).
  ctx.textAlign = stack ? 'left' : 'right'
  ctx.fillText(`${spec.country} · ${spec.date}`, stack ? x + size * 1.1 : x + w, stack ? y + size * 1.4 : y)
  ctx.textAlign = 'left'
}

function footer(ctx: CanvasRenderingContext2D, spec: CardSpec, x: number, y: number, size: number, sans: string) {
  ctx.font = `700 ${size}px ${sans}`
  const label = spec.url
  const pw = ctx.measureText(label).width + size * 1.6
  const ph = size * 2.1
  ctx.fillStyle = C.pop
  roundRect(ctx, x, y - ph / 2, pw, ph, ph / 2)
  ctx.fill()
  ctx.fillStyle = C.ink
  ctx.textBaseline = 'middle'
  ctx.fillText(label, x + size * 0.8, y)
}

function thumb(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, r: number) {
  ctx.save()
  roundRect(ctx, x, y, w, h, r)
  ctx.clip()
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight)
  const iw = img.naturalWidth * scale
  const ih = img.naturalHeight * scale
  ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih)
  ctx.restore()
}

function metricsRow(ctx: CanvasRenderingContext2D, list: Array<[string, string]>, x: number, y: number, w: number, size: number, sans: string) {
  const n = Math.max(1, list.length)
  const cell = w / n
  list.forEach(([label, value], i) => {
    const cx = x + cell * i
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = C.white
    ctx.font = `700 ${size}px ${sans}`
    ctx.fillText(value, cx, y)
    ctx.fillStyle = C.dim
    ctx.font = `500 ${size * 0.42}px ${sans}`
    ctx.fillText(label, cx, y + size * 0.62)
  })
}

function draw(ctx: CanvasRenderingContext2D, spec: CardSpec, format: CardFormat, img: HTMLImageElement | null) {
  const { w, h } = CARD_SIZES[format]
  const serif = fontVar('--font-serif', "'Fraunces', Georgia, serif")
  const sans = fontVar('--font-grotesk', "'Space Grotesk', system-ui, sans-serif")
  const story = format === 'story'
  const pad = story ? 80 : 56
  background(ctx, w, h)
  header(ctx, spec, pad, story ? 130 : 62, w - pad * 2, story ? 40 : 24, sans, story)
  footer(ctx, spec, pad, story ? h - 140 : h - 58, story ? 40 : 22, sans)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'

  if (spec.layout === 'badge') {
    const cx = w / 2
    const cy = story ? h * 0.36 : h * 0.47
    const r = story ? 230 : 150
    if (!story) {
      // Large : la médaille à gauche, le texte à droite.
      const mx = pad + r + 10
      medal(ctx, mx, cy, r, spec.rank ?? 1, serif, sans)
      const tx = mx + r + 60
      const tw = w - tx - pad
      ctx.fillStyle = C.signal
      ctx.font = `700 26px ${sans}`
      ctx.fillText(spec.kicker.toUpperCase(), tx, cy - 92)
      ctx.fillStyle = C.white
      ctx.font = `600 64px ${serif}`
      wrap(ctx, spec.handle ?? '', tw, 1).forEach((l) => ctx.fillText(l, tx, cy - 10))
      ctx.fillStyle = C.dim
      ctx.font = `500 26px ${sans}`
      wrap(ctx, spec.badgeLine ?? '', tw, 2).forEach((l, i) => ctx.fillText(l, tx, cy + 50 + i * 36))
      return
    }
    medal(ctx, cx, cy, r, spec.rank ?? 1, serif, sans)
    ctx.textAlign = 'center'
    ctx.fillStyle = C.signal
    ctx.font = `700 40px ${sans}`
    ctx.fillText(spec.kicker.toUpperCase(), cx, cy + r + 120)
    ctx.fillStyle = C.white
    ctx.font = `600 104px ${serif}`
    wrap(ctx, spec.handle ?? '', w - pad * 2, 1).forEach((l) => ctx.fillText(l, cx, cy + r + 250))
    ctx.fillStyle = C.dim
    ctx.font = `500 40px ${sans}`
    wrap(ctx, spec.badgeLine ?? '', w - pad * 2, 3).forEach((l, i) => ctx.fillText(l, cx, cy + r + 350 + i * 56))
    ctx.textAlign = 'left'
    return
  }

  if (spec.layout === 'top') {
    if (story) {
      let y = img ? 360 : 560
      ctx.fillStyle = C.signal
      ctx.font = `700 40px ${sans}`
      ctx.fillText(spec.kicker.toUpperCase(), pad, y)
      y += 250
      ctx.fillStyle = C.pop
      ctx.font = `600 260px ${serif}`
      ctx.fillText(`#${spec.rank ?? 1}`, pad - 8, y)
      y += 150
      ctx.fillStyle = C.white
      ctx.font = `600 84px ${serif}`
      wrap(ctx, spec.handle ?? '', w - pad * 2, 1).forEach((l) => ctx.fillText(l, pad, y))
      y += 70
      ctx.fillStyle = C.dim
      ctx.font = `500 40px ${sans}`
      ctx.fillText(spec.platform ?? '', pad, y)
      y += 60
      if (img) {
        const tw = w - pad * 2
        const th = Math.min(560, h - y - 460)
        if (th > 200) {
          thumb(ctx, img, pad, y, tw, th, 36)
          y += th + 40
        }
      } else y += 40
      if (spec.metrics?.length) {
        const list = spec.metrics.slice(0, 4)
        const half = Math.ceil(list.length / 2)
        metricsRow(ctx, list.slice(0, half), pad, y + 90, w - pad * 2, 96, sans)
        if (list.length > half) metricsRow(ctx, list.slice(half), pad, y + 270, w - pad * 2, 96, sans)
      }
      return
    }
    // Large.
    const right = img ? 330 : 0
    const tw = w - pad * 2 - (right ? right + 40 : 0)
    if (img) thumb(ctx, img, w - pad - right, 110, right, h - 230, 28)
    ctx.fillStyle = C.signal
    ctx.font = `700 24px ${sans}`
    ctx.fillText(spec.kicker.toUpperCase(), pad, 150)
    ctx.fillStyle = C.pop
    ctx.font = `600 150px ${serif}`
    ctx.fillText(`#${spec.rank ?? 1}`, pad - 4, 290)
    const rankW = ctx.measureText(`#${spec.rank ?? 1}`).width
    ctx.fillStyle = C.white
    ctx.font = `600 58px ${serif}`
    wrap(ctx, spec.handle ?? '', tw - rankW - 30, 1).forEach((l) => ctx.fillText(l, pad + rankW + 30, 240))
    ctx.fillStyle = C.dim
    ctx.font = `500 26px ${sans}`
    ctx.fillText(spec.platform ?? '', pad + rankW + 30, 282)
    if (spec.metrics?.length) metricsRow(ctx, spec.metrics.slice(0, 4), pad, 420, tw, 54, sans)
    return
  }

  // Tendance.
  if (story) {
    let y = 480
    ctx.fillStyle = C.signal
    ctx.font = `700 40px ${sans}`
    ctx.fillText(spec.kicker.toUpperCase(), pad, y)
    y += 120
    ctx.fillStyle = C.white
    ctx.font = `600 92px ${serif}`
    for (const l of wrap(ctx, spec.title ?? '', w - pad * 2, 4)) {
      ctx.fillText(l, pad, y)
      y += 108
    }
    y += 30
    ctx.fillStyle = C.dim
    ctx.font = `500 44px ${sans}`
    for (const l of wrap(ctx, spec.body ?? '', w - pad * 2, 5)) {
      ctx.fillText(l, pad, y)
      y += 62
    }
    if (spec.box) {
      y += 50
      ctx.font = `600 44px ${sans}`
      const lines = wrap(ctx, spec.box, w - pad * 2 - 100, 5)
      const bh = 130 + lines.length * 60
      ctx.fillStyle = C.pop
      roundRect(ctx, pad, y, w - pad * 2, bh, 40)
      ctx.fill()
      ctx.fillStyle = C.ink
      ctx.font = `700 32px ${sans}`
      ctx.fillText((spec.boxLabel ?? '').toUpperCase(), pad + 50, y + 80)
      ctx.font = `600 44px ${sans}`
      lines.forEach((l, i) => ctx.fillText(l, pad + 50, y + 150 + i * 60))
    }
    return
  }
  ctx.fillStyle = C.signal
  ctx.font = `700 24px ${sans}`
  ctx.fillText(spec.kicker.toUpperCase(), pad, 150)
  ctx.fillStyle = C.white
  ctx.font = `600 54px ${serif}`
  let y = 215
  for (const l of wrap(ctx, spec.title ?? '', w - pad * 2, 2)) {
    ctx.fillText(l, pad, y)
    y += 62
  }
  if (spec.box) {
    y += 10
    ctx.font = `600 26px ${sans}`
    const lines = wrap(ctx, spec.box, w - pad * 2 - 60, 3)
    const bh = 70 + lines.length * 36
    ctx.fillStyle = C.pop
    roundRect(ctx, pad, y, w - pad * 2, bh, 24)
    ctx.fill()
    ctx.fillStyle = C.ink
    ctx.font = `700 20px ${sans}`
    ctx.fillText((spec.boxLabel ?? '').toUpperCase(), pad + 30, y + 42)
    ctx.font = `600 26px ${sans}`
    lines.forEach((l, i) => ctx.fillText(l, pad + 30, y + 82 + i * 36))
  }
}

function medal(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rank: number, serif: string, sans: string) {
  ctx.fillStyle = 'rgba(255,197,49,0.18)'
  ctx.beginPath()
  ctx.arc(cx, cy, r * 1.18, 0, Math.PI * 2)
  ctx.fill()
  const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r)
  g.addColorStop(0, '#ffe08a')
  g.addColorStop(1, C.pop)
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = C.ink
  ctx.lineWidth = r * 0.03
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = C.ink
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `600 ${r * 0.9}px ${serif}`
  ctx.fillText(`#${rank}`, cx, cy - r * 0.06)
  ctx.font = `700 ${r * 0.16}px ${sans}`
  ctx.fillText('TOP 5', cx, cy + r * 0.56)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((b) => resolve(b), 'image/png')
    } catch {
      // Toile « salie » par une image sans CORS : on recommence sans elle.
      resolve(null)
    }
  })
}

/** L'image PNG d'une carte. Ne rejette jamais : sans vignette au besoin. */
export async function renderCard(spec: CardSpec, format: CardFormat): Promise<Blob> {
  try {
    await document.fonts?.ready
  } catch {
    /* polices système */
  }
  const { w, h } = CARD_SIZES[format]
  const img = spec.layout === 'badge' ? null : await loadImage(spec.thumbnail)
  for (const withImage of img ? [true, false] : [false]) {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) break
    draw(ctx, spec, format, withImage ? img : null)
    const blob = await toBlob(canvas)
    if (blob) return blob
  }
  // Dernier recours : une toile minimale de marque.
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (ctx) background(ctx, w, h)
  return (await toBlob(canvas)) ?? new Blob([], { type: 'image/png' })
}
