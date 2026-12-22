import type { Metadata } from 'next'
import { HUB_PAGES } from '@/lib/seo/hubs'
import { SITE, UI } from '@/lib/seo/site'
import { SeoFooter, SeoNav } from './SeoChrome'
import { JsonLd } from './SeoPage'
import './stacbase.css'

export function hubMetadata(path: string): Metadata {
  const hub = HUB_PAGES[path]
  const url = `${SITE}${hub.path}`
  const languages: Record<string, string> = { [hub.lang]: url }
  if (hub.alt) languages[hub.lang === 'fr' ? 'en' : 'fr'] = `${SITE}${hub.alt}`
  languages['x-default'] = hub.alt && hub.lang === 'fr' ? `${SITE}${hub.alt}` : url
  return {
    title: { absolute: hub.title },
    description: hub.description,
    alternates: { canonical: url, languages },
    openGraph: {
      type: 'website',
      siteName: 'Stacbase',
      title: hub.h1,
      description: hub.description,
      url,
      locale: hub.lang === 'fr' ? 'fr_FR' : 'en_US',
      images: [{ url: '/media/stacbase-logo-poster.jpg', width: 1600, height: 400, alt: 'Stacbase' }],
    },
  }
}

export function HubIndex({ path }: { path: string }) {
  const hub = HUB_PAGES[path]
  const t = UI[hub.lang]
  const groups = hub.groups()
  const list = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: hub.h1,
    itemListElement: groups.flatMap((g) => g.pages).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}${p.path}`, name: p.name })),
  }
  return (
    <div className='sb' lang={hub.lang}>
      <JsonLd data={list} />
      <header className='sb-hero sb-on-dark'>
        <SeoNav lang={hub.lang} current={hub.path} other={hub.alt ?? (hub.lang === 'fr' ? '/en/features' : '/fr/fonctionnalites')} />
        <div className='sb-wrap sb-hero__grid' style={{ gridTemplateColumns: 'minmax(0, 1fr)' }}>
          <div className='sb-hero__copy'>
            <p className='sb-eyebrow sb-crumbs'>
              <i aria-hidden />
              <a href='/'>{t.home}</a>
            </p>
            <h1>{hub.h1}</h1>
            <p className='sb-lead'>{hub.lead}</p>
          </div>
        </div>
      </header>
      <main className='sb-section'>
        <div className='sb-wrap'>
          {groups.map((g) => (
            <section key={g.title} className='sb-index__group' aria-labelledby={`g-${g.title}`}>
              <div className='sb-head'>
                <h2 id={`g-${g.title}`} className='display-h2'>
                  {g.title}
                </h2>
              </div>
              <ul className='sb-index'>
                {g.pages.map((p) => (
                  <li key={p.path}>
                    <a className='sb-module' href={p.path}>
                      <strong>{p.name}</strong>
                      <p>{p.meta}</p>
                      <span className='sb-module__go'>{t.discover}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </main>
      <SeoFooter lang={hub.lang} />
    </div>
  )
}
