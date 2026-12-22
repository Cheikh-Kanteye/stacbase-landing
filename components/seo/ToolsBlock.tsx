'use client'

import { useState } from 'react'
import type { Lang } from '@/lib/copy'
import { HUBS, UI, toolHref, type HubId } from '@/lib/seo/site'

/**
 * Le bloc des 25 outils, commun à toutes les pages SEO. Les cinq onglets
 * restent tous dans le HTML (lisibles par les moteurs), seul l'actif s'affiche.
 * L'outil de la page n'est pas cliquable, un outil sans page n'a pas de lien,
 * l'écoute sociale porte « Bientôt ». Le titre est un paragraphe, pas un Hn.
 */
export function ToolsBlock({ lang, title, current, hub }: { lang: Lang; title: string; current: string; hub: HubId }) {
  const t = UI[lang]
  const [on, setOn] = useState<HubId>(hub)
  const hubs = HUBS[lang]

  return (
    <section className='sb-section' style={{ paddingTop: 0 }} aria-label={title}>
      <div className='sb-wrap'>
        <div className='sb-hubs'>
          <div className='sb-head'>
            <span className='sb-eyebrow'>{t.toolsEyebrow}</span>
            <p className='display-h2 sb-hubs__title'>{title}</p>
            <p className='sb-lead'>{t.toolsLead}</p>
          </div>
          <div className='sb-hubtabs' role='tablist' aria-label={t.toolsTabs}>
            {hubs.map((h) => (
              <button
                key={h.id}
                type='button'
                role='tab'
                id={`hubtab-${h.id}`}
                aria-controls={`hubpanel-${h.id}`}
                aria-selected={h.id === on}
                tabIndex={h.id === on ? 0 : -1}
                className='sb-hubtab'
                onClick={() => setOn(h.id)}
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
                  const i = hubs.findIndex((x) => x.id === on)
                  const next = hubs[(i + (e.key === 'ArrowRight' ? 1 : hubs.length - 1)) % hubs.length]
                  setOn(next.id)
                  document.getElementById(`hubtab-${next.id}`)?.focus()
                }}
              >
                {h.label} <span>{h.items.length}</span>
              </button>
            ))}
          </div>
          {hubs.map((h) => (
            <div key={h.id} id={`hubpanel-${h.id}`} role='tabpanel' aria-labelledby={`hubtab-${h.id}`} className={`sb-hubpanel${h.id === on ? ' is-on' : ''}`}>
              {h.items.map((tool) => {
                if (tool.id === current) {
                  return (
                    <span key={tool.id} className='sb-tool is-here' aria-current='page'>
                      <strong>{tool.name}</strong>
                      <span>{t.toolsHere}</span>
                    </span>
                  )
                }
                if (tool.soon) {
                  return (
                    <span key={tool.id} className='sb-tool'>
                      <strong>
                        {tool.name} <span className='sb-badge sb-badge--sun'>{t.toolsSoon}</span>
                      </strong>
                      <span>{tool.d}</span>
                    </span>
                  )
                }
                const href = toolHref(lang, tool.id)
                return href ? (
                  <a key={tool.id} className='sb-tool' href={href}>
                    <strong>{tool.name}</strong>
                    <span>{tool.d}</span>
                  </a>
                ) : (
                  <span key={tool.id} className='sb-tool'>
                    <strong>{tool.name}</strong>
                    <span>{tool.d}</span>
                  </span>
                )
              })}
            </div>
          ))}
          <p className='sb-hubs__foot'>
            {t.toolsFoot} <a href='/#membership'>{t.toolsFootLink}</a>
          </p>
        </div>
      </div>
    </section>
  )
}
