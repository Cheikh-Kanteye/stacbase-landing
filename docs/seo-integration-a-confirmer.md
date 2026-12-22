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

## Points non marqués qui semblent ne pas correspondre au produit

Publiés tels que le dossier les donne, à revoir avec Abdou :

- **Publication : « Gratuit sur 3 comptes »** (title, meta, FAQ de la page
  posts). La migration des plans met `publisher.accounts` à 1 en Free et 10 en
  Pro (3 et 15, ce sont les comptes connectés tous fournisseurs). Vérifier la
  valeur en base avant de garder la promesse.
- **Calendrier éditorial : posts, e-mails, WhatsApp et pubs sur un seul
  calendrier.** Le calendrier du front (`EditorialCalendar`) ne montre que les
  posts.
- **WhatsApp partagé : « toute l'équipe répond depuis le même numéro ».**
  `whatsapp-account.service.ts` : un utilisateur ne voit que ses propres
  numéros.
- **WhatsApp en masse : « modèles validés par Meta ».** L'envoi passe par le
  numéro connecté (WAHA), sans modèle Meta.
- **LinkedIn** : la publication sur les pages LinkedIn attend encore la
  validation de l'app (scopes organisation).
- **Prix des concurrents** : relevés par Abdou le 9 décembre 2026, non
  revérifiés ici ; à remettre à jour à chaque révision.
