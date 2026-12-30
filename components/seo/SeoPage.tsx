import type { Metadata } from 'next'
import { Fragment } from 'react'
import { breadcrumbSchema, faqSchema, type Cta, type PriceCard, type SeoPage as Page, type Section, type Table } from '@/lib/seo/load'
import { BETTING_PATH } from '@/lib/betting'
import { MAILBOX_GUIDES, type MailboxGuide } from '@/lib/seo/mailbox-guide'
import { SITE, UI, linksToBetting } from '@/lib/seo/site'
import { ArrowUp, SeoFooter, SeoNav } from './SeoChrome'
import { ToolsBlock } from './ToolsBlock'
import './stacbase.css'

/** Métadonnées d'une page : title, meta, canonique, hreflang, aperçu de partage. */
export function seoMetadata(page: Page): Metadata {
  const url = `${SITE}${page.path}`
  const languages: Record<string, string> = {}
  if (page.alternates.fr) languages.fr = page.alternates.fr
  if (page.alternates.en) languages.en = page.alternates.en
  languages['x-default'] = page.alternates.xDefault
  return {
    title: { absolute: page.title },
    description: page.meta,
    alternates: { canonical: url, languages },
    openGraph: {
      type: 'website',
      siteName: 'Stacbase',
      title: page.ogTitle,
      description: page.ogDescription,
      url,
      locale: page.lang === 'fr' ? 'fr_FR' : 'en_US',
      images: [{ url: '/media/stacbase-logo-poster.jpg', width: 1600, height: 400, alt: 'Stacbase' }],
    },
  }
}

/** Données structurées sûres dans un <script> (pas de « </script> » possible). */
export function JsonLd({ data }: { data: unknown }) {
  return <script type='application/ld+json' dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
}

function Button({ cta, dark, className = '' }: { cta: Cta; dark?: boolean; className?: string }) {
  const style = cta.primary ? 'sb-btn--sun' : dark ? 'sb-btn--line-night' : 'sb-btn--line'
  return (
    <a className={`sb-btn ${style} ${className}`} href={cta.href}>
      {cta.label}
      {cta.external ? <ArrowUp /> : null}
    </a>
  )
}

function Head({ eyebrow, title, lead, center, lang }: { eyebrow?: string; title: string; lead?: string; center?: boolean; lang: Page['lang'] }) {
  const label = eyebrow ? (UI[lang].eyebrows as Record<string, string>)[eyebrow] ?? (lang === 'fr' ? eyebrow : undefined) : undefined
  return (
    <div className={`sb-head${center ? ' sb-head--center' : ''}`}>
      {label ? <span className='sb-eyebrow'>{label}</span> : null}
      <h2 className='display-h2'>{title}</h2>
      {lead ? <p className='sb-lead'>{lead}</p> : null}
    </div>
  )
}

/** Une cellule « ✓ Inclus » : le symbole devient une classe (lue aussi en texte caché). */
function Cell({ text, us }: { text: string; us?: boolean }) {
  const m = text.match(/^([✓±✕])\s*(.*)$/)
  const cls = m ? { '✓': 'is-yes', '±': 'is-opt', '✕': 'is-no' }[m[1] as '✓' | '±' | '✕'] : ''
  return <td className={`${us ? 'is-us ' : ''}${cls}`}>{m ? m[2] : text}</td>
}

