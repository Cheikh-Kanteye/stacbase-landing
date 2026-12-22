import type { Lang } from '@/lib/copy'
import { seoPagesIn, type SeoPage } from './load'
import { HUBS, toolHref } from './site'

/**
 * Pages d'index des répertoires SEO (/fr/fonctionnalites, /fr/alternatives,
 * /fr/pays, /en/features, /en/countries) : elles relient toutes les fiches,
 * comme le demande le plan d'acquisition (« une page qui liste tous les
 * comparatifs »).
 */
type Hub = {
  lang: Lang
  path: string
  alt?: string
  title: string
  description: string
  h1: string
  lead: string
  groups: () => { title: string; pages: SeoPage[] }[]
}

const byTools = (lang: Lang, dir: string) => () => {
  const pages = seoPagesIn(dir)
  return HUBS[lang]
    .map((hub) => ({
      title: hub.label,
      pages: hub.items.flatMap((tool) => {
        const href = toolHref(lang, tool.id)
        const page = pages.find((p) => p.path === href)
        return page ? [page] : []
      }),
    }))
    .filter((g) => g.pages.length)
}

export const HUB_PAGES: Record<string, Hub> = {
  '/fr/fonctionnalites': {
    lang: 'fr',
    path: '/fr/fonctionnalites',
    alt: '/en/features',
    title: 'Fonctionnalités : les outils marketing de Stacbase | Stacbase',
    description:
      'Publication de posts, pubs Facebook, Instagram et Google, e-mailing, WhatsApp, CRM gratuit, factures, notes et signature électronique : les fonctionnalités de Stacbase.',
    h1: 'Les fonctionnalités de Stacbase',
    lead: 'Plus de 25 outils marketing dans un seul espace, rangés en cinq espaces. Chaque page détaille un outil, ce qu’il remplace et ce qu’il coûte.',
    groups: byTools('fr', '/fr/fonctionnalites'),
  },
  '/fr/alternatives': {
    lang: 'fr',
    path: '/fr/alternatives',
    title: 'Comparatifs : Stacbase face aux autres outils marketing | Stacbase',
    description:
      'HubSpot, Hootsuite, Brevo, Mailchimp, Trello… Stacbase comparé besoin par besoin et prix pour 5 personnes, avec ce que chaque outil fait mieux que nous.',
    h1: 'Stacbase comparé aux autres outils marketing',
    lead: 'Des comparatifs honnêtes, besoin par besoin, avec les prix publics relevés le 9 décembre 2026 et ce que chaque concurrent fait mieux.',
    groups: () => [{ title: 'Comparatifs', pages: [...seoPagesIn('/fr/comparatifs'), ...seoPagesIn('/fr/alternatives')] }],
  },
  '/fr/pays': {
    lang: 'fr',
    path: '/fr/pays',
    title: 'Stacbase pour les agences d’Afrique francophone | Stacbase',
    description:
      'Agences de communication digitale de Dakar, Abidjan, Douala, Kinshasa et 12 autres pays : pubs sans compte, posts, WhatsApp en masse et CRM gratuit.',
    h1: 'Stacbase pour les agences d’Afrique francophone',
    lead: 'Une page par pays, avec ce qui compte pour une agence de communication digitale sur place et trois missions types.',
    groups: () => [{ title: 'Pays', pages: seoPagesIn('/fr/pays') }],
  },
  '/en/features': {
    lang: 'en',
    path: '/en/features',
    alt: '/fr/fonctionnalites',
    title: 'Features: Stacbase’s marketing tools in one workspace | Stacbase',
    description:
      'Social media scheduling, Facebook, Instagram and Google ads, email marketing, WhatsApp, a free CRM, invoices, notes and e-signatures: every Stacbase feature.',
    h1: 'Stacbase features',
    lead: '25+ marketing tools in one workspace, organised in five spaces. Each page covers one tool, what it replaces and what it costs.',
    groups: byTools('en', '/en/features'),
  },
  '/en/countries': {
    lang: 'en',
    path: '/en/countries',
    title: 'Stacbase for digital marketing agencies by country | Stacbase',
    description: 'Digital marketing agencies in Kenya, India and Pakistan: ads without an account, posts, WhatsApp bulk messaging and a free CRM, for $20 a month.',
    h1: 'Stacbase for digital marketing agencies',
    lead: 'One page per country, with what matters to a local digital agency and three sample projects.',
    groups: () => [{ title: 'Countries', pages: seoPagesIn('/en/countries') }],
  },
}

