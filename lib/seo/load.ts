import fs from 'node:fs'
import path from 'node:path'
import { LINKS, type Lang } from '@/lib/copy'
import { EN_FIXES, FIXES } from './corrections'
import { COMPARE_LINKS, DIRS, FEATURE_PAIRS, SITE, SKIPPED_FILES, featurePath, toolHref, type HubId, type SeoKind } from './site'

/**
 * Lecture des fiches du dossier SEO (content/seo/donnees/*.json) et mise en
 * forme pour les gabarits. Tout se passe au build : le site reste statique.
 *
 * Une fiche est une suite de blocs `[type, valeur]` découpée en sections par
 * des blocs `section`. Les annotations destinées à l'équipe (visuels à
 * produire, chiffre du simulateur à brancher) ne sont jamais publiées.
 */

type Block = [string, unknown]
type Raw = { name: string; url: string; title: string; meta: string; og: { title?: string; description?: string }; blocks: Block[] }

export type Cta = { label: string; href: string; primary: boolean; external: boolean }
export type Card = { title: string; p?: string; list?: string[]; foot?: string; time?: string; href?: string }
export type PriceCard = { name: string; recommended: boolean; price: string; unit: string; items: string[]; cta?: Cta }
export type Table = { head: string[]; rows: string[][]; foot?: string[] }

export type Section =
  /** Place du bandeau « Use. Pay. Co-own. » et du bloc des outils dans la page. */
  | { type: 'upc' }
  | { type: 'tools' }
  | { type: 'prose'; id?: string; eyebrow?: string; h2: string; paras: string[] }
  | { type: 'panels'; items: { h2: string; p: string; chips?: string[] }[]; cta?: Cta }
  | { type: 'cards'; id?: string; eyebrow?: string; h2: string; lead?: string; variant: 'steps' | 'roles' | 'links' | 'missions' | 'better'; items: Card[]; note?: string }
  | { type: 'toolsList'; eyebrow?: string; h2: string; items: { name: string; desc: string; href?: string }[] }
  | { type: 'diff'; eyebrow?: string; h2: string; items: { word: string; big: string; label: string; p: string }[] }
  | { type: 'compare'; id: string; eyebrow?: string; h2: string; table: Table; note?: string }
  | { type: 'pricing'; eyebrow?: string; h2: string; lead?: string; cards: PriceCard[]; table?: Table; note?: string; also?: string }

export type SeoPage = {
  file: string
  lang: Lang
  kind: SeoKind
  slug: string
  path: string
  name: string
  title: string
  meta: string
  ogTitle: string
  ogDescription: string
  alternates: { fr?: string; en?: string; xDefault: string }
  crumbs: { label: string; href?: string }[]
  hero: {
    h1: string
    lead: string
    ctas: Cta[]
    fine: string[]
    replaces?: string[]
    verdict?: { us: { title: string; items: string[] }; them: { title: string; items: string[] } }
  }
  upc?: { use: string; pay: string; own: string; fine: string }
  sections: Section[]
  tools: { title: string; current: string; hub: HubId }
  compareWith: { href: string; label: string }[]
  faq: { h2: string; items: [string, string][] }
  others?: { title: string; items: { label: string; href: string }[] }
  final: { h2: string; p: string; ctas: Cta[]; checks: string[] }
}

const ROOT = path.join(process.cwd(), 'content', 'seo')
const MARKER = /\[(À (CONFIRMER|VÉRIFIER)|X\])/

// ─── Liens des boutons ──────────────────────────────────────────────────────

function ctaOf(raw: string): Cta {
  const label = raw.replace(/\s*↗\s*$/, '').replace(/\s*\(sur le dernier panneau\)\s*$/, '').trim()
  const external = /↗/.test(raw)
  const l = label.toLowerCase()
  let href: string = LINKS.signup
  if (/démo|demo/.test(l)) href = '/#workspace'
  else if (/comparatif/.test(l)) href = '#comparatif'
  else if (/missions types|sample projects/.test(l)) href = '#missions'
  else if (/manifeste|manifesto|copropriétaire|co-owner/.test(l)) href = '/#manifesto'
  else if (/tarifs|plans/.test(l)) href = '/#membership'
  const primary = href === LINKS.signup
  return { label, href, primary, external: external || primary }
}

