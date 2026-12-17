import type { Lang } from './copy'

/** Lecture publique du radar social (sans compte, mise en cache 15 min côté API). */
export const RADAR_API = 'https://work-api.stacbase.com/api/v1/public/radar'

/** Les deux adresses de la page : une par langue, reliées par hreflang. */
export const RADAR_PATH: Record<Lang, string> = { fr: '/radar', en: '/en/radar' }

/**
 * Les 11 pays du radar public (décision d'Abdou), dans cet ordre ; le Sénégal
 * par défaut. Le Canada, c'est le Québec : graines en français côté API.
 */
export const RADAR_COUNTRIES = ['SN', 'CI', 'CM', 'GH', 'NG', 'ZA', 'MA', 'KE', 'FR', 'PH', 'CA'] as const
export type RadarCountry = (typeof RADAR_COUNTRIES)[number]
export const RADAR_DEFAULT: RadarCountry = 'SN'

/** Nom affiché et « au / en / aux » (pour « #2 du Top 5 … au Sénégal »). */
export const COUNTRY_NAMES: Record<Lang, Record<RadarCountry, { name: string; in: string }>> = {
  fr: {
    SN: { name: 'Sénégal', in: 'au Sénégal' },
    CI: { name: 'Côte d’Ivoire', in: 'en Côte d’Ivoire' },
    CM: { name: 'Cameroun', in: 'au Cameroun' },
    GH: { name: 'Ghana', in: 'au Ghana' },
    NG: { name: 'Nigeria', in: 'au Nigeria' },
    ZA: { name: 'Afrique du Sud', in: 'en Afrique du Sud' },
    MA: { name: 'Maroc', in: 'au Maroc' },
    KE: { name: 'Kenya', in: 'au Kenya' },
    FR: { name: 'France', in: 'en France' },
    PH: { name: 'Philippines', in: 'aux Philippines' },
    CA: { name: 'Québec', in: 'au Québec' },
  },
  en: {
    SN: { name: 'Senegal', in: 'in Senegal' },
    CI: { name: 'Côte d’Ivoire', in: 'in Côte d’Ivoire' },
    CM: { name: 'Cameroon', in: 'in Cameroon' },
    GH: { name: 'Ghana', in: 'in Ghana' },
    NG: { name: 'Nigeria', in: 'in Nigeria' },
    ZA: { name: 'South Africa', in: 'in South Africa' },
    MA: { name: 'Morocco', in: 'in Morocco' },
    KE: { name: 'Kenya', in: 'in Kenya' },
    FR: { name: 'France', in: 'in France' },
    PH: { name: 'Philippines', in: 'in the Philippines' },
    CA: { name: 'Quebec', in: 'in Quebec' },
  },
}

export const isRadarCountry = (code: string): code is RadarCountry => (RADAR_COUNTRIES as readonly string[]).includes(code)

/* ─── Réponse de GET /public/radar ─── */

export type Platform = 'tiktok' | 'youtube' | 'instagram'
export type ItemType = 'hashtag' | 'sound' | 'video' | 'post' | 'creator'
export type Stage = 'emerging' | 'accelerating' | 'peak' | 'declining'
export type Mood = 'positive' | 'neutral' | 'negative'

export interface Metrics {
  views?: number
  posts?: number
  likes?: number
  comments?: number
  shares?: number
  followers?: number
}

export interface RadarItem {
  id: string
  platform: Platform
  type: ItemType
  label: string
  url: string | null
  rank: number
  metrics: Metrics
  /** Évolution depuis la veille, en % ; `null` : absent la veille. */
  growth: number | null
  stage: Stage
  handle: string | null
  author: string | null
  thumbnail: string | null
  /** Sons : extrait audio (CDN TikTok, le lien expire) ; absent des anciennes réponses. */
  audioUrl?: string | null
  /** Sons : pochette. */
  cover?: string | null
  /** Avatar public de l'auteur (publications, créateurs). */
  avatar?: string | null
  /** Publications et vidéos : date de publication (ISO) ; absente des anciennes réponses. */
  publishedAt?: string | null
  /** Publications et vidéos : format. */
  format?: 'video' | 'reel' | 'carousel' | 'image' | null
}

export interface TrendText {
  title: string
  what: string
  why: string
  format: string
  /** Le post prêt à publier (API #327) ; absent des anciens relevés. */
  post?: string
}

