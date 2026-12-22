/**
 * Les mentions « [À CONFIRMER] » / « [À VÉRIFIER] » du dossier, une par une.
 *
 * Aucune n'est publiée telle quelle : vérifiée dans le produit (API, app,
 * tarifs de lib/copy.ts), la phrase est publiée corrigée ; invérifiable, elle
 * est retirée. Le chargement des fiches échoue si une mention subsiste
 * (lib/seo/load.ts). Liste commentée : docs/seo-integration-a-confirmer.md.
 */

export type Fix =
  /** Remplace `find` par `replace` dans le texte de la fiche (`replace` vide : retiré). */
  | { file: string; find: string; replace: string }
  /** Retire toute la question de la FAQ (et du JSON-LD). */
  | { file: string; dropFaq: string }

export const FIXES: Fix[] = [
  // Calendrier éditorial : aucune clé de plan ne ferme le calendrier (plan-catalog.ts).
  { file: 'calendrier-editorial', find: '[À CONFIRMER] Inclus dans le plan Free.', replace: 'Inclus dans le plan Free.' },
  { file: 'en-content-calendar', find: '[À CONFIRMER] Included in the Free plan.', replace: 'Included in the Free plan.' },

  // CRM : quotas `crm.contacts` (migration des plans + lib/copy.ts).
  {
    file: 'crm-gratuit',
    find: '[À CONFIRMER] Limites de contacts par plan.',
    replace: 'Contacts du CRM : 250 en Free, 2 500 en Solo, 10 000 en Pro, illimités en Large.',
  },
  // CRM : import CSV + contacts des boîtes mail connectées (contacts.controller.ts).
  {
    file: 'crm-gratuit',
    find: '[À CONFIRMER] Autres sources d’import.',
    replace: 'Vous pouvez aussi ajouter en un clic les contacts de vos boîtes mail connectées.',
  },

  // E-mailing : `mailing.emails` = 10 000 par mois en Pro.
  { file: 'emailing-newsletter', find: '[À CONFIRMER] Volume d’e-mails inclus', replace: '10 000 e-mails par mois' },
  { file: 'en-email-marketing', find: '[À CONFIRMER] Email volume included', replace: '10,000 emails a month' },
  // Consentement : règle juridique par pays invérifiable ici ; le lien de désinscription
  // ajouté à chaque e-mail de campagne est, lui, vérifié (mail-tracking.ts).
  {
    file: 'emailing-newsletter',
    find: 'Oui, dans la plupart des pays : il faut leur consentement et un lien de désinscription dans chaque envoi. [À VÉRIFIER : règles par pays]',
    replace: 'Les règles dépendent du pays de vos contacts : vérifiez celles qui s’appliquent à vous. De son côté, Stacbase ajoute un lien de désinscription à chaque e-mail de campagne et compte les désinscriptions.',
  },
  {
    file: 'en-email-marketing',
    find: 'In most countries, yes: contacts must agree, and every email needs an unsubscribe link. [À VÉRIFIER : règles par pays]',
    replace: 'The rules depend on your contacts’ country: check the ones that apply to you. Stacbase adds an unsubscribe link to every campaign email and counts unsubscribes.',
  },

  // Factures : mentions obligatoires par pays (juridique, invérifiable ici) → question retirée.
  { file: 'logiciel-facturation', dropFaq: 'Quelles sont les mentions obligatoires sur une facture ?' },
  { file: 'en-free-invoicing-software', dropFaq: 'What must appear on an invoice?' },
  // Factures : toute devise ISO 4217, par défaut celle de l'organisation (organization-currency.ts).
  {
    file: 'logiciel-facturation',
    find: '[À CONFIRMER] Devises disponibles sur les factures.',
    replace: 'Oui. Chaque facture peut être émise dans la devise de votre choix, franc CFA (XOF ou XAF) compris ; par défaut, c’est la devise de votre organisation.',
  },
  {
    file: 'en-free-invoicing-software',
    find: '[À CONFIRMER] Currencies available on invoices.',
    replace: 'Any currency: each invoice can be issued in the currency you choose, CFA francs (XOF, XAF) included. By default, it uses your organisation’s currency.',
  },

  // Tâches : pas de vue calendrier dans le gestionnaire de tâches (ProjectDashboard.tsx) → phrase retirée.
  { file: 'gestion-taches-projets', find: ' [À CONFIRMER] Vue calendrier des échéances.', replace: '' },
  { file: 'en-free-task-management', find: ' [À CONFIRMER] Calendar view of due dates.', replace: '' },

  // Notes : lien de partage révocable, lisible sans compte (migration NoteShareToken, /share/notes).
  {
    file: 'notes-partagees',
    find: '[À CONFIRMER] Partage externe des notes.',
    replace: 'Oui. Copiez le lien de partage de la note et envoyez-le : votre client la lit sans créer de compte.',
  },
  {
    file: 'en-shared-notes-app',
    find: '[À CONFIRMER] External sharing of notes.',
    replace: 'Yes. Copy the note’s share link and send it: your client reads it without creating an account.',
  },

  // WhatsApp : limite d'appareils de l'application de Meta, invérifiable ici → phrase retirée.
  { file: 'whatsapp-business-equipe', find: 'L’application seule se limite à quelques appareils. ', replace: '' },
  { file: 'whatsapp-business-equipe', find: ' [À VÉRIFIER : limite d’appareils de l’application]', replace: '' },
  { file: 'en-shared-whatsapp-inbox', find: 'The app alone is limited to a few devices. ', replace: '' },
  { file: 'en-shared-whatsapp-inbox', find: ' [À VÉRIFIER : limite d’appareils de l’application]', replace: '' },
  // WhatsApp : le numéro actuel se relie par QR code (session WAHA, whatsapp-batch.service.ts).
  {
    file: 'whatsapp-business-equipe',
    find: '[À CONFIRMER] Conditions de migration d’un numéro WhatsApp existant.',
    replace: 'Oui. Vous reliez votre numéro actuel en scannant un QR code depuis votre téléphone, comme pour WhatsApp Web.',
  },
  {
    file: 'en-shared-whatsapp-inbox',
    find: '[À CONFIRMER] Conditions for migrating an existing WhatsApp number.',
    replace: 'Yes. You link your current number by scanning a QR code from your phone, just like WhatsApp Web.',
  },

  // WhatsApp en masse : frais Meta par pays invérifiables (l'envoi passe par le numéro connecté) → phrase retirée.
  { file: 'whatsapp-en-masse', find: ' [À CONFIRMER] Frais de conversation facturés par Meta selon le pays.', replace: '' },
  { file: 'whatsapp-en-masse', find: ' [À CONFIRMER] Frais de conversation de Meta selon le pays.', replace: '' },
  { file: 'en-whatsapp-bulk-messaging', find: ' [À CONFIRMER] Conversation fees charged by Meta depending on the country.', replace: '' },
  { file: 'en-whatsapp-bulk-messaging', find: ' [À CONFIRMER] Meta conversation fees by country.', replace: '' },

  // Publication : en cas de baisse de plan, rien n'est supprimé ; les comptes au-delà de la
  // limite peuvent être mis en pause (`publisher.accounts`, dépassement « suspend »).
  {
    file: 'en-social-media-scheduler',
    find: '[À CONFIRMER] Behaviour of scheduled posts when downgrading.',
    replace: 'Your drafts, scheduled posts and history are kept. If the new plan allows fewer connected accounts, the extra accounts can be paused until you upgrade again.',
  },
  // Même question en français, sans mention dans le dossier mais avec la même incertitude.
  {
    file: 'programmer-posts-reseaux-sociaux',
    find: 'Il reste programmé. Vos brouillons, vos publications à venir et votre historique restent en place.',
    replace: 'Vos brouillons, vos publications à venir et votre historique restent en place. Si le nouveau plan compte moins de comptes connectés, les comptes en trop peuvent être mis en pause jusqu’à votre retour au plan supérieur.',
  },

  // Messagerie : lecture directe dans Gmail / Outlook / IMAP ; lu et corbeille appliqués à la boîte (mail.service.ts).
  {
    file: 'regrouper-boites-mail',
    find: '[À CONFIRMER] Synchronisation dans les deux sens.',
    replace: 'Oui. Stacbase lit vos messages directement dans Gmail, Outlook ou votre messagerie pro : un message lu ou supprimé dans Stacbase l’est aussi dans votre boîte.',
  },
  {
    file: 'en-unified-email-inbox',
    find: '[À CONFIRMER] Two-way sync.',
    replace: 'Yes. Stacbase reads your messages directly from Gmail, Outlook or your work mailbox: a message you read or delete in Stacbase is read or deleted in your mailbox too.',
  },

  // Campagnes Meta : budget payé sur le compte publicitaire du client, hors Stacbase (campaign-balance.ts).
  {
    file: 'publicite-facebook-instagram',
    find: '[À CONFIRMER] Le budget publicitaire est payé directement à Meta.',
    replace: 'Non. Le budget de vos campagnes Meta est payé directement à Meta, depuis votre compte publicitaire : il ne passe pas par Stacbase.',
  },

  // Trello : aucun import de fichier Trello dans le produit → phrase retirée.
  { file: 'trello', find: ' [À CONFIRMER] Import direct des fichiers Trello.', replace: '' },
]