const ctas = (raw: string) => raw.split(' · ').map(ctaOf)

// ─── Pré-traitement des fiches à l'ancien format (01, 03, 08) ───────────────

/**
 * Trois fiches suivent la toute première maquette : pas de sections Héros,
 * FAQ ni Appel final, les étapes et les tarifs en blocs épars. On les remet
 * au format des 58 autres avant la lecture commune.
 */
function normalizeLegacy(blocks: Block[]): Block[] {
  if (blocks.some(([t, v]) => t === 'section' && v === 'Héros')) return blocks
  const out: Block[] = []
  let section = ''
  let pending: string[] = []
  let card: { name: string; price: string; items: string[]; cta?: string } | null = null
  const flushCard = () => {
    if (!card) return
    const bits = [`${card.name} — ${card.price}`, ...card.items]
    if (card.cta) bits.push(`Bouton : ${card.cta}`)
    out.push(['card', bits.join(' · ')])
    card = null
  }
  const last = () => out[out.length - 1]

  for (let i = 0; i < blocks.length; i++) {
    const [t, v] = blocks[i]
    const s = typeof v === 'string' ? v : ''
    if (t === 'h1') {
      out.push(['section', 'Héros'])
      section = 'Héros'
    }
    if (t === 'section') {
      section = String(v)
      if (section === 'Use. Pay. Co-own.') {
        out.push(['section', 'Bandeau Use. Pay. Co-own. (sans titre Hn)'])
        pending = []
        continue
      }
      out.push([t, v])
      continue
    }
    if (t === 'small' && /\[X\] \$/.test(s)) continue

    if (section === 'Héros' && t === 'cta' && last()?.[0] === 'cta') {
      last()[1] = `${last()[1]} · ${s}`
      continue
    }

    if (section === 'Use. Pay. Co-own.') {
      if (t === 'p') pending.push(s)
      if (t === 'cta') {
        const [, use, , pay, , own, fine] = pending
        out.push(['list', [`Use. ${use}`, `Pay. ${pay}`, `Co-own. ${own}`]])
        out.push(['small', fine])
      }
      continue
    }

    if (section === 'Définition' && t === 'h2') {
      const h2s = out.filter(([bt], k) => bt === 'h2' && k > out.findLastIndex(([st, sv]) => st === 'section' && sv === 'Définition')).length
      if (h2s === 1) out.push(['section', 'Trois panneaux'])
      else if (h2s > 1 && last()?.[0] === 'cta') out.push(['section', 'Démonstration'])
    }

    if (section === 'Mise en route') {
      if (t === 'small' && /^\d+$/.test(s)) {
        pending = [s]
        continue
      }
      if (t === 'h3' && pending.length) {
        out.push(['h3', `${pending[0]}. ${s}`])
        pending = []
        continue
      }
      if (t === 'small' && s.startsWith('Durée : ')) {
        const p = last()
        p[1] = `${p[1]} (${s.replace('Durée : ', '')})`
        continue
      }
    }

    if (section === 'Encore mieux avec' && t === 'small') {
      const link = s.match(/Lien « Découvrir » vers (\S+)/)
      if (link) last()[1] = `${last()[1]} → lien « Découvrir » vers ${link[1]}`
      continue
    }

    if (section === 'Tarifs') {
      if (t === 'small' && (s === 'Plan Free' || /·\s*Recommandé$/.test(s))) {
        flushCard()
        card = { name: s.replace(' · Recommandé', ' (Recommandé)'), price: '', items: [] }
        continue
      }
      if (card) {
        const c: { name: string; price: string; items: string[]; cta?: string } = card
        if (t === 'small' && !c.price) {
          c.price = s.replace(' · ', ' ')
          continue
        }
        if (t === 'p') {
          c.items.push(s)
          continue
        }
        if (t === 'list') {
          c.items.push(...(v as string[]))
          continue
        }
        if (t === 'cta') {
          c.cta = s
          flushCard()
          continue
        }
      }
      if (t === 'tools') {
        out.push(['section', 'Bloc des outils (composant commun)'])
        out.push([t, v])
        section = 'tools'
        continue
      }
    }

    if (section === 'tools' && t === 'h2') {
      out.push(['section', 'FAQ'])
      section = 'FAQ'
    }
    if (section === 'FAQ' && t === 'small' && s === 'Use. Pay. Co-own.') {
      out.push(['section', 'Appel final'])
      out.push(['label', 'Badge : Use. Pay. Co-own.'])
      section = 'Appel final'
      continue
    }
    if (section === 'Appel final') {
      if (t === 'cta' && last()?.[0] === 'cta') {
        last()[1] = `${last()[1]} · ${s}`
        continue
      }
      // Le pied de page de la maquette (« stacbase », menu) n'est pas du contenu.
      if (t === 'small' && out.filter(([bt], k) => bt === 'small' && k > out.findLastIndex(([st]) => st === 'section')).length >= 1) continue
    }
    out.push([t, v])
  }
  return out
}

