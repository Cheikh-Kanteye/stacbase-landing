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
  // Les mentions des pages réécrites (calendrier, WhatsApp, WhatsApp en masse,
  // publication EN) sont traitées directement dans content/seo/reecritures/.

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

  // Publication : en cas de baisse de plan, rien n'est supprimé ; les comptes au-delà de la
  // limite peuvent être mis en pause (`publisher.accounts`, dépassement « suspend »).
  // Question sans mention dans le dossier mais avec la même incertitude.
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

  // Zoho CRM : étapes de migration détaillées (bilan du 2026-12-30). Export depuis la liste d'un module ;
  // import CSV réel de l'app (ContactImportDialog) : colonnes reconnues à leur en-tête, doublons ignorés.
  { file: 'zoho-crm', find: 'Exportez vos contacts et comptes', replace: 'Exportez vos contacts' },
  {
    file: 'zoho-crm',
    find: 'Depuis Zoho CRM, au format CSV.',
    replace: 'Dans Zoho CRM, ouvrez le module Contacts, puis le menu Actions, et exportez la liste au format CSV. Gardez au moins le prénom, le nom, l’e-mail, le téléphone et l’entreprise.',
  },
  {
    file: 'zoho-crm',
    find: 'Associez les colonnes une fois.',
    replace: 'Dans le CRM, choisissez Importer des contacts et déposez le fichier. Les colonnes sont reconnues à leur en-tête, un aperçu s’affiche avant l’import et les contacts déjà présents sont ignorés.',
  },

  // Trello : aucun import de fichier Trello dans le produit → phrase retirée.
  { file: 'trello', find: ' [À CONFIRMER] Import direct des fichiers Trello.', replace: '' },

  // ── Corrections sur toutes les fiches (`file: '*'`), relecture du 2026-12-22 ──
  // Comptes sociaux pour publier (`publisher.accounts`) : 1 en Free, 3 en Solo, 10 en Pro, illimités en Large.
  { file: '*', find: 'Chez Stacbase, le plan Free permet de publier sur 3 comptes sans payer.', replace: 'Chez Stacbase, le plan Free permet de publier sur 1 compte social sans payer, et Solo, à 5 $ par mois, sur 3.' },
  { file: '*', find: 'Chez Stacbase, le plan Free permet de publier sur 3 comptes.', replace: 'Chez Stacbase, le plan Free permet de publier sur 1 compte social, et Solo, à 5 $ par mois, sur 3.' },
  { file: '*', find: 'Oui, avec le plan Free de Stacbase, sur 3 comptes de réseaux sociaux.', replace: 'Oui, avec le plan Free de Stacbase, sur 1 compte social ; Solo, à 5 $ par mois, en ouvre 3.' },
  { file: '*', find: 'Gratuit, 3 comptes sociaux', replace: 'Gratuit, 1 compte social' },
  { file: '*', find: 'et la publication sur 3 comptes.', replace: 'et la publication sur 1 compte social (3 avec Solo, à 5 $ par mois).' },
  { file: '*', find: 'jusqu’à 15 comptes en Pro, plusieurs marques en Large.', replace: 'jusqu’à 10 comptes sociaux en Pro, sans limite en Large.' },
  { file: '*', find: 'up to 15 accounts on Pro, multiple brands on Large.', replace: 'up to 10 social accounts on Pro, unlimited on Large.' },
  // LinkedIn : la publication attend la validation de l'app LinkedIn.
  { file: '*', find: 'Facebook, Instagram, LinkedIn : une connexion par compte.', replace: 'Facebook et Instagram : une connexion par compte.' },
  { file: '*', find: 'Stacbase Free ajoute LinkedIn, Google, WhatsApp et un CRM, gratuitement aussi.', replace: 'Stacbase Free ajoute les pubs Google, l’e-mailing et un CRM, gratuitement aussi.' },
  { file: '*', find: 'Stacbase est gratuit aussi pour commencer, et réunit LinkedIn, Google, WhatsApp, l’e-mailing et un CRM.', replace: 'Stacbase est gratuit aussi pour commencer, et réunit les pubs Google, WhatsApp, l’e-mailing et un CRM.' },
  { file: '*', find: 'Stacbase programme vos posts Facebook, Instagram et LinkedIn au même endroit.', replace: 'Stacbase non plus pour l’instant : la publication sur LinkedIn arrive bientôt.' },
  { file: '*', find: 'Stacbase Free est gratuit aussi, et ajoute LinkedIn, Google, WhatsApp et un CRM.', replace: 'Stacbase Free est gratuit aussi, et ajoute les pubs Google, l’e-mailing et un CRM.' },
  { file: '*', find: 'Stacbase Free est gratuit aussi, avec LinkedIn, Google, WhatsApp et un CRM.', replace: 'Stacbase Free est gratuit aussi, avec les pubs Google, l’e-mailing et un CRM.' },
  { file: '*', find: 'Stacbase réunit Facebook, Instagram, LinkedIn, les pubs Google, WhatsApp et un CRM gratuit', replace: 'Stacbase réunit Facebook, Instagram, les pubs Google, WhatsApp et un CRM gratuit' },
  // WhatsApp n'est pas dans le plan Free (`whatsapp.numbers` = 0).
  { file: '*', find: 'Gratuit, avec Google, WhatsApp et CRM', replace: 'Gratuit, avec pubs Google, e-mailing et CRM' },
  // Calendrier éditorial : il ne montre que les posts des réseaux sociaux.
  { file: '*', find: 'Posts, e-mails, WhatsApp et pubs sur une même ligne de temps.', replace: 'Vos posts planifiés par réseau, validés par le client.' },
  // WhatsApp : pas de boîte partagée ni de conversation rattachée à la fiche du contact ;
  // le CRM sert de listes pour les diffusions (bulk-whatsapp.controller.ts).
  { file: '*', find: 'une personne qui répond à une annonce ou écrit sur WhatsApp devient un contact', replace: 'une personne qui répond à une annonce devient un contact' },
  { file: '*', find: 'Chaque conversation s’ajoute à la fiche du contact.', replace: 'Vos contacts deviennent des listes de diffusion WhatsApp.' },
  {
    file: '*',
    find: 'Oui. Quand votre numéro WhatsApp est connecté à Stacbase, chaque conversation s’ajoute à la fiche du contact.',
    replace: 'Oui pour vos diffusions : vos contacts du CRM deviennent des listes d’envoi WhatsApp en masse. Les conversations, elles, se lisent dans WhatsApp, dans Stacbase.',
  },
  { file: '*', find: 'Pubs Meta · WhatsApp · E-mail', replace: 'Pubs Meta · E-mail' },
  { file: '*', find: 'fills itself from emails, WhatsApp and ads', replace: 'fills itself from emails and ads' },
  { file: '*', find: 'from your emails, WhatsApp chats and ad leads', replace: 'from your emails and ad leads' },
  { file: '*', find: 'from your emails, WhatsApp chats and ads', replace: 'from your emails and ads' },
  { file: '*', find: 'Emails, WhatsApp and ad leads, all in one record.', replace: 'Emails and ad leads, all in one record.' },
  { file: '*', find: 'Conversations on the contact record.', replace: 'Your contacts become WhatsApp broadcast lists.' },
  {
    file: '*',
    find: 'Yes. In Stacbase, every WhatsApp conversation is added to the contact record, next to quotes and invoices.',
    replace: 'Yes for broadcasts: your CRM contacts become WhatsApp bulk messaging lists. Conversations are read in WhatsApp, inside Stacbase.',
  },
  { file: '*', find: 'Relancez un client depuis la boîte partagée.', replace: 'Relancez un client sur WhatsApp, depuis Stacbase.' },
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
