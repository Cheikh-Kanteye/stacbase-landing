import type { Lang } from '@/lib/copy'

/**
 * Pages SEO du dossier d'intégration (Abdou, 9 décembre 2026) : ce qui ne
 * vient pas des fiches elles-mêmes. Les répertoires, les paires FR ↔ EN, le
 * bloc des 25 outils et les libellés communs des gabarits.
 */

export const SITE = 'https://stacbase.com'

export type SeoKind = 'feature' | 'comparative' | 'country'

/** Répertoires, et la famille de pages qu'ils portent. */
export const DIRS: Record<string, { lang: Lang; kind: SeoKind }> = {
  '/fr/fonctionnalites': { lang: 'fr', kind: 'feature' },
  '/fr/alternatives': { lang: 'fr', kind: 'comparative' },
  '/fr/comparatifs': { lang: 'fr', kind: 'comparative' },
  '/fr/pays': { lang: 'fr', kind: 'country' },
  '/en/features': { lang: 'en', kind: 'feature' },
  '/en/countries': { lang: 'en', kind: 'country' },
}

/** Pages fonctionnalités qui existent dans les deux langues (slug FR → slug EN). */
export const FEATURE_PAIRS: Record<string, string> = {
  'programmer-posts-reseaux-sociaux': 'social-media-scheduler',
  'calendrier-editorial': 'content-calendar',
  'publicite-facebook-instagram': 'facebook-instagram-ads-manager',
  'campagnes-google-ads-search': 'google-search-ads',
  'publicite-google-display': 'google-display-ads',
  'emailing-newsletter': 'email-marketing',
  'whatsapp-en-masse': 'whatsapp-bulk-messaging',
  'crm-gratuit': 'free-crm',
  'whatsapp-business-equipe': 'shared-whatsapp-inbox',
  'regrouper-boites-mail': 'unified-email-inbox',
  'alternative-slack-gratuite': 'free-slack-alternative',
  'gestion-taches-projets': 'free-task-management',
  'logiciel-facturation': 'free-invoicing-software',
  'notes-partagees': 'shared-notes-app',
  'signature-electronique': 'electronic-signature',
}

/**
 * La verticale paris sportifs du dossier n'est pas publiée : la page existe
 * déjà (/publicite-paris-sportifs, /en/sports-betting-advertising), hors menu
 * et hors bloc des outils. Sa fiche reste dans content/seo pour la trace.
 */
export const SKIPPED_FILES = ['publicite-paris-sportifs']

/** Pages publicité qui renvoient vers la page paris sportifs (bilan d'Abdou, 2026-12-30). */
const BETTING_LINK_FEATURES = [
  'publicite-facebook-instagram', 'campagnes-google-ads-search', 'publicite-google-display',
  'facebook-instagram-ads-manager', 'google-search-ads', 'google-display-ads',
]
/** Pays où les paris en ligne ou leur publicité sont interdits : pas de lien. */
const BETTING_LINK_EXCLUDED = ['algerie', 'india', 'pakistan']

/** Les pages publicité et pays portent un lien vers la page des opérateurs de paris licenciés. */
export const linksToBetting = (kind: SeoKind, slug: string) =>
  (kind === 'feature' && BETTING_LINK_FEATURES.includes(slug)) || (kind === 'country' && !BETTING_LINK_EXCLUDED.includes(slug))

/** Outil de la plateforme → page fonctionnalité (slug), par langue. */
const TOOL_PAGES: Record<string, [fr: string, en: string]> = {
  posts: ['programmer-posts-reseaux-sociaux', 'social-media-scheduler'],
  calendar: ['calendrier-editorial', 'content-calendar'],
  meta: ['publicite-facebook-instagram', 'facebook-instagram-ads-manager'],
  gsearch: ['campagnes-google-ads-search', 'google-search-ads'],
  gdisplay: ['publicite-google-display', 'google-display-ads'],
  email: ['emailing-newsletter', 'email-marketing'],
  wamass: ['whatsapp-en-masse', 'whatsapp-bulk-messaging'],
  crm: ['crm-gratuit', 'free-crm'],
  whatsapp: ['whatsapp-business-equipe', 'shared-whatsapp-inbox'],
  inbox: ['regrouper-boites-mail', 'unified-email-inbox'],
  chat: ['alternative-slack-gratuite', 'free-slack-alternative'],
  tasks: ['gestion-taches-projets', 'free-task-management'],
  invoices: ['logiciel-facturation', 'free-invoicing-software'],
  notes: ['notes-partagees', 'shared-notes-app'],
  esign: ['signature-electronique', 'electronic-signature'],
}