// ─── Corrections ────────────────────────────────────────────────────────────

/** Corrections `file: '*'` déjà appliquées quelque part (chacune doit servir au moins une fois). */
const globalUsed = new Set<number>()

function applyFixes(file: string, raw: Raw): Raw {
  const used = new Set<number>()
  const replaceAll = (s: string) => {
    let out = s
    FIXES.forEach((fix, i) => {
      if ((fix.file !== file && fix.file !== '*') || !('find' in fix)) return
      if (out.includes(fix.find)) {
        out = out.split(fix.find).join(fix.replace)
        ;(fix.file === '*' ? globalUsed : used).add(i)
      }
    })
    if (file.startsWith('en-')) for (const fix of EN_FIXES) out = out.split(fix.find).join(fix.replace)
    return out
  }
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return replaceAll(v)
    if (Array.isArray(v)) return v.map(walk)
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]))
    return v
  }
  const drops = FIXES.flatMap((fix, i) => (fix.file === file && 'dropFaq' in fix ? [[i, fix.dropFaq] as const] : []))
  const blocks = (raw.blocks.map((b) => walk(b)) as Block[]).filter(([t, v]) => {
    if (t !== 'faq') return true
    const hit = drops.find(([, q]) => (v as string[])[0] === q)
    if (hit) used.add(hit[0])
    return !hit
  })
  // Comparatifs : WhatsApp dans Stacbase, c'est un numéro relié par personne, pas une boîte partagée.
  for (const [t, v] of blocks) {
    if (t !== 'table') continue
    for (const row of v as string[][]) if (row[0] === 'WhatsApp pour l’équipe') row[1] = '✓ Inclus, chaque membre relie son numéro'
  }
  FIXES.forEach((fix, i) => {
    if (fix.file === file && !used.has(i)) throw new Error(`Correction SEO inutilisée pour ${file} : ${JSON.stringify(fix)}`)
  })
  const og = Object.fromEntries(Object.entries(raw.og ?? {}).map(([k, v]) => [k, replaceAll(String(v))]))
  return { ...raw, title: replaceAll(raw.title), meta: replaceAll(raw.meta), og, blocks }
}

// ─── Lecture d'une fiche ────────────────────────────────────────────────────

const LINK_RE = /\s*→\s*(?:lien « Découvrir » vers\s*)?(\/[\w/-]+)\s*$/
const splitLink = (s: string) => {
  const m = s.match(LINK_RE)
  return m ? { text: s.replace(LINK_RE, '').trim(), href: m[1] } : { text: s.trim(), href: undefined }
}
const stripButton = (s: string) => s.replace(/\s*(Bouton|Lien)\s*:\s*.*$/, '').trim()
const TIME_RE = /\s*\(([^()]*(?:minute|seconde|second|heure|hour|jour|day)[^()]*)\)\s*$/i

