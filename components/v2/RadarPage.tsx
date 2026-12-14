import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import type { Lang } from '@/lib/copy'
import { RADAR_META, RADAR_PATH } from '@/lib/radar'
import { Radar } from './Radar'

const SITE = 'https://stacbase.com'

// La maquette du radar : Space Grotesk pour les titres (déjà chargée), Inter pour le texte.
const inter = Inter({ subsets: ['latin'], weight: ['400', '500', '600', '700'], display: 'swap', variable: '--font-inter' })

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
      description: meta.ogDescription,
      url,
      siteName: 'Stacbase',
      locale: lang === 'fr' ? 'fr_FR' : 'en_US',
      alternateLocale: lang === 'fr' ? ['en_US'] : ['fr_FR'],
      images: [{ url: `${SITE}${meta.ogImage}`, width: 1200, height: 630, alt: meta.ogAlt, type: 'image/png' }],
    },
    twitter: { card: 'summary_large_image', title: meta.ogTitle, description: meta.ogDescription, images: [`${SITE}${meta.ogImage}`] },
  }
}

export function RadarPage({ lang }: { lang: Lang }) {
  return <Radar lang={lang} fontClass={inter.variable} />
}
