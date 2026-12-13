import type { Lang } from './copy'

/** Lecture publique du radar social (sans compte, mise en cache 15 min côté API). */
export const RADAR_API = 'https://work-api.stacbase.com/api/v1/public/radar'

/** Les deux adresses de la page : une par langue, reliées par hreflang. */
export const RADAR_PATH: Record<Lang, string> = { fr: '/radar', en: '/en/radar' }

/**
 * Pays ouverts par l'API. « Monde » vient en premier : ce sont les tendances
 * des États-Unis, celles que le reste du monde reprend.
 */
export const RADAR_COUNTRIES = ['US', 'FR', 'SN', 'GB', 'CA', 'DE', 'ES', 'IT', 'BR', 'MX', 'AE', 'JP', 'AU', 'NG', 'ZA', 'EG'] as const
export const RADAR_DEFAULT = 'US'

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
}

export interface TrendText {
  title: string
  what: string
  why: string
  format: string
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
}

export const PLATFORM_NAMES: Record<Platform, string> = { tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube' }

/* ─── Textes ─── */

export const RADAR_META: Record<Lang, { title: string; description: string; ogTitle: string }> = {
  fr: {
    title: 'Radar social : ce qui buzze sur TikTok, Instagram et YouTube | Stacbase',
    description:
      'Chaque matin, les tendances TikTok, Instagram et YouTube de 16 pays : hashtags qui montent, sons du moment, vidéos qui cartonnent, créateurs à suivre et le format à copier. Gratuit.',
    ogTitle: 'Ce qui buzze sur les réseaux aujourd’hui',
  },
  en: {
    title: 'Social radar: what’s trending on TikTok, Instagram and YouTube | Stacbase',
    description:
      'Every morning, TikTok, Instagram and YouTube trends in 16 countries: rising hashtags, trending sounds, top videos, creators to follow and the format to copy. Free.',
    ogTitle: 'What’s buzzing on social today',
  },
}

export const RADAR = {
  fr: {
    navLabel: 'Principal',
    menu: { open: 'Menu', close: 'Fermer le menu' },
    langLabel: 'Langue',
    nav: [['#tendances', 'Tendances'], ['#hashtags', 'Hashtags'], ['#sons', 'Sons'], ['#videos', 'Vidéos'], ['#createurs', 'Créateurs']],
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
      world: 'Monde',
      worldHint: 'Tendances US, reprises partout',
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
      trends: ['Tendances du jour', 'Ce que les gens regardent, pourquoi ça marche et comment le reprendre pour votre marque.'],
      hashtags: ['Hashtags qui montent', 'Classés par progression depuis hier.'],
      sounds: ['Sons du moment', 'Les sons que les créateurs utilisent en ce moment.'],
      videos: ['Vidéos et posts qui cartonnent', 'Ce qui fait le plus de vues aujourd’hui.'],
      creators: ['Créateurs à suivre', 'Les comptes qui portent les tendances du jour.'],
    },
    trend: {
      what: 'Ce que c’est',
      why: 'Pourquoi ça marche',
      format: 'Format à copier',
      safe: 'Sans risque pour une marque',
      sensitive: 'Sujet sensible : prudence',
      examples: 'Exemples',
    },
    stage: { emerging: 'Émergent', accelerating: 'En accélération', peak: 'Au sommet', declining: 'En baisse' } as Record<Stage, string>,
    isNew: 'Nouveau',
    metrics: { views: 'vues', posts: 'publications', likes: 'j’aime', comments: 'commentaires', followers: 'abonnés' },
    open: 'Ouvrir sur',
    by: 'par',
    cta: {
      title: 'Votre marque, sur le radar',
      lead: 'Recevez chaque matin les tendances qui touchent votre secteur, et ce qu’on dit de votre marque.',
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
    nav: [['#tendances', 'Trends'], ['#hashtags', 'Hashtags'], ['#sons', 'Sounds'], ['#videos', 'Videos'], ['#createurs', 'Creators']],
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
      world: 'World',
      worldHint: 'US trends, picked up everywhere',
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
      trends: ['Today’s trends', 'What people watch, why it works and how to make it yours.'],
      hashtags: ['Rising hashtags', 'Ranked by growth since yesterday.'],
      sounds: ['Trending sounds', 'The sounds creators are using right now.'],
      videos: ['Top videos and posts', 'What gets the most views today.'],
      creators: ['Creators to follow', 'The accounts behind today’s trends.'],
    },
    trend: {
      what: 'What it is',
      why: 'Why it works',
      format: 'Format to copy',
      safe: 'Brand-safe',
      sensitive: 'Sensitive topic: be careful',
      examples: 'Examples',
    },
    stage: { emerging: 'Emerging', accelerating: 'Accelerating', peak: 'Peaking', declining: 'Declining' } as Record<Stage, string>,
    isNew: 'New',
    metrics: { views: 'views', posts: 'posts', likes: 'likes', comments: 'comments', followers: 'followers' },
    open: 'Open on',
    by: 'by',
    cta: {
      title: 'Put your brand on the radar',
      lead: 'Get the trends that matter to your industry every morning, and what people say about your brand.',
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
