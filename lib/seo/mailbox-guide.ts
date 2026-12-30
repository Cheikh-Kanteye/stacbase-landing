/**
 * Messagerie : connecter Gmail puis Outlook, pas à pas (bilan de référencement
 * du 2026-12-30). Les libellés sont ceux de l'application (page Connexions) et
 * les images des captures de l'app avec des données d'exemple.
 */
export type MailboxGuide = {
  h2: string
  lead: string
  items: { title: string; steps: string[]; img: string; alt: string }[]
}

export const MAILBOX_GUIDES: Record<string, MailboxGuide> = {
  'regrouper-boites-mail': {
    h2: 'Connecter Gmail et Outlook, étape par étape',
    lead: 'Vous gardez vos adresses et vos mots de passe : l’autorisation se donne chez Google ou Microsoft, jamais dans Stacbase.',
    items: [
      {
        title: 'Connecter Gmail à Stacbase',
        steps: [
          'Dans Stacbase, ouvrez la page Connexions, rubrique Messagerie.',
          'Sur la carte Gmail, cliquez sur Connecter : une fenêtre Google s’ouvre.',
          'Choisissez votre compte Google et autorisez l’accès.',
          'La carte passe à « Connecté » : vos e-mails sont dans la boîte de réception.',
        ],
        img: '/media/seo/gmail-fr.png',
        alt: 'La carte Gmail de la page Connexions de Stacbase, avec le bouton Connecter',
      },
      {
        title: 'Connecter Outlook ou Microsoft 365',
        steps: [
          'Sur la même page, cliquez sur Connecter dans la carte Outlook.',
          'Connectez-vous à votre compte Microsoft, personnel ou professionnel.',
          'Autorisez l’accès : la fenêtre se ferme et la carte passe à « Connecté ».',
          'Dans la boîte de réception, affichez tous vos comptes ensemble, ou un seul.',
        ],
        img: '/media/seo/outlook-fr.png',
        alt: 'La carte Outlook de la page Connexions de Stacbase, avec le bouton Connecter',
      },
    ],
  },
  'en-unified-email-inbox': {
    h2: 'Connect Gmail and Outlook, step by step',
    lead: 'You keep your addresses and passwords: access is granted on Google’s or Microsoft’s side, never inside Stacbase.',
    items: [
      {
        title: 'Connect Gmail to Stacbase',
        steps: [
          'In Stacbase, open the Connections page and go to Messaging.',
          'On the Gmail card, click Connect: a Google window opens.',
          'Pick your Google account and allow access.',
          'The card switches to “Connected”: your emails are in the inbox.',
        ],
        img: '/media/seo/gmail-en.png',
        alt: 'The Gmail card on the Stacbase Connections page, with the Connect button',
      },
      {
        title: 'Connect Outlook or Microsoft 365',
        steps: [
          'On the same page, click Connect on the Outlook card.',
          'Sign in to your Microsoft account, personal or work.',
          'Allow access: the window closes and the card switches to “Connected”.',
          'In the inbox, show all your accounts together, or just one.',
        ],
        img: '/media/seo/outlook-en.png',
        alt: 'The Outlook card on the Stacbase Connections page, with the Connect button',
      },
    ],
  },
}
