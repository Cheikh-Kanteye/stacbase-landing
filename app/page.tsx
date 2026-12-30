import type { Metadata } from 'next'
import { Home } from '@/components/v2/Home'

const title = 'All-in-One Marketing Software for Agencies | Stacbase'
const description =
  'Built for digital marketers, owned by them. 25+ tools in one workspace (post publishing, notes, ads, mailing, invoices), one membership from $0, and co-ownership shares on Pro and Large.'

export const metadata: Metadata = {
  title,
  description,
  // Une seule adresse pour l'accueil : le français s'y choisit d'un clic, sans adresse à lui.
  alternates: { canonical: 'https://stacbase.com/', languages: { en: 'https://stacbase.com/', 'x-default': 'https://stacbase.com/' } },
  openGraph: {
    title,
    description: 'Built for digital marketers. Owned by them.',
    url: 'https://stacbase.com/',
    images: [{ url: '/media/stacbase-logo-poster.jpg', width: 1600, height: 400, alt: 'Stacbase' }],
  },
}

export default function Page() {
  return <Home />
}