function parsePriceCard(s: string): PriceCard {
  const parts = s.split(' · ')
  const [head, ...rest] = parts
  const [rawName, rawPrice = ''] = head.split(' — ')
  const recommended = /\((Recommandé|Recommended)\)/.test(rawName)
  const name = rawName.replace(/\s*\((Recommandé|Recommended)\)/, '').replace(/^Plan Free$/, 'Free').replace(/^Free plan$/, 'Free').trim()
  const m = rawPrice.match(/^(\$?[\d,.]+\s?\$?)\s*(.*)$/)
  const items: string[] = []
  let cta: Cta | undefined
  for (const p of rest) {
    const b = p.match(/^(Bouton|Lien)\s*:\s*(.*)$/)
    if (b) cta = ctaOf(b[2])
    else items.push(p)
  }
  return { name, recommended, price: (m?.[1] ?? rawPrice).trim(), unit: (m?.[2] ?? '').trim(), items, cta }
}

function parseTable(rows: string[][]): Table {
  const [head, ...body] = rows
  const last = body[body.length - 1]
  if (last && /^(Besoins couverts|Needs covered)/.test(last[0])) return { head, rows: body.slice(0, -1), foot: last }
  return { head, rows: body }
}

function cards(blocks: Block[]) {
  let lead: string | undefined
  let note: string | undefined
  const items: Card[] = []
  for (const [t, v] of blocks) {
    const s = typeof v === 'string' ? v : ''
    const cur = items[items.length - 1]
    if (t === 'h3') items.push({ title: s.replace(/^\d+\.\s*/, '') })
    else if (t === 'p') {
      if (!cur) lead = lead ? `${lead} ${s}` : s
      else {
        const { text, href } = splitLink(s)
        const time = text.match(TIME_RE)
        cur.p = time ? text.replace(TIME_RE, '') : text
        if (time) cur.time = time[1]
        if (href) cur.href = href
      }
    } else if (t === 'list' && cur) cur.list = v as string[]
    else if (t === 'small') {
      if (cur) cur.foot = s
      else note = s
    }
  }
  return { lead, note, items }
}