export const featurePath = (lang: Lang, slug: string) => (lang === 'fr' ? `/fr/fonctionnalites/${slug}` : `/en/features/${slug}`)

export function toolHref(lang: Lang, id: string): string | null {
  const pages = TOOL_PAGES[id]
  return pages ? featurePath(lang, pages[lang === 'fr' ? 0 : 1]) : null
}

export type HubId = 'collab' | 'marketing' | 'pub' | 'outils' | 'doc'
type Tool = { id: string; name: string; d: string; soon?: boolean }

/** Le bloc des 25 outils (composant commun du dossier), dans les deux langues. */
export const HUBS: Record<Lang, { id: HubId; label: string; items: Tool[] }[]> = {
  fr: [
    { id: 'collab', label: 'CollabHub', items: [
      { id: 'inbox', name: 'Messagerie', d: 'Vos e-mails reliés à vos contacts.' },
      { id: 'chat', name: 'Chat d’équipe', d: 'Discutez par client ou par campagne.' },
      { id: 'team', name: 'Mon équipe', d: 'Invitez vos collègues et gérez leurs accès.' },
      { id: 'whatsapp', name: 'WhatsApp', d: 'Répondez à vos clients sur WhatsApp, depuis l’ordinateur.' },
    ] },
    { id: 'marketing', label: 'Marketing', items: [
      { id: 'crm', name: 'CRM', d: 'Contacts, entreprises et deals.' },
      { id: 'posts', name: 'Publication de posts', d: 'Rédigez une fois, publiez sur tous vos réseaux.' },
      { id: 'calendar', name: 'Calendrier éditorial', d: 'Vos posts planifiés par réseau, validés par le client.' },
      { id: 'ga', name: 'Google Analytics', d: 'Le trafic de votre site à côté de vos campagnes.' },
      { id: 'gsc', name: 'Search Console', d: 'Vos mots-clés et positions sur Google.' },
      { id: 'listening', name: 'Écoute sociale', d: 'Ce qui se dit de votre marque sur les réseaux.', soon: true },
    ] },
    { id: 'pub', label: 'Publicité', items: [
      { id: 'meta', name: 'Campagnes Meta', d: 'Vos publicités Facebook et Instagram.' },
      { id: 'gsearch', name: 'Google Search', d: 'Apparaissez en tête des recherches.' },
      { id: 'gdisplay', name: 'Google Display', d: 'Vos bannières sur des millions de sites.' },
      { id: 'gapps', name: 'Google Apps', d: 'Le ciblage de vos campagnes d’applications sur Google.' },
      { id: 'wamass', name: 'WhatsApp en masse', d: 'Diffusez un message à toute une liste.' },
      { id: 'email', name: 'E-mailing', d: 'Newsletters et e-mails en masse.' },
    ] },
    { id: 'outils', label: 'Outils', items: [
      { id: 'tasks', name: 'Tâches', d: 'Tableaux et jalons pour l’équipe.' },
      { id: 'invoices', name: 'Factures', d: 'Reliées à vos contacts et à vos deals.' },
      { id: 'video', name: 'Studio vidéo', d: 'Reels, TikTok et Stories prêts à publier.' },
      { id: 'sites', name: 'Sites web', d: 'Votre site et vos pages, dans Stacbase.' },
      { id: 'ai', name: 'Assistant IA', d: 'Inclus dès le plan Free.' },
    ] },
    { id: 'doc', label: 'DocHub', items: [
      { id: 'notes', name: 'Notes', d: 'Briefs et comptes rendus rangés par dossier.' },
      { id: 'esign', name: 'E-Sign', d: 'Faites signer devis et contrats en ligne.' },
    ] },
  ],
  en: [
    { id: 'collab', label: 'CollabHub', items: [
      { id: 'inbox', name: 'Unified inbox', d: 'Your emails, linked to your contacts.' },
      { id: 'chat', name: 'Team chat', d: 'Talk by client or by campaign.' },
      { id: 'team', name: 'My team', d: 'Invite your colleagues and manage their access.' },
      { id: 'whatsapp', name: 'WhatsApp', d: 'Answer your customers on WhatsApp, from your computer.' },
    ] },
    { id: 'marketing', label: 'Marketing', items: [
      { id: 'crm', name: 'CRM', d: 'Contacts, companies and deals.' },
      { id: 'posts', name: 'Social media scheduler', d: 'Write once, publish on all your networks.' },
      { id: 'calendar', name: 'Content calendar', d: 'Your posts planned by network, approved by the client.' },
      { id: 'ga', name: 'Google Analytics', d: 'Your website traffic next to your campaigns.' },
      { id: 'gsc', name: 'Search Console', d: 'Your keywords and rankings on Google.' },
      { id: 'listening', name: 'Social listening', d: 'What people say about your brand on social media.', soon: true },
    ] },
    { id: 'pub', label: 'Ads', items: [
      { id: 'meta', name: 'Meta ads', d: 'Your Facebook and Instagram ads.' },
      { id: 'gsearch', name: 'Google Search ads', d: 'Show up at the top of search results.' },
      { id: 'gdisplay', name: 'Google Display ads', d: 'Your banners on millions of websites.' },
      { id: 'gapps', name: 'Google App campaigns', d: 'Targeting for your app campaigns on Google.' },
      { id: 'wamass', name: 'WhatsApp bulk messaging', d: 'Send one message to a whole list.' },
      { id: 'email', name: 'Email marketing', d: 'Newsletters and bulk emails.' },
    ] },
    { id: 'outils', label: 'Tools', items: [
      { id: 'tasks', name: 'Tasks', d: 'Boards and milestones for the team.' },
      { id: 'invoices', name: 'Invoices', d: 'Linked to your contacts and deals.' },
      { id: 'video', name: 'Video studio', d: 'Reels, TikToks and Stories ready to post.' },
      { id: 'sites', name: 'Websites', d: 'Your website and pages, inside Stacbase.' },
      { id: 'ai', name: 'AI assistant', d: 'Included from the Free plan.' },
    ] },
    { id: 'doc', label: 'DocHub', items: [
      { id: 'notes', name: 'Notes', d: 'Briefs and meeting notes organised by folder.' },
      { id: 'esign', name: 'E-Sign', d: 'Get quotes and contracts signed online.' },
    ] },
  ],
}

