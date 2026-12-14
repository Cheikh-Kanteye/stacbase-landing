'use client'

import { useEffect, useRef, useState } from 'react'
import { LINKS, type Lang } from '@/lib/copy'
import { RADAR, radarShareUrl, type ShareSource } from '@/lib/radar'
import { CARD_SIZES, renderCard, type CardFormat, type CardLayout, type CardSpec } from '@/lib/radar-card'
import s from './RadarShare.module.css'

/** Ce qu'on partage : la carte à dessiner, le texte d'accompagnement et la cible du lien profond. */
export interface ShareRequest {
  layout: CardLayout
  spec: Omit<CardSpec, 'url' | 'layout'>
  text: string
  country: string
  target: { top?: number; trend?: string }
  /** Début du nom du fichier (« stacbase-radar-top2-sn-2026-12-13 »). */
  file: string
}

/** Lien WhatsApp / LinkedIn avec le texte déjà écrit. */
export const whatsappHref = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`
export const linkedinHref = (text: string) => `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`

/**
 * La fenêtre de partage d'une carte : aperçu, format Story ou large,
 * téléchargement, partage natif avec le fichier (mobile), WhatsApp, LinkedIn,
 * copie du lien. Chargée à la demande (avec le dessin <canvas>).
 */
export default function RadarShare({ request, lang, onClose }: { request: ShareRequest; lang: Lang; onClose: (shared: boolean) => void }) {
  const t = RADAR[lang].shareKit
  const dialog = useRef<HTMLDialogElement>(null)
  const [format, setFormat] = useState<CardFormat>('story')
  const [blob, setBlob] = useState<Blob | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [canNative, setCanNative] = useState(false)
  const [copied, setCopied] = useState(false)
  const [shared, setShared] = useState(false)

  useEffect(() => {
    const el = dialog.current
    if (el && !el.open) el.showModal()
  }, [])

  useEffect(() => {
    let alive = true
    let made: string | null = null
    setBlob(null)
    setPreview(null)
    const display = `stacbase.com${lang === 'en' ? '/en' : ''}/radar`
    renderCard({ ...request.spec, layout: request.layout, url: display }, format).then((b) => {
      if (!alive) return
      made = URL.createObjectURL(b)
      setBlob(b)
      setPreview(made)
      try {
        const file = new File([b], 'radar.png', { type: 'image/png' })
        setCanNative(typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] }))
      } catch {
        setCanNative(false)
      }
    })
    return () => {
      alive = false
      if (made) URL.revokeObjectURL(made)
    }
  }, [request, format, lang])

  const link = (source: ShareSource) => radarShareUrl(lang, request.country, source, request.target)
  const fileName = `${request.file}-${format}.png`
  const done = () => setShared(true)

  const download = () => {
    if (!preview) return
    const a = document.createElement('a')
    a.href = preview
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    a.remove()
    done()
  }

  const native = async () => {
    if (!blob) return
    try {
      await navigator.share({ files: [new File([blob], fileName, { type: 'image/png' })], text: `${request.text} ${link('story')}` })
      done()
    } catch {
      /* partage annulé */
    }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${request.text} ${link('copy')}`)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
      done()
    } catch {
      setCopied(false)
    }
  }

  const close = () => {
    dialog.current?.close()
  }

  const { w, h } = CARD_SIZES[format]
  return (
    <dialog
      ref={dialog}
      className={s.shareDialog}
      aria-labelledby='share-title'
      onClose={() => onClose(shared)}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className={s.shareBody}>
        <header className={s.shareHead}>
          <h2 id='share-title'>{t.titles[request.layout]}</h2>
          <button type='button' className={s.shareClose} onClick={close} aria-label={t.close}>
            <svg aria-hidden width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
              <path d='M6 6l12 12M18 6 6 18' />
            </svg>
          </button>
        </header>
        <div className={s.formats} role='group' aria-label={t.formatLabel}>
          {(['story', 'wide'] as CardFormat[]).map((f) => (
            <button key={f} type='button' aria-pressed={format === f} onClick={() => setFormat(f)}>
              {t.formats[f]}
            </button>
          ))}
        </div>
        <div className={s.preview} data-format={format} style={{ aspectRatio: `${w} / ${h}` }} aria-busy={!preview || undefined}>
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt={t.previewAlt} width={w} height={h} />
          ) : (
            <span>{t.preparing}</span>
          )}
        </div>
        <div className={s.shareActions}>
          {canNative ? (
            <button type='button' className={s.shareMain} onClick={native} disabled={!blob}>
              {t.native}
            </button>
          ) : null}
          <button type='button' className={canNative ? s.shareAlt : s.shareMain} onClick={download} disabled={!preview}>
            {t.download}
          </button>
          <a className={s.shareAlt} href={whatsappHref(`${request.text} ${link('whatsapp')}`)} target='_blank' rel='noopener noreferrer' onClick={done}>
            WhatsApp
          </a>
          <a className={s.shareAlt} href={linkedinHref(`${request.text} ${link('linkedin')}`)} target='_blank' rel='noopener noreferrer' onClick={done}>
            LinkedIn
          </a>
          <button type='button' className={s.shareAlt} onClick={copy}>
            {copied ? t.copied : t.copy}
          </button>
        </div>
        <p className={s.sr} aria-live='polite'>
          {copied ? t.copied : ''}
        </p>
        {shared ? <Thanks lang={lang} /> : null}
      </div>
    </dialog>
  )
}

/** Le merci après un partage, avec l'appel à suivre sa marque. */
export function Thanks({ lang }: { lang: Lang }) {
  const t = RADAR[lang]
  return (
    <div className={s.thanks} role='status'>
      <span>{t.toast.thanks}</span>
      <a href={LINKS.signup}>{t.cta.follow}</a>
    </div>
  )
}