export interface RadarTrend {
  key: string
  fr: TrendText
  en: TrendText
  mood: Mood
  safety: 'safe' | 'sensitive'
  platforms: Platform[]
  /** Identifiants des éléments (`platform:type:key`). */
  items: string[]
  /** Catégorie du lexique marketing. */
  category?: string | null
}

export type TopPeriod = 'day' | 'week' | 'month'
export type Movement = { kind: 'up' | 'down' | 'same'; by: number } | { kind: 'new' }

/** Une ligne du « Top 5 » : une publication d'un créateur ou d'un freelance. */
export interface TopEntry {
  rank: number
  id: string
  platform: Platform
  url: string | null
  handle: string
  avatar: string | null
  thumbnail: string | null
  caption: string
  likes: number
  comments: number
  shares: number
  views: number
  interactions: number
  category: string | null
  publishedAt?: string | null
  /** Par rapport à la veille (ou à la période décalée d'un jour) ; `null` : pas d'historique. */
  movement: Movement | null
}

export interface TopData {
  period: TopPeriod
  from: string
  to: string
  /** Onglets à montrer : « week » et « month » seulement quand assez de jours existent. */
  availablePeriods: TopPeriod[]
  entries: TopEntry[]
}

export interface RadarData {
  country: string
  countries: string[]
  day: string
  updatedAt: string | null
  trends: RadarTrend[]
  hashtags: RadarItem[]
  sounds: RadarItem[]
  videos: RadarItem[]
  posts: RadarItem[]
  creators: RadarItem[]
  top: TopData | null
  /** Publications lues / gardées par le filtre pays ; `null` pour les anciens relevés. */
  stats?: RadarStats | null
  /** Poids par jour sur 14 jours des hashtags et sons du jour ; `null` sans historique. */
  series?: RadarSeries | null
  /** Hashtags du jour vus dans d'autres pays publics. */
  crossBorder?: CrossBorderTag[]
  /** Secteur filtré (`industry=`), ou `null`. */
  industry?: string | null
  /** Les 11 secteurs et le nombre d'éléments du jour pour chacun ; absent avant l'API #322. */
  industries?: RadarIndustry[]
}

export interface RadarIndustry {
  key: string
  label: { fr: string; en: string }
  count: number
}

export interface RadarStats {
  postsRead: number
  postsKept: number
  droppedOtherCountry: number
  droppedOtherLanguage: number
  droppedNoLocalSignal: number
  brandPosts: number
}

export interface RadarSeries {
  days: string[]
  lines: Array<{ id: string; label: string; platform: Platform; type: ItemType; values: number[] }>
}

export interface CrossBorderTag {
  key: string
  label: string
  stops: Array<{ country: string; firstDay: string; lastDay: string; weight: number }>
}

/** Fuseau de chaque pays : « Quand publier » se lit à l'heure locale. */
export const COUNTRY_TZ: Record<RadarCountry, string> = {
  SN: 'Africa/Dakar', CI: 'Africa/Abidjan', CM: 'Africa/Douala', GH: 'Africa/Accra', NG: 'Africa/Lagos', ZA: 'Africa/Johannesburg',
  MA: 'Africa/Casablanca', KE: 'Africa/Nairobi', FR: 'Europe/Paris', PH: 'Asia/Manila', CA: 'America/Toronto',
}