function CompareTable({ table, legend }: { table: Table; legend?: string }) {
  const [, , ...them] = table.head
  return (
    <div className='sb-cmp-wrap' tabIndex={0} role='region' aria-label={table.head.join(' · ')}>
      <table className='sb-cmp'>
        {legend ? <caption className='sr-only'>{legend}</caption> : null}
        <thead>
          <tr>
            <th scope='col'>{table.head[0]}</th>
            <th scope='col' className='is-us'>
              {table.head[1]}
            </th>
            {them.map((h) => (
              <th key={h} scope='col'>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row) => (
            <tr key={row[0]}>
              <th scope='row'>{row[0]}</th>
              <Cell text={row[1]} us />
              {row.slice(2).map((c, i) => (
                <Cell key={i} text={c} />
              ))}
            </tr>
          ))}
        </tbody>
        {table.foot ? (
          <tfoot>
            <tr>
              <th scope='row'>{table.foot[0]}</th>
              <td className='is-us'>{table.foot[1]}</td>
              {table.foot.slice(2).map((c, i) => (
                <td key={i}>{c}</td>
              ))}
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  )
}

function PriceTable({ table }: { table: Table }) {
  return (
    <div className='sb-cmp-wrap' tabIndex={0} role='region' aria-label={table.head.join(' · ')}>
      <table className='sb-cmp'>
        <thead>
          <tr>
            {table.head.map((h) => (
              <th key={h} scope='col'>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, i) => (
            <tr key={row[0]}>
              <th scope='row' className={i === 0 ? 'is-us' : undefined}>
                {row[0]}
              </th>
              {row.slice(1).map((c, k) => (
                <td key={k} className={i === 0 ? 'is-us' : undefined}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Offer({ card, lang }: { card: PriceCard; lang: Page['lang'] }) {
  // « soit 0,80 $ par outil · 0,64 $ en paiement annuel » : la ligne du prix unitaire.
  const unit = card.items.filter((x) => /par outil|per tool|paiement annuel|annual billing/.test(x))
  const [quota, ...rest] = card.items.filter((x) => !unit.includes(x))
  const pro = card.recommended
  return (
    <article className={`sb-offer${pro ? ' sb-offer--pro' : ''}`}>
      <p className='sb-offer__plan'>
        {card.name}
        {pro ? <span className='sb-badge sb-badge--sun'>{lang === 'fr' ? 'Recommandé' : 'Recommended'}</span> : null}
      </p>
      <p className='sb-offer__price'>
        {card.price} <small>{card.unit}</small>
      </p>
      {unit.length ? <p className='sb-offer__unit'>{unit.join(' · ')}</p> : null}
      {quota ? <p className='sb-offer__quota'>{quota}</p> : null}
      <ul className='sb-offer__list'>
        {rest.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      {card.cta ? (
        <a className={`sb-btn ${pro ? 'sb-btn--sun' : 'sb-btn--ink'}`} href={card.cta.href}>
          {card.cta.label}
        </a>
      ) : null}
    </article>
  )
}

function Block({ section, page }: { section: Section; page: Page }) {
  const lang = page.lang
  const t = UI[lang]
  switch (section.type) {
    case 'upc':
      return page.upc ? (
        <section className='sb-coown sb-on-dark' aria-label='Use. Pay. Co-own.'>
          <div className='sb-coown__grid'>
            <div className='sb-coown__item'>
              <p className='sb-coown__word'>Use.</p>
              <p>{page.upc.use}</p>
            </div>
            <div className='sb-coown__item'>
              <p className='sb-coown__word'>Pay.</p>
              <p>{page.upc.pay}</p>
            </div>
            <div className='sb-coown__item sb-coown__item--own'>
              <p className='sb-coown__word'>Co-own.</p>
              <p>{page.upc.own}</p>
            </div>
          </div>
          <div className='sb-coown__foot'>
            <p>{page.upc.fine}</p>
            <a className='sb-btn sb-btn--paper' href='/#manifesto'>
              {t.coOwnCta}
            </a>
          </div>
        </section>
      ) : null
    case 'tools':
      return <ToolsBlock lang={lang} title={page.tools.title} current={page.tools.current} hub={page.tools.hub} />
    case 'prose':
      return (
        <section className='sb-section'>
          <div className='sb-wrap sb-what__grid'>
            <div className='sb-what__head'>
              {section.eyebrow && (t.eyebrows as Record<string, string>)[section.eyebrow] ? (
                <span className='sb-eyebrow'>{(t.eyebrows as Record<string, string>)[section.eyebrow]}</span>
              ) : null}
              <h2 className='display-h2'>{section.h2}</h2>
            </div>
            <div className='sb-what__body'>
              {section.paras.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </div>
        </section>
      )
    case 'panels':
      return (
        <div className='sb-panels'>
          {section.items.map((item, i) => {
            const cut = item.h2.indexOf('. ')
            const verb = cut > 0 ? item.h2.slice(0, cut + 1) : ''
            const kw = cut > 0 ? item.h2.slice(cut + 2) : item.h2
            const tone = ['sb-panel--cream', 'sb-panel--sand', 'sb-panel--violet'][i % 3]
            const last = i === section.items.length - 1
            return (
              <section key={item.h2} className={`sb-panel ${tone}`}>
                <h2>
                  {verb ? <span className='sb-panel__verb'>{verb}</span> : null}
                  <span className='sb-panel__kw'>{kw}</span>
                </h2>
                <p>{item.p}</p>
                {item.chips ? (
                  <p className='sb-panel__proof'>
                    {item.chips.map((c) => (
                      <span key={c} className='sb-badge sb-badge--soft'>
                        {c}
                      </span>
                    ))}
                  </p>
                ) : null}
                {last && section.cta ? <Button cta={section.cta} dark={tone === 'sb-panel--violet'} /> : null}
              </section>
            )
          })}
        </div>
      )
    case 'diff':
      return (
        <section className='sb-section'>
          <div className='sb-wrap'>
            <Head eyebrow={section.eyebrow} title={section.h2} lang={lang} />
            <div className='sb-diff'>
              {section.items.map((d) => (
                <div key={d.word} className={`sb-diff__card${d.word === 'Co-own.' ? ' sb-diff__card--own' : ''}`}>
                  <span className='sb-diff__word'>{d.word}</span>
                  <p className='sb-diff__big'>{d.big}</p>
                  {d.label ? <p className='sb-diff__label'>{d.label}</p> : null}
                  {d.p ? <p>{d.p}</p> : null}
                </div>
              ))}
            </div>
          </div>
        </section>
      )
    case 'compare':
      return (
        <section className='sb-section' id={section.id} style={{ paddingTop: 0 }}>
          <div className='sb-wrap'>
            <Head eyebrow={section.eyebrow} title={section.h2} lang={lang} />
            <CompareTable table={section.table} legend={t.legend} />
            <p className='sb-legal'>
              {t.legend} {section.note}
            </p>
          </div>
        </section>
      )
    case 'pricing':
      return (
        <section className='sb-section' style={page.kind === 'comparative' ? { paddingTop: 0 } : undefined}>
          <div className='sb-wrap'>
            <Head eyebrow={section.eyebrow} title={section.h2} lead={section.lead} center={page.kind !== 'comparative'} lang={lang} />
            {section.cards.length ? (
              <div className='sb-access'>
                {section.cards.map((c) => (
                  <Offer key={c.name} card={c} lang={lang} />
                ))}
              </div>
            ) : null}
            {section.table ? <PriceTable table={section.table} /> : null}
            {section.note ? <p className='sb-legal'>{section.note}</p> : null}
            {section.also ? (
              <p className='sb-also'>
                {section.also} <a href='/#membership'>{lang === 'fr' ? 'Comparer les plans' : 'Compare plans'}</a>
              </p>
            ) : null}
          </div>
        </section>
      )
    case 'toolsList':
      return (
        <section className='sb-section' style={{ paddingTop: 0 }}>
          <div className='sb-wrap'>
            <Head eyebrow={section.eyebrow} title={section.h2} lang={lang} />
            <ul className='sb-tools-list'>
              {section.items.map((x) => (
                <li key={x.name}>
                  {x.href ? (
                    <a className='sb-module' href={x.href}>
                      <strong>{x.name}</strong>
                      <p>{x.desc}</p>
                      <span className='sb-module__go'>{t.discover}</span>
                    </a>
                  ) : (
                    <div className='sb-module'>
                      <strong>{x.name}</strong>
                      <p>{x.desc}</p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )
    case 'cards': {
      const head = <Head eyebrow={section.eyebrow} title={section.h2} lead={section.lead} lang={lang} />
      if (section.variant === 'steps') {
        return (
          <section className='sb-section'>
            <div className='sb-wrap'>
              {head}
              <ol className='sb-steps'>
                {section.items.map((s, i) => (
                  <li key={s.title} className='sb-step'>
                    <span className='sb-step__n' aria-hidden>
                      {i + 1}
                    </span>
                    <h3>{s.title}</h3>
                    {s.p ? <p>{s.p}</p> : null}
                    {s.time ? <span className='sb-step__time'>{s.time}</span> : null}
                  </li>
                ))}
              </ol>
            </div>
          </section>
        )
      }
      if (section.variant === 'links') {
        return (
          <section className='sb-section' style={{ paddingTop: 0 }}>
            <div className='sb-wrap'>
              {head}
              <div className='sb-modules'>
                {section.items.map((m) =>
                  m.href ? (
                    <a key={m.title} className='sb-module' href={m.href}>
                      <span className='sb-module__ic' aria-hidden>
                        <svg width='20' height='20' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round' strokeLinejoin='round'>
                          <rect x='4' y='4' width='16' height='16' rx='4' />
                          <path d='M9 12h6M12 9v6' />
                        </svg>
                      </span>
                      <h3>{m.title}</h3>
                      {m.p ? <p>{m.p}</p> : null}
                      <span className='sb-module__go'>{t.discover}</span>
                    </a>
                  ) : (
                    <div key={m.title} className='sb-module'>
                      <h3>{m.title}</h3>
                      {m.p ? <p>{m.p}</p> : null}
                    </div>
                  ),
                )}
              </div>
            </div>
          </section>
        )
      }
      if (section.variant === 'better') {
        return (
          <section className='sb-section' style={{ background: 'var(--sand)' }}>
            <div className='sb-wrap'>
              {head}
              <div className='sb-better'>
                {section.items.map((b) => (
                  <div key={b.title}>
                    <h3>{b.title}</h3>
                    {b.p ? <p>{b.p}</p> : null}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )
      }
      if (section.variant === 'missions') {
        return (
          <section className='sb-section' id={section.id} style={{ background: 'var(--sand)' }}>
            <div className='sb-wrap'>
              {head}
              <div className='sb-sectors'>
                {section.items.map((m) => (
                  <article key={m.title} className='sb-sector'>
                    <h3>{m.title}</h3>
                    {m.p ? <p>{m.p}</p> : null}
                    {m.list ? (
                      <ol>
                        {m.list.map((x) => (
                          <li key={x}>{x}</li>
                        ))}
                      </ol>
                    ) : null}
                    {m.foot ? <small>{m.foot}</small> : null}
                  </article>
                ))}
              </div>
            </div>
          </section>
        )
      }
      return (
        <section className='sb-section' style={{ paddingTop: 0 }}>
          <div className='sb-wrap'>
            {head}
            <div className='sb-roles'>
              {section.items.map((r) => (
                <div key={r.title} className='sb-role'>
                  <h3>{r.title}</h3>
                  {r.p ? <p>{r.p}</p> : null}
                </div>
              ))}
            </div>
          </div>
        </section>
      )
    }
  }
}

/** Connexion d'une boîte mail pas à pas, avec la capture de l'app. */
function Guide({ guide }: { guide: MailboxGuide }) {
  return (
    <section className='sb-section' style={{ paddingTop: 0 }}>
      <div className='sb-wrap'>
        <div className='sb-head'>
          <h2 className='display-h2'>{guide.h2}</h2>
          <p className='sb-lead'>{guide.lead}</p>
        </div>
        <div className='sb-guide'>
          {guide.items.map((g) => (
            <article key={g.title} className='sb-guide__item'>
              <h3>{g.title}</h3>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={g.img} alt={g.alt} width={1064} height={276} loading='lazy' />
              <ol>
                {g.steps.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

function HeroSide({ page }: { page: Page }) {
  const { hero } = page
  if (hero.verdict) {
    return (
      <div className='sb-verdict'>
        <h2>{page.lang === 'fr' ? 'En bref' : 'In short'}</h2>
        <div className='sb-verdict__col'>
          <strong>{hero.verdict.us.title}</strong>
          <ul>
            {hero.verdict.us.items.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
        <div className='sb-verdict__col sb-verdict__col--them'>
          <strong>{hero.verdict.them.title}</strong>
          <ul>
            {hero.verdict.them.items.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      </div>
    )
  }
  const pricing = page.sections.find((s): s is Extract<Section, { type: 'pricing' }> => s.type === 'pricing')
  const free = pricing?.cards.find((c) => !c.recommended)
  const pro = pricing?.cards.find((c) => c.recommended)
  return (
    <div className='sb-side'>
      {hero.replaces?.length ? (
        <>
          <p className='sb-side__label'>{UI[page.lang].replaces}</p>
          <p className='sb-side__tools'>
            {hero.replaces.map((x) => (
              <span key={x}>{x}</span>
            ))}
          </p>
        </>
      ) : null}
      <ul className='sb-side__list'>
        {free ? <li>{`${free.name} · ${free.price} ${free.unit} · ${free.items[0]}`}</li> : null}
        {pro ? <li>{`${pro.name} · ${pro.price} ${pro.unit}`}</li> : null}
        {hero.fine
          .filter((f) => !/^Plan Free|^Free plan/.test(f))
          .map((f) => (
            <li key={f}>{f}</li>
          ))}
      </ul>
    </div>
  )
}

/** Gabarit commun des pages fonctionnalités, comparatifs et pays. */
export function SeoPageView({ page }: { page: Page }) {
  const t = UI[page.lang]
  const other = page.lang === 'fr' ? page.alternates.en ?? '/en/features' : page.alternates.fr ?? '/fr/fonctionnalites'
  const navCurrent = page.crumbs[0]?.href
  return (
    <div className='sb' lang={page.lang}>
      <JsonLd data={faqSchema(page)} />
      <JsonLd data={breadcrumbSchema(page)} />
      <header className='sb-hero sb-on-dark'>
        <SeoNav lang={page.lang} current={navCurrent} other={other.replace(SITE, '')} />
        <div className='sb-wrap sb-hero__grid'>
          <div className='sb-hero__copy'>
            <nav className='sb-eyebrow sb-crumbs' aria-label={t.crumbs}>
              <i aria-hidden />
              <ol>
                {page.crumbs.map((c, i) => (
                  <li key={`${c.label}-${i}`}>
                    {c.href ? (
                      <a href={c.href}>{c.label}</a>
                    ) : i === page.crumbs.length - 1 ? (
                      <span aria-current='page'>{c.label}</span>
                    ) : (
                      <span>{c.label}</span>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
            <h1>{page.hero.h1}</h1>
            <p className='sb-lead'>{page.hero.lead}</p>
            <div className='sb-hero__cta'>
              {page.hero.ctas.map((c) => (
                <Button key={c.label} cta={c} dark />
              ))}
            </div>
            {page.hero.verdict ? (
              <p className='sb-hero__fine'>
                {page.hero.fine.map((f) => (
                  <span key={f}>{f}</span>
                ))}
              </p>
            ) : null}
          </div>
          <HeroSide page={page} />
        </div>
      </header>

      <main>
        {page.sections.map((s, i) => (
          <Fragment key={i}>
            <Block section={s} page={page} />
            {s.type === 'cards' && s.variant === 'steps' && MAILBOX_GUIDES[page.file] ? <Guide guide={MAILBOX_GUIDES[page.file]} /> : null}
          </Fragment>
        ))}

        <section className='sb-section' style={{ paddingTop: 0 }}>
          <div className='sb-wrap'>
            <div className='sb-head sb-head--center'>
              <h2 className='display-h3'>{page.faq.h2}</h2>
            </div>
            <div className='sb-faq'>
              {page.faq.items.map(([q, a], i) => (
                <details key={q} open={i === 0}>
                  <summary>
                    <h3>{q}</h3>
                  </summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {page.others || page.compareWith.length ? (
          <section className='sb-section' style={{ paddingTop: 0 }}>
            <div className='sb-wrap sb-links'>
              {page.others ? (
                <>
                  <p className='sb-links__title'>{page.others.title}</p>
                  <ul>
                    {page.others.items.map((o) => (
                      <li key={o.href}>
                        <a href={o.href}>{o.label}</a>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <>
                  <p className='sb-links__title'>{t.compareWith}</p>
                  <ul>
                    {page.compareWith.map((c) => (
                      <li key={c.href}>
                        <a href={c.href}>{c.label}</a>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </section>
        ) : null}

        {linksToBetting(page.kind, page.slug) ? (
          <section className='sb-section' style={{ paddingTop: 0 }}>
            <div className='sb-wrap sb-links'>
              <p className='sb-links__title'>{t.betting.title}</p>
              <ul>
                <li>
                  <a href={BETTING_PATH[page.lang]}>{t.betting.link}</a>
                </li>
              </ul>
            </div>
          </section>
        ) : null}

        <section className='sb-final sb-on-dark'>
          <span className='sb-badge sb-badge--night'>Use. Pay. Co-own.</span>
          <h2>{page.final.h2}</h2>
          <p>{page.final.p}</p>
          <div className='sb-hero__cta'>
            {page.final.ctas.map((c) => (
              <Button key={c.label} cta={c} dark />
            ))}
          </div>
          <div className='sb-final__checks'>
            {page.final.checks.map((c) => (
              <span key={c}>{c}</span>
            ))}
          </div>
        </section>
      </main>

      <SeoFooter lang={page.lang} />
    </div>
  )
}