/**
 * Plan d'acquisition (maquette 11) : chaque comparatif renvoie vers 2 à 3
 * pages fonctionnalités, et chaque page fonctionnalité porte en bas un bloc
 * « Comparer avec… » vers les comparatifs qui la citent.
 */
export const COMPARE_LINKS: Record<string, string[]> = {
  hubspot: ['crm', 'invoices'],
  'meilleurs-crm-gratuits': ['crm'],
  hootsuite: ['posts'],
  'meta-business-suite': ['posts', 'meta'],
  brevo: ['email', 'wamass'],
  buffer: ['posts'],
  'zoho-crm': ['crm'],
  axonaut: ['crm', 'invoices'],
  agorapulse: ['posts'],
  mailchimp: ['email'],
  trello: ['tasks'],
}

/** Libellés des gabarits (navigation, pied de page, blocs communs). */
export const UI = {
  fr: {
    navLabel: 'Principale',
    nav: [
      ['/fr/fonctionnalites', 'Fonctionnalités'],
      ['/fr/alternatives', 'Comparatifs'],
      ['/fr/pays', 'Pays'],
      ['/#membership', 'Tarifs'],
    ],
    login: 'Connexion',
    signup: 'Commencer gratuitement',
    menu: 'Menu',
    crumbs: 'Fil d’Ariane',
    home: 'Accueil',
    otherLang: 'English',
    eyebrows: {
      Définition: 'Définition',
      Démonstration: 'Démonstration',
      'Mise en route': 'Mise en route',
      'Pour qui': 'Pour qui',
      'Encore mieux avec': 'Encore mieux avec',
      Tarifs: 'Tarifs',
      'Le marché': 'Le marché',
      'Les outils': 'Les outils',
      'Missions types': 'Missions types',
      'Trois différences': 'Trois différences',
      Contexte: 'Contexte',
      Comparatif: 'Comparatif',
      'En toute honnêteté': 'En toute honnêteté',
      'Changer d’outil': 'Changer d’outil',
      'À découvrir': 'À découvrir',
    } as Record<string, string>,
    discover: 'Découvrir',
    coOwnCta: 'Comment devenir copropriétaire',
    toolsEyebrow: 'Toute la plateforme',
    toolsLead: 'Le plan Pro ouvre les 25 outils, rangés en cinq espaces. Plusieurs sont déjà inclus dans le plan Free.',
    toolsHere: 'Vous êtes sur cette page.',
    toolsSoon: 'Bientôt',
    toolsFoot: 'Les 25 outils sont inclus dans Pro à 20 $/mois, soit 0,80 $ par outil.',
    toolsFootLink: 'Voir tous les tarifs',
    toolsTabs: 'Espaces de Stacbase',
    betting: { title: 'Opérateurs de paris licenciés', link: 'Publicité paris sportifs' },
    compareWith: 'Comparer avec…',
    compareAlt: (name: string) => `Stacbase ou ${name}`,
    replaces: 'Remplace',
    need: 'Besoin',
    legend: '✓ inclus · ± en option, dans une offre supérieure ou une autre application payante · ✕ absent.',
    footer: {
      features: 'Fonctionnalités',
      compare: 'Comparatifs',
      countries: 'Pays',
      about: 'À propos',
      links: [['/#manifesto', 'Manifeste'], ['/#membership', 'Tarifs'], ['/adafri', 'À propos'], ['/careers', 'Carrières'], ['/radar', 'Radar social']],
      privacy: 'Confidentialité',
      terms: 'Conditions',
    },
  },
  en: {
    navLabel: 'Main',
    nav: [
      ['/en/features', 'Features'],
      ['/en/countries', 'Countries'],
      ['/#membership', 'Pricing'],
    ],
    login: 'Log in',
    signup: 'Start for free',
    menu: 'Menu',
    crumbs: 'Breadcrumb',
    home: 'Home',
    otherLang: 'Français',
    eyebrows: {
      Définition: 'Definition',
      Démonstration: 'Demo',
      'Mise en route': 'Getting started',
      'Pour qui': 'Who it’s for',
      'Encore mieux avec': 'Even better with',
      Tarifs: 'Pricing',
      'Le marché': 'The market',
      'Les outils': 'The tools',
      'Missions types': 'Sample projects',
    } as Record<string, string>,
    discover: 'Discover',
    coOwnCta: 'How to become a co-owner',
    toolsEyebrow: 'The whole platform',
    toolsLead: 'The Pro plan opens all 25 tools, organised in five spaces. Several are already included in the Free plan.',
    toolsHere: 'You are on this page.',
    toolsSoon: 'Soon',
    toolsFoot: 'All 25 tools are included in Pro at $20/month, that’s $0.80 per tool.',
    toolsFootLink: 'See all plans',
    toolsTabs: 'Stacbase spaces',
    betting: { title: 'Licensed betting operators', link: 'Sports betting advertising' },
    compareWith: 'Compare with…',
    compareAlt: (name: string) => `Stacbase or ${name}`,
    replaces: 'Replaces',
    need: 'Need',
    legend: '',
    footer: {
      features: 'Features',
      compare: '',
      countries: 'Countries',
      about: 'About',
      links: [['/#manifesto', 'Manifesto'], ['/#membership', 'Pricing'], ['/adafri', 'About'], ['/careers', 'Careers'], ['/en/radar', 'Social radar']],
      privacy: 'Privacy',
      terms: 'Terms',
    },
  },
} as const
