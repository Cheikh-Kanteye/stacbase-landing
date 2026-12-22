import { LINKS, type Lang } from '@/lib/copy'
import { seoPagesIn } from '@/lib/seo/load'
import { UI } from '@/lib/seo/site'
import { DocLang } from './DocLang'

export const ArrowUp = () => (
  <svg aria-hidden width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2.2' strokeLinecap='round' strokeLinejoin='round'>
    <path d='M7 17 17 7M9 7h8v8' />
  </svg>
)

/**
 * Barre de navigation des pages SEO, posée en haut du héros sombre. Sur
 * petit écran, les liens passent dans un menu <details> : rien à charger.
 */
export function SeoNav({ lang, current, other }: { lang: Lang; current?: string; other: string }) {
  const t = UI[lang]
  return (
    <div className='sb-hero__top'>
      <DocLang lang={lang} />
      <nav className='sb-nav' aria-label={t.navLabel}>
        <a className='sb-nav__brand' href='/'>
          stacbase
        </a>
        <div className='sb-nav__links'>
          {t.nav.map(([href, label]) => (
            <a key={href} href={href} aria-current={current === href ? 'page' : undefined}>
              {label}
            </a>
          ))}
          <a href={LINKS.login}>{t.login}</a>
        </div>
        <a className='sb-nav__lang' href={other} hrefLang={lang === 'fr' ? 'en' : 'fr'} lang={lang === 'fr' ? 'en' : 'fr'}>
          {lang === 'fr' ? 'EN' : 'FR'}
          <span className='sr-only'> · {t.otherLang}</span>
        </a>
        <a className='sb-btn sb-btn--sun' href={LINKS.signup}>
          {t.signup}
        </a>
        <details className='sb-nav__more'>
          <summary aria-label={t.menu}>
            <svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' aria-hidden='true'>
              <path d='M4 7h16M4 12h16M4 17h16' />
            </svg>
          </summary>
          <div className='sb-nav__sheet'>
            {t.nav.map(([href, label]) => (
              <a key={href} href={href}>
                {label}
              </a>
            ))}
            <a href={LINKS.login}>{t.login}</a>
            <a className='sb-btn sb-btn--sun' href={LINKS.signup}>
              {t.signup}
            </a>
          </div>
        </details>
      </nav>
    </div>
  )
}

/** Pied de page : toutes les pages SEO de la langue, plus les liens du site. */
export function SeoFooter({ lang }: { lang: Lang }) {
  const t = UI[lang]
  const cols: { title: string; links: { href: string; label: string }[] }[] =
    lang === 'fr'
      ? [
          { title: t.footer.features, links: seoPagesIn('/fr/fonctionnalites').map((p) => ({ href: p.path, label: p.name })) },
          {
            title: t.footer.compare,
            links: [...seoPagesIn('/fr/comparatifs'), ...seoPagesIn('/fr/alternatives')].map((p) => ({ href: p.path, label: p.name })),
          },
          { title: t.footer.countries, links: seoPagesIn('/fr/pays').map((p) => ({ href: p.path, label: p.name })) },
        ]
      : [
          { title: t.footer.features, links: seoPagesIn('/en/features').map((p) => ({ href: p.path, label: p.name })) },
          { title: t.footer.countries, links: seoPagesIn('/en/countries').map((p) => ({ href: p.path, label: p.name })) },
        ]
  cols.push({ title: 'Stacbase', links: t.footer.links.map(([href, label]) => ({ href, label })) })

  return (
    <footer className='sb-wrap sb-footer'>
      <div className='sb-footer__cols'>
        <div className='sb-footer__brand'>
          <a href='/'>stacbase</a>
          <span>Use. Pay. Co-own.</span>
        </div>
        {cols.map((col) => (
          <div key={col.title} className='sb-footer__col'>
            <p>{col.title}</p>
            <ul>
              {col.links.map((l) => (
                <li key={l.href}>
                  <a href={l.href}>{l.label}</a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className='sb-footer__meta'>
        <span>© {new Date().getFullYear()} Stacbase</span>
        <nav aria-label={lang === 'fr' ? 'Liens légaux et réseaux' : 'Legal and social links'}>
          <a href={LINKS.privacy}>{t.footer.privacy}</a>
          <a href={LINKS.terms}>{t.footer.terms}</a>
          <a href={LINKS.linkedin} target='_blank' rel='noreferrer'>
            LinkedIn
          </a>
          <a href={LINKS.instagram} target='_blank' rel='noreferrer'>
            Instagram
          </a>
          <a href={LINKS.facebook} target='_blank' rel='noreferrer'>
            Facebook
          </a>
          <a href={LINKS.tiktok} target='_blank' rel='noreferrer'>
            TikTok
          </a>
        </nav>
      </div>
    </footer>
  )
}