function parse(file: string, raw: Raw): SeoPage {
  const dir = Object.keys(DIRS).find((d) => raw.url.startsWith(`${d}/`))
  if (!dir) throw new Error(`Répertoire inconnu pour ${raw.url}`)
  const { lang, kind } = DIRS[dir]
  const slug = raw.url.slice(dir.length + 1)
  const ui = lang === 'fr'
  const eyebrow = (name: string) => name

  // Découpage en sections.
  const groups: { name: string; blocks: Block[] }[] = [{ name: '_', blocks: [] }]
  for (const b of normalizeLegacy(raw.blocks)) {
    if (b[0] === 'section') groups.push({ name: String(b[1]), blocks: [] })
    else groups[groups.length - 1].blocks.push(b)
  }

  const page: Partial<SeoPage> & { sections: Section[] } = { sections: [] }
  const crumbLabel = groups[0].blocks.find(([t]) => t === 'label')?.[1] as string | undefined

  for (const { name, blocks } of groups) {
    const of = (t: string) => blocks.filter(([bt]) => bt === t).map(([, v]) => v)
    const str = (t: string) => of(t) as string[]
    const h2 = str('h2')[0] ?? ''

    switch (name) {
      case '_':
        break
      case 'Héros': {
        const verdictAt = blocks.findIndex(([t, v]) => t === 'h2' && /^En bref/.test(String(v)))
        const heroBlocks = verdictAt >= 0 ? blocks.slice(0, verdictAt) : blocks
        const strs = (t: string) => heroBlocks.filter(([bt]) => bt === t).map(([, v]) => String(v))
        page.hero = {
          h1: strs('h1')[0],
          lead: strs('p')[0] ?? '',
          ctas: strs('cta').flatMap(ctas),
          fine: (strs('small')[0] ?? '').split(' · ').filter(Boolean),
        }
        if (verdictAt >= 0) {
          const rest = blocks.slice(verdictAt + 1)
          const titles = rest.filter(([t]) => t === 'small').map(([, v]) => String(v))
          const lists = rest.filter(([t]) => t === 'list').map(([, v]) => v as string[])
          page.hero.verdict = { us: { title: titles[0], items: lists[0] }, them: { title: titles[1], items: lists[1] } }
        }
        break
      }
      case 'Remplace':
        page.hero!.replaces = (of('list')[0] as string[]) ?? []
        break
      case 'Bandeau Use. Pay. Co-own. (sans titre Hn)': {
        const [use, pay, own] = (of('list')[0] as string[]).map((x) => x.replace(/^(Use|Pay|Co-own)\.\s*/, ''))
        page.upc = { use, pay, own, fine: stripButton(str('small')[0] ?? '') }
        page.sections.push({ type: 'upc' })
        break
      }
      case 'Définition':
      case 'Contexte':
      case 'Le marché':
      case 'Démonstration':
        page.sections.push({ type: 'prose', eyebrow: eyebrow(name), h2, paras: str('p') })
        break
      case 'Trois panneaux': {
        const items: { h2: string; p: string; chips?: string[] }[] = []
        let cta: Cta | undefined
        for (const [t, v] of blocks) {
          const s = String(v)
          if (t === 'h2') items.push({ h2: s, p: '' })
          else if (t === 'p') items[items.length - 1].p = s
          else if (t === 'small') items[items.length - 1].chips = s.split(' · ')
          else if (t === 'cta') cta = ctaOf(s)
        }
        page.sections.push({ type: 'panels', items, cta })
        break
      }
      case 'Trois différences': {
        const items = (of('list')[0] as string[]).map((x) => {
          const word = x.match(/^(Use|Pay|Co-own)\./)?.[0] ?? ''
          // « Pay. 5× plus cher pour une équipe de 5 — HubSpot Starter : … » :
          // le chiffre en grand, la suite en titre, le texte après le tiret.
          const [head, after = ''] = x.slice(word.length).trim().split(' — ')
          const m = head.match(/^(\S+(?:\s(?:\$|outils|outil|part|parts|tools|shares?))?)\s*(.*)$/)
          const big = m?.[1] ?? head
          let label = m?.[2] ?? ''
          let p = after
          if (!label) {
            const cut = after.indexOf('. ')
            label = cut > 0 ? after.slice(0, cut + 1) : after
            p = cut > 0 ? after.slice(cut + 2) : ''
          }
          return { word, big, label, p }
        })
        page.sections.push({ type: 'diff', eyebrow: eyebrow(name), h2, items })
        break
      }
      case 'Mise en route':
      case 'Changer d’outil':
        page.sections.push({ type: 'cards', variant: 'steps', eyebrow: eyebrow(name), h2, ...cards(blocks.filter(([t]) => t !== 'h2')) })
        break
      case 'Pour qui':
        page.sections.push({ type: 'cards', variant: 'roles', eyebrow: eyebrow(name), h2, ...cards(blocks.filter(([t]) => t !== 'h2')) })
        break
      case 'Missions types':
        page.sections.push({ type: 'cards', variant: 'missions', id: 'missions', eyebrow: eyebrow(name), h2, ...cards(blocks.filter(([t]) => t !== 'h2')) })
        break
      case 'Encore mieux avec':
      case 'À découvrir':
        page.sections.push({ type: 'cards', variant: 'links', eyebrow: eyebrow(name), h2, ...cards(blocks.filter(([t]) => t !== 'h2')) })
        break
      case 'En toute honnêteté':
        page.sections.push({ type: 'cards', variant: 'better', eyebrow: eyebrow(name), h2, ...cards(blocks.filter(([t]) => t !== 'h2')) })
        break
      case 'Les outils': {
        const items = (of('list')[0] as string[]).map((x) => {
          const { text, href } = splitLink(x)
          const cut = text.indexOf(' : ')
          return { name: text.slice(0, cut).trim(), desc: text.slice(cut + 3).trim(), href }
        })
        page.sections.push({ type: 'toolsList', eyebrow: eyebrow(name), h2, items })
        break
      }
      case 'Comparatif':
        page.sections.push({
          type: 'compare',
          id: 'comparatif',
          eyebrow: eyebrow(name),
          h2,
          table: parseTable(of('table')[0] as string[][]),
          note: str('small')[0]?.replace(/^✓ inclus · ± en option, dans une offre supérieure ou une autre application payante · ✕ absent\.\s*/, ''),
        })
        break
      case 'Tarifs': {
        const smalls = str('small')
        const also = smalls.find((x) => /^(Aussi|Also)\s*:/.test(x))
        page.sections.push({
          type: 'pricing',
          eyebrow: eyebrow(name),
          h2,
          lead: str('p')[0],
          cards: str('card').map(parsePriceCard),
          table: of('table')[0] ? parseTable(of('table')[0] as string[][]) : undefined,
          note: smalls.find((x) => x !== also),
          also: also ? stripButton(also.replace(/\s*(Comparer les plans|Compare plans)\.?\s*$/, '')) : undefined,
        })
        break
      }
      case 'Bloc des outils (composant commun)': {
        const t = of('tools')[0] as { title: string; current: string; hub: HubId }
        page.tools = { title: t.title, current: t.current ?? '', hub: t.hub }
        page.sections.push({ type: 'tools' })
        break
      }
      case 'FAQ':
        page.faq = { h2, items: of('faq') as [string, string][] }
        break
      case 'Ailleurs en Afrique (titre en paragraphe, pas de Hn)':
        page.others = {
          title: str('small')[0],
          items: (of('list')[0] as string[]).map((x) => {
            const { text, href } = splitLink(x)
            return { label: text, href: href! }
          }),
        }
        break
      case 'Appel final':
        page.final = { h2, p: str('p')[0] ?? '', ctas: str('cta').flatMap(ctas), checks: (str('small')[0] ?? '').split(' · ').filter(Boolean) }
        break
      default:
        throw new Error(`Section inconnue « ${name} » dans ${file}`)
    }
  }

  // Fil d'Ariane : « Fonctionnalités › Marketing › Calendrier éditorial ».
  const crumbParts = (crumbLabel ?? '').replace(/^Fil d’Ariane\s*:\s*/, '').split(' › ')
  const crumbs = crumbParts.map((label, i) => ({ label, href: i === 0 ? dir.replace('/fr/comparatifs', '/fr/alternatives') : undefined }))
  crumbs[crumbs.length - 1] = { label: crumbs[crumbs.length - 1].label, href: undefined }

  // Langues : FR ↔ EN pour les 15 fonctionnalités ; x-default sur l'anglais s'il existe.
  const alternates: SeoPage['alternates'] = { xDefault: `${SITE}${raw.url}` }
  if (kind === 'feature') {
    const fr = lang === 'fr' ? slug : Object.keys(FEATURE_PAIRS).find((k) => FEATURE_PAIRS[k] === slug)
    const en = lang === 'en' ? slug : FEATURE_PAIRS[slug]
    if (fr && en) {
      alternates.fr = `${SITE}${featurePath('fr', fr)}`
      alternates.en = `${SITE}${featurePath('en', en)}`
      alternates.xDefault = alternates.en
    }
  }
  if (!alternates.fr && !alternates.en) alternates[lang] = `${SITE}${raw.url}`

  // Bloc « Comparer avec… » des pages fonctionnalités françaises (maquette 11).
  const toolId = page.tools?.current ?? ''
  const compareWith =
    kind === 'feature' && lang === 'fr'
      ? Object.entries(COMPARE_LINKS)
          .filter(([, tools]) => tools.includes(toolId))
          .map(([key]) => (key === 'meilleurs-crm-gratuits' ? { href: '/fr/comparatifs/meilleurs-crm-gratuits', key } : { href: `/fr/alternatives/${key}`, key }))
          .map(({ href, key }) => ({ href, label: key }))
      : []

  const done: SeoPage = {
    file,
    lang,
    kind,
    slug,
    path: raw.url,
    name: raw.name.replace(/ \(EN\)$/, ''),
    title: raw.title,
    meta: raw.meta,
    ogTitle: raw.og.title ?? page.hero!.h1,
    ogDescription: raw.og.description ?? raw.meta,
    alternates,
    crumbs,
    hero: page.hero!,
    upc: page.upc,
    sections: page.sections,
    tools: page.tools!,
    compareWith,
    faq: page.faq!,
    others: page.others,
    final: page.final!,
  }
  return done
}