export const PLATFORM_NAMES: Record<Platform, string> = { tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube' }

/* ─── Textes ─── */

export const RADAR_META: Record<Lang, { title: string; description: string; ogTitle: string; ogDescription: string; ogImage: string; ogAlt: string }> = {
  fr: {
    title: 'Radar social : ce qui buzze sur TikTok, Instagram et YouTube | Stacbase',
    description:
      'Chaque matin, le Top 5 des créateurs et les tendances TikTok, Instagram et YouTube de 11 pays : hashtags qui montent, sons du moment, vidéos qui cartonnent et le format à copier. Gratuit.',
    ogTitle: 'Le Top 5 des créateurs et les tendances du jour, pays par pays',
    ogDescription:
      'Qui buzze aujourd’hui sur TikTok, Instagram et YouTube au Sénégal, en Côte d’Ivoire, au Nigeria, en France et 7 autres pays ? Les tendances, les sons et le format à copier. Gratuit, chaque matin.',
    ogImage: '/media/radar/og-radar-fr.png',
    ogAlt: 'Radar social Stacbase : le Top 5 des créateurs et les tendances du jour',
  },
  en: {
    title: 'Social radar: what’s trending on TikTok, Instagram and YouTube | Stacbase',
    description:
      'Every morning, the creators’ Top 5 and TikTok, Instagram and YouTube trends in 11 countries: rising hashtags, trending sounds, top videos and the format to copy. Free.',
    ogTitle: 'Today’s top 5 creators and social trends, country by country',
    ogDescription:
      'Who’s buzzing today on TikTok, Instagram and YouTube in Senegal, Côte d’Ivoire, Nigeria, France and 7 more countries? The trends, the sounds and the format to copy. Free, every morning.',
    ogImage: '/media/radar/og-radar-en.png',
    ogAlt: 'Stacbase social radar: today’s top 5 creators and trends',
  },
}

/** Où le lien partagé a été envoyé (`utm_source`). */
export type ShareSource = 'whatsapp' | 'linkedin' | 'copy' | 'story'

/**
 * Lien profond du radar : le pays, une ligne du Top 5 (`top=2`) ou une
 * tendance (`#trend-…`), et la source du partage.
 */
export function radarShareUrl(lang: Lang, country: string, source: ShareSource, target?: { top?: number; trend?: string }): string {
  const url = new URL(`https://stacbase.com${RADAR_PATH[lang]}`)
  url.searchParams.set('country', country)
  if (target?.top) url.searchParams.set('top', String(target.top))
  url.searchParams.set('utm_source', source)
  url.searchParams.set('utm_medium', 'social')
  url.searchParams.set('utm_campaign', 'radar_share')
  if (target?.trend) url.hash = trendAnchor(target.trend)
  return url.toString()
}

/** Ancre d'une tendance (`trend-…`), sans caractère qui casserait l'adresse. */
export const trendAnchor = (key: string) => `trend-${key.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'x'}`

export const RADAR = {
  fr: {
    navLabel: 'Principal',
    menu: { open: 'Menu', close: 'Fermer le menu' },
    langLabel: 'Langue',
    nav: [['#idee', 'Idée du jour'], ['#videos', 'Vidéos'], ['#top5', 'Top 5'], ['#inspiration', 'Tendances'], ['#ca-monte', 'Ça monte'], ['#createurs', 'Créateurs']],
    signIn: 'Se connecter',
    hero: {
      tag: 'Radar social · gratuit',
      title: 'Ce qui buzze sur les réseaux aujourd’hui',
      lead: 'TikTok, Instagram et YouTube, relevés chaque matin pays par pays. Les tendances, pourquoi elles marchent et le format à copier pour votre marque.',
      tickerLabel: 'Hashtags qui montent',
      pause: 'Pause',
      play: 'Lecture',
    },
    countries: {
      label: 'Choisir un pays',
      ready: 'données du jour',
    },
    updated: 'Mis à jour',
    updatedNever: 'Relevé du',
    loading: 'Chargement du radar…',
    empty: {
      title: 'Le radar se remplit chaque matin, revenez demain',
      body: 'Le relevé de ce pays n’est pas encore prêt. Les tendances arrivent chaque jour vers 6 h (UTC). En attendant, essayez un autre pays.',
      error: 'Le radar est momentanément injoignable. Réessayez dans quelques minutes.',
      retry: 'Réessayer',
      example: 'Exemple',
      exampleNote: 'Aperçu de ce que vous verrez ici. Ce n’est pas une vraie tendance.',
    },
    sections: {
      trends: ['Tendances du jour', 'Panne d’inspiration ? Chaque tendance vient avec pourquoi elle marche et le format à copier.'],
      hashtags: ['Hashtags qui montent', 'Classés par progression depuis hier.'],
      sounds: ['Sons du moment', 'Les sons que les créateurs utilisent en ce moment.'],
      videos: ['Vidéos et posts qui cartonnent', 'Ce qui fait le plus de vues aujourd’hui, chez les créateurs.'],
      creators: ['Créateurs à suivre', 'Créateurs et freelances du marketing qui portent les tendances du jour.'],
    },
    rail: { prev: 'Précédent', next: 'Suivant', hint: 'Faites défiler avec les flèches' },
    top: {
      title: 'Top 5 du jour',
      lead: 'Les publications marketing les plus virales des créateurs et freelances, classées par interactions.',
      periods: { day: 'Jour', week: 'Semaine', month: 'Mois' } as Record<TopPeriod, string>,
      periodLabel: 'Période du classement',
      titles: { day: 'Top 5 du jour', week: 'Top 5 de la semaine', month: 'Top 5 du mois' } as Record<TopPeriod, string>,
      empty: 'Pas encore de classement pour ce pays : il se remplit au prochain relevé du matin.',
      view: 'Voir le contenu',
      share: 'Partager',
      copy: 'Copier le lien',
      copied: 'Lien copié',
      isNew: 'Nouveau',
      up: 'monte de',
      down: 'descend de',
      same: 'stable',
      metrics: { likes: 'j’aime', comments: 'commentaires', shares: 'partages', views: 'vues' },
      shareText: (rank: number, period: TopPeriod, where: string, handle: string) =>
        `${handle} est #${rank} du Top 5 marketing ${period === 'day' ? 'du jour' : period === 'week' ? 'de la semaine' : 'du mois'} ${where} sur le Radar Stacbase`,
      badge: 'Badge',
      badgeLabel: (handle: string) => `Badge Top 5 de ${handle}`,
      badgeHint: 'Vous êtes dans le Top ? Partagez votre badge.',
      shareLabel: (handle: string) => `Partager la place de ${handle}`,
    },
    trend: {
      what: 'Ce que c’est',
      why: 'Pourquoi ça marche',
      format: 'Format à copier',
      safe: 'Sans risque pour une marque',
      sensitive: 'Sujet sensible : prudence',
      examples: 'Exemples',
      share: 'Partager',
      shareLabel: (title: string) => `Partager la tendance « ${title} »`,
    },
    sound: {
      play: (title: string) => `Écouter « ${title} »`,
      pause: (title: string) => `Mettre en pause « ${title} »`,
    },
    shareKit: {
      titles: { top: 'Partager cette place du Top 5', trend: 'Partager cette tendance', badge: 'Votre badge Top 5' },
      formats: { story: 'Story (1080×1920)', wide: 'LinkedIn / WhatsApp (1200×630)' },
      formatLabel: 'Format de l’image',
      preparing: 'Préparation de l’image…',
      previewAlt: 'Aperçu de l’image à partager',
      download: 'Télécharger l’image',
      native: 'Partager l’image',
      copy: 'Copier le lien',
      copied: 'Lien copié',
      close: 'Fermer',
      brand: 'Radar social Stacbase',
      topLabel: (period: TopPeriod) => `Top 5 marketing ${period === 'day' ? 'du jour' : period === 'week' ? 'de la semaine' : 'du mois'}`,
      trendLabel: 'Tendance du jour',
      badgeLine: (where: string) => `Top 5 marketing du jour · ${where} · Radar Stacbase`,
      badgeText: (rank: number, where: string) => `Je suis #${rank} du Top 5 marketing du jour ${where} sur le Radar social Stacbase`,
      trendText: (title: string, where: string) => `Tendance du jour ${where} : « ${title} ». Pourquoi ça marche et le format à copier sur le Radar Stacbase`,
    },
    brief: {
      button: 'Partager le brief du jour',
      title: (where: string, date: string) => `Radar social Stacbase · ${where} · ${date}`,
      trends: 'Tendances du jour :',
      top: 'Top 5 créateurs :',
      more: 'Le détail et le format à copier :',
    },
    toast: {
      thanks: 'Merci ! Revenez demain pour le nouveau Top 5',
      close: 'Fermer le message',
    },
    stage: { emerging: 'Émergent', accelerating: 'En accélération', peak: 'Au sommet', declining: 'En baisse' } as Record<Stage, string>,
    isNew: 'Nouveau',
    metrics: { views: 'vues', posts: 'publications', likes: 'j’aime', comments: 'commentaires', followers: 'abonnés' },
    open: 'Ouvrir sur',
    by: 'par',
    cta: {
      title: 'Votre marque, sur le radar',
      lead: 'Le radar public est gratuit. Avec « Pour vous », recevez chaque matin les tendances de votre secteur et ce qu’on dit de votre marque.',
      follow: 'Suivre ma marque — 2 $/mois',
      discover: 'Découvrir Stacbase',
      share: 'Partager le radar',
      shareText: 'Ce qui buzze sur TikTok, Instagram et YouTube aujourd’hui, pays par pays :',
    },
    footer: 'Radar social Stacbase. Données publiques TikTok, Instagram et YouTube.',
  },
  en: {
    navLabel: 'Main',
    menu: { open: 'Menu', close: 'Close the menu' },
    langLabel: 'Language',
    nav: [['#idee', 'Idea of the day'], ['#videos', 'Videos'], ['#top5', 'Top 5'], ['#inspiration', 'Trends'], ['#ca-monte', 'Rising'], ['#createurs', 'Creators']],
    signIn: 'Sign in',
    hero: {
      tag: 'Social radar · free',
      title: 'What’s buzzing on social today',
      lead: 'TikTok, Instagram and YouTube, read every morning, country by country. The trends, why they work and the format to copy for your brand.',
      tickerLabel: 'Rising hashtags',
      pause: 'Pause',
      play: 'Play',
    },
    countries: {
      label: 'Choose a country',
      ready: 'today’s data',
    },
    updated: 'Updated',
    updatedNever: 'Read on',
    loading: 'Loading the radar…',
    empty: {
      title: 'The radar fills up every morning, come back tomorrow',
      body: 'This country’s reading isn’t ready yet. Trends arrive every day around 6 am (UTC). Meanwhile, try another country.',
      error: 'The radar can’t be reached right now. Try again in a few minutes.',
      retry: 'Try again',
      example: 'Example',
      exampleNote: 'A preview of what you’ll see here. Not a real trend.',
    },
    sections: {
      trends: ['Today’s trends', 'Out of ideas? Each trend comes with why it works and the format to copy.'],
      hashtags: ['Rising hashtags', 'Ranked by growth since yesterday.'],
      sounds: ['Trending sounds', 'The sounds creators are using right now.'],
      videos: ['Top videos and posts', 'What gets the most views today, from creators.'],
      creators: ['Creators to follow', 'Marketing creators and freelancers behind today’s trends.'],
    },
    rail: { prev: 'Previous', next: 'Next', hint: 'Scroll with the arrow keys' },
    top: {
      title: 'Today’s Top 5',
      lead: 'The most viral marketing posts from creators and freelancers, ranked by interactions.',
      periods: { day: 'Day', week: 'Week', month: 'Month' } as Record<TopPeriod, string>,
      periodLabel: 'Ranking period',
      titles: { day: 'Today’s Top 5', week: 'This week’s Top 5', month: 'This month’s Top 5' } as Record<TopPeriod, string>,
      empty: 'No ranking yet for this country: it fills up with the next morning reading.',
      view: 'View the post',
      share: 'Share',
      copy: 'Copy link',
      copied: 'Link copied',
      isNew: 'New',
      up: 'up',
      down: 'down',
      same: 'steady',
      metrics: { likes: 'likes', comments: 'comments', shares: 'shares', views: 'views' },
      shareText: (rank: number, period: TopPeriod, where: string, handle: string) =>
        `${handle} is #${rank} in ${period === 'day' ? 'today’s' : period === 'week' ? 'this week’s' : 'this month’s'} marketing Top 5 ${where} on the Stacbase Radar`,
      badge: 'Badge',
      badgeLabel: (handle: string) => `Top 5 badge for ${handle}`,
      badgeHint: 'In the Top? Share your badge.',
      shareLabel: (handle: string) => `Share ${handle}’s spot`,
    },
    trend: {
      what: 'What it is',
      why: 'Why it works',
      format: 'Format to copy',
      safe: 'Brand-safe',
      sensitive: 'Sensitive topic: be careful',
      examples: 'Examples',
      share: 'Share',
      shareLabel: (title: string) => `Share the trend “${title}”`,
    },
    sound: {
      play: (title: string) => `Play “${title}”`,
      pause: (title: string) => `Pause “${title}”`,
    },
    shareKit: {
      titles: { top: 'Share this Top 5 spot', trend: 'Share this trend', badge: 'Your Top 5 badge' },
      formats: { story: 'Story (1080×1920)', wide: 'LinkedIn / WhatsApp (1200×630)' },
      formatLabel: 'Image format',
      preparing: 'Preparing the image…',
      previewAlt: 'Preview of the image to share',
      download: 'Download the image',
      native: 'Share the image',
      copy: 'Copy link',
      copied: 'Link copied',
      close: 'Close',
      brand: 'Stacbase social radar',
      topLabel: (period: TopPeriod) => `${period === 'day' ? 'Today’s' : period === 'week' ? 'This week’s' : 'This month’s'} marketing Top 5`,
      trendLabel: 'Today’s trend',
      badgeLine: (where: string) => `Today’s marketing Top 5 · ${where} · Stacbase Radar`,
      badgeText: (rank: number, where: string) => `I’m #${rank} in today’s marketing Top 5 ${where} on the Stacbase social radar`,
      trendText: (title: string, where: string) => `Today’s trend ${where}: “${title}”. Why it works and the format to copy on the Stacbase Radar`,
    },
    brief: {
      button: 'Share today’s brief',
      title: (where: string, date: string) => `Stacbase social radar · ${where} · ${date}`,
      trends: 'Today’s trends:',
      top: 'Top 5 creators:',
      more: 'Details and the format to copy:',
    },
    toast: {
      thanks: 'Thanks! Come back tomorrow for the new Top 5',
      close: 'Close the message',
    },
    stage: { emerging: 'Emerging', accelerating: 'Accelerating', peak: 'Peaking', declining: 'Declining' } as Record<Stage, string>,
    isNew: 'New',
    metrics: { views: 'views', posts: 'posts', likes: 'likes', comments: 'comments', followers: 'followers' },
    open: 'Open on',
    by: 'by',
    cta: {
      title: 'Put your brand on the radar',
      lead: 'The public radar is free. With “For you”, get your industry’s trends every morning, and what people say about your brand.',
      follow: 'Track my brand — $2/month',
      discover: 'Discover Stacbase',
      share: 'Share the radar',
      shareText: 'What’s buzzing on TikTok, Instagram and YouTube today, country by country:',
    },
    footer: 'Stacbase social radar. Public TikTok, Instagram and YouTube data.',
  },
} as const

/** Aperçus de tendances, affichés SEULEMENT sous l'étiquette « Exemple » quand il n'y a pas de données. */
export const RADAR_EXAMPLES: Record<Lang, TrendText>[] = [
  {
    fr: {
      title: 'Le « avant / après » en 3 secondes',
      what: 'Une transformation montrée en un seul cut, sur un son qui monte.',
      why: 'Le résultat arrive avant que le pouce ne défile : la vidéo est revue en boucle.',
      format: 'Vidéo verticale de 7 s : le problème, un cut sur le temps fort du son, le résultat avec votre produit.',
    },
    en: {
      title: 'The 3-second before / after',
      what: 'A transformation shown in a single cut, on a rising sound.',
      why: 'The payoff lands before the thumb scrolls, so the video gets rewatched on loop.',
      format: '7 s vertical video: the problem, a cut on the sound’s beat drop, the result with your product.',
    },
  },
  {
    fr: {
      title: 'Le « POV » client',
      what: 'Une scène filmée du point de vue du client, avec un texte « POV : … » en haut.',
      why: 'On se reconnaît dans la situation : les gens commentent et identifient un ami.',
      format: 'Vidéo de 10 s en caméra subjective : « POV : vous venez de découvrir… », puis votre produit qui règle le problème.',
    },
    en: {
      title: 'The customer “POV”',
      what: 'A scene filmed from the customer’s point of view, with a “POV: …” caption on top.',
      why: 'People recognise themselves: they comment and tag a friend.',
      format: '10 s first-person video: “POV: you just found…”, then your product solving the problem.',
    },
  },
  {
    fr: {
      title: 'Le carrousel « 3 erreurs à éviter »',
      what: 'Un carrousel qui liste les erreurs courantes d’un sujet, une par image.',
      why: 'Il est sauvegardé pour plus tard : les sauvegardes poussent le post dans le fil.',
      format: 'Carrousel de 5 images : un titre qui accroche, 3 erreurs, puis votre solution et un appel à l’action.',
    },
    en: {
      title: 'The “3 mistakes to avoid” carousel',
      what: 'A carousel listing common mistakes on a topic, one per slide.',
      why: 'It gets saved for later, and saves push the post up the feed.',
      format: '5-slide carousel: a hook title, 3 mistakes, then your solution and a call to action.',
    },
  },
]
