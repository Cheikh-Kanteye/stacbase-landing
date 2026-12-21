import type { Lang } from './copy'
import type { Platform, RadarItem, RadarSeries, Stage, TopPeriod } from './radar'

/**
 * LA PAGE DU RADAR (maquette d'Abdou) : textes des blocs et calculs tirés des
 * vraies données de l'API. Aucun chiffre n'est inventé : un calcul impossible
 * rend `null`, et le bloc se cache.
 */

/* ─── Textes ─── */

export const BOARD = {
  fr: {
    rubrics: { label: 'Rubriques', idea: 'Brief du jour', up: 'Ça monte', formats: 'Formats', brands: 'Mentions', creators: 'Créateurs', map: 'Carte', bench: 'Benchmarks', calendar: 'Calendrier' },
    whatsapp: 'Brief sur WhatsApp',
    live: 'Live · mis à jour',
    newSince: (n: number) => `${n} nouveau${n > 1 ? 'x' : ''} depuis votre visite`,
    periodLabel: 'Période',
    periods: { live: '● Live', d1: '24 h', d7: '7 j', d30: '30 j' },
    periodSoon: 'Disponible après assez de jours de relevés',
    radarLabel: 'Radar des sujets en montée',
    tickerLabel: 'Ce qui monte',
    isNew: 'nouveau',
    idea: {
      theme: 'Thème :',
      tag: 'Idée du jour', linked: 'Liée à', safe: 'Sûr pour les marques', sensitive: 'Sujet sensible',
      format: 'Format', platforms: 'Plateformes', slot: 'Meilleur créneau', sector: 'Secteur', todo: 'À faire cette semaine :',
      copy: 'Copier le brief complet', copied: 'Brief copié', share: 'Partager l’idée',
    },
    muse: {
      theme: 'Thème :',
      title: 'Panne d’inspiration ?', lead: 'Choisissez un secteur et une plateforme : on vous propose une idée prête à adapter, tirée des tendances du jour.',
      sector: 'Secteur', platform: 'Plateforme', all: 'Tous', allP: 'Tout', why: 'Pourquoi ça marche :', base: 'S’appuie sur :',
      next: 'Une autre idée ↻', copy: 'Copier', copied: 'Copié',
      count: (i: number, n: number) => `Idée ${i} sur ${n} · nouvelles idées chaque matin`, none: 'Aucune idée pour ce filtre aujourd’hui : voici toutes les idées.',
    },
    kpi: {
      posts: 'Publications analysées', postsOf: (n: string) => `sur ${n} lues`, kept: 'Publications retenues',
      trends: 'Tendances détectées', newToday: (n: number) => `+${n} aujourd’hui`,
      brands: 'Pages de marques écartées', brandsNote: 'hors Top et créateurs',
      creators: 'Créateurs en montée', newCreators: (n: number) => `${n} nouveau${n > 1 ? 'x' : ''}`,
    },
    signals: { title: (n: number) => `${n} signa${n > 1 ? 'ux' : 'l'} à ne pas rater`, sub: 'vs hier', what: 'Que publier ?', share: 'Partager ce signal', why: 'Pourquoi :', format: 'Format :' },
    feed: { title: 'En direct', live: 'Live', filter: 'Filtrer le flux', all: 'Tout', play: 'Lire la vidéo' },
    quiz: {
      kicker: 'Quiz du jour', streak: (n: number) => `Série : ${n} jour${n > 1 ? 's' : ''}`,
      formatQ: 'Quel format fait le plus de vues aujourd’hui ?', platformQ: 'Quelle plateforme fait le plus de vues aujourd’hui ?',
      right: 'Bonne réponse !', wrong: (a: string) => `Pas cette fois : c’était ${a}.`,
      explainMedian: (lines: string) => `Vues médianes par publication du relevé : ${lines}. Revenez demain pour une nouvelle question.`,
      explainTotal: (lines: string) => `Vues cumulées des publications du relevé : ${lines}. Revenez demain pour une nouvelle question.`,
    },
    formats: { video: 'Vidéo', reel: 'Reel', carousel: 'Carrousel', image: 'Image' },
    curve: {
      title: 'Courbe des tendances', lead: 'Vues par jour (sinon publications), 14 derniers jours', highlight: 'Mettre une tendance en avant', all: 'Tout',
      today: 'Aujourd’hui', peak: (d: string) => `pic le ${d}`, read: 'Lecture :',
      text: (label: string, value: string, pct: string | null) => `${label} : ${value} aujourd’hui${pct ? `, ${pct} en un jour` : ''}.`,
      readAll: (up: string, down: string | null) => `${up} accélère le plus${down ? ` ; ${down} redescend depuis son pic` : ''}.`,
    },
    hour: {
      title: 'Quand publier aujourd’hui', lead: (n: number) => `Interactions moyennes par heure de publication, ${n} publications du relevé`,
      best: 'meilleur créneau', now: 'maintenant',
      second: (slot: string) => `Deuxième créneau : ${slot}.`, avoid: (slot: string, x: number | null) => ` Évitez ${slot}${x ? `, l’engagement y est divisé par ${x}` : ''}.`,
      label: (slot: string) => `Courbe d’engagement par heure, pic ${slot}`,
      nowBest: 'C’est le meilleur moment : publiez maintenant.',
      wait: (h: number, slot: string) => `Meilleur créneau ${slot}, dans ${h} h.`,
      vsBest: (pct: number) => `Maintenant : ${pct} % de l’engagement du pic.`,
      tip: (slot: string, avg: string, n: number) => `${slot} · ${avg} interactions en moyenne · ${n} publication${n > 1 ? 's' : ''}`,
      pick: 'Survolez la courbe pour voir chaque heure.',
    },
    cross: {
      title: 'Ce qui traverse les frontières', lead: 'Le parcours d’un hashtag d’un pays à l’autre, d’après nos relevés des 14 derniers jours', pick: 'Choisir un hashtag',
      origin: 'Origine', here: 'Aujourd’hui', seen: 'Vu', views: 'vues (max)', reading: 'Lecture', tip: 'Le conseil :',
      titleText: (origin: string, day: string, n: number) => `Vu d’abord ${origin} le ${day}, présent dans ${n} pays.`,
      body: (list: string) => `Ensuite : ${list}.`,
      tipFirst: 'vous êtes en avance : ce pays l’a vu en premier, publiez avant les autres.',
      tipLater: (origin: string) => `il est déjà passé ${origin} : regardez ce qui y a marché avant de vous lancer.`,
    },
    wall: { title: 'Mur des mentions', hint: 'Survolez pour figer', source: 'Voir la source ↗' },
    cloud: { title: 'Hashtags en trend', when: 'Aujourd’hui', info: (posts: string | null, views: string | null) => [posts, views].filter(Boolean).join(' · ') || 'Touchez un autre hashtag' },
    top: { title: 'Top 5 du jour', when: { day: 'Aujourd’hui', week: '7 jours', month: '30 jours' } as Record<TopPeriod, string>, see: 'Voir', foot: 'Classés par interactions (j’aime + commentaires + partages), créateurs et freelances seulement' },
    up: { title: 'Ça monte', all: 'Tout voir', less: 'Moins', filter: 'Filtrer', any: 'Tout', tags: 'Hashtags', sounds: 'Sons', videos: 'Vidéos', topics: 'Sujets', cols: ['#', 'Sujet', 'Plateforme', 'vs hier', 'Stade'] },
    industry: { label: 'Industrie', all: 'Toutes' },
    waiting: { curve: 'La courbe se dessine avec l’historique des relevés : elle apparaît dès qu’un sujet revient plusieurs jours de suite.', cross: 'Aucun hashtag du jour n’a encore été vu dans un autre pays sur les 14 derniers jours.' },
    waCard: { title: 'Le brief du jour sur WhatsApp', text: 'Envoyez le Top 5 et les tendances à votre équipe ou à vos clients, en un message.', cta: 'Partager sur WhatsApp' },
    summary: { tag: 'Hashtag qui monte', format: 'Format qui marche', hour: 'Meilleure heure', shortVideo: 'Vidéo courte' },
    sections: {
      works: ['Ce qui marche aujourd’hui', 'Les posts, les sujets et les vidéos qui font réagir dans votre pays.'],
      post: ['Quoi publier', 'L’idée du jour, le format à copier et le bon moment pour publier.'],
      deeper: ['Pour aller plus loin', 'L’évolution des tendances, les hashtags, les posts et les conversations.'],
      actions: ['3 actions à lancer', 'Avec qui travailler, quels formats pousser et qui viser.'],
    },
    topPosts: {
      title: 'Top 10 des posts', by: 'Classer par', tabs: { comments: 'Commentaires', likes: 'Likes', shares: 'Partages' }, see: 'Voir',
      note: (k: string) => `Classés par nombre de ${k}.`, none: 'Pas encore de chiffres pour ce classement.',
    },
    shareBand: {
      title: 'Ce radar vous a été utile ?', text: (c: string) => `Envoyez-le à un collègue CM. Il arrivera directement sur ${c}, sans inscription.`,
      linkLabel: 'Lien du radar', copy: 'Copier le lien', copied: 'Lien copié',
    },
    actions: {
      copied: 'Copié',
      creators: {
        kicker: 'Créateurs', title: 'Les créateurs avec qui travailler', lead: 'Classés par croissance sur le relevé. Pages de marques écartées.',
        followers: 'abonnés', cta: 'Préparer un message de contact',
        message: (c: string) => `Bonjour, je vous suis depuis le radar Stacbase (${c}). Votre contenu marche très bien en ce moment : seriez-vous ouvert(e) à une collaboration avec notre marque ? Je vous envoie les détails si cela vous intéresse.`,
      },
      formats: {
        kicker: 'Formats', title: 'Les formats qui engagent le plus', lead: 'Engagement médian (likes + commentaires + partages ÷ vues) des publications du relevé.',
        names: { video: 'Vidéo', reel: 'Reel', carousel: 'Carrousel', image: 'Image' } as Record<string, string>,
        count: (n: number) => `${n} publication${n > 1 ? 's' : ''}`, note: 'À confirmer sur vos propres campagnes.',
      },
      target: {
        kicker: 'Ciblage', title: 'La cible à viser', lead: 'Ce que le relevé dit du public qui réagit le plus.',
        moment: 'Moment', platform: 'Plateforme', interests: 'Centres d’intérêt', zone: 'Zone', cta: 'Copier la cible',
      },
    },
    videos: { title: 'Vidéos et posts qui cartonnent', lead: 'TikTok, Reels et Shorts qui marchent aujourd’hui. Cliquez pour regarder ici.', play: 'Regarder' },
    creators: { title: 'Creator Radar', all: 'Tout voir', less: 'Moins', followers: 'abonnés' },
    bench: {
      title: 'Le chiffre à citer', copy: 'Copier avec la source', copied: 'Copié',
      text: (n: number, where: string, ig: string | null) =>
        `Engagement médian des ${n} vidéos TikTok marketing du radar ${where} aujourd’hui (j’aime + commentaires + partages, divisé par les vues)${ig ? `, contre ${ig} sur Instagram` : ''}.`,
      source: 'Source : Radar social Stacbase',
    },
    told: { title: 'On vous l’avait dit', text: (label: string, day: string, rank: number) => `« ${label} » repéré ici le ${day}. Il est aujourd’hui n°${rank} de la courbe des tendances.`, share: 'Partager sur WhatsApp' },
    embed: { title: (p: string) => `Vidéo ${p}`, close: 'Fermer', open: (p: string) => `Voir sur ${p}`, fallback: 'La lecture ne démarre pas ici ?' },
    soundOnly: 'Écouter',
    // Textes propres à la maquette d'Abdou (mise en page reprise telle quelle).
    mock: {
      rail: { label: 'Actions rapides', search: 'Rechercher un pays', pin: 'Épingler un sujet à ma veille', saved: 'Ma veille', alerts: 'Alertes : ce qui monte', share: 'Partager le brief' },
      country: 'Pays',
      sector: 'Secteur :',
      clearSector: '✕ Tout le pays',
      clearSectorLabel: 'Revenir à tout le pays',
      heroTitle: ['Ce qui fait parler', 'aujourd’hui.'],
      heroSub: (where: string, industry: string | null) =>
        industry
          ? `${industry} ${where} : les tendances qui montent, ce que publient les comptes du secteur, et quoi publier. En 3 minutes, sans inscription.`
          : `Les tendances qui montent ${where}, ce que publient les marques et les créateurs, et quoi publier. En 3 minutes, sans inscription.`,
      allIndustries: 'Toutes industries',
      allShort: 'Toutes',
      onAir: 'en direct',
      live: 'Live',
      topTitle: { day: 'Top 5 des posts les plus viraux du jour', week: 'Top 5 des posts les plus viraux de la semaine', month: 'Top 5 des posts les plus viraux du mois' } as Record<TopPeriod, string>,
      topLead: 'Classés par interactions : j’aime, commentaires et partages.',
      topBadge: 'Vous êtes dans le Top ? Partagez votre badge.',
      topShare: 'Partager',
      topPick: 'Quelle place partager ?',
      viewPost: (h: string) => `Voir le post de ${h}`,
      videosLead: 'Ce qui fait le plus de vues, chez les créateurs. Cliquez pour regarder ici.',
      vidPrev: 'Vidéo précédente',
      vidNext: 'Vidéo suivante',
      sections: {
        works: ['Ce qui marche aujourd’hui', 'Les sujets, les posts et les vidéos qui font réagir dans votre industrie.'],
        post: ['Quoi publier', 'Une idée prête à l’emploi, des variantes et le bon créneau.'],
        sectors: ['Secteur par secteur', (n: number, where: string) => `Les ${n} secteurs les plus actifs ${where}, rangés par activité du jour. Ouvrez celui qui vous concerne.`],
        deeper: ['Pour aller plus loin', 'L’évolution des tendances, les hashtags, les posts et les conversations.'],
        actions: ['3 actions à lancer', (who: string, where: string) => `${who} ${where} : avec qui travailler, quels formats pousser et qui viser.`],
      },
      ideaLinked: (title: string, pct: string | null) => `Liée à ${title}${pct ? ` · ${pct}` : ''}`,
      ideaFor: 'Industrie · zone',
      museLead: 'Choisissez un format : on vous propose un post de votre industrie, prêt à adapter.',
      museFormat: 'Format',
      hourLead: (n: number) => `Engagement moyen par heure, 7 derniers jours (${n} publications)`,
      shareBefore: 'Envoyez-le à un collègue CM. Il arrivera directement sur',
      shareAfter: ', sans inscription.',
      copiedTick: 'Lien copié ✓',
      sectors: {
        mine: 'Votre dernier secteur consulté',
        act: ['Très actif aujourd’hui', 'Actif', 'Calme aujourd’hui'],
        count: (n: number) => `${n} élément${n > 1 ? 's' : ''} relevé${n > 1 ? 's' : ''} aujourd’hui`,
        trend: 'Tendance n°1',
        post: 'Le post qui fait réagir',
        idea: 'Idée de post du jour',
        open: 'Voir tout le secteur →',
        current: 'Vous regardez ce secteur',
      },
      week: '7 jours',
      cross: {
        follow: 'Choisissez ce que vous suivez :',
        kind: 'Hashtag suivi',
        route: 'Son trajet',
        first: (where: string, d: string) => `Vu d’abord ${where} le ${d}`,
        countries: (n: number) => `${n} pays atteints`,
        days: (n: number) => `${n} jour${n > 1 ? 's' : ''} de trajet`,
        views: (v: string) => `${v} vues (max)`,
        active: 'Actif aujourd’hui',
        seen: (d: string) => `Vu le ${d}`,
      },
      actions: {
        creators: 'Les créateurs avec qui négocier',
        engagement: 'Engagement',
        formatsKicker: 'Formats',
        target: 'La cible publicitaire à viser',
      },
    },
  },
  en: {
    rubrics: { label: 'Sections', idea: 'Daily brief', up: 'Rising', formats: 'Formats', brands: 'Mentions', creators: 'Creators', map: 'Map', bench: 'Benchmarks', calendar: 'Calendar' },
    whatsapp: 'Brief on WhatsApp',
    live: 'Live · updated',
    newSince: (n: number) => `${n} new since your last visit`,
    periodLabel: 'Period',
    periods: { live: '● Live', d1: '24 h', d7: '7 d', d30: '30 d' },
    periodSoon: 'Available once enough days are recorded',
    radarLabel: 'Radar of rising topics',
    tickerLabel: 'Rising now',
    isNew: 'new',
    idea: {
      theme: 'Topic:',
      tag: 'Idea of the day', linked: 'Linked to', safe: 'Brand-safe', sensitive: 'Sensitive topic',
      format: 'Format', platforms: 'Platforms', slot: 'Best slot', sector: 'Sector', todo: 'To do this week:',
      copy: 'Copy the full brief', copied: 'Brief copied', share: 'Share the idea',
    },
    muse: {
      theme: 'Topic:',
      title: 'Out of ideas?', lead: 'Pick a sector and a platform: we suggest an idea ready to adapt, from today’s trends.',
      sector: 'Sector', platform: 'Platform', all: 'All', allP: 'All', why: 'Why it works:', base: 'Based on:',
      next: 'Another idea ↻', copy: 'Copy', copied: 'Copied',
      count: (i: number, n: number) => `Idea ${i} of ${n} · new ideas every morning`, none: 'No idea for this filter today: here are all the ideas.',
    },
    kpi: {
      posts: 'Posts analysed', postsOf: (n: string) => `of ${n} read`, kept: 'Posts kept',
      trends: 'Trends detected', newToday: (n: number) => `+${n} today`,
      brands: 'Brand pages set aside', brandsNote: 'out of Top and creators',
      creators: 'Rising creators', newCreators: (n: number) => `${n} new`,
    },
    signals: { title: (n: number) => `${n} signal${n > 1 ? 's' : ''} not to miss`, sub: 'vs yesterday', what: 'What to post?', share: 'Share this signal', why: 'Why:', format: 'Format:' },
    feed: { title: 'Live feed', live: 'Live', filter: 'Filter the feed', all: 'All', play: 'Play the video' },
    quiz: {
      kicker: 'Quiz of the day', streak: (n: number) => `Streak: ${n} day${n > 1 ? 's' : ''}`,
      formatQ: 'Which format gets the most views today?', platformQ: 'Which platform gets the most views today?',
      right: 'Right answer!', wrong: (a: string) => `Not this time: it was ${a}.`,
      explainMedian: (lines: string) => `Median views per post in today’s reading: ${lines}. Come back tomorrow for a new question.`,
      explainTotal: (lines: string) => `Total views of today’s posts: ${lines}. Come back tomorrow for a new question.`,
    },
    formats: { video: 'Video', reel: 'Reel', carousel: 'Carousel', image: 'Image' },
    curve: {
      title: 'Trend curve', lead: 'Views per day (else posts), last 14 days', highlight: 'Highlight a trend', all: 'All',
      today: 'Today', peak: (d: string) => `peak on ${d}`, read: 'Reading:',
      text: (label: string, value: string, pct: string | null) => `${label}: ${value} today${pct ? `, ${pct} in a day` : ''}.`,
      readAll: (up: string, down: string | null) => `${up} is accelerating the most${down ? `; ${down} is coming down from its peak` : ''}.`,
    },
    hour: {
      title: 'When to post today', lead: (n: number) => `Average interactions by posting hour, ${n} posts from the reading`,
      best: 'best slot', now: 'now',
      second: (slot: string) => `Second slot: ${slot}.`, avoid: (slot: string, x: number | null) => ` Avoid ${slot}${x ? `, engagement is ${x}× lower` : ''}.`,
      label: (slot: string) => `Engagement curve by hour, peak ${slot}`,
      nowBest: 'This is the best time: post now.',
      wait: (h: number, slot: string) => `Best slot ${slot}, in ${h} h.`,
      vsBest: (pct: number) => `Right now: ${pct}% of peak engagement.`,
      tip: (slot: string, avg: string, n: number) => `${slot} · ${avg} interactions on average · ${n} post${n > 1 ? 's' : ''}`,
      pick: 'Hover the curve to see each hour.',
    },
    cross: {
      title: 'What crosses borders', lead: 'A hashtag’s path from one country to another, from our readings over the last 14 days', pick: 'Choose a hashtag',
      origin: 'Origin', here: 'Today', seen: 'Seen', views: 'views (max)', reading: 'Reading', tip: 'Tip:',
      titleText: (origin: string, day: string, n: number) => `Seen first ${origin} on ${day}, now in ${n} countries.`,
      body: (list: string) => `Then: ${list}.`,
      tipFirst: 'you’re early: this country saw it first, post before the others.',
      tipLater: (origin: string) => `it already went through ${origin}: look at what worked there before you jump in.`,
    },
    wall: { title: 'Mentions wall', hint: 'Hover to pause', source: 'See the source ↗' },
    cloud: { title: 'Trending hashtags', when: 'Today', info: (posts: string | null, views: string | null) => [posts, views].filter(Boolean).join(' · ') || 'Tap another hashtag' },
    top: { title: 'Today’s Top 5', when: { day: 'Today', week: '7 days', month: '30 days' } as Record<TopPeriod, string>, see: 'View', foot: 'Ranked by interactions (likes + comments + shares), creators and freelancers only' },
    up: { title: 'Rising', all: 'See all', less: 'Less', filter: 'Filter', any: 'All', tags: 'Hashtags', sounds: 'Sounds', videos: 'Videos', topics: 'Topics', cols: ['#', 'Topic', 'Platform', 'vs yesterday', 'Stage'] },
    industry: { label: 'Industry', all: 'All' },
    waiting: { curve: 'The curve builds from past readings: it appears as soon as a topic comes back several days in a row.', cross: 'No hashtag of the day has been seen in another country over the last 14 days yet.' },
    waCard: { title: 'Today’s brief on WhatsApp', text: 'Send the Top 5 and the trends to your team or your clients, in one message.', cta: 'Share on WhatsApp' },
    summary: { tag: 'Rising hashtag', format: 'Format that works', hour: 'Best hour', shortVideo: 'Short video' },
    sections: {
      works: ['What works today', 'The posts, topics and videos people react to in your country.'],
      post: ['What to post', 'The idea of the day, the format to copy and the right time to post.'],
      deeper: ['Go further', 'How trends evolve, the hashtags, the posts and the conversations.'],
      actions: ['3 actions to launch', 'Who to work with, which formats to push and who to target.'],
    },
    topPosts: {
      title: 'Top 10 posts', by: 'Rank by', tabs: { comments: 'Comments', likes: 'Likes', shares: 'Shares' }, see: 'View',
      note: (k: string) => `Ranked by number of ${k}.`, none: 'No figures yet for this ranking.',
    },
    shareBand: {
      title: 'Was this radar useful?', text: (c: string) => `Send it to a fellow CM. It opens straight on ${c}, no sign-up.`,
      linkLabel: 'Radar link', copy: 'Copy the link', copied: 'Link copied',
    },
    actions: {
      copied: 'Copied',
      creators: {
        kicker: 'Creators', title: 'Creators to work with', lead: 'Ranked by growth in the reading. Brand pages left out.',
        followers: 'followers', cta: 'Draft a contact message',
        message: (c: string) => `Hello, I found you through the Stacbase radar (${c}). Your content is doing really well right now: would you be open to a collaboration with our brand? Happy to send details if you're interested.`,
      },
      formats: {
        kicker: 'Formats', title: 'Formats that engage the most', lead: 'Median engagement (likes + comments + shares ÷ views) of the posts in the reading.',
        names: { video: 'Video', reel: 'Reel', carousel: 'Carousel', image: 'Image' } as Record<string, string>,
        count: (n: number) => `${n} post${n > 1 ? 's' : ''}`, note: 'To confirm on your own campaigns.',
      },
      target: {
        kicker: 'Targeting', title: 'The audience to target', lead: 'What the reading says about the audience that reacts the most.',
        moment: 'Moment', platform: 'Platform', interests: 'Interests', zone: 'Zone', cta: 'Copy the target',
      },
    },
    videos: { title: 'Videos and posts that perform', lead: 'TikToks, Reels and Shorts that work today. Click to watch here.', play: 'Watch' },
    creators: { title: 'Creator Radar', all: 'See all', less: 'Less', followers: 'followers' },
    bench: {
      title: 'The number to quote', copy: 'Copy with the source', copied: 'Copied',
      text: (n: number, where: string, ig: string | null) =>
        `Median engagement of the ${n} marketing TikTok videos on the radar ${where} today (likes + comments + shares, divided by views)${ig ? `, vs ${ig} on Instagram` : ''}.`,
      source: 'Source: Stacbase social radar',
    },
    told: { title: 'We told you so', text: (label: string, day: string, rank: number) => `“${label}” spotted here on ${day}. Today it’s #${rank} on the trend curve.`, share: 'Share on WhatsApp' },
    embed: { title: (p: string) => `${p} video`, close: 'Close', open: (p: string) => `View on ${p}`, fallback: 'Not playing here?' },
    soundOnly: 'Play',
    mock: {
      rail: { label: 'Quick actions', search: 'Search a country', pin: 'Pin a topic to my watch', saved: 'My watch', alerts: 'Alerts: what’s rising', share: 'Share the brief' },
      country: 'Country',
      sector: 'Sector:',
      clearSector: '✕ Whole country',
      clearSectorLabel: 'Back to the whole country',
      heroTitle: ['What people talk', 'about today.'],
      heroSub: (where: string, industry: string | null) =>
        industry
          ? `${industry} ${where}: the rising trends, what accounts in the sector post, and what to post. In 3 minutes, no sign-up.`
          : `The rising trends ${where}, what brands and creators post, and what to post. In 3 minutes, no sign-up.`,
      allIndustries: 'All industries',
      allShort: 'All',
      onAir: 'live',
      live: 'Live',
      topTitle: { day: 'Top 5 most viral posts of the day', week: 'Top 5 most viral posts of the week', month: 'Top 5 most viral posts of the month' } as Record<TopPeriod, string>,
      topLead: 'Ranked by interactions: likes, comments and shares.',
      topBadge: 'In the Top? Share your badge.',
      topShare: 'Share',
      topPick: 'Which spot to share?',
      viewPost: (h: string) => `View ${h}’s post`,
      videosLead: 'What gets the most views among creators. Click to watch here.',
      vidPrev: 'Previous video',
      vidNext: 'Next video',
      sections: {
        works: ['What works today', 'The topics, posts and videos people react to in your industry.'],
        post: ['What to post', 'A ready-to-use idea, variations and the right slot.'],
        sectors: ['Sector by sector', (n: number, where: string) => `The ${n} most active sectors ${where}, ranked by today’s activity. Open yours.`],
        deeper: ['Go further', 'How trends evolve, the hashtags, the posts and the conversations.'],
        actions: ['3 actions to launch', (who: string, where: string) => `${who} ${where}: who to work with, which formats to push and who to target.`],
      },
      ideaLinked: (title: string, pct: string | null) => `Linked to ${title}${pct ? ` · ${pct}` : ''}`,
      ideaFor: 'Industry · zone',
      museLead: 'Pick a format: we suggest a post from your industry, ready to adapt.',
      museFormat: 'Format',
      hourLead: (n: number) => `Average engagement by hour, last 7 days (${n} posts)`,
      shareBefore: 'Send it to a fellow CM. It opens straight on',
      shareAfter: ', no sign-up.',
      copiedTick: 'Link copied ✓',
      sectors: {
        mine: 'Your last sector viewed',
        act: ['Very active today', 'Active', 'Quiet today'],
        count: (n: number) => `${n} item${n > 1 ? 's' : ''} read today`,
        trend: 'Trend #1',
        post: 'The post people react to',
        idea: 'Post idea of the day',
        open: 'See the whole sector →',
        current: 'You’re viewing this sector',
      },
      week: '7 days',
      cross: {
        follow: 'Choose what you follow:',
        kind: 'Hashtag followed',
        route: 'Its path',
        first: (where: string, d: string) => `Seen first ${where} on ${d}`,
        countries: (n: number) => `${n} countries reached`,
        days: (n: number) => `${n} day${n > 1 ? 's' : ''} of travel`,
        views: (v: string) => `${v} views (max)`,
        active: 'Active today',
        seen: (d: string) => `Seen on ${d}`,
      },
      actions: {
        creators: 'Creators to negotiate with',
        engagement: 'Engagement',
        formatsKicker: 'Formats',
        target: 'The ad audience to target',
      },
    },
  },
} as const

