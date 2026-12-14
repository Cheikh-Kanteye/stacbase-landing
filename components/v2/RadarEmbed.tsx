'use client'

import { useEffect, useRef, useState } from 'react'
import type { Lang } from '@/lib/copy'
import { BOARD, embedFor } from '@/lib/radar-board'
import { PLATFORM_NAMES, type Platform } from '@/lib/radar'
import s from './Radar.module.css'

export interface EmbedTarget {
  id?: string
  platform: Platform
  url: string | null
  label: string
  thumbnail?: string | null
}

/** Délai sans chargement du lecteur avant de mettre en avant le lien direct. */
const SLOW_MS = 8000

/**
 * La vidéo jouée sur la page : le lecteur officiel (TikTok, Instagram,
 * YouTube sans cookie) n'est chargé qu'à l'ouverture, dans une fenêtre. Si
 * rien n'est intégrable, ou si le lecteur tarde, le lien « Voir sur … » reste
 * là.
 */
export default function RadarEmbed({ target, lang, onClose }: { target: EmbedTarget; lang: Lang; onClose: () => void }) {
  const t = BOARD[lang].embed
  const dialog = useRef<HTMLDialogElement>(null)
  const embed = embedFor(target)
  const [loaded, setLoaded] = useState(false)
  const [slow, setSlow] = useState(false)
  const name = PLATFORM_NAMES[target.platform]
  const link = target.url && /^https:\/\//i.test(target.url) ? target.url : null

  useEffect(() => {
    const el = dialog.current
    if (el && !el.open) el.showModal()
    const timer = window.setTimeout(() => setSlow(true), SLOW_MS)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <dialog
      ref={dialog}
      className={s.embedDialog}
      aria-label={t.title(name)}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) dialog.current?.close()
      }}
    >
      <div className={s.embedBody}>
        <div className={s.embedHead}>
          <b>{target.label}</b>
          <button type='button' className={s.embedClose} aria-label={t.close} onClick={() => dialog.current?.close()}>
            <svg aria-hidden width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
              <path d='M6 6l12 12M18 6 6 18' />
            </svg>
          </button>
        </div>
        {embed ? (
          <div className={s.embedFrame} data-vertical={embed.vertical || undefined} data-loaded={loaded || undefined}>
            <iframe
              src={embed.src}
              title={t.title(name)}
              allow='autoplay; encrypted-media; picture-in-picture; fullscreen'
              allowFullScreen
              referrerPolicy='strict-origin-when-cross-origin'
              onLoad={() => setLoaded(true)}
            />
          </div>
        ) : target.thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className={s.embedThumb} src={target.thumbnail} alt='' referrerPolicy='no-referrer' />
        ) : null}
        {link ? (
          <p className={s.embedFoot} data-slow={!embed || (slow && !loaded) || undefined}>
            {embed ? <span>{t.fallback}</span> : null}
            <a href={link} target='_blank' rel='noopener noreferrer nofollow'>
              {t.open(name)} ↗
            </a>
          </p>
        ) : null}
      </div>
    </dialog>
  )
}
