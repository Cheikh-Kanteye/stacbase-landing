# Pages SEO : les mentions « [À CONFIRMER] » / « [À VÉRIFIER] »

Dossier d'intégration d'Abdou (9 décembre 2026), 61 fiches dans `content/seo/donnees/`.
33 mentions dans le texte des fiches. Aucune n'est publiée telle quelle : le
chargement (`lib/seo/load.ts`) fait échouer le build s'il en reste une, et
chaque correction de `lib/seo/corrections.ts` doit trouver son texte.

Sources de vérification : `lib/copy.ts` (tarifs publiés), API
`src/database/migrations/1780015000000-CreatePlansAndSubscriptions.ts` et
`1780038000000-PlanSoloAndTeamSize.ts` (quotas), `plan-catalog.ts`, et le code
des modules concernés (API et front).

Bilan : **9 vérifiées et publiées**, **9 corrigées**, **13 retirées**, et
**2 déjà couvertes** par la page paris sportifs existante (fiche 43 non publiée).

| # | Fiche | Mention | Décision | Preuve |
|---|---|---|---|---|
| 1 | calendrier-editorial | Inclus dans le plan Free | Vérifiée, publiée | aucune clé de plan ne ferme le calendrier (`plan-catalog.ts`) |
| 2 | en-content-calendar | Included in the Free plan | Vérifiée, publiée | idem |
| 3 | crm-gratuit | Limites de contacts par plan | Corrigée : « 250 en Free, 2 500 en Solo, 10 000 en Pro, illimités en Large » | `crm.contacts` (migration) + `lib/copy.ts` |
| 4 | crm-gratuit | Autres sources d'import | Corrigée : import des contacts des boîtes mail connectées | `contacts.controller.ts` (`sync-mailboxes`, `mailbox-insights/import`) |
| 5 | emailing-newsletter | Volume d'e-mails inclus (Pro) | Corrigée : 10 000 e-mails par mois | `mailing.emails` = 10 000 en Pro |
| 6 | en-email-marketing | Email volume included | Corrigée : 10,000 emails a month | idem |
| 7 | emailing-newsletter | Règles de consentement par pays | Règle juridique retirée ; publié : « les règles dépendent du pays » + lien de désinscription ajouté à chaque e-mail de campagne | `mail-tracking.ts` (`trackHtml`) |
| 8 | en-email-marketing | idem | idem | idem |
| 9 | logiciel-facturation | Mentions obligatoires selon les pays | Retirée (question supprimée de la page et du JSON-LD) | juridique, invérifiable dans le produit |
| 10 | en-free-invoicing-software | idem | Retirée | idem |
| 11 | logiciel-facturation | Devises disponibles (FCFA) | Corrigée : toute devise, franc CFA (XOF, XAF) compris, par défaut celle de l'organisation | `organization-currency.ts`, `invoice-document.service.ts` |
| 12 | en-free-invoicing-software | Currencies | Corrigée, idem | idem |
| 13 | gestion-taches-projets | Vue calendrier des échéances | Retirée | pas de vue calendrier dans `ProjectDashboard.tsx` (onglets tableau, epics, jalons, membres) |
| 14 | en-free-task-management | Calendar view | Retirée | idem |
| 15 | notes-partagees | Partage externe des notes | Vérifiée, publiée : lien de partage lisible sans compte | migration `NoteShareToken`, route `/share/notes` du front |
| 16 | en-shared-notes-app | External sharing | Vérifiée, publiée | idem |
| 17 | whatsapp-business-equipe | Limite d'appareils de l'application | Retirée (et la phrase « L'application seule se limite à quelques appareils ») | règle de Meta, invérifiable ici |
| 18 | en-shared-whatsapp-inbox | idem | Retirée | idem |
| 19 | whatsapp-business-equipe | Garder son numéro actuel | Vérifiée, publiée : on relie son numéro par QR code | sessions WAHA, `whatsapp-batch.service.ts` |
| 20 | en-shared-whatsapp-inbox | idem | Vérifiée, publiée | idem |
| 21 | whatsapp-en-masse (texte tarifs) | Frais de conversation Meta par pays | Retirée | l'envoi passe par le numéro connecté (WAHA) ou un relais : pas de grille de frais Meta vérifiable |
| 22 | whatsapp-en-masse (FAQ) | idem | Retirée | idem |
| 23 | en-whatsapp-bulk-messaging (texte) | idem | Retirée | idem |
| 24 | en-whatsapp-bulk-messaging (FAQ) | idem | Retirée | idem |
| 25 | en-social-media-scheduler | Posts programmés en cas de baisse de plan | Corrigée : rien n'est supprimé ; les comptes au-delà de la limite peuvent être mis en pause | `publisher.accounts`, dépassement `suspend` (`plan-catalog.ts`). La même réponse française (sans mention) a été alignée |
| 26 | regrouper-boites-mail | Synchronisation dans les deux sens | Vérifiée, publiée : lu / supprimé dans Stacbase = lu / supprimé dans la boîte | `mail.service.ts` (`markAsRead`, `moveToTrash` sur le fournisseur) |
| 27 | en-unified-email-inbox | Two-way sync | Vérifiée, publiée | idem |
| 28 | publicite-facebook-instagram | Budget payé directement à Meta | Vérifiée, publiée : le budget Meta ne passe pas par Stacbase | `ad-balance/domain/campaign-balance.ts` (Meta « payée hors carte et hors solde ») |
| 29 | trello | Import direct des fichiers Trello | Retirée | aucun import Trello dans l'API ni le front |
| 30 | publicite-paris-sportifs | Plan requis | Retirée (fiche non publiée) | voir plus bas |
| 31 | publicite-paris-sportifs | Autorités acceptées et délai | Retirée (fiche non publiée) | |
| 32 | publicite-paris-sportifs | Mode de facturation de la régie | Déjà couverte par la page existante (achat au CPM) | `lib/betting.ts` |
| 33 | publicite-paris-sportifs | Pays couverts | Déjà couverte par la page existante (Afrique et Europe, pays licenciés) | `lib/betting.ts` |

Le chiffre d'économie « [X] $ » du simulateur (annoté « chiffre à brancher »)
n'est pas publié, ni aucune annotation « Visuel : … » : pas de capture produit
dans le dossier, pas de données d'exemple affichées.

## Paris sportifs

La fiche 43 (`/fr/fonctionnalites/publicite-paris-sportifs`) n'est pas
publiée : la page existe déjà (`/publicite-paris-sportifs` et
`/en/sports-betting-advertising`), plus précise (lien direct, formats,
ciblage, CPM, 18+) et cohérente avec le vrai parcours (prise de contact, pas
d'inscription au plan Free). Repris du dossier : deux questions de FAQ, adaptées
(« Peut-on faire de la publicité pour des paris sportifs ? », « Pourquoi mes
annonces de paris sont-elles refusées ailleurs ? »), en français et en anglais.
Title et meta existants conservés (« sans exclusion » n'est pas vérifiable).
La fiche reste dans `content/seo/donnees/` pour la trace.

## Relecture du 2026-12-22 : textes corrigés pour coller au produit

Règle : toute information publiée doit être vraie. Sources : migration
`1780015000000-CreatePlansAndSubscriptions.ts` (quotas), front
`EditorialCalendar`, API `collabhub/whatsapp`.

Quotas de référence : comptes sociaux pour publier (`publisher.accounts`)
1 en Free, 3 en Solo, 10 en Pro, illimités en Large ; comptes connectés
(`connectors.accounts`) 3 / 5 / 15 / illimités ; numéros WhatsApp 0 / 1 / 3 / 10 ;
e-mails 250 / 2 500 / 10 000 / 25 000 ; contacts CRM 250 / 2 500 / 10 000 / illimités.

Huit fiches sont réécrites dans `content/seo/reecritures/` (elles remplacent
celles du dossier, qui restent dans `donnees/` pour la trace). Les autres
corrections sont dans `lib/seo/corrections.ts` (`file: '*'`).

| Sujet | Avant (dossier) | Publié maintenant | Pages |
|---|---|---|---|
| Publication gratuite | « Gratuit sur 3 comptes » | 1 compte social en Free, 3 avec Solo (5 $), 10 en Pro, illimités en Large. Title, meta, og, cartes de prix et FAQ réécrits | posts FR/EN, Hootsuite, Buffer, Agorapulse, Meta Business Suite, Bénin, FAQ des 19 pages pays (« 10 comptes sociaux en Pro ») |
| LinkedIn | Publication LinkedIn présentée comme disponible | « Arrive bientôt » ; publication aujourd'hui sur Instagram et Facebook. LinkedIn reste cité dans le calendrier éditorial, qui sert à planifier (pas à publier) | posts FR/EN (title, H1), Meta Business Suite, comparatifs réseaux sociaux |
| Calendrier éditorial | Posts, e-mails, WhatsApp et pubs sur un seul calendrier, rempli tout seul | Posts Instagram, Facebook, TikTok, LinkedIn ; vues semaine et mois ; une maquette par post ; lien au client pour valider, refuser ou commenter ; export PDF des maquettes ; calendrier partagé par l'organisation | calendrier FR/EN (réécrits), bloc des outils, liens « Calendrier » des comparatifs |
| WhatsApp « partagé » | Toute l'équipe répond depuis un seul numéro, assignation, historique sur la fiche CRM | Numéro relié par QR code ; lire et répondre (texte, image) depuis Stacbase ; chaque membre relie son propre numéro et voit ses conversations ; même numéro pour les diffusions. Aucun lien conversation ↔ fiche CRM (inexistant dans l'API) | WhatsApp FR/EN (réécrits, l'URL reste celle du dossier), CRM FR/EN, Factures, cellule « WhatsApp pour l'équipe » des comparatifs (« Inclus, chaque membre relie son numéro ») |
| WhatsApp en masse | Modèles validés par Meta, réponses dans une boîte partagée | Envoi depuis votre numéro relié, listes du CRM, envoi espacé, désinscription par STOP, pause/reprise, suivi envoyés / distribués / lus ; réponses lisibles dans WhatsApp dans Stacbase | WhatsApp en masse FR/EN (réécrits) |
| WhatsApp dans Free | « Stacbase Free ajoute LinkedIn, Google, WhatsApp » | Free : pubs Google, e-mailing, CRM (pas de numéro WhatsApp en Free) | Meta Business Suite |

## Points encore à revoir avec Abdou

- Les slugs `whatsapp-business-equipe` et `shared-whatsapp-inbox` gardent les mots « équipe » / « shared » du dossier : à renommer (avec redirection) si l'on veut des URL qui collent au nouveau contenu.
- « CRM relié à vos pubs » et « contacts qui arrivent depuis vos pubs » (pages CRM) : non vérifié dans l'API, publié tel que le dossier le donne.
- File d'attente partagée, aperçu par réseau et statistiques de la page publication : non vérifiés en détail.
- Prix des concurrents : relevés par Abdou le 9 décembre 2026, non revérifiés ici ; à remettre à jour à chaque révision.

## Programmation Instagram (2026-12-22)

Les pages `programmer-posts-reseaux-sociaux` et `en/social-media-scheduler` promettaient de programmer des posts Instagram, en Free compris. C'est faux aujourd'hui : l'app publie sur Instagram une seule image, tout de suite ; la programmation ne marche que pour Facebook. Titles, metas, H1, étapes et FAQ (JSON-LD compris) corrigés. Les « statistiques de chaque publication » sont retirées aussi : l'app n'en a pas.

**2026-12-30 :** la programmation et les Reels Instagram sont en production (API #329, V2 #2) : pages FR et EN remises à jour, à la demande d'Abdou. LinkedIn reste « bientôt » tant que l'app LinkedIn n'est pas validée. Aucun post Instagram programmé n'est encore parti sur un vrai compte.
