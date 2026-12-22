import type { MetadataRoute } from 'next'
import { BETTING_PATH } from '@/lib/betting'
import { RADAR_PATH } from '@/lib/radar'
import { HUB_PAGES } from '@/lib/seo/hubs'
import { allSeoPages } from '@/lib/seo/load'
import { SITE } from '@/lib/seo/site'

// Site statique : le plan du site est écrit une fois, au build (out/sitemap.xml).
export const dynamic = 'force-static'

const pair = (fr: string, en: string, xDefault: string) => ({ languages: { fr: `${SITE}${fr}`, en: `${SITE}${en}`, 'x-default': `${SITE}${xDefault}` } })

export default function sitemap(): MetadataRoute.Sitemap {
  const existing: MetadataRoute.Sitemap = [
    { url: `${SITE}/` },
    { url: `${SITE}${BETTING_PATH.fr}`, alternates: pair(BETTING_PATH.fr, BETTING_PATH.en, BETTING_PATH.fr) },
    { url: `${SITE}${BETTING_PATH.en}`, alternates: pair(BETTING_PATH.fr, BETTING_PATH.en, BETTING_PATH.fr) },
    { url: `${SITE}${RADAR_PATH.fr}`, alternates: pair(RADAR_PATH.fr, RADAR_PATH.en, RADAR_PATH.fr) },
    { url: `${SITE}${RADAR_PATH.en}`, alternates: pair(RADAR_PATH.fr, RADAR_PATH.en, RADAR_PATH.fr) },
    { url: `${SITE}/adafri` },
    { url: `${SITE}/careers` },
  ]

  const hubs: MetadataRoute.Sitemap = Object.values(HUB_PAGES).map((hub) => ({
    url: `${SITE}${hub.path}`,
    alternates: hub.alt
      ? hub.lang === 'fr'
        ? pair(hub.path, hub.alt, hub.alt)
        : pair(hub.alt, hub.path, hub.path)
      : undefined,
  }))

  const pages: MetadataRoute.Sitemap = allSeoPages().map((p) => {
    const languages: Record<string, string> = {}
    if (p.alternates.fr && p.alternates.en) {
      languages.fr = p.alternates.fr
      languages.en = p.alternates.en
      languages['x-default'] = p.alternates.xDefault
    }
    return { url: `${SITE}${p.path}`, alternates: Object.keys(languages).length ? { languages } : undefined }
  })

  return [...existing, ...hubs, ...pages]
}