/* ─── Petits outils ─── */

const locale = (lang: Lang) => (lang === 'fr' ? 'fr-FR' : 'en-US')

export const fmt = (n: number, lang: Lang) => new Intl.NumberFormat(locale(lang)).format(Math.round(n))
export const compactNum = (n: number, lang: Lang) => new Intl.NumberFormat(locale(lang), { notation: 'compact', maximumFractionDigits: 1 }).format(n)
export const pctLabel = (g: number, lang: Lang) => {
  const n = `${g > 0 ? '+' : g < 0 ? '−' : ''}${new Intl.NumberFormat(locale(lang)).format(Math.abs(Math.round(g)))}`
  return lang === 'fr' ? `${n} %` : `${n}%`
}
export const shortDay = (day: string, lang: Lang) => {
  const d = new Date(`${day.slice(0, 10)}T12:00:00Z`)
  return lang === 'fr' ? `${d.getUTCDate()}/${d.getUTCMonth() + 1}` : `${d.getUTCMonth() + 1}/${d.getUTCDate()}`
}
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b.slice(0, 10)}T12:00:00Z`) - Date.parse(`${a.slice(0, 10)}T12:00:00Z`)) / 86_400_000)
export const hourSlot = (h: number, lang: Lang) => (lang === 'fr' ? `${h} h – ${(h + 1) % 24} h` : `${h}:00 – ${(h + 1) % 24}:00`)
export const interactionsOf = (i: Pick<RadarItem, 'metrics'>) => (i.metrics.likes ?? 0) + (i.metrics.comments ?? 0) + (i.metrics.shares ?? 0)

export function median(list: number[]): number | null {
  if (list.length === 0) return null
  const s = [...list].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/** Initiales d'un pseudo (« @fatou.style » → « FS »). */
export function initials(handle: string): string {
  const parts = handle.replace(/^@/, '').split(/[._\-\s\d]+/).filter(Boolean)
  const letters = parts.length >= 2 ? parts[0][0] + parts[1][0] : (parts[0] ?? '?').slice(0, 2)
  return letters.toUpperCase()
}

/** Une paire de couleurs (fond, texte) de la palette, stable pour un même pseudo. */
const AVATARS: Array<[string, string]> = [['#EDE7FE', '#5B2BE0'], ['#F2ECE6', '#3B3548'], ['#E7E1DA', '#1A1523'], ['#E3F5EA', '#17703F'], ['#5B2BE0', '#FFFFFF'], ['#1A1523', '#FFFFFF']]
export function avatarColors(seed: string): [string, string] {
  let h = 0
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return AVATARS[h % AVATARS.length]
}

/* ─── Lecture des vidéos sur la page ─── */

export interface Embed {
  platform: Platform
  src: string
  /** Verticale (TikTok, reel) ou 16:9 (YouTube). */
  vertical: boolean
}

/**
 * Le lecteur officiel d'une publication, d'après son adresse (et sa clé) :
 * TikTok `player/v1/<id>`, Instagram `/<p|reel>/<code>/embed`, YouTube
 * `youtube-nocookie.com/embed/<id>`. `null` : rien d'intégrable, le lien seul.
 */
export function embedFor(item: { platform: Platform; url: string | null; id?: string }): Embed | null {
  const url = item.url ?? ''
  const key = item.id ? item.id.split(':').slice(2).join(':') : ''
  if (item.platform === 'tiktok') {
    const id = url.match(/\/video\/(\d{6,25})/)?.[1] ?? url.match(/\/photo\/(\d{6,25})/)?.[1] ?? (/^\d{6,25}$/.test(key) ? key : null)
    return id ? { platform: 'tiktok', src: `https://www.tiktok.com/player/v1/${id}?autoplay=1&rel=0`, vertical: true } : null
  }
  if (item.platform === 'instagram') {
    const m = url.match(/instagram\.com\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]{5,40})/)
    if (!m) return null
    const kind = m[1] === 'p' || m[1] === 'tv' ? 'p' : 'reel'
    return { platform: 'instagram', src: `https://www.instagram.com/${kind}/${m[2]}/embed`, vertical: true }
  }
  const id = url.match(/[?&]v=([\w-]{6,20})/)?.[1] ?? url.match(/youtu\.be\/([\w-]{6,20})/)?.[1] ?? url.match(/\/shorts\/([\w-]{6,20})/)?.[1] ?? (/^[\w-]{11}$/.test(key) ? key : null)
  return id ? { platform: 'youtube', src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`, vertical: url.includes('/shorts/') } : null
}

/* ─── Calculs des blocs ─── */

/** Le format d'une idée, lu dans le texte « format » de l'IA (carrousel, reel…) ; `null` si rien de net. */
export function formatWord(text: string, lang: Lang): string | null {
  const t = text.toLowerCase()
  const fr = lang === 'fr'
  if (/carrousel|carousel/.test(t)) return fr ? 'Carrousel' : 'Carousel'
  if (/\breels?\b/.test(t)) return 'Reel'
  if (/\bstor(y|ies)\b/.test(t)) return 'Story'
  if (/\blive\b/.test(t)) return 'Live'
  if (/spark ad|\bads?\b|publicit/.test(t)) return fr ? 'Publicité' : 'Ad'
  if (/sondage|poll/.test(t)) return fr ? 'Sondage' : 'Poll'
  if (/vid[ée]o|tiktok|short/.test(t)) return fr ? 'Vidéo courte' : 'Short video'
  return null
}

export interface QuizData {
  kind: 'format' | 'platform'
  options: Array<{ key: string; label: string; value: number; count: number }>
  answer: string
  /** Médiane par publication (format) ou cumul (plateforme). */
  measure: 'median' | 'total'
}

/**
 * UNE question du jour, tirée des publications du relevé : le format qui a
 * les vues médianes les plus hautes (au moins 2 formats de 2 publications
 * avec des vues), sinon la plateforme qui cumule le plus de vues (au moins 2
 * plateformes). Sinon : pas de quiz.
 */
export function buildQuiz(media: RadarItem[], lang: Lang, day: string): QuizData | null {
  const withViews = media.filter((m) => (m.metrics.views ?? 0) > 0)
  const byFormat = new Map<string, number[]>()
  for (const m of withViews) if (m.format) byFormat.set(m.format, [...(byFormat.get(m.format) ?? []), m.metrics.views as number])
  const formats = Array.from(byFormat.entries()).filter(([, v]) => v.length >= 2)
  const names = BOARD[lang].formats
  let quiz: QuizData | null = null
  if (formats.length >= 2) {
    const options = formats.map(([k, v]) => ({ key: k, label: names[k as keyof typeof names] ?? k, value: median(v) ?? 0, count: v.length })).slice(0, 4)
    quiz = { kind: 'format', options, answer: [...options].sort((a, b) => b.value - a.value)[0].key, measure: 'median' }
  } else {
    const byPlatform = new Map<Platform, { total: number; count: number }>()
    for (const m of withViews) {
      const e = byPlatform.get(m.platform) ?? { total: 0, count: 0 }
      e.total += m.metrics.views as number
      e.count += 1
      byPlatform.set(m.platform, e)
    }
    if (byPlatform.size < 2) return null
    const label: Record<Platform, string> = { tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube' }
    const options = Array.from(byPlatform.entries()).map(([k, v]) => ({ key: k, label: label[k], value: v.total, count: v.count }))
    quiz = { kind: 'platform', options, answer: [...options].sort((a, b) => b.value - a.value)[0].key, measure: 'total' }
  }
  // Ordre des réponses : mélangé par le jour (même ordre pour tout le monde ce jour-là).
  let seed = Array.from(day).reduce((s, ch) => s + ch.charCodeAt(0), 0)
  const shuffled = [...quiz.options]
  for (let i = shuffled.length - 1; i > 0; i--) {
    seed = (seed * 9301 + 49297) % 233280
    const j = seed % (i + 1)
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  return { ...quiz, options: shuffled }
}

export interface HourData {
  /** 24 valeurs lissées (interactions moyennes par publication). */
  values: number[]
  best: number
  second: number | null
  /** Début du creux de 3 heures. */
  worst: number
  /** Combien de fois moins d'engagement dans le creux qu'au pic (arrondi), si ça a un sens. */
  ratio: number | null
  count: number
  /** Publications lues par heure (avant lissage). */
  perHour: number[]
}

/** Heure locale (0-23) d'une date ISO dans un fuseau. */
export function localHour(iso: string, tz: string): number | null {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  try {
    const h = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: tz }).format(d)
    return Number(h) % 24
  } catch {
    return d.getUTCHours()
  }
}

/**
 * Engagement par heure de publication (heure du pays) : interactions moyennes
 * des publications de chaque heure, lissées sur 3 heures. Au moins 12
 * publications datées et 6 heures différentes, sinon `null`.
 */
export function hourly(posts: Array<{ publishedAt?: string | null; interactions: number }>, tz: string): HourData | null {
  const sum = Array(24).fill(0)
  const cnt = Array(24).fill(0)
  let count = 0
  for (const p of posts) {
    if (!p.publishedAt) continue
    const h = localHour(p.publishedAt, tz)
    if (h === null) continue
    sum[h] += p.interactions
    cnt[h] += 1
    count += 1
  }
  if (count < 12 || cnt.filter((c) => c > 0).length < 6) return null
  const raw = sum.map((s, h) => (cnt[h] ? s / cnt[h] : 0))
  const values = raw.map((_, h) => {
    const near = [h - 1, h, h + 1].map((x) => (x + 24) % 24)
    const w = near.reduce((a, x) => a + cnt[x], 0)
    return w ? near.reduce((a, x) => a + sum[x], 0) / w : 0
  })
  const order = values.map((v, h) => [v, h] as const).sort((a, b) => b[0] - a[0])
  const best = order[0][1]
  const second = order.find(([, h]) => Math.min(Math.abs(h - best), 24 - Math.abs(h - best)) >= 3)?.[1] ?? null
  let worst = 0
  let low = Infinity
  for (let h = 0; h < 24; h++) {
    const v = values[h] + values[(h + 1) % 24] + values[(h + 2) % 24]
    if (v < low) { low = v; worst = h }
  }
  const lowAvg = low / 3
  const ratio = lowAvg > 0 ? Math.round(values[best] / lowAvg) : null
  return { values, best, second, worst, ratio: ratio && ratio >= 2 ? ratio : null, count, perHour: cnt }
}

/** Engagement médian des vidéos TikTok (au moins 1 000 vues), et d'Instagram si possible ; `null` sous 5 vidéos. */
export function engagementBench(videos: RadarItem[], posts: RadarItem[]): { tiktok: number; n: number; instagram: number | null } | null {
  const rate = (i: RadarItem) => interactionsOf(i) / (i.metrics.views as number)
  const tt = videos.filter((v) => v.platform === 'tiktok' && (v.metrics.views ?? 0) >= 1000).map(rate)
  if (tt.length < 5) return null
  const ig = [...videos, ...posts].filter((v) => v.platform === 'instagram' && (v.metrics.views ?? 0) >= 1000).map(rate)
  return { tiktok: median(tt) as number, n: tt.length, instagram: ig.length >= 5 ? median(ig) : null }
}

/**
 * « On vous l'avait dit » : une ligne de la courbe vue pour la première fois
 * il y a au moins 3 jours, aujourd'hui en tête de la courbe, et au moins deux
 * fois plus forte qu'à son arrivée. Sinon `null`.
 */
export function toldYou(series: RadarSeries | null | undefined): { label: string; day: string; rank: number } | null {
  if (!series || series.lines.length === 0) return null
  const last = series.days.length - 1
  const ranked = [...series.lines].sort((a, b) => b.values[last] - a.values[last])
  for (const [i, line] of ranked.slice(0, 3).entries()) {
    const first = line.values.findIndex((v) => v > 0)
    if (first < 0 || last - first < 3) continue
    if (line.values[last] >= line.values[first] * 2) return { label: line.label, day: series.days[first], rank: i + 1 }
  }
  return null
}

/** Ids déjà vus d'un pays (dernière visite) : pour « N nouveaux depuis votre visite ». */
export function newSinceVisit(country: string, ids: string[]): number | null {
  try {
    const key = `stacbase-radar-seen-${country}`
    const raw = window.localStorage.getItem(key)
    window.localStorage.setItem(key, JSON.stringify(ids.slice(0, 300)))
    if (!raw) return null
    const before = new Set(JSON.parse(raw) as string[])
    return ids.filter((id) => !before.has(id)).length
  } catch {
    return null
  }
}

/** Série de bonnes réponses au quiz : jours consécutifs où l'on a répondu. */
export function quizStreak(day: string, answered: boolean): number {
  try {
    const raw = JSON.parse(window.localStorage.getItem('stacbase-radar-quiz') ?? '{}') as { last?: string; streak?: number }
    if (!answered) return raw.last === day ? raw.streak ?? 0 : 0
    if (raw.last === day) return raw.streak ?? 1
    const streak = raw.last && daysBetween(raw.last, day) === 1 ? (raw.streak ?? 0) + 1 : 1
    window.localStorage.setItem('stacbase-radar-quiz', JSON.stringify({ last: day, streak }))
    return streak
  } catch {
    return answered ? 1 : 0
  }
}

export const STAGE_STYLE: Record<Stage, { bg: string; fg: string }> = {
  emerging: { bg: '#F2ECE6', fg: '#3B3548' },
  accelerating: { bg: '#EDE7FE', fg: '#5B2BE0' },
  peak: { bg: '#5B2BE0', fg: '#FFFFFF' },
  declining: { bg: '#EFEBE7', fg: '#5E5870' },
}
