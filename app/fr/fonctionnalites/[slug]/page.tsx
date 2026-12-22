import { SeoPageView, seoMetadata } from '@/components/seo/SeoPage'
import { seoPage, seoPagesIn } from '@/lib/seo/load'

const DIR = '/fr/fonctionnalites'

export const dynamicParams = false

export function generateStaticParams() {
  return seoPagesIn(DIR).map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  return seoMetadata(seoPage(DIR, (await params).slug))
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  return <SeoPageView page={seoPage(DIR, (await params).slug)} />
}
