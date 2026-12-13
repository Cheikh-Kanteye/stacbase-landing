import type { Metadata } from 'next'
import type { Lang } from '@/lib/copy'
import { RADAR_META, RADAR_PATH } from '@/lib/radar'
import { Radar } from './Radar'

const SITE = 'https://stacbase.com'

/** Métadonnées d'une des deux versions : canonique, hreflang croisés, aperçu de partage. */
export function radarMetadata(lang: Lang): Metadata {
  const meta = RADAR_META[lang]
  const url = `${SITE}${RADAR_PATH[lang]}`
  return {
    title: meta.title,
    description: meta.description,
    alternates: {
      canonical: url,
      languages: { fr: `${SITE}${RADAR_PATH.fr}`, en: `${SITE}${RADAR_PATH.en}`, 'x-default': `${SITE}${RADAR_PATH.fr}` },
    },
    openGraph: {
      type: 'website',
      title: meta.ogTitle,
      description: meta.description,
      url,
      siteName: 'Stacbase',
      locale: lang === 'fr' ? 'fr_FR' : 'en_US',
      images: [{ url: '/media/stacbase-logo-poster.jpg', width: 1600, height: 400, alt: 'Stacbase' }],
    },
    twitter: { card: 'summary_large_image', title: meta.ogTitle, description: meta.description },
  }
}

export function RadarPage({ lang }: { lang: Lang }) {
  return <Radar lang={lang} />
}