// ─── Ensemble des pages ─────────────────────────────────────────────────────

let cache: SeoPage[] | null = null

export function allSeoPages(): SeoPage[] {
  if (cache) return cache
  const files = fs
    .readdirSync(path.join(ROOT, 'donnees'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.replace(/\.json$/, ''))
    .filter((f) => !SKIPPED_FILES.includes(f))
    .sort()
  const pages = files.map((file) => {
    // Une fiche réécrite (content/seo/reecritures) remplace celle du dossier : contenu corrigé pour coller au produit.
    const rewritten = path.join(ROOT, 'reecritures', `${file}.json`)
    const source = fs.existsSync(rewritten) ? rewritten : path.join(ROOT, 'donnees', `${file}.json`)
    const raw = JSON.parse(fs.readFileSync(source, 'utf8')) as Raw
    const page = parse(file, applyFixes(file, raw))
    const text = JSON.stringify(page)
    const marker = text.match(MARKER)
    if (marker) throw new Error(`Mention non résolue dans ${file} : ${marker[0]} (voir lib/seo/corrections.ts)`)
    if (/paris-sportifs/.test(text)) throw new Error(`${file} renvoie vers la verticale paris sportifs, hors maillage`)
    return page
  })
  FIXES.forEach((fix, i) => {
    if (fix.file === '*' && !globalUsed.has(i)) throw new Error(`Correction SEO inutilisée : ${JSON.stringify(fix)}`)
  })
  // Le libellé du bloc « Comparer avec… » : le nom de la page comparative.
  const byPath = new Map(pages.map((p) => [p.path, p]))
  for (const p of pages) p.compareWith = p.compareWith.map((c) => ({ ...c, label: byPath.get(c.href)?.name ?? c.label }))
  cache = pages
  return pages
}

export function seoPagesIn(dir: string): SeoPage[] {
  return allSeoPages().filter((p) => p.path.startsWith(`${dir}/`))
}

export function seoPage(dir: string, slug: string): SeoPage {
  const page = allSeoPages().find((p) => p.path === `${dir}/${slug}`)
  if (!page) throw new Error(`Page SEO introuvable : ${dir}/${slug}`)
  return page
}

/**
 * FAQPage du dossier (schema-faq/), limitée aux questions réellement
 * affichées et avec leurs réponses affichées : les données structurées ne
 * disent jamais autre chose que la page.
 */
export function faqSchema(page: SeoPage) {
  const file = path.join(ROOT, 'schema-faq', `${page.file}.json`)
  const given = fs.existsSync(file)
    ? (JSON.parse(fs.readFileSync(file, 'utf8')) as { mainEntity: { name: string }[] }).mainEntity.map((q) => q.name)
    : []
  const shown = new Map(page.faq.items)
  const order = [...given.filter((q) => shown.has(q)), ...page.faq.items.map(([q]) => q).filter((q) => !given.includes(q))]
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: page.lang,
    mainEntity: order.map((q) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: shown.get(q)! } })),
  }
}

export function breadcrumbSchema(page: SeoPage) {
  const items = [{ label: page.lang === 'fr' ? 'Accueil' : 'Home', href: '/' }, ...page.crumbs.filter((c) => c.href), { label: page.name, href: page.path }]
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.label, item: `${SITE}${c.href}` })),
  }
}

export { toolHref }