/**
 * Textes restés en français dans les fiches anglaises (pages pays) : traduits
 * à l'identique, sans rien ajouter.
 */
export const EN_FIXES: { find: string; replace: string }[] = [
  { find: 'Plan Free à 0 $/mois · 25 outils pour 20 $ · Co-owner of Stacbase from Pro', replace: 'Free plan at $0/month · 25 tools for $20 · Co-owner of Stacbase from Pro' },
  {
    find: 'Plan Free — 0 $ /month · CRM gratuit, 3 comptes connectés · CRM, campagnes Meta et Google · Chat d’équipe, tâches et notes gratuits · Bouton : Commencer gratuitement',
    replace: 'Free plan — $0 /month · Free CRM, 3 connected accounts · CRM, Meta and Google campaigns · Free team chat, tasks and notes · Bouton : Start for free',
  },
  {
    find: 'Pro (Recommandé) — 20 $ /mois pour les 25 outils · soit 0,80 $ par outil · 16 $ en paiement annuel · Jusqu’à 5 personnes, 15 comptes clients connectés · WhatsApp en masse, e-mailing, pubs Google et Facebook, et tous les autres outils · Des parts de Stacbase : votre agence devient copropriétaire · Bouton : See all plans',
    replace: 'Pro (Recommended) — $20 /month for all 25 tools · that’s $0.80 per tool · $16 on annual billing · Up to 5 people, 15 connected client accounts · WhatsApp bulk messaging, email marketing, Google and Facebook ads, and every other tool · Shares in Stacbase: your agency becomes a co-owner · Bouton : See all plans',
  },
]
